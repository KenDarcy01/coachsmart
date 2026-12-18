// v3 Pitch planner, laptop day board (mock-up pa-day): the "Needs a pitch"
// list and the groups on the left, pitches across and times down on the
// right. Drag a card or a group onto a pitch, drag a booking to move it,
// tap anything to edit. Slots the club holds are drawn lighter; the rest of
// the day is shaded ("No slot").
import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'v3_pitch_theme.dart';
import 'v3_pitch_controller.dart';
import 'v3_pitch_fixtures.dart' show FriendlySheet;
import 'v3_pitch_models.dart';
import 'v3_pitch_sheets.dart';

const _pxPerMin = 1.15;
const _colWidth = 150.0;
const _timeCol = 52.0;

Color codeColour(PitchCode c) => kCodeColours[c]!;

PitchCode bookingCode(PitchController c, Booking b) {
  final g = c.board?.group(b.groupId);
  if (g != null && g.codeKey != PitchCode.other) return g.codeKey;
  return codeOf(b.code,
      female: b.female, name: '${b.teamName} ${b.title} ${g?.name ?? ''}');
}

/// What can be dragged onto a pitch.
sealed class PitchDrag {}

class DragItem extends PitchDrag {
  DragItem(this.item);
  final PlaceItem item;
}

class DragGroup extends PitchDrag {
  DragGroup(this.group);
  final PitchGroup group;
}

class DragBooking extends PitchDrag {
  DragBooking(this.booking);
  final Booking booking;
}

class PitchDayBoard extends StatefulWidget {
  const PitchDayBoard({super.key, required this.c});
  final PitchController c;
  @override
  State<PitchDayBoard> createState() => _PitchDayBoardState();
}

class _PitchDayBoardState extends State<PitchDayBoard> {
  String _venue = '';

  /// Week view: one pitch, Monday to Sunday (Ken, 2026-11-16).
  // Opens on the week of one pitch, the first (Clubhouse Astro at
  // Clontarf) (Ken, 2026-11-16).
  bool get _week => c.boardWeek;

  /// Group picked in the list: its sessions stand out, the rest fade.
  int? _focus;

  /// The fixtures and groups panel is open (tucked in by default, Ken
  /// 2026-11-23, as on Grass).
  bool _panel = false;
  int? _weekPitch;
  final _hScroll = ScrollController();
  final _vScroll = ScrollController();

  PitchController get c => widget.c;

  @override
  void dispose() {
    _hScroll.dispose();
    _vScroll.dispose();
    super.dispose();
  }

  Future<void> _open(Widget sheet) async {
    await showPitchSheet(context, sheet);
  }

  Future<void> _quick(Future<String?> call, String done) async {
    final err = await call;
    if (!mounted) return;
    pitchSnack(context, err ?? done);
  }

