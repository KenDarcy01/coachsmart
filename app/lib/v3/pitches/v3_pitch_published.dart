// v3 Pitch planner, the members' view (Ken, 2026-11-17): the week as the
// officer last published it, read-only. "Your teams this week" lists the
// member's own sessions and matches; below, a tab per pitch shows its week
// (a grid on a laptop, a day-by-day list on a phone). Their team is outlined.
// Laptop: full window width, no cap (ClubSmart rule, Ken 2026-12-18).
import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'v3_pitch_theme.dart';
import 'v3_pitch_api.dart';
import 'v3_pitch_board.dart' show codeColour;
import 'v3_pitch_models.dart';

class PublishedBooking {
  const PublishedBooking(
      {required this.pitchId,
      required this.start,
      required this.end,
      required this.name,
      this.part = PitchPart.full,
      this.kind = 'training',
      this.code = '',
      this.opposition = '',
      this.referee = '',
      this.rooms = '',
      this.teamId});

  factory PublishedBooking.fromJson(Map j) => PublishedBooking(
      pitchId: int.tryParse('${j['pitch_id']}') ?? 0,
      start: parseLocal(j['starts_at']),
      end: parseLocal(j['ends_at']),
      name: '${j['name'] ?? ''}',
      part: int.tryParse('${j['part']}') ?? PitchPart.full,
      kind: '${j['kind'] ?? 'training'}',
      code: '${j['code'] ?? ''}',
      opposition: '${j['opposition'] ?? ''}',
      referee: '${j['referee'] ?? ''}',
      rooms: '${j['dressing_rooms'] ?? ''}',
      teamId: int.tryParse('${j['team_id']}'));

  final int pitchId;
  final DateTime start;
  final DateTime end;
  final String name;
  final int part;
  final String kind;
  final String code;
  final String opposition;
  final String referee;
  final String rooms;
  final int? teamId;

  String get title =>
      kind == 'match' && opposition.isNotEmpty ? '$name v $opposition' : name;
}

class PublishedWeek {
  PublishedWeek.fromJson(Map j)
      : publishedAt = j['published_at'] == null
            ? null
            : DateTime.tryParse('${j['published_at']}')?.toLocal(),
        pitches = {
          if (j['pitches'] is List)
            for (final p in (j['pitches'] as List).whereType<Map>())
              int.tryParse('${p['pitch_id']}') ?? 0: (
                '${p['name'] ?? ''}',
                '${p['venue'] ?? ''}',
                int.tryParse('${p['split']}') ?? 1
              )
        },
        surfaces = {
          if (j['pitches'] is List)
            for (final p in (j['pitches'] as List).whereType<Map>())
              int.tryParse('${p['pitch_id']}') ?? 0: '${p['surface'] ?? ''}'
        },
        bookings = [
          if (j['bookings'] is List)
            for (final b in (j['bookings'] as List).whereType<Map>())
              PublishedBooking.fromJson(b)
        ],
        myTeams = {
          if (j['my_teams'] is List)
            for (final x in j['my_teams'] as List) int.tryParse('$x') ?? 0
        },
        hours = [
          if (j['hours'] is List)
            for (final h in (j['hours'] as List).whereType<Map>())
              (int.tryParse('${h['pitch_id']}') ?? 0, PitchSlot.fromJson(h))
        ],
        blocks = [
          if (j['blocks'] is List)
            for (final b in (j['blocks'] as List).whereType<Map>())
              (int.tryParse('${b['pitch_id']}') ?? 0, PitchBlock.fromJson(b))
        ],
        closures = [
          if (j['closures'] is List)
            for (final c in (j['closures'] as List).whereType<Map>())
              Closure.fromJson({...c, 'closure_id': 0})
        ];

  final DateTime? publishedAt;
  final Map<int, (String, String, int)> pitches;

  /// 'grass' or 'astro' per pitch, for the board's location filters.
  final Map<int, String> surfaces;
  final List<PublishedBooking> bookings;
  final List<Closure> closures;

  /// The signed-in member's teams (own or a linked child's).
  final Set<int> myTeams;
  final List<(int, PitchSlot)> hours;
  final List<(int, PitchBlock)> blocks;

  bool mine(PublishedBooking b) =>
      b.teamId != null && myTeams.contains(b.teamId);

  /// Other bookings on the same pitch at the same time (Ken, 2026-12-18:
  /// trainings can share a pitch; the members' view says so).
  List<PublishedBooking> overlapping(PublishedBooking b) => [
        for (final o in bookings)
          if (!identical(o, b) &&
              o.pitchId == b.pitchId &&
              o.start.isBefore(b.end) &&
              b.start.isBefore(o.end))
            o
      ];

  /// Teams training alongside [b] (only training shares; a match never does).
  List<PublishedBooking> sharingWith(PublishedBooking b) => b.kind == 'match'
      ? const []
      : [
          for (final o in overlapping(b))
            if (o.kind != 'match') o
        ];

  List<PitchSlot> slotsOn(int pitchId, int weekday) => [
        for (final (id, s) in hours)
          if (id == pitchId && s.weekday == weekday) s
      ]..sort((a, b) => a.opens.compareTo(b.opens));

  /// Unavailable: set by the admin, plus any time outside the slots.
  List<PitchBlock> unavailableOn(int pitchId, int weekday) {
    final own = [
      for (final (id, b) in blocks)
        if (id == pitchId && b.slot.weekday == weekday) b
    ];
    final slots = slotsOn(pitchId, weekday);
    if (!hours.any((h) => h.$1 == pitchId)) return own;
    return [...own, ...noSlotGaps(slots, own, weekday)];
  }
}

class PitchPublishedView extends StatefulWidget {
  const PitchPublishedView(
      {super.key,
      required this.club,
      this.api = const PitchApi(),
      this.today,
      this.padding});
  final PitchClub club;
  final PitchApi api;
  final DateTime? today;
  final EdgeInsets? padding;
  @override
  State<PitchPublishedView> createState() => _PitchPublishedViewState();
}

class _PitchPublishedViewState extends State<PitchPublishedView> {
  late DateTime _monday = mondayOf(widget.today ?? DateTime.now());
  PublishedWeek? _week;
  String? _error;
  int? _pitchId;

  /// A team picked in the pill row (by group name), or null for all.
  String? _team;

  /// "My teams" pill (Ken 2026-12-18): the member's own teams stand out and
  /// get their own list. Opens on All teams (Ken 2026-12-18 15:29).
  bool _myTeams = false;

  /// Laptop, like the day board (Ken 2026-12-18): Week = one pitch over
  /// seven days, Day = every pitch for one day, with the board's location
  /// filters and date mover. Read-only.
  bool _weekMode = true;