  /// Something dropped on [pitch] at [minute].
  Future<void> _drop(PitchDrag d, Pitch pitch, int minute,
      {DateTime? onDay}) async {
    final board = c.board!;
    final day = onDay ?? c.day;
    var slot = pitch.slotAt(day.weekday, minute);
    // A long slot (held all day) does not set the time: use the drop point.
    if (slot != null && slot.closes - slot.opens > 120) slot = null;
    final startMin = slot?.opens ?? (minute ~/ 15) * 15;
    final start = atMinutes(day, startMin);
    switch (d) {
      case DragItem(:final item):
        await _open(PlaceSheet(c: c, item: item, pitch: pitch, at: start));
      case DragGroup(:final group):
        final len = slot == null
            ? board.durations.training
            : (slot.closes - slot.opens)
                .clamp(15, board.durations.training * 2);
        final end = start.add(Duration(minutes: len));
        final part = PitchPart.options(pitch.split).firstWhere(
            (p) => board.isFree(pitch, start, end, p, kind: 'training'),
            orElse: () => 0);
        if (part == 0 || slot == null) {
          await _open(
              BookingSheet(c: c, group: group, pitch: pitch, at: start));
        } else {
          if (!await pitchFutureOk(context, c,
              pitchId: pitch.pitchId,
              part: part,
              start: start,
              end: end,
              groupId: group.groupId)) return;
          await _quick(c.placeGroup(group, pitch, start, end, part),
              '${group.name} on ${pitch.name} ${timeOf(start)} every week from now.');
        }
      case DragBooking(:final booking):
        final len = booking.end.difference(booking.start);
        final s =
            booking.gameId != null ? booking.start : atMinutes(day, startMin);
        final e = s.add(len);
        var part = booking.part;
        if (!PitchPart.options(pitch.split).contains(part))
          part = PitchPart.full;
        if (!board.isFree(pitch, s, e, part,
            except: booking.bookingId, kind: booking.kind)) {
          final alt = PitchPart.options(pitch.split).firstWhere(
              (p) => board.isFree(pitch, s, e, p,
                  except: booking.bookingId, kind: booking.kind),
              orElse: () => 0);
          if (alt != 0) {
            part = alt;
          } else if (!await pitchInUseOk(context, c,
              pitch: pitch,
              start: s,
              end: e,
              part: part,
              except: booking.bookingId,
              kind: booking.kind)) {
            return;
          }
        }
        if (booking.kind == 'training' &&
            !await pitchFutureOk(context, c,
                pitchId: pitch.pitchId,
                part: part,
                start: s,
                end: e,
                bookingId: booking.bookingId)) return;
        await _quick(
            c.moveBooking(booking, pitch.pitchId, part, s, e),
            '${c.titleOf(booking)} moved to ${pitch.name} ${timeOf(s)}'
            '${booking.kind == 'training' ? ' for this and following weeks' : ''}.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final board = c.board;
    if (board == null) return const SizedBox.shrink();
    final venues = <String>[];
    for (final p in board.pitches) {
      if (!venues.contains(p.venue)) venues.add(p.venue);
    }
    final pitches = [
      for (final p in board.pitches)
        if (_venue.isEmpty ||
            p.venue == _venue ||
            (_venue == '@astro' && p.surface != 'grass') ||
            (_venue == '@grass' && p.surface == 'grass'))
          p
    ];
    // Groups first (all, astros, grass), then each venue.
    final filters = <(String, String)>[
      ('', 'All locations'),
      if (board.pitches.any((p) => p.surface != 'grass')) ('@astro', 'Astros'),
      if (board.pitches.any((p) => p.surface == 'grass'))
        ('@grass', 'Grass pitches'),
      if (venues.length > 1)
        for (final v in venues) (v, v),
    ];
    final waiting = board
        .inbox(clubName: c.club.name, season: c.season)
        .where((i) =>
            !dayOf(i.start).isBefore(c.today) && mondayOf(i.start) == c.monday)
        .length;
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOut,
        width: _panel ? 306 : 0,
        child: ClipRect(
          child: OverflowBox(
            alignment: Alignment.topRight,
            minWidth: 306,
            maxWidth: 306,
            child: Padding(
              padding: const EdgeInsets.only(right: 16),
              child: PitchInbox(
                  c: c,
                  open: _open,
                  focus: _focus,
                  onFocus: (id) => setState(() => _focus = id),
                  onDay: (d) => c.pickDay(d)),
            ),
          ),
        ),
      ),
      PitchPanelHandle(
          open: _panel,
          waiting: waiting,
          accent: c.club.accent,
          onTap: () => setState(() => _panel = !_panel)),
      const SizedBox(width: 14),
      Expanded(
        child: Container(
          decoration: BoxDecoration(
              color: PT.card, borderRadius: BorderRadius.circular(14)),
          clipBehavior: Clip.antiAlias,
          child: Column(children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
              child: Row(children: [
                _Chip(
                    label: 'Week',
                    on: _week,
                    accent: c.club.accent,
                    onTap: () => c.setBoardWeek(true)),
                const SizedBox(width: 4),
                _Chip(
                    label: 'Day',
                    on: !_week,
                    accent: c.club.accent,
                    onTap: () => c.setBoardWeek(false)),
                Container(
                    width: 1,
                    height: 22,
                    margin: const EdgeInsets.symmetric(horizontal: 10),
                    color: PT.line),
                Expanded(
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(children: [
                      if (_week)
                        for (final p in board.pitches)
                          Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: _Chip(
                                label: p.name,
                                on: _weekPitchOf(board)?.pitchId == p.pitchId,
                                accent: c.club.accent,
                                onTap: () =>
                                    setState(() => _weekPitch = p.pitchId)),
                          )
                      else
                        for (final (i, (v, label)) in filters.indexed) ...[
                          if (i > 0 &&
                              !v.startsWith('@') &&
                              (filters[i - 1].$1.startsWith('@') ||
                                  filters[i - 1].$1.isEmpty))
                            Container(
                                width: 1,
                                height: 22,
                                margin:
                                    const EdgeInsets.only(right: 8, left: 2),
                                color: PT.line),
                          Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: _Chip(
                                label: label,
                                on: _venue == v,
                                accent: c.club.accent,
                                onTap: () => setState(() => _venue = v)),
                          ),
                        ]
                    ]),
                  ),
                ),
                if (_focus != null && board.group(_focus) != null)
                  _Chip(
                      label: '${board.group(_focus)!.name}  ×',
                      on: true,
                      accent: c.club.accent,
                      onTap: () => setState(() => _focus = null)),
              ]),
            ),
            Expanded(
                child: pitches.isEmpty
                    ? Center(
                        child: Text('Add your pitches in Setup to start.',
                            style: PT.inter(15, color: PT.muted)))
                    : _week
                        ? _weekGrid(board, _weekPitchOf(board)!)
                        : _grid(board, pitches)),
            _legend(board),
          ]),
        ),
      ),
    ]);
  }

  Pitch? _weekPitchOf(PitchBoard board) {
    if (board.pitches.isEmpty) return null;
    return board.pitch(_weekPitch) ?? board.pitches.first;
  }

  /// One pitch across the week: a column per day.
  Widget _weekGrid(PitchBoard board, Pitch p) {
    final days = [for (var i = 0; i < 7; i++) c.monday.add(Duration(days: i))];
    var lo = 24 * 60, hi = 0;
    for (final d in days) {
      for (final s in p.slotsOn(d.weekday)) {
        if (s.opens < lo) lo = s.opens;
        if (s.closes > hi) hi = s.closes;
      }
      for (final b in board.bookingsOn(d, pitchId: p.pitchId)) {
        lo = minutesOf(b.start) < lo ? minutesOf(b.start) : lo;
        hi = minutesOf(b.end) > hi ? minutesOf(b.end) : hi;
      }
    }
    // Always the whole day (08:00-22:00), more if something runs outside it.
    lo = math.min(lo, 8 * 60);
    hi = math.max(hi, 22 * 60);
    lo = (lo ~/ 60) * 60;
    hi = ((hi + 59) ~/ 60) * 60;
    final height = (hi - lo) * _pxPerMin;
    final today = dayOf(DateTime.now());

    return LayoutBuilder(builder: (context, box) {
      final colW = ((box.maxWidth - _timeCol) / 7).clamp(120.0, 320.0);
      final width = _timeCol + colW * 7;
      return Scrollbar(
        controller: _hScroll,
        child: SingleChildScrollView(
          controller: _hScroll,
          scrollDirection: Axis.horizontal,
          child: SizedBox(
            width: width,
            child: Column(children: [
              Container(
                decoration: BoxDecoration(
                    border: Border(bottom: BorderSide(color: PT.line))),
                child: Row(children: [
                  const SizedBox(width: _timeCol),
                  for (final d in days)
                    SizedBox(
                      width: colW,
                      child: InkWell(
                        onTap: () {
                          c.setBoardWeek(false);
                          c.pickDay(d);
                        },
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(10, 10, 6, 9),
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${kWeekdays[d.weekday - 1]} ${d.day}',
                                    style: PT.inter(14,
                                        weight: FontWeight.w600,
                                        color: d == today
                                            ? c.club.accent
                                            : PT.text)),
                                Text(_dayCount(board, p, d),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: PT.inter(11.5, color: PT.muted)),
                              ]),
                        ),
                      ),
                    ),
                ]),
              ),
              Expanded(
                child: SingleChildScrollView(
                  controller: _vScroll,
                  child: SizedBox(
                    height: height + 12,
                    child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                            width: _timeCol,
                            child: Stack(children: [
                              for (var m = lo; m < hi; m += 60)
                                Positioned(
                                  top: (m - lo) * _pxPerMin + 2,
                                  left: 10,
                                  child: Text(hhmm(m),
                                      style: PT.inter(11, color: PT.muted)),
                                )
                            ]),
                          ),
                          for (final d in days)
                            SizedBox(
                                width: colW,
                                height: height + 12,
                                child: _column(
                                    board, p, lo, hi, colW, board.clashIds(d),
                                    onDay: d)),
                        ]),
                  ),
                ),
              ),
            ]),
          ),
        ),
      );
    });
  }

  String _dayCount(PitchBoard board, Pitch p, DateTime d) {
    if (board.closureOn(p.pitchId, d) != null) return 'Closed';
    final n = [
      for (final b in board.bookingsOn(d, pitchId: p.pitchId))
        if (b.confirmed) b
    ].length;
    final held = p.slots.isEmpty ? 0 : p.slotsOn(d.weekday).length;
    if (n == 0 && held == 0 && p.slots.isNotEmpty) return 'Unavailable';
    return '$n booked${held > 0 ? ' · $held slots' : ''}';
  }

  Widget _grid(PitchBoard board, List<Pitch> pitches) {
    final wd = c.day.weekday;
    var lo = 24 * 60, hi = 0;
    for (final p in pitches) {
      for (final s in p.slotsOn(wd)) {
        if (s.opens < lo) lo = s.opens;
        if (s.closes > hi) hi = s.closes;
      }
    }
    for (final b in board.bookingsOn(c.day)) {
      lo = minutesOf(b.start) < lo ? minutesOf(b.start) : lo;
      hi = minutesOf(b.end) > hi ? minutesOf(b.end) : hi;
    }
    // Always the whole day (08:00-22:00), more if something runs outside it.
    lo = math.min(lo, 8 * 60);
    hi = math.max(hi, 22 * 60);
    lo = (lo ~/ 60) * 60;
    hi = ((hi + 59) ~/ 60) * 60;
    final height = (hi - lo) * _pxPerMin;
    final clashes = board.clashIds(c.day);

    return LayoutBuilder(builder: (context, box) {
      final colW =
          ((box.maxWidth - _timeCol) / pitches.length).clamp(_colWidth, 320.0);
      final width = _timeCol + colW * pitches.length;
      return Scrollbar(
        controller: _hScroll,
        child: SingleChildScrollView(
          controller: _hScroll,
          scrollDirection: Axis.horizontal,
          child: SizedBox(
            width: width,
            child: Column(children: [
              // Pitch names.
              Container(
                decoration: BoxDecoration(
                    border: Border(bottom: BorderSide(color: PT.line))),
                child: Row(children: [
                  const SizedBox(width: _timeCol),
                  for (final p in pitches)
                    SizedBox(
                      width: colW,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(10, 10, 6, 9),
                        child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(p.name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: PT.inter(14, weight: FontWeight.w600)),
                              Text(
                                  [p.venue, p.surfaceLabel]
                                      .where((s) => s.isNotEmpty)
                                      .join(' · '),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: PT.inter(11.5, color: PT.muted)),
                            ]),
                      ),
                    ),
                ]),
              ),
              Expanded(
                child: SingleChildScrollView(
                  controller: _vScroll,
                  child: SizedBox(
                    height: height + 12,
                    child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(
                            width: _timeCol,
                            child: Stack(children: [
                              for (var m = lo; m < hi; m += 60)
                                Positioned(
                                  top: (m - lo) * _pxPerMin + 2,
                                  left: 10,
                                  child: Text(hhmm(m),
                                      style: PT.inter(11, color: PT.muted)),
                                )
                            ]),
                          ),
                          for (final p in pitches)
                            SizedBox(
                                width: colW,
                                height: height + 12,
                                child:
                                    _column(board, p, lo, hi, colW, clashes)),
                        ]),
                  ),
                ),
              ),
            ]),
          ),
        ),
      );
    });
  }

  Widget _column(
      PitchBoard board, Pitch p, int lo, int hi, double w, Set<int> clashes,
      {DateTime? onDay}) {
    final day = onDay ?? c.day;
    final colKey = '${p.pitchId}-${day.toIso8601String()}';
    final closure = board.closureOn(p.pitchId, day);
    final slots = p.slotsOn(day.weekday);
    double y(int m) => (m - lo) * _pxPerMin;

    final booked = [
      for (final b in board.bookingsOn(day, pitchId: p.pitchId))
        if (b.confirmed) b
    ];
    // Overlapping blocks on the same part (bookings, and events still to
    // confirm) sit side by side in lanes instead of on top of each other.
    final matched = board.matchedOn(day, pitchId: p.pitchId);
    final spans = <(String, DateTime, DateTime, int)>[
      for (final b in booked)
        ('b${b.bookingId}', b.start, b.end, p.split == 1 ? 15 : b.part),
      for (final e in matched)
        (
          'e${e.eventId}',
          e.start,
          e.start.add(Duration(minutes: c.minutesFor(c.itemOfEvent(e)))),
          15
        ),
    ];
    final lane = <String, (int, int)>{};
    for (final x in spans) {
      final peers = [
        for (final o in spans)
          if (o.$2.isBefore(x.$3) && o.$3.isAfter(x.$2) && (o.$4 & x.$4) != 0)
            o.$1
      ]..sort();
      lane[x.$1] = (peers.indexOf(x.$1), peers.length);
    }

    final children = <Widget>[
      // Tap anywhere on the column for a new booking at that time (a held
      // slot under the finger sets the time and length).
      Positioned.fill(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTapUp: closure != null
              ? null
              : (d) {
                  final m = lo + (d.localPosition.dy / _pxPerMin).floor();
                  PitchSlot? held;
                  for (final s in slots) {
                    if (s.opens <= m && m < s.closes) held = s;
                  }
                  // A long slot (a pitch held all day) is not one session:
                  // start where tapped, with the usual length.
                  if (held != null && held.closes - held.opens > 120) {
                    held = null;
                  }
                  final at = held?.opens ?? (m ~/ 15) * 15;
                  _open(BookingSheet(
                      c: c,
                      pitch: p,
                      at: atMinutes(day, at.clamp(lo, hi - 15)),
                      minutes: held == null ? null : held.closes - held.opens));
                },
        ),
      ),
      // Hour lines.
      for (var m = lo; m < hi; m += 60)
        Positioned(
            top: y(m),
            left: 0,
            right: 0,
            child: Container(height: 1, color: PT.line.withValues(alpha: 0.6))),
      // Unavailable: set by the admin, plus any time outside the slots.
      for (final bl in board.blocksOn(p.pitchId, day.weekday))
        if (bl.slot.closes > lo && bl.slot.opens < hi)
          Positioned(
            top: y(math.max(bl.slot.opens, lo)),
            height:
                (math.min(bl.slot.closes, hi) - math.max(bl.slot.opens, lo)) *
                    _pxPerMin,
            left: 0,
            right: 0,
            child: IgnorePointer(
              child: CustomPaint(
                painter: const PitchHatch(),
                child: Container(
                  alignment: Alignment.topLeft,
                  padding: const EdgeInsets.fromLTRB(6, 3, 0, 0),
                  child: (math.min(bl.slot.closes, hi) -
                                  math.max(bl.slot.opens, lo)) *
                              _pxPerMin >
                          22
                      ? Text(bl.reason,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: PT.inter(10.5, color: PT.faint))
                      : null,
                ),
              ),
            ),
          ),
      // Held slots.
      for (final s in slots)
        Positioned(
          top: y(s.opens) + 1,
          height: (s.closes - s.opens) * _pxPerMin - 2,
          left: 2,
          right: 2,
          child: GestureDetector(
            // Long slots let the tap through to the column (time where tapped).
            onTap: closure != null || s.closes - s.opens > 120
                ? null
                : () => _open(BookingSheet(
                    c: c,
                    pitch: p,
                    at: atMinutes(day, s.opens),
                    minutes: s.closes - s.opens)),
            child: Container(
              decoration: BoxDecoration(
                  color: PT.slot,
                  border: Border.all(color: PT.slotLine),
                  borderRadius: BorderRadius.circular(6)),
              alignment: Alignment.topLeft,
              padding: const EdgeInsets.fromLTRB(6, 3, 6, 0),
              // The slot's own times (Clubhouse slots run 50 minutes, not on
              // the hour), and Free when nothing is in it.
              child: (s.closes - s.opens) * _pxPerMin > 22 &&
                      p.slots.isNotEmpty &&
                      !booked.any((b) =>
                          minutesOf(b.start) < s.closes &&
                          minutesOf(b.end) > s.opens) &&
                      !matched.any((e) =>
                          minutesOf(e.start) < s.closes &&
                          minutesOf(e.start) + c.minutesFor(c.itemOfEvent(e)) >
                              s.opens)
                  ? Row(children: [
                      Expanded(
                        child: Text(s.label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: PT.inter(10.5, color: PT.muted)),
                      ),
                      Text('Free', style: PT.inter(10.5, color: PT.faint)),
                    ])
                  : null,
            ),
          ),
        ),
    ];

    // Events whose own location names this pitch, not yet confirmed.
    for (final e in matched) {
      final item = c.itemOfEvent(e);
      final m = minutesOf(e.start);
      final len = c.minutesFor(item);
      final col = codeColour(item.codeKey);
      final (li, ln) = lane['e${e.eventId}'] ?? (0, 1);
      final laneW = (w - 8) / ln;
      children.add(Positioned(
        top: y(m) + 2,
        height: (len * _pxPerMin - 4).clamp(18, 9999).toDouble(),
        left: 4 + laneW * li,
        width: laneW - 3,
        child: GestureDetector(
          onTap: () =>
              _open(PlaceSheet(c: c, item: item, pitch: p, at: e.start)),
          child: Container(
            padding: const EdgeInsets.fromLTRB(7, 4, 6, 3),
            decoration: BoxDecoration(
                color: col.withValues(alpha: 0.07),
                border:
                    Border.all(color: col.withValues(alpha: 0.55), width: 1.2),
                borderRadius: BorderRadius.circular(8)),
            child: _blockText(item.title, '${timeOf(e.start)} · tap to confirm',
                faint: true),
          ),
        ),
      ));
    }

    // Training sharing a shareable pitch gets a "Shared" tag; two trainings
    // on a pitch that can't be shared are amber (Ken 2026-12-18).
    final doubledBy = <DateTime, Set<int>>{};
    final sharedBy = <DateTime, Set<int>>{};
    for (final b in booked) {
      final d = dayOf(b.start);
      final doubled = doubledBy
          .putIfAbsent(d, () => board.doubledIds(d))
          .contains(b.bookingId);
      final isShared = sharedBy
          .putIfAbsent(d, () => board.sharedIds(d))
          .contains(b.bookingId);
      final (li, ln) = lane['b${b.bookingId}'] ?? (0, 1);
      final (a, z) = PitchPart.span(p.split == 1 ? PitchPart.full : b.part);
      final col = codeColour(bookingCode(c, b));
      final top = y(minutesOf(b.start)) + 2;
      final h = (b.end.difference(b.start).inMinutes * _pxPerMin - 4)
          .clamp(18, 9999)
          .toDouble();
      final inner = w - 8;
      final laneW = inner * (z - a) / ln;
      final block = Container(
        width: laneW - 3,
        height: h,
        padding: const EdgeInsets.fromLTRB(7, 4, 5, 3),
        decoration: BoxDecoration(
            color: col.withValues(alpha: b.kind == 'match' ? 0.28 : 0.13),
            border: Border(left: BorderSide(color: col, width: 3)),
            borderRadius: BorderRadius.circular(8)),
        foregroundDecoration: clashes.contains(b.bookingId)
            ? BoxDecoration(
                border: Border.all(color: PT.red, width: 2),
                borderRadius: BorderRadius.circular(8))
            : doubled
                ? BoxDecoration(
                    border: Border.all(color: PT.amberText, width: 2),
                    borderRadius: BorderRadius.circular(8))
                : _focus != null && b.groupId == _focus
                    ? BoxDecoration(
                        border: Border.all(color: c.club.accent, width: 2.5),
                        borderRadius: BorderRadius.circular(8))
                    : null,
        child: _blockText(
            c.titleOf(b),
            [
              '${timeOf(b.start)}–${timeOf(b.end)}',
              if (b.kind == 'match') 'Match',
              if (isShared) 'Shared',
              if (doubled) 'Not shareable',
              if (b.eventId != null) '✓ event',
            ].join(' · ')),
      );
      final faded = _focus != null && b.groupId != _focus;
      children.add(Positioned(
        top: top,
        left: 4 + inner * a + laneW * li,
        child: Opacity(
          opacity: faded ? 0.22 : 1,
          child: Draggable<PitchDrag>(
            data: DragBooking(b),
            feedback: Material(
                color: Colors.transparent,
                child: Opacity(opacity: 0.85, child: block)),
            childWhenDragging: Opacity(opacity: 0.3, child: block),
            child: Tooltip(
              richMessage: _bookingTip(b, p),
              waitDuration: const Duration(milliseconds: 250),
              preferBelow: false,
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
              decoration: BoxDecoration(
                  color: PT.text, borderRadius: BorderRadius.circular(10)),
              child: GestureDetector(
                  onTap: () => _open(BookingSheet(c: c, booking: b)),
                  child: block),
            ),
          ),
        ),
      ));
    }

    if (closure != null) {
      children.add(Positioned.fill(
        child: GestureDetector(
          onTap: () => _reopen(closure, p),
          // See-through, so the bookings that need moving stay readable.
          child: Container(
            decoration: BoxDecoration(
              color: const Color(0x1AE61E28),
              border: Border.all(
                  color: PT.redText.withValues(alpha: 0.6), width: 1.5),
            ),
            alignment: Alignment.topCenter,
            padding: const EdgeInsets.all(6),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                  color: PT.redTint.withValues(alpha: 0.95),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: PT.redText.withValues(alpha: 0.4))),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Text('Closed',
                    style: PT.inter(14,
                        weight: FontWeight.w600, color: PT.redText)),
                if (closure.reason.isNotEmpty)
                  Text(closure.reason,
                      textAlign: TextAlign.center,
                      style: PT.inter(12, color: PT.muted)),
                Text('tap to reopen', style: PT.inter(11, color: PT.muted)),
              ]),
            ),
          ),
        ),
      ));
    }

    return DragTarget<PitchDrag>(
      onWillAcceptWithDetails: (_) => closure == null,
      onAcceptWithDetails: (d) {
        final box = context.findRenderObject();
        if (box is! RenderBox) return;
        // Find this column's box from the drop position.
        final local = _columnLocal(d.offset, colKey);
        final m = lo + (local / _pxPerMin).round();
        _drop(d.data, p, m.clamp(lo, hi - 15), onDay: day);
      },
      builder: (ctx, cand, rej) => Container(
        key: _keys.putIfAbsent(colKey, () => GlobalKey()),
        decoration: BoxDecoration(
            color:
                cand.isNotEmpty ? c.club.accent.withValues(alpha: 0.06) : null,
            border: Border(left: BorderSide(color: PT.line))),
        child: Stack(clipBehavior: Clip.none, children: children),
      ),
    );
  }

  /// Hover card: everything about a booking, Outlook style.
  TextSpan _bookingTip(Booking b, Pitch p) {
    final board = c.board!;
    final grp = board.group(b.groupId);
    final clash = board.clashIds(dayOf(b.start)).contains(b.bookingId);
    final lines = <String>[
      '${timeOf(b.start)}–${timeOf(b.end)} · ${p.name}'
          '${p.split > 1 && b.part != PitchPart.full ? ' · ${PitchPart.label(b.part, p.split)}' : ''}',
      [
        b.kind == 'match'
            ? 'Match'
            : b.kind == 'other'
                ? 'Other'
                : 'Training',
        if (grp != null && grp.teamId != null) grp.teamName,
        if (grp != null && grp.teamId == null) 'Not on CoachSmart',
      ].join(' · '),
      if (b.eventId != null) 'Linked to the CoachSmart event',
      if (b.referee.isNotEmpty) 'Referee: ${b.referee}',
      if (b.dressingRooms.isNotEmpty) 'Dressing rooms: ${b.dressingRooms}',
      if (b.note.isNotEmpty) 'Note: ${b.note}',
      if (clash) 'Clashes with another booking',
      if (board.doubledIds(dayOf(b.start)).contains(b.bookingId))
        'Another training at the same time; this pitch can\'t be shared',
      if (board.sharedIds(dayOf(b.start)).contains(b.bookingId))
        'Shared with another group',
    ];
    return TextSpan(children: [
      TextSpan(
          text: c.titleOf(b),
          style: PT.inter(13.5, weight: FontWeight.w700, color: Colors.white)),
      for (final l in lines)
        TextSpan(
            text: '\n$l',
            style: PT.inter(12.5,
                color: l.startsWith('Clashes')
                    ? const Color(0xFFFF9A9E)
                    : const Color(0xFFE3E6EB))),
    ]);
  }

  final Map<String, GlobalKey> _keys = {};

  double _columnLocal(Offset global, String key) {
    final box = _keys[key]?.currentContext?.findRenderObject();
    if (box is! RenderBox) return 0;
    // The drag feedback's top-left is the drop point; aim a little lower.
    return box.globalToLocal(global).dy + 8;
  }

  Future<void> _reopen(Closure cl, Pitch p) async {
    final g = c.closureGroupOf(p.pitchId);
    final same = g == null ? const <Closure>[] : c.groupClosuresLike(cl, g);
    // 0 keep, 1 this pitch, 2 the whole group.
    final pick = await showPitchSheet<int>(
        context,
        Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Reopen ${p.name}?', style: PT.tight(20)),
                const SizedBox(height: 6),
                Text(
                    'Closed ${cl.from.day}/${cl.from.month}'
                    '${cl.to != cl.from ? ' to ${cl.to.day}/${cl.to.month}' : ''}'
                    '${cl.reason.isEmpty ? '' : ' (${cl.reason})'}.',
                    style: PT.inter(15, color: PT.muted)),
                const SizedBox(height: 16),
                Row(children: [
                  Expanded(
                      child: PitchButton('Keep closed',
                          onTap: () => Navigator.pop(context, 0))),
                  const SizedBox(width: 8),
                  Expanded(
                      child: PitchButton(
                          same.length > 1 ? 'Just ${p.name}' : 'Reopen',
                          accent: same.length > 1 ? null : c.club.accent,
                          onTap: () => Navigator.pop(context, 1))),
                ]),
                if (same.length > 1) ...[
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    child: PitchButton(
                        'Reopen all of ${g!.name} (${same.length})',
                        accent: c.club.accent,
                        onTap: () => Navigator.pop(context, 2)),
                  ),
                ],
              ]),
        ));
    if (pick == 1) await _quick(c.reopen(cl), '${p.name} is open again.');
    if (pick == 2) {
      await _quick(c.reopenAll(same), '${g!.name} is open again.');
    }
  }

  Widget _blockText(String title, String sub, {bool faint = false}) =>
      LayoutBuilder(builder: (ctx, box) {
        final tall = box.maxHeight > 34;
        return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Flexible(
                child: Text(title,
                    maxLines: tall ? 2 : 1,
                    overflow: TextOverflow.ellipsis,
                    style: PT.inter(12.5,
                        weight: FontWeight.w600,
                        height: 1.2,
                        color: faint ? PT.muted : PT.text)),
              ),
              if (tall)
                Text(sub,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: PT.inter(11, color: PT.muted)),
            ]);
      });

  Widget _legend(PitchBoard board) {
    final n = board.clashesOn(c.day).length;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
      decoration:
          BoxDecoration(border: Border(top: BorderSide(color: PT.line))),
      child: Row(children: [
        for (final (label, code) in const [
          ('Boys', PitchCode.football),
          ('Girls', PitchCode.ladies),
          ('Other', PitchCode.other),
        ]) ...[
          Container(
              width: 8,
              height: 8,
              decoration: BoxDecoration(
                  color: codeColour(code), shape: BoxShape.circle)),
          const SizedBox(width: 5),
          Text(label, style: PT.inter(12, color: PT.muted)),
          const SizedBox(width: 14),
        ],
        Expanded(
          child: Text(
              'Solid = match · light = training · outline = event to confirm',
              textAlign: TextAlign.right,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: PT.inter(12, color: PT.muted)),
        ),
        if (n > 0) ...[
          const SizedBox(width: 14),
          Text('● $n clash${n == 1 ? '' : 'es'}',
              style: PT.inter(12, weight: FontWeight.w600, color: PT.redText)),
        ],
      ]),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip(
      {required this.label,
      required this.on,
      required this.accent,
      required this.onTap});
  final String label;
  final bool on;
  final Color accent;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
              color: on ? accent.withValues(alpha: 0.16) : Colors.transparent,
              border: Border.all(color: on ? accent : PT.line),
              borderRadius: BorderRadius.circular(18)),
          child: Text(label,
              style: PT.inter(12.5,
                  weight: FontWeight.w600, color: on ? accent : PT.text)),
        ),
      );
}

// ------------------------------------------------------------------ inbox

class PitchInbox extends StatelessWidget {
  const PitchInbox(
      {super.key,
      required this.c,
      required this.open,
      this.focus,
      required this.onFocus,
      required this.onDay,
      this.days});
  final PitchController c;

  /// Grass view: only this week's items on these weekdays (1 = Monday),
  /// e.g. {6, 7} for the weekend.
  final Set<int>? days;
  bool get weekend => days != null && days!.every((d) => d >= 6);
  final Future<void> Function(Widget) open;
  final int? focus;
  final ValueChanged<int?> onFocus;
  final ValueChanged<DateTime> onDay;

  @override
  Widget build(BuildContext context) {
    final board = c.board!;
    final items = board
        .inbox(clubName: c.club.name, season: c.season)
        .where((i) => !dayOf(i.start).isBefore(c.today))
        .where((i) =>
            days == null ||
            (days!.contains(i.start.weekday) && mondayOf(i.start) == c.monday))
        .toList();
    bool now(PlaceItem i) => days != null || board.sameDay(i.start, c.day);
    final today = items.where(now).toList();
    final later = items.where((i) => !now(i)).toList();
    final groups = [...board.groups]
      ..sort((a, b) => (a.short ? 0 : 1).compareTo(b.short ? 0 : 1));
    final accent = c.club.accent;

    Widget head(String t, int n) => Padding(
          padding: const EdgeInsets.fromLTRB(2, 10, 2, 6),
          child: Row(children: [
            Expanded(
              child: Text(t.toUpperCase(),
                  overflow: TextOverflow.ellipsis,
                  style: PT.inter(12,
                      weight: FontWeight.w700,
                      color: accent,
                      letterSpacing: 0.6)),
            ),
            Text('$n', style: PT.inter(12, color: PT.muted)),
          ]),
        );

    return ListView(
        // Its own scroll, apart from the page and the pitches, so a fixture
        // at the top can be dragged to a pitch far down (Ken 2026-11-30).
        primary: false,
        padding: EdgeInsets.zero,
        children: [
          head(
              days == null
                  ? 'Needs a pitch'
                  : weekend
                      ? 'Weekend · needs a pitch'
                      : 'Weekdays · needs a pitch',
              items.length),
          if (items.isEmpty)
            Text(
                days == null
                    ? 'Nothing waiting this week.'
                    : weekend
                        ? 'Nothing waiting this weekend.'
                        : 'Nothing waiting on weekdays this week.',
                style: PT.inter(13.5, color: PT.muted)),
          // Not on CoachSmart: a friendly or a session asked for by phone
          // (Ken, 2026-12-03).
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: PitchButton('+ Add a friendly or request',
                compact: true, onTap: () => open(FriendlySheet(c: c))),
          ),
          for (final i in [...today, ...later])
            _drag(DragItem(i), _ItemCard(c: c, item: i, dim: !now(i)),
                () => open(PlaceSheet(c: c, item: i))),
          head('Groups · training this week', groups.length),
          if (groups.isEmpty)
            Text('No groups yet. Add them in Groups.',
                style: PT.inter(13.5, color: PT.muted)),
          for (final g in groups) ...[
            _drag(
                DragGroup(g),
                _GroupCard(g: g, on: focus == g.groupId, accent: accent),
                () => onFocus(focus == g.groupId ? null : g.groupId)),
            if (focus == g.groupId) _sessions(board, g),
          ],
          const SizedBox(height: 8),
          Text(
              'Tap a group to show its sessions. Drag a card or a group onto a pitch.',
              style: PT.inter(12.5, color: PT.muted)),
          const SizedBox(height: 16),
        ]);
  }

  /// The focused group's sessions this week; tap one to open its day.
  Widget _sessions(PitchBoard board, PitchGroup g) {
    final list = [
      for (final b in board.bookings)
        if (b.groupId == g.groupId && b.confirmed) b
    ]..sort((a, b) => a.start.compareTo(b.start));
    final accent = c.club.accent;
    return Container(
      margin: const EdgeInsets.fromLTRB(8, 0, 0, 10),
      padding: const EdgeInsets.fromLTRB(10, 4, 6, 4),
      decoration: BoxDecoration(
          border: Border(left: BorderSide(color: accent, width: 2))),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (list.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Text('No sessions booked this week.',
                style: PT.inter(12.5, color: PT.muted)),
          ),
        for (final b in list)
          InkWell(
            onTap: () => onDay(dayOf(b.start)),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(children: [
                SizedBox(
                  width: 58,
                  child: Text(
                      '${kWeekdays[b.start.weekday - 1]} ${b.start.day}',
                      style: PT.inter(12.5,
                          weight: FontWeight.w600,
                          color: board.sameDay(b.start, c.day)
                              ? accent
                              : PT.text)),
                ),
                Expanded(
                  child: Text(
                      '${timeOf(b.start)} · ${board.pitch(b.pitchId)?.name ?? ''}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: PT.inter(12.5, color: PT.muted)),
                ),
              ]),
            ),
          ),
        InkWell(
          onTap: () => open(BookingSheet(
              c: c,
              group: g,
              pitch: board.pitches.isEmpty ? null : board.pitches.first,
              at: atMinutes(c.day, 18 * 60))),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 5),
            child: Text('+ Add a session',
                style: PT.inter(12.5, weight: FontWeight.w600, color: accent)),
          ),
        ),
      ]),
    );
  }

  Widget _drag(PitchDrag data, Widget card, VoidCallback onTap) => Padding(
        padding: const EdgeInsets.only(bottom: 7),
        child: Draggable<PitchDrag>(
          data: data,
          feedback: Material(
              color: Colors.transparent,
              child: SizedBox(
                  width: 240, child: Opacity(opacity: 0.9, child: card))),
          childWhenDragging: Opacity(opacity: 0.35, child: card),
          child: GestureDetector(onTap: onTap, child: card),
        ),
      );
}