  /// Grass (Ken 2026-12-18): every grass pitch on Saturday and Sunday, like
  /// the officers' Grass tab. Arrows step a week.
  bool _grassMode = false;
  late DateTime _day = dayOf(widget.today ?? DateTime.now());
  String _venue = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _week = null;
      _error = null;
    });
    try {
      final r = await widget.api.publishedWeek(widget.club.clubId, _monday);
      if (!mounted) return;
      setState(() => _week = PublishedWeek.fromJson(r));
    } catch (e) {
      if (mounted) setState(() => _error = pitchErrorText(e));
    }
  }

  void _shift(int weeks) {
    _monday = _monday.add(Duration(days: 7 * weeks));
    _day = _day.add(Duration(days: 7 * weeks));
    _load();
  }

  /// Day or week arrows, Today and Pick a date: a day in Day view, a week
  /// in Week view, loading the week when it changes.
  void _setDay(DateTime d) {
    _day = dayOf(d);
    final m = mondayOf(_day);
    if (m != _monday) {
      _monday = m;
      _load();
    } else {
      setState(() {});
    }
  }

  void _step(int dir) => _setDay(
      _day.add(Duration(days: _weekMode || _grassMode ? 7 * dir : dir)));

  bool _mineOn(PublishedWeek w) => _myTeams && w.myTeams.isNotEmpty;

  @override
  Widget build(BuildContext context) {
    final w = _week;
    return LayoutBuilder(builder: (context, box) {
      final wide = box.maxWidth >= 760;
      final children = <Widget>[
        wide ? _wideHead(w) : _phoneHead(w),
        const SizedBox(height: 8)
      ];
      if (_error != null) {
        children.add(Text(_error!, style: PT.inter(15, color: PT.muted)));
      } else if (w == null) {
        children.add(Center(
            child: Padding(
                padding: EdgeInsets.all(30),
                child: CircularProgressIndicator(color: PT.muted))));
      } else if (w.publishedAt == null) {
        children.add(Padding(
          padding: const EdgeInsets.symmetric(vertical: 30),
          child: Text('This week\'s pitches aren\'t published yet.',
              textAlign: TextAlign.center,
              style: PT.inter(15, color: PT.muted)),
        ));
      } else {
        final names = {for (final b in w.bookings) b.name}.toList()
          ..sort((a, b) {
            final x = ageOf(a) ?? 99, y = ageOf(b) ?? 99;
            return x != y ? x.compareTo(y) : a.compareTo(b);
          });
        // Pills are only the teams on this week's published plan (Ken
        // 2026-12-18); a team picked in another week falls back to All.
        if (_team != null && !names.contains(_team)) _team = null;
        if (names.isNotEmpty) {
          children.add(_teamPills(w, names));
          children.add(const SizedBox(height: 10));
        }
        if (_team != null) {
          children.add(_mineCard(
              w,
              [
                for (final b in w.bookings)
                  if (b.name == _team) b
              ]..sort((a, b) => a.start.compareTo(b.start)),
              heading: '${_team!} this week'));
        } else if (_mineOn(w)) {
          children.add(_mineCard(
              w,
              [
                for (final b in w.bookings)
                  if (w.mine(b)) b
              ]..sort((a, b) => a.start.compareTo(b.start))));
        }
        final ids = w.pitches.keys.toList();
        if (ids.isNotEmpty) {
          final pid = ids.contains(_pitchId) ? _pitchId! : ids.first;
          children.add(const SizedBox(height: 12));
          if (wide) {
            children.add(_board(w, ids, pid));
          } else {
            children.add(_tabs(w, ids, pid));
            children.add(const SizedBox(height: 10));
            children.add(_dayList(w, pid));
          }
        }
      }
      return Center(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: wide ? double.infinity : 720),
          child: ListView(
              padding:
                  widget.padding ?? const EdgeInsets.fromLTRB(16, 8, 16, 24),
              children: children),
        ),
      );
    });
  }

  String _weekLabel() {
    final sunday = _monday.add(const Duration(days: 6));
    return 'Week of ${_monday.day} ${kMonths[_monday.month - 1].substring(0, 3)}'
        ' – ${sunday.day} ${kMonths[sunday.month - 1].substring(0, 3)}';
  }

  String _weekendLabel() {
    final sat = _monday.add(const Duration(days: 5));
    final sun = _monday.add(const Duration(days: 6));
    return 'Grass, weekend of ${sat.day}'
        '${sat.month == sun.month ? '' : ' ${kMonths[sat.month - 1].substring(0, 3)}'}'
        '–${sun.day} ${kMonths[sun.month - 1].substring(0, 3)}';
  }

  Widget? _publishedLine(PublishedWeek? w) => w?.publishedAt == null
      ? null
      : Text(
          'Published ${w!.publishedAt!.day}/${w.publishedAt!.month} at ${timeOf(w.publishedAt!)}',
          style: PT.inter(12.5, color: PT.muted));

  Widget _phoneHead(PublishedWeek? w) => Row(children: [
        IconButton(
            onPressed: () => _shift(-1),
            icon: Icon(Icons.chevron_left, color: PT.muted)),
        Expanded(
          child: Column(children: [
            Text(_weekLabel(), style: PT.tight(18)),
            if (_publishedLine(w) != null) _publishedLine(w)!,
          ]),
        ),
        IconButton(
            onPressed: () => _shift(1),
            icon: Icon(Icons.chevron_right, color: PT.muted)),
      ]);

  /// Laptop header, as on the day board: the day (or week), then ‹ Today ›
  /// and Pick a date. Nothing to change here: the view is read-only.
  Widget _wideHead(PublishedWeek? w) {
    Widget btn(String label, VoidCallback onTap) => OutlinedButton(
          onPressed: onTap,
          style: OutlinedButton.styleFrom(
              foregroundColor: PT.text,
              side: BorderSide(color: PT.line),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12))),
          child: Text(label, style: PT.inter(14, weight: FontWeight.w600)),
        );
    return Row(children: [
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(
              _grassMode
                  ? _weekendLabel()
                  : _weekMode
                      ? _weekLabel()
                      : longDay(_day),
              style: PT.tight(26)),
          if (_publishedLine(w) != null) _publishedLine(w)!,
        ]),
      ),
      btn('‹', () => _step(-1)),
      const SizedBox(width: 6),
      btn('Today', () => _setDay(widget.today ?? DateTime.now())),
      const SizedBox(width: 6),
      btn('›', () => _step(1)),
      const SizedBox(width: 6),
      btn('Pick a date', () async {
        final d = await showDatePicker(
            context: context,
            initialDate: _day,
            firstDate: DateTime(_day.year - 1),
            lastDate: DateTime(_day.year + 2));
        if (d != null) _setDay(d);
      }),
    ]);
  }

  /// The board card: Week | Day, then pitch chips (Week) or the location
  /// filters (Day), as on the officers' day board.
  Widget _board(PublishedWeek w, List<int> ids, int pid) {
    final accent = widget.club.accent;
    Widget chip(String label, bool on, VoidCallback tap) => Padding(
          padding: const EdgeInsets.only(right: 6),
          child: GestureDetector(
            onTap: tap,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                  color:
                      on ? accent.withValues(alpha: 0.16) : Colors.transparent,
                  border: Border.all(color: on ? accent : PT.line),
                  borderRadius: BorderRadius.circular(18)),
              child: Text(label,
                  style: PT.inter(12.5,
                      weight: FontWeight.w600, color: on ? accent : PT.text)),
            ),
          ),
        );
    Widget divider() => Container(
        width: 1,
        height: 22,
        margin: const EdgeInsets.only(right: 8, left: 2),
        color: PT.line);
    final venues = <String>[];
    for (final id in ids) {
      final v = w.pitches[id]!.$2;
      if (v.isNotEmpty && !venues.contains(v)) venues.add(v);
    }
    bool grass(int id) => w.surfaces[id] == 'grass';
    final filters = <(String, String)>[
      ('', 'All locations'),
      if (ids.any((id) => !grass(id))) ('@astro', 'Astros'),
      if (ids.any(grass)) ('@grass', 'Grass pitches'),
      if (venues.length > 1)
        for (final v in venues) (v, v),
    ];
    final shown = [
      for (final id in ids)
        if (_venue.isEmpty ||
            w.pitches[id]!.$2 == _venue ||
            (_venue == '@astro' && !grass(id)) ||
            (_venue == '@grass' && grass(id)))
          id
    ];
    final bar = Padding(
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
      child: Row(children: [
        chip(
            'Week',
            _weekMode && !_grassMode,
            () => setState(() {
                  _weekMode = true;
                  _grassMode = false;
                })),
        chip(
            'Day',
            !_weekMode && !_grassMode,
            () => setState(() {
                  _weekMode = false;
                  _grassMode = false;
                })),
        if (ids.any(grass))
          chip('Grass', _grassMode, () => setState(() => _grassMode = true)),
        Container(
            width: 1,
            height: 22,
            margin: const EdgeInsets.symmetric(horizontal: 6),
            color: PT.line),
        Expanded(
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(children: [
              if (_grassMode)
                const SizedBox.shrink()
              else if (_weekMode)
                for (final id in ids)
                  chip(w.pitches[id]!.$1, id == pid,
                      () => setState(() => _pitchId = id))
              else
                for (final (i, (v, label)) in filters.indexed) ...[
                  if (i > 0 &&
                      !v.startsWith('@') &&
                      (filters[i - 1].$1.startsWith('@') ||
                          filters[i - 1].$1.isEmpty))
                    divider(),
                  chip(label, _venue == v, () => setState(() => _venue = v)),
                ]
            ]),
          ),
        ),
      ]),
    );
    final cols = _weekMode
        ? [
            for (var i = 0; i < 7; i++)
              (
                pid,
                _monday.add(Duration(days: i)),
                () {
                  final d = _monday.add(Duration(days: i));
                  return '${kWeekdays[d.weekday - 1]} ${d.day}';
                }()
              )
          ]
        : [for (final id in shown) (id, _day, w.pitches[id]!.$1)];
    if (_grassMode) {
      final grassIds = [
        for (final id in ids)
          if (grass(id)) id
      ];
      return _panel(Column(children: [
        bar,
        Divider(height: 1, thickness: 1, color: PT.line),
        _grassTable(w, grassIds),
      ]));
    }
    return _panel(Column(children: [
      bar,
      Divider(height: 1, thickness: 1, color: PT.line),
      cols.isEmpty
          ? Padding(
              padding: const EdgeInsets.all(30),
              child: Text('No pitches here.',
                  style: PT.inter(15, color: PT.muted)))
          : _grid(w, cols),
    ]));
  }

  /// Grass, like the officers' Grass tab (Ken 2026-12-18): a row per grass
  /// pitch, Saturday and Sunday side by side, each held slot showing its
  /// team or "Free". Read-only.
  Widget _grassTable(PublishedWeek w, List<int> grassIds) {
    final days = [
      _monday.add(const Duration(days: 5)),
      _monday.add(const Duration(days: 6))
    ];
    String dm(DateTime d) => '${d.day} ${kMonths[d.month - 1].substring(0, 3)}';
    final focus = _team != null || _mineOn(w);

    // (minute, row) per line on one pitch's day: bookings, then free slots.
    List<(int, Widget)> lines(int pid, DateTime day) {
      final books = _on(w, pid, day);
      return [
        for (final b in books)
          (
            minutesOf(b.start),
            () {
              final col = codeColour(codeOf(b.code, name: b.name));
              final mine = _team != null ? b.name == _team : w.mine(b);
              final row = Container(
                margin: const EdgeInsets.only(bottom: 4),
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                decoration: BoxDecoration(
                    color: col.withValues(
                        alpha:
                            b.kind == 'match' || (focus && mine) ? 0.28 : 0.13),
                    border: Border(left: BorderSide(color: col, width: 3)),
                    borderRadius: BorderRadius.circular(8)),
                child: Row(children: [
                  SizedBox(
                      width: 96,
                      child: Text('${timeOf(b.start)}–${timeOf(b.end)}',
                          style: PT.inter(13, color: PT.muted))),
                  Expanded(
                      child: Text(b.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: PT.inter(13.5,
                              weight: focus && mine
                                  ? FontWeight.w700
                                  : FontWeight.w500))),
                  if (w.sharingWith(b).isNotEmpty) sharedTag(),
                ]),
              );
              return focus && !mine ? Opacity(opacity: 0.35, child: row) : row;
            }()
          ),
        for (final sl in w.slotsOn(pid, day.weekday))
          if (!books.any((b) =>
              minutesOf(b.start) < sl.closes && sl.opens < minutesOf(b.end)))
            (
              sl.opens,
              Container(
                margin: const EdgeInsets.only(bottom: 4),
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                decoration: BoxDecoration(
                    color: PT.slot,
                    border: Border.all(color: PT.slotLine),
                    borderRadius: BorderRadius.circular(6)),
                child: Row(children: [
                  SizedBox(
                      width: 96,
                      child:
                          Text(sl.label, style: PT.inter(13, color: PT.muted))),
                  Text('Free', style: PT.inter(13.5, color: PT.faint)),
                ]),
              )
            ),
      ]..sort((a, b) => a.$1.compareTo(b.$1));
    }

    int freeOn(DateTime day) => grassIds.fold(
        0,
        (n, pid) => _closed(w, pid, day) != null
            ? n
            : n +
                w
                    .slotsOn(pid, day.weekday)
                    .where((sl) => !_on(w, pid, day).any((b) =>
                        minutesOf(b.start) < sl.closes &&
                        sl.opens < minutesOf(b.end)))
                    .length);

    Widget cell(int pid, DateTime day) {
      final closed = _closed(w, pid, day);
      if (closed != null) {
        return Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
          decoration: BoxDecoration(
              color: PT.redTint, borderRadius: BorderRadius.circular(8)),
          child: Text(
              'Closed${closed.reason.isEmpty ? '' : ' · ${closed.reason}'}',
              style:
                  PT.inter(13.5, weight: FontWeight.w600, color: PT.redText)),
        );
      }
      final ls = lines(pid, day);
      if (ls.isEmpty) {
        return ClipRRect(
          borderRadius: BorderRadius.circular(6),
          child: CustomPaint(
            painter: const _Hatch(),
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
              child:
                  Text('Unavailable', style: PT.inter(12.5, color: PT.faint)),
            ),
          ),
        );
      }
      return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [for (final l in ls) l.$2]);
    }

    Widget head(String label) => Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
          child: Text(label,
              style: PT.inter(13, weight: FontWeight.w700, color: PT.muted)),
        );
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
        child: Wrap(spacing: 8, runSpacing: 6, children: [
          for (final d in days)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                  color: freeOn(d) > 0 ? PT.greenTint : PT.card2,
                  borderRadius: BorderRadius.circular(20)),
              child: Text('${kDayNames[d.weekday - 1]}: ${freeOn(d)} free',
                  style: PT.inter(13,
                      weight: FontWeight.w600,
                      color: freeOn(d) > 0 ? PT.green : PT.muted)),
            ),
        ]),
      ),
      Table(
        columnWidths: const {
          0: FixedColumnWidth(170),
          1: FlexColumnWidth(),
          2: FlexColumnWidth(),
        },
        border: TableBorder(
            top: BorderSide(color: PT.line),
            horizontalInside: BorderSide(color: PT.line),
            verticalInside: BorderSide(color: PT.line)),
        children: [
          TableRow(decoration: BoxDecoration(color: PT.card2), children: [
            head('PITCH'),
            for (final d in days)
              head('${kDayNames[d.weekday - 1].toUpperCase()} '
                  '${dm(d).toUpperCase()}'),
          ]),
          for (final pid in grassIds)
            TableRow(children: [
              Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(w.pitches[pid]!.$1,
                          style: PT.inter(15, weight: FontWeight.w700)),
                      Text(w.pitches[pid]!.$2,
                          style: PT.inter(12, color: PT.muted)),
                    ]),
              ),
              for (final d in days)
                Padding(padding: const EdgeInsets.all(8), child: cell(pid, d)),
            ]),
        ],
      ),
    ]);
  }

  Widget _panel(Widget child, {EdgeInsets? padding}) => Container(
        clipBehavior: Clip.antiAlias,
        padding: padding,
        decoration: BoxDecoration(
            color: PT.card,
            border: Border.all(color: PT.line),
            borderRadius: BorderRadius.circular(14)),
        child: child,
      );

  String _place(PublishedWeek w, PublishedBooking b) {
    final p = w.pitches[b.pitchId];
    return [
      if (p != null) p.$1,
      if (p != null && p.$2.isNotEmpty) p.$2,
      if (w.sharingWith(b).isNotEmpty)
        'Shared with ${{for (final o in w.sharingWith(b)) o.name}.join(' & ')}',
      if (b.rooms.isNotEmpty) 'Rooms ${b.rooms}',
    ].join(' · ');
  }

  /// The member's own sessions and matches, one row each.
  /// One scrolling row: All teams, then every team on the week's plan
  /// (Ken, 2026-11-17), signed in or not.
  Widget _teamPills(PublishedWeek w, List<String> names) {
    final accent = widget.club.accent;
    Widget pill(String label, bool on, VoidCallback tap) => Padding(
          padding: const EdgeInsets.only(right: 6),
          child: GestureDetector(
            onTap: tap,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
              decoration: BoxDecoration(
                  color: on ? accent : PT.card,
                  border: Border.all(color: on ? accent : PT.line),
                  borderRadius: BorderRadius.circular(18)),
              child: Text(label,
                  style: PT.inter(13.5,
                      weight: FontWeight.w600,
                      color: on ? onAccent(accent) : PT.text)),
            ),
          ),
        );
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(children: [
        pill(
            'All teams',
            _team == null && !_mineOn(w),
            () => setState(() {
                  _team = null;
                  _myTeams = false;
                })),
        if (w.myTeams.isNotEmpty)
          pill(
              'My teams',
              _team == null && _mineOn(w),
              () => setState(() {
                    _team = null;
                    _myTeams = true;
                  })),
        for (final n in names)
          pill(
              n,
              _team == n,
              () => setState(() {
                    _team = n;
                    _myTeams = false;
                  })),
      ]),
    );
  }

  Widget _mineCard(PublishedWeek w, List<PublishedBooking> mine,
      {String heading = 'Your teams this week'}) {
    final accent = widget.club.accent;
    return _panel(
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
          child: Text(heading.toUpperCase(),
              style: PT.inter(12.5,
                  weight: FontWeight.w700, color: accent, letterSpacing: 0.6)),
        ),
        if (mine.isEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 4, 14, 12),
            child: Text('No pitch slots this week.',
                style: PT.inter(14, color: PT.muted)),
          ),
        for (final (i, b) in mine.indexed) ...[
          if (i > 0) Divider(height: 1, thickness: 1, color: PT.line),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 9, 14, 9),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Container(
                  width: 4,
                  height: 36,
                  margin: const EdgeInsets.only(right: 10),
                  decoration: BoxDecoration(
                      color: codeColour(codeOf(b.code, name: b.name)),
                      borderRadius: BorderRadius.circular(2))),
              SizedBox(
                width: 104,
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${kWeekdays[b.start.weekday - 1]} ${b.start.day}',
                          style: PT.inter(13.5, weight: FontWeight.w700)),
                      Text('${timeOf(b.start)}–${timeOf(b.end)}',
                          style: PT.inter(12.5, color: PT.muted)),
                    ]),
              ),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(children: [
                        Flexible(
                          child: Text(
                              b.kind == 'match'
                                  ? b.title
                                  : '${b.name} training',
                              style: PT.inter(14.5, weight: FontWeight.w600)),
                        ),
                        if (b.kind == 'match') ...[
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 6, vertical: 1),
                            decoration: BoxDecoration(
                                color: PT.redTint,
                                borderRadius: BorderRadius.circular(5)),
                            child: Text('Match',
                                style: PT.inter(11,
                                    weight: FontWeight.w700,
                                    color: PT.redText)),
                          ),
                        ],
                      ]),
                      Text(_place(w, b),
                          style: PT.inter(12.5, color: PT.muted)),
                    ]),
              ),
            ]),
          ),
        ],
      ]),
    );
  }

  Widget _tabs(PublishedWeek w, List<int> ids, int on) {
    final accent = widget.club.accent;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(children: [
        for (final id in ids)
          Padding(
            padding: const EdgeInsets.only(right: 6),
            child: GestureDetector(
              onTap: () => setState(() => _pitchId = id),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                decoration: BoxDecoration(
                    color: id == on ? accent.withValues(alpha: 0.14) : PT.card,
                    border: Border.all(color: id == on ? accent : PT.line),
                    borderRadius: BorderRadius.circular(18)),
                child: Text(w.pitches[id]?.$1 ?? 'Pitch',
                    style: PT.inter(13.5,
                        weight: FontWeight.w600,
                        color: id == on ? accent : PT.text)),
              ),
            ),
          ),
      ]),
    );
  }

  List<PublishedBooking> _on(PublishedWeek w, int pid, DateTime day) => [
        for (final b in w.bookings)
          if (b.pitchId == pid && dayOf(b.start) == day) b
      ]..sort((a, b) => a.start.compareTo(b.start));

  Closure? _closed(PublishedWeek w, int pid, DateTime day) {
    for (final c in w.closures) {
      if (c.pitchId == pid && c.covers(day)) return c;
    }
    return null;
  }

  // The picked team's (or the member's own) slots stand out by fading the
  // rest (Ken, 2026-11-20: the black outline was too heavy). With no team
  // picked and none of their own, every slot looks the same.
  Widget _block(PublishedWeek w, PublishedBooking b,
      {bool compact = false, String extra = ''}) {
    final col = codeColour(codeOf(b.code, name: b.name));
    final focus = _team != null || _mineOn(w);
    final mine = _team != null ? b.name == _team : w.mine(b);
    final shared = w.sharingWith(b).isNotEmpty;
    final name = Text(
        '${b.title}$extra${mine && _team == null ? ' · your team' : ''}',
        maxLines: compact && !shared ? 2 : 1,
        overflow: TextOverflow.ellipsis,
        style: PT.inter(compact ? 12 : 14,
            weight: focus && mine ? FontWeight.w700 : FontWeight.w600));
    final box = Container(
      padding: EdgeInsets.fromLTRB(8, compact ? 3 : 6, 6, compact ? 3 : 6),
      decoration: BoxDecoration(
          color: Color.alphaBlend(
              col.withValues(alpha: focus && mine ? 0.3 : 0.16), PT.card),
          border: Border(left: BorderSide(color: col, width: 4)),
          borderRadius: BorderRadius.circular(6)),
      child: !shared
          ? name
          : compact
              // Short slots: clip rather than overflow.
              ? ClipRect(
                  child: OverflowBox(
                      alignment: Alignment.topLeft,
                      maxHeight: double.infinity,
                      child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            name,
                            Text('Shared',
                                maxLines: 1,
                                style: PT.inter(11,
                                    weight: FontWeight.w700,
                                    color: PT.amberText)),
                          ])))
              : Row(children: [
                  Flexible(child: name),
                  const SizedBox(width: 6),
                  sharedTag(),
                ]),
    );
    return focus && !mine ? Opacity(opacity: 0.35, child: box) : box;
  }

  /// The amber "Shared" chip: two or more teams train on the pitch at once.
  static Widget sharedTag() => Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
        decoration: BoxDecoration(
            color: PT.amberTint, borderRadius: BorderRadius.circular(5)),
        child: Text('Shared',
            style: PT.inter(11, weight: FontWeight.w700, color: PT.amberText)),
      );

  /// Side-by-side lanes for bookings that overlap on one pitch and day:
  /// booking -> (lane, lanes in its cluster).
  Map<PublishedBooking, (int, int)> _lanes(List<PublishedBooking> books) {
    final out = <PublishedBooking, (int, int)>{};
    final sorted = [...books]..sort((a, b) => a.start.compareTo(b.start));
    var cluster = <PublishedBooking>[];
    var laneEnds = <DateTime>[];
    var clusterEnd = DateTime(0);
    void close() {
      for (final b in cluster) {
        out[b] = (out[b]!.$1, laneEnds.length);
      }
      cluster = [];
      laneEnds = [];
    }

    for (final b in sorted) {
      if (cluster.isNotEmpty && !b.start.isBefore(clusterEnd)) close();
      var lane = laneEnds.indexWhere((e) => !e.isAfter(b.start));
      if (lane < 0) {
        lane = laneEnds.length;
        laneEnds.add(b.end);
      } else {
        laneEnds[lane] = b.end;
      }
      out[b] = (lane, 1);
      cluster.add(b);
      if (cluster.length == 1 || b.end.isAfter(clusterEnd)) {
        clusterEnd = b.end;
      }
    }
    if (cluster.isNotEmpty) close();
    return out;
  }

  /// Phone: the chosen pitch day by day, bookings and free slots in order.
  Widget _dayList(PublishedWeek w, int pid) {
    final kids = <Widget>[];
    for (var i = 0; i < 7; i++) {
      final day = _monday.add(Duration(days: i));
      final books = _on(w, pid, day);
      final free = [
        for (final s in w.slotsOn(pid, day.weekday))
          if (!books.any((b) =>
              minutesOf(b.start) < s.closes && s.opens < minutesOf(b.end)))
            s
      ];
      final rows = <(int, Widget)>[
        for (final b in books)
          (
            minutesOf(b.start),
            _timeRow('${timeOf(b.start)}–${timeOf(b.end)}', _block(w, b))
          ),
        for (final s in free)
          (
            s.opens,
            _timeRow(
                s.label, Text('Free', style: PT.inter(14, color: PT.faint)))
          ),
      ]..sort((a, b) => a.$1.compareTo(b.$1));
      final closed = _closed(w, pid, day);
      kids.add(Container(
        width: double.infinity,
        color: PT.card2,
        padding: const EdgeInsets.fromLTRB(14, 7, 14, 7),
        child: Text(longDay(day),
            style: PT.inter(12.5, weight: FontWeight.w700, color: PT.muted)),
      ));
      if (closed != null) {
        kids.add(_timeRow(
            'All day',
            Text('Closed${closed.reason.isEmpty ? '' : ': ${closed.reason}'}',
                style: PT.inter(14, color: PT.redText))));
      } else if (rows.isEmpty) {
        kids.add(_timeRow(
            '', Text('Unavailable', style: PT.inter(14, color: PT.faint))));
      } else {
        kids.addAll(rows.map((r) => r.$2));
      }
    }
    return _panel(Column(children: kids));
  }

  Widget _timeRow(String time, Widget child) => Padding(
        padding: const EdgeInsets.fromLTRB(14, 6, 14, 6),
        child: Row(children: [
          SizedBox(
              width: 96,
              child: Text(time, style: PT.inter(13, color: PT.muted))),
          Expanded(child: child),
        ]),
      );

  /// Laptop grid, like the admin board: a column per (pitch, day), either
  /// one pitch over the week or every pitch on one day.
  Widget _grid(PublishedWeek w, List<(int, DateTime, String)> cols) {
    const px = 0.9; // pixels per minute
    var lo = 8 * 60, hi = 22 * 60;
    for (final (pid, day, _) in cols) {
      for (final b in _on(w, pid, day)) {
        lo = math.min(lo, minutesOf(b.start) ~/ 60 * 60);
        hi = math.max(hi, (minutesOf(b.end) + 59) ~/ 60 * 60);
      }
    }
    final height = (hi - lo) * px;
    double y(int m) => (m - lo) * px;

    Widget column(int pid, DateTime day) {
      final closed = _closed(w, pid, day);
      final books = _on(w, pid, day);
      final lanes = _lanes(books);
      return Stack(children: [
        for (var m = lo; m < hi; m += 60)
          Positioned(
              top: y(m),
              left: 0,
              right: 0,
              child: Container(height: 1, color: PT.line)),
        for (final u in w.unavailableOn(pid, day.weekday))
          if (u.slot.closes > lo && u.slot.opens < hi)
            Positioned(
              top: y(math.max(u.slot.opens, lo)),
              height:
                  (math.min(u.slot.closes, hi) - math.max(u.slot.opens, lo)) *
                      px,
              left: 0,
              right: 0,
              child: const CustomPaint(painter: _Hatch()),
            ),
        for (final s in w.slotsOn(pid, day.weekday))
          if (!books.any((b) =>
              minutesOf(b.start) < s.closes && s.opens < minutesOf(b.end)))
            Positioned(
              top: y(s.opens) + 4,
              left: 6,
              child: Text('Free', style: PT.inter(11.5, color: PT.faint)),
            ),
        for (final b in books)
          Positioned.fill(
            child: LayoutBuilder(builder: (context, box) {
              final (lane, of) = lanes[b] ?? (0, 1);
              final width = (box.maxWidth - 6) / of;
              return Stack(children: [
                Positioned(
                  top: y(minutesOf(b.start)) + 1,
                  height: math.max(
                      18, (minutesOf(b.end) - minutesOf(b.start)) * px - 2),
                  left: 3 + lane * width,
                  width: width - (of > 1 ? 3 : 0),
                  child: Tooltip(
                    message:
                        '${b.title}\n${timeOf(b.start)}–${timeOf(b.end)} · ${_place(w, b)}',
                    child: _block(w, b, compact: true),
                  ),
                ),
              ]);
            }),
          ),
        if (closed != null)
          Positioned.fill(
            // See-through like the planner, so the teams moved off it can
            // still be read.
            child: Container(
              color: PT.redTint.withValues(alpha: 0.45),
              alignment: Alignment.topCenter,
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                  'Closed${closed.reason.isEmpty ? '' : '\n${closed.reason}'}',
                  textAlign: TextAlign.center,
                  style: PT.inter(12.5,
                      weight: FontWeight.w600, color: PT.redText)),
            ),
          ),
      ]);
    }

    return LayoutBuilder(builder: (context, box) {
      // Many pitches on one day: keep columns readable and scroll sideways.
      const minCol = 120.0;
      final need = 52 + cols.length * minCol;
      final width = math.max(box.maxWidth, need);
      final grid = SizedBox(
        width: width,
        child: Column(children: [
          Container(
            decoration: BoxDecoration(
                border: Border(bottom: BorderSide(color: PT.line))),
            child: Row(children: [
              const SizedBox(width: 52),
              for (final (_, _, label) in cols)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(8, 9, 4, 9),
                    child: Text(label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: PT.inter(13, weight: FontWeight.w700)),
                  ),
                ),
            ]),
          ),
          SizedBox(
            height: height,
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(
                width: 52,
                child: Stack(children: [
                  for (var m = lo; m < hi; m += 60)
                    Positioned(
                        top: y(m) + 2,
                        left: 8,
                        child: Text(hhmm(m),
                            style: PT.inter(11, color: PT.faint))),
                ]),
              ),
              for (final (pid, day, _) in cols)
                Expanded(
                  child: Container(
                    height: height,
                    decoration: BoxDecoration(
                        border: Border(left: BorderSide(color: PT.line))),
                    child: column(pid, day),
                  ),
                ),
            ]),
          ),
        ]),
      );
      return width > box.maxWidth
          ? SingleChildScrollView(scrollDirection: Axis.horizontal, child: grid)
          : grid;
    });
  }
}

class _Hatch extends CustomPainter {
  const _Hatch();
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
  bool shouldRepaint(covariant _Hatch oldDelegate) => false;
}