class _ItemCard extends StatelessWidget {
  const _ItemCard({required this.c, required this.item, this.dim = false});
  final PitchController c;
  final PlaceItem item;
  final bool dim;
  @override
  Widget build(BuildContext context) {
    final col = codeColour(item.codeKey);
    return Opacity(
      opacity: dim ? 0.75 : 1,
      child: Container(
        padding: const EdgeInsets.fromLTRB(11, 9, 10, 9),
        decoration: BoxDecoration(
            color: PT.card,
            border: Border(left: BorderSide(color: col, width: 4)),
            borderRadius: BorderRadius.circular(12)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(item.title,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: PT.inter(14, weight: FontWeight.w600)),
          const SizedBox(height: 2),
          Text(
              '${kWeekdays[item.start.weekday - 1]} ${item.start.day} · ${timeOf(item.start)}'
              '${item.subtitle.isEmpty ? '' : ' · ${item.subtitle}'}',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: PT.inter(12, color: PT.muted)),
          const SizedBox(height: 6),
          Row(children: [
            PitchTag(item.fixture != null
                ? 'Fixture'
                : item.request != null
                    ? 'Request'
                    : item.kind == 'match'
                        ? 'Match'
                        : 'Event'),
            if (item.fixture != null) ...[
              const SizedBox(width: 6),
              PitchTag('Official', colour: Color(0xFF1F6FD1)),
            ],
          ]),
        ]),
      ),
    );
  }
}

class _GroupCard extends StatelessWidget {
  const _GroupCard({required this.g, this.on = false, this.accent});
  final PitchGroup g;
  final bool on;
  final Color? accent;
  @override
  Widget build(BuildContext context) {
    final col = codeColour(g.codeKey);
    return Container(
      padding: const EdgeInsets.fromLTRB(11, 8, 10, 8),
      decoration: BoxDecoration(
          color: on ? (accent ?? col).withValues(alpha: 0.08) : PT.card,
          border: Border(left: BorderSide(color: col, width: 4)),
          borderRadius: BorderRadius.circular(12)),
      foregroundDecoration: on
          ? BoxDecoration(
              border: Border.all(color: accent ?? col, width: 1.5),
              borderRadius: BorderRadius.circular(12))
          : null,
      child: Row(children: [
        Expanded(
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(g.label, style: PT.inter(14, weight: FontWeight.w600)),
            Text(g.teamId == null ? 'Not on CoachSmart' : g.teamName,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: PT.inter(11.5, color: PT.muted)),
          ]),
        ),
        if (g.sessions > 0)
          PitchTag('${g.booked}/${g.sessions}',
              colour: g.short ? PT.amberText : PT.green)
        else if (g.booked > 0)
          PitchTag('${g.booked}', colour: PT.green),
      ]),
    );
  }
}

/// Light grey diagonal stripes for time the club does not hold.
class PitchHatch extends CustomPainter {
  const PitchHatch();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
        Offset.zero & size,
        Paint()
          ..color =
              PT.dark ? const Color(0xFF1A1E24) : const Color(0xFFF1F2F4));
    final line = Paint()
      ..color = PT.dark ? const Color(0xFF2A2F39) : const Color(0xFFE2E4E8)
      ..strokeWidth = 1;
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    for (var x = -size.height; x < size.width; x += 9) {
      canvas.drawLine(Offset(x, size.height), Offset(x + size.height, 0), line);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant PitchHatch oldDelegate) => false;
}

/// The red tab on the edge of the fixtures and groups panel: tap to slide
/// the panel out or in (Ken 2026-11-23). Used by the Day board and Grass.
class PitchPanelHandle extends StatelessWidget {
  const PitchPanelHandle(
      {super.key,
      required this.open,
      required this.waiting,
      required this.accent,
      required this.onTap});
  final bool open;
  final int waiting;
  final Color accent;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: open ? PT.card : accent,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Container(
          width: 40,
          padding: const EdgeInsets.symmetric(vertical: 14),
          decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: open ? PT.line : accent)),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(open ? Icons.chevron_left : Icons.chevron_right,
                color: open ? PT.text : Colors.white),
            if (waiting > 0) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                    color: open ? accent : Colors.white,
                    borderRadius: BorderRadius.circular(10)),
                child: Text('$waiting',
                    style: PT.inter(12,
                        weight: FontWeight.w700,
                        color: open ? Colors.white : accent)),
              ),
            ],
            const SizedBox(height: 10),
            RotatedBox(
              quarterTurns: 3,
              child: Text(open ? 'Hide' : 'Needs a pitch · Groups',
                  style: PT.inter(13.5,
                      weight: FontWeight.w700,
                      color: open ? PT.text : Colors.white)),
            ),
          ]),
        ),
      ),
    );
  }
}
