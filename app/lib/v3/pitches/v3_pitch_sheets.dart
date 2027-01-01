// v3 Pitch planner: the sheets shared by the laptop board and the phone
// view (a centred dialog on a wide screen, a bottom sheet on a phone):
// place an item, edit a booking, add a booking in an empty slot, close a
// pitch.
import 'package:flutter/material.dart';

import 'v3_pitch_theme.dart';
import 'v3_pitch_controller.dart';
import 'v3_pitch_models.dart';

const kWide = 900.0;

Future<T?> showPitchSheet<T>(BuildContext context, Widget child) {
  final wide = MediaQuery.sizeOf(context).width >= kWide;
  if (wide) {
    return showDialog<T>(
        context: context,
        builder: (_) => Dialog(
            backgroundColor: PT.card,
            insetPadding: EdgeInsets.all(24),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: 460, maxHeight: 760),
                child: child)));
  }
  return showModalBottomSheet<T>(
      context: context,
      isScrollControlled: true,
      backgroundColor: PT.card,
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(ctx).bottom),
          child: ConstrainedBox(
              constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(ctx).height * 0.9),
              child: child)));
}

void pitchSnack(BuildContext context, String text) =>
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: PT.card2,
        content: Text(text, style: PT.inter(15, weight: FontWeight.w500))));

/// Booking onto a pitch that is already in use: never refused, but the
/// admin has to click through a clear warning (Ken 2026-12-18). True = go.
Future<bool> pitchInUseOk(BuildContext context, PitchController c,
    {required Pitch pitch,
    required DateTime start,
    required DateTime end,
    required int part,
    int? except,
    String? kind}) async {
  final board = c.board;
  if (board == null) return true;
  final closed = board.closureOn(pitch.pitchId, start) != null;
  final hits =
      board.inUseBy(pitch, start, end, part, except: except, kind: kind);
  if (!closed && hits.isEmpty) return true;
  final trainingOnly = kind == 'training' &&
      hits.isNotEmpty &&
      hits.every((b) => b.kind == 'training');
  final title = closed
      ? '${pitch.name} is closed that day'
      : trainingOnly
          ? '${pitch.name} can\'t be shared'
          : '${pitch.name} is already booked then';
  final why = closed
      ? 'It is marked closed on ${kWeekdays[start.weekday - 1]} ${start.day} '
          '${kMonths[start.month - 1].substring(0, 3)}.'
      : trainingOnly
          ? 'Another group is already training here at that time, and this '
              'pitch is set as not shareable.'
          : 'This would clash with:';
  final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
            backgroundColor: PT.card,
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            title: Row(children: [
              Icon(Icons.warning_amber_rounded, color: PT.redText),
              const SizedBox(width: 8),
              Expanded(
                  child: Text(title,
                      style: PT.inter(18, weight: FontWeight.w700))),
            ]),
            content: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(why, style: PT.inter(14, color: PT.muted)),
                    const SizedBox(height: 10),
                    for (final b in hits.take(4))
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Text(
                            '${c.titleOf(b)} · ${timeOf(b.start)}–${timeOf(b.end)}',
                            style: PT.inter(15, weight: FontWeight.w600)),
                      ),
                    const SizedBox(height: 4),
                    Text(
                        'You can still book it. It will be flagged to look at '
                        'before you publish.',
                        style: PT.inter(13, color: PT.muted)),
                  ]),
            ),
            actions: [
              TextButton(
                  onPressed: () => Navigator.pop(ctx, false),
                  child: Text('Pick another slot',
                      style: PT.inter(15, weight: FontWeight.w600))),
              TextButton(
                  onPressed: () => Navigator.pop(ctx, true),
                  child: Text('Book it anyway',
                      style: PT.inter(15,
                          weight: FontWeight.w600, color: PT.redText))),
            ],
          ));
  return ok == true;
}

/// Training rolls into the following weeks: before saving a weekly slot,
/// warn if it clashes with something already booked in a later week, e.g.
/// a match booked well ahead (Ken 2026-11-23). True = go ahead.
Future<bool> pitchFutureOk(BuildContext context, PitchController c,
    {required int pitchId,
    required int part,
    required DateTime start,
    required DateTime end,
    int? bookingId,
    int? groupId,
    String kind = 'training',
    int every = 1}) async {
  List<Map> hits;
  try {
    hits = await c.api.futureClashes(c.club.clubId, pitchId, part, start, end,
        bookingId: bookingId, groupId: groupId);
  } catch (_) {
    return true; // The check is a help; never block a save on it.
  }
  // Training can share with training on a shareable pitch (Ken 2026-12-18).
  if (kind == 'training' && (c.board?.pitch(pitchId)?.shareable ?? false)) {
    hits = [
      for (final h in hits)
        if (h['kind'] != 'training') h
    ];
  }
  // Every 2 weeks: only the weeks it actually runs (Ken 2026-12-18).
  if (every > 1) {
    final from = dayOf(start);
    hits = [
      for (final h in hits)
        if (DateTime.tryParse('${h['starts_at']}') case final s?
            when (dayOf(s).difference(from).inDays / 7).round() % every == 0)
          h
    ];
  }
  if (hits.isEmpty || !context.mounted) return true;
  String when(Map h) {
    final s = DateTime.tryParse('${h['starts_at']}');
    final e = DateTime.tryParse('${h['ends_at']}');
    if (s == null) return '';
    return '${kWeekdays[s.weekday - 1]} ${s.day} '
        '${kMonths[s.month - 1].substring(0, 3)} · ${timeOf(s)}'
        '${e == null ? '' : '–${timeOf(e)}'}';
  }

  final shown = hits.take(6).toList();
  final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
            backgroundColor: PT.card,
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            title: Text('Clashes in later weeks',
                style: PT.inter(18, weight: FontWeight.w700)),
            content: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                        'This training repeats ${every == 1 ? 'every week' : 'every $every weeks'}, and the slot is '
                        'already booked on ${hits.length == 1 ? 'this date' : 'these dates'}:',
                        style: PT.inter(14, color: PT.muted)),
                    const SizedBox(height: 12),
                    for (final h in shown)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Padding(
                                padding:
                                    const EdgeInsets.only(top: 2, right: 10),
                                child: Icon(Icons.warning_amber_rounded,
                                    size: 18, color: PT.redText),
                              ),
                              Expanded(
                                child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text('${h['title'] ?? ''}',
                                          style: PT.inter(15,
                                              weight: FontWeight.w600)),
                                      Text('${when(h)} · ${h['pitch'] ?? ''}',
                                          style: PT.inter(13, color: PT.muted)),
                                    ]),
                              ),
                            ]),
                      ),
                    if (hits.length > shown.length)
                      Text('and ${hits.length - shown.length} more',
                          style: PT.inter(13, color: PT.muted)),
                    const SizedBox(height: 4),
                    Text(
                        'If you keep it, those weeks will show a clash to sort.',
                        style: PT.inter(13, color: PT.muted)),
                  ]),
            ),
            actions: [
              TextButton(
                  onPressed: () => Navigator.pop(ctx, false),
                  child: Text('Pick another slot',
                      style: PT.inter(15, weight: FontWeight.w600))),
              TextButton(
                  onPressed: () => Navigator.pop(ctx, true),
                  child: Text('Keep it anyway',
                      style: PT.inter(15,
                          weight: FontWeight.w700, color: PT.redText))),
            ],
          ));
  return ok ?? false;
}

// ------------------------------------------------------------------ bits

class _Frame extends StatelessWidget {
  _Frame(
      {required this.title,
      this.tag,
      this.subtitle = '',
      required this.children,
      required this.actions});

  final String title;
  final Widget? tag;
  final String subtitle;
  final List<Widget> children;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Flexible(
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(20, 18, 20, 8),
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (tag != null) ...[tag!, SizedBox(height: 8)],
              Text(title, style: PT.tight(21)),
              if (subtitle.isNotEmpty) ...[
                SizedBox(height: 3),
                Text(subtitle, style: PT.inter(14, color: PT.muted)),
              ],
              SizedBox(height: 10),
              ...children,
            ]),
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(20, 8, 20, 16),
          child: Row(children: [
            for (var i = 0; i < actions.length; i++) ...[
              if (i > 0) SizedBox(width: 8),
              Expanded(child: actions[i]),
            ]
          ]),
        ),
      ]),
    );
  }
}

class PitchTag extends StatelessWidget {
  PitchTag(this.text, {super.key, Color? colour, this.bg})
      : colour = colour ?? PT.amberText;
  final String text;
  final Color colour;
  final Color? bg;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
            color: bg ?? colour.withValues(alpha: 0.14),
            borderRadius: BorderRadius.circular(6)),
        child: Text(text,
            style: PT.inter(12, weight: FontWeight.w600, color: colour)),
      );
}

class PitchButton extends StatelessWidget {
  const PitchButton(this.label,
      {super.key,
      required this.onTap,
      this.accent,
      this.danger = false,
      this.compact = false,
      this.outline});
  final String label;
  final VoidCallback? onTap;

  /// A secondary button: white with a border and text in this colour
  /// (Ken 2026-12-06: side-by-side actions carry the same weight).
  final Color? outline;

  /// Filled in the club colour when set.
  final Color? accent;
  final bool danger;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final fill = accent;
    final ol = outline;
    if (ol != null) {
      return Material(
        color: PT.card,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
                color: ol.withValues(alpha: onTap == null ? 0.3 : 0.55),
                width: 1.5)),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: EdgeInsets.symmetric(
                horizontal: 14, vertical: compact ? 9 : 13),
            child: Center(
              child: Text(label,
                  textAlign: TextAlign.center,
                  style: PT.inter(compact ? 14 : 15,
                      weight: FontWeight.w600,
                      color: onTap == null ? PT.muted : ol)),
            ),
          ),
        ),
      );
    }
    return Material(
      color: fill == null
          ? PT.card2
          : onTap == null
              ? fill.withValues(alpha: 0.45)
              : fill,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Padding(
          padding:
              EdgeInsets.symmetric(horizontal: 14, vertical: compact ? 9 : 13),
          child: Center(
            child: Text(label,
                textAlign: TextAlign.center,
                style: PT.inter(compact ? 14 : 15,
                    weight: FontWeight.w600,
                    color: fill != null
                        ? onAccent(fill)
                        : onTap == null
                            ? PT.muted
                            : danger
                                ? PT.redText
                                : PT.text)),
          ),
        ),
      ),
    );
  }
}

class _Kv extends StatelessWidget {
  const _Kv(this.k, this.v);
  final String k;
  final String v;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration:
            BoxDecoration(border: Border(bottom: BorderSide(color: PT.line))),
        child: Row(children: [
          Text(k, style: PT.inter(15, color: PT.muted)),
          const SizedBox(width: 12),
          Expanded(
              child: Text(v,
                  textAlign: TextAlign.right,
                  style:
                      PT.inter(15, weight: FontWeight.w500, color: PT.text))),
        ]),
      );
}

InputDecoration pitchInput(String label, {String? hint}) => InputDecoration(
      labelText: label,
      hintText: hint,
      labelStyle: PT.inter(14, color: PT.muted),
      hintStyle: PT.inter(14, color: PT.muted),
      filled: true,
      fillColor: PT.bg,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: PT.line)),
      enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: BorderSide(color: PT.line)),
    );

/// "Pitch from" choices for a match: at the throw-in or so many minutes
/// before it. The booking ends at the same time whatever is picked.
class _PitchFrom extends StatelessWidget {
  const _PitchFrom(
      {required this.throwIn,
      required this.start,
      required this.onPick,
      required this.accent});
  final DateTime throwIn;
  final DateTime start;
  final ValueChanged<int> onPick;
  final Color accent;
  @override
  Widget build(BuildContext context) {
    final before = throwIn.difference(start).inMinutes;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(
          'Throw-in ${kWeekdays[throwIn.weekday - 1]} ${timeOf(throwIn)} · pitch from',
          style: PT.inter(13.5, weight: FontWeight.w600, color: PT.muted)),
      const SizedBox(height: 6),
      _Chips<int>(
          values: const [0, 15, 30, 45, 60],
          label: (m) => m == 0 ? 'Throw-in' : '$m min before',
          selected: before,
          accent: accent,
          onPick: onPick),
    ]);
  }
}

class _Chips<T> extends StatelessWidget {
  const _Chips(
      {required this.values,
      required this.label,
      required this.selected,
      required this.onPick,
      required this.accent});
  final List<T> values;
  final String Function(T) label;
  final T selected;
  final ValueChanged<T> onPick;
  final Color accent;
  @override
  Widget build(BuildContext context) =>
      Wrap(spacing: 6, runSpacing: 6, children: [
        for (final v in values)
          GestureDetector(
            onTap: () => onPick(v),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
              decoration: BoxDecoration(
                  color: v == selected ? accent.withValues(alpha: 0.18) : PT.bg,
                  border: Border.all(color: v == selected ? accent : PT.line),
                  borderRadius: BorderRadius.circular(20)),
              child: Text(label(v),
                  style: PT.inter(13.5,
                      weight: FontWeight.w600,
                      color: v == selected ? accent : PT.text)),
            ),
          )
      ]);
}

String _when(DateTime s, [DateTime? e]) =>
    '${kWeekdays[s.weekday - 1]} ${s.day} ${kMonths[s.month - 1].substring(0, 3)} · '
    '${timeOf(s)}${e == null ? '' : '–${timeOf(e)}'}';

// ------------------------------------------------------------------ place

/// Pick a free pitch for an inbox item (or confirm a matched event).
class PlaceSheet extends StatefulWidget {
  const PlaceSheet(
      {super.key, required this.c, required this.item, this.pitch, this.at});
  final PitchController c;
  final PlaceItem item;

  /// Set when the item was dropped on a pitch.
  final Pitch? pitch;
  final DateTime? at;

  @override
  State<PlaceSheet> createState() => _PlaceSheetState();
}

class _PlaceSheetState extends State<PlaceSheet> {
  late int _minutes = widget.c.minutesFor(widget.item);
  PlaceOption? _picked;

  /// When to look for a pitch: the match time unless moved to suit what is
  /// free (any day of the loaded week).
  late DateTime _start = widget.at ?? widget.item.start;
  late final _time = TextEditingController(text: timeOf(_start));
  final _ref = TextEditingController();
  final _rooms = TextEditingController();

  List<PlaceOption> get _options {
    final b = widget.c.board!;
    final start = _start;
    final all =
        b.optionsFor(start, _minutes, except: widget.item.request?.bookingId);
    if (widget.pitch != null) {
      // Dropped on a pitch: that pitch first, even if busy.
      final p = widget.pitch!;
      final mine = all.where((o) => o.pitch.pitchId == p.pitchId).toList();
      final rest = all.where((o) => o.pitch.pitchId != p.pitchId);
      final s = _start;
      return [
        if (mine.isEmpty)
          PlaceOption(p, s, s.add(Duration(minutes: _minutes)), PitchPart.full)
        else
          ...mine,
        ...rest
      ];
    }
    final m = widget.item.matchedPitchId;
    if (m != null) {
      all.sort((a, b) => (a.pitch.pitchId == m ? 0 : 1)
          .compareTo(b.pitch.pitchId == m ? 0 : 1));
    }
    return all;
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.c;
    final item = widget.item;
    final accent = c.club.accent;
    final opts = _options;
    // The options are rebuilt on every build, so find the picked one again
    // by pitch, part and time rather than by identity.
    final pick = (_picked == null
            ? null
            : opts.where((o) => _same(o, _picked!)).firstOrNull) ??
        (opts.isEmpty ? null : opts.first);
    final b = c.board!;
    final busy = pick != null &&
        !b.isFree(pick.pitch, pick.start, pick.end, pick.part,
            except: item.request?.bookingId);
    return _Frame(
      tag: PitchTag(item.fixture != null
          ? 'Official fixture'
          : item.request != null
              ? (item.request!.friendly ? 'Home friendly' : 'Request')
              : item.matchedPitchId != null
                  ? 'Event · confirm its pitch'
                  : item.kind == 'match'
                      ? 'Match event'
                      : 'Event'),
      title: item.title,
      subtitle: item.subtitle,
      actions: [
        PitchButton(item.request != null ? 'Decline' : 'Not on our pitches',
            danger: true,
            onTap: c.busy
                ? null
                : () async {
                    final err = await c.offsite(item);
                    if (!context.mounted) return;
                    if (err != null) return pitchSnack(context, err);
                    Navigator.pop(context, true);
                  }),
        PitchButton(
            pick == null ? 'No free pitch' : 'Place on ${pick.pitch.name}',
            accent: pick == null ? null : accent,
            onTap: pick == null || c.busy
                ? null
                : () async {
                    if (busy &&
                        !await pitchInUseOk(context, c,
                            pitch: pick.pitch,
                            start: pick.start,
                            end: pick.end,
                            part: pick.part,
                            except: item.request?.bookingId,
                            kind: item.kind)) {
                      return;
                    }
                    if (!context.mounted) return;
                    if (item.kind == 'training' &&
                        !await pitchFutureOk(context, c,
                            pitchId: pick.pitch.pitchId,
                            part: pick.part,
                            start: pick.start,
                            end: pick.end,
                            bookingId: item.request?.bookingId)) {
                      return;
                    }
                    if (!context.mounted) return;
                    final err = await c.place(
                        item, pick.pitch, pick.start, pick.end, pick.part,
                        referee: _ref.text.trim(), rooms: _rooms.text.trim());
                    if (!context.mounted) return;
                    if (err != null) return pitchSnack(context, err);
                    Navigator.pop(context, true);
                  }),
      ],
      children: [
        _Kv('When', _when(item.start)),
        // Move it to another day or time of this week to find a pitch.
        _Chips<DateTime>(
            values: [
              for (var i = 0; i < 7; i++) c.monday.add(Duration(days: i))
            ],
            label: (d) => '${kWeekdays[d.weekday - 1]} ${d.day}',
            selected: dayOf(_start),
            accent: accent,
            onPick: (d) => setState(() {
                  _start = atMinutes(d, minutesOf(_start));
                  _picked = null;
                })),
        if (item.kind == 'match' && dayOf(_start) == dayOf(item.start)) ...[
          const SizedBox(height: 10),
          _PitchFrom(
              throwIn: item.start,
              start: _start,
              accent: accent,
              onPick: (m) => setState(() {
                    final end = item.start
                        .add(Duration(minutes: widget.c.minutesFor(item)));
                    _start = item.start.subtract(Duration(minutes: m));
                    _minutes = end.difference(_start).inMinutes;
                    _time.text = timeOf(_start);
                    _picked = null;
                  })),
        ],
        const SizedBox(height: 8),
        TextField(
          controller: _time,
          style: PT.inter(15),
          decoration: pitchInput('Start time', hint: '18:40'),
          onChanged: (v) {
            final m = parseHhmm(v);
            if (m != null) {
              setState(() {
                _start = atMinutes(_start, m);
                _picked = null;
              });
            }
          },
        ),
        if (_start != item.start)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text(
                'Booking it for ${_when(_start)}. '
                '${item.fixture != null ? 'Change the official fixture with the county board too.' : 'The event time is not changed.'}',
                style: PT.inter(13, color: PT.amberText)),
          ),
        Row(children: [
          Expanded(child: Text('Needs', style: PT.inter(15, color: PT.muted))),
          IconButton(
              onPressed: _minutes > 15
                  ? () => setState(() {
                        _minutes -= 5;
                        _picked = null;
                      })
                  : null,
              icon: Icon(Icons.remove, color: PT.muted, size: 18)),
          Text('$_minutes min', style: PT.inter(15, weight: FontWeight.w600)),
          IconButton(
              onPressed: () => setState(() {
                    _minutes += 5;
                    _picked = null;
                  }),
              icon: Icon(Icons.add, color: PT.muted, size: 18)),
        ]),
        const SizedBox(height: 6),
        Text(
            opts.isEmpty
                ? 'Nothing free then. Try another day or time.'
                : 'Free pitches',
            style: PT.inter(15, weight: FontWeight.w600)),
        const SizedBox(height: 4),
        for (final o in opts)
          _OptionRow(
              option: o,
              selected: pick != null && _same(pick, o),
              accent: accent,
              onTap: () => setState(() => _picked = o)),
        if (busy)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
                'That part of ${pick.pitch.name} is already in use then.',
                style: PT.inter(14, color: PT.redText)),
          ),
        if (item.kind == 'match') ...[
          const SizedBox(height: 12),
          TextField(
              controller: _ref,
              style: PT.inter(15),
              decoration: pitchInput('Referee (optional)')),
          const SizedBox(height: 8),
          TextField(
              controller: _rooms,
              style: PT.inter(15),
              decoration:
                  pitchInput('Dressing rooms (optional)', hint: '1 & 2')),
        ],
        if (item.event != null) ...[
          const SizedBox(height: 10),
          Text(
              'The pitch goes onto the ${c.group(item.event!.teamName)} event, '
              'so coaches and parents see it.',
              style: PT.inter(13.5, color: PT.muted)),
        ],
      ],
    );
  }
}

bool _same(PlaceOption a, PlaceOption b) =>
    a.pitch.pitchId == b.pitch.pitchId &&
    a.part == b.part &&
    a.start == b.start;

class _OptionRow extends StatelessWidget {
  const _OptionRow(
      {required this.option,
      required this.selected,
      required this.accent,
      required this.onTap});
  final PlaceOption option;
  final bool selected;
  final Color accent;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final o = option;
    final half = o.part != PitchPart.full;
    return GestureDetector(
      onTap: onTap,
      child: Container(
        margin: const EdgeInsets.only(top: 6),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
            color: selected ? accent.withValues(alpha: 0.12) : PT.bg,
            border: Border.all(color: selected ? accent : PT.line),
            borderRadius: BorderRadius.circular(12)),
        child: Row(children: [
          Container(
              width: 9,
              height: 9,
              decoration: BoxDecoration(
                  color: o.exact && !half ? PT.green : PT.amber,
                  shape: BoxShape.circle)),
          const SizedBox(width: 10),
          Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(o.pitch.name, style: PT.inter(15, weight: FontWeight.w600)),
              Text(
                  [
                    o.pitch.venue,
                    PitchPart.label(o.part, o.pitch.split),
                    '${timeOf(o.start)}–${timeOf(o.end)}',
                    if (!o.exact) 'later slot',
                  ].where((s) => s.isNotEmpty).join(' · '),
                  style: PT.inter(13, color: PT.muted)),
            ]),
          ),
          if (selected) Icon(Icons.check_circle, color: accent, size: 20),
        ]),
      ),
    );
  }
}

// ------------------------------------------------------------------ edit

/// Edit or add a booking. [booking] null = a new booking on [pitch] at [at].
class BookingSheet extends StatefulWidget {
  const BookingSheet(
      {super.key,
      required this.c,
      this.booking,
      this.pitch,
      this.at,
      this.minutes,
      this.group});
  final PitchController c;
  final Booking? booking;

  /// Length preset for a new booking (e.g. the held slot tapped).
  final int? minutes;

  /// Preset when a group was dropped on an empty slot.
  final PitchGroup? group;
  final Pitch? pitch;
  final DateTime? at;

  @override
  State<BookingSheet> createState() => _BookingSheetState();
}

class _BookingSheetState extends State<BookingSheet> {
  late final Booking? b = widget.booking;
  late Pitch? _pitch = widget.c.board!.pitch(b?.pitchId) ?? widget.pitch;
  late int _part = b?.part ?? PitchPart.full;
  late String _kind = b?.kind ?? 'training';
  late DateTime _start = b?.start ?? widget.at ?? DateTime.now();
  late int _minutes = b == null
      ? widget.minutes ?? widget.c.board!.durations.training
      : b!.end.difference(b!.start).inMinutes;
  late int? _groupId = b?.groupId ?? widget.group?.groupId;
  late final _title = TextEditingController(text: b?.title ?? '');
  late final _ref = TextEditingController(text: b?.referee ?? '');
  late final _rooms = TextEditingController(text: b?.dressingRooms ?? '');
  late final _note = TextEditingController(text: b?.note ?? '');
  late final _time = TextEditingController(text: timeOf(_start));
  bool _following = true;

  /// Repeats every week from this booking's date (Ken 2026-12-07), to
  /// [_until] or with no end.
  /// 0 = this week only, 1 = every week, 2 = every 2 weeks (Ken 2026-12-18).
  late int _repeat = (b?.repeats ?? true) ? (b?.repeatEvery ?? 1) : 0;
  bool get _weekly => _repeat > 0;
  late DateTime? _until = b?.repeatUntil;

  bool get _repeatChanged =>
      b == null ||
      _weekly != b!.repeats ||
      (_weekly && _repeat != b!.repeatEvery) ||
      _until != b!.repeatUntil;

  Future<void> _pickUntil() async {
    final first = dayOf(_start);
    final d = await showDatePicker(
        context: context,
        helpText: 'Repeats until',
        initialDate: _until ?? first.add(const Duration(days: 7 * 12)),
        firstDate: first,
        // Start date first, end date after it.
        lastDate: first.add(const Duration(days: 364)));
    if (d != null) setState(() => _until = dayOf(d));
  }

  /// Start date = the booking's own day; picking another moves it there,
  /// keeping the time (Ken 2026-12-07).
  Future<void> _pickStart() async {
    final d = await showDatePicker(
        context: context,
        helpText: 'Start date',
        initialDate: dayOf(_start),
        firstDate: dayOf(_start).subtract(const Duration(days: 365)),
        lastDate: dayOf(_start).add(const Duration(days: 365)));
    if (d == null) return;
    setState(() {
      _start = DateTime(d.year, d.month, d.day, _start.hour, _start.minute);
      if (_until != null && _until!.isBefore(dayOf(_start))) _until = null;
    });
  }

  String _date(DateTime d) =>
      '${kWeekdays[d.weekday - 1]} ${d.day} ${kMonths[d.month - 1].substring(0, 3)} ${d.year}';

  // A fixture's booking can start before the throw-in (Ken, 2026-11-20).
  bool get _fixedTime => false;
  late final DateTime? _throwIn =
      b == null ? null : widget.c.board!.throwIns[b!.bookingId];

  @override
  Widget build(BuildContext context) {
    final c = widget.c;
    final board = c.board!;
    final accent = c.club.accent;
    final linked = b?.eventId != null;
    final isNew = b == null;
    final end = _start.add(Duration(minutes: _minutes));
    final clash = _pitch != null &&
        !board.isFree(_pitch!, _start, end, _part,
            except: b?.bookingId, kind: _kind);
    final groups = board.groups;
    final title = isNew ? 'New booking' : c.titleOf(b!);

    return _Frame(
      tag: isNew
          ? null
          : PitchTag(
              b!.gameId != null
                  ? 'Fixture'
                  : linked
                      ? 'Linked to the team event'
                      : b!.repeats
                          ? '${b!.repeatEvery == 1 ? 'Every week' : 'Every ${b!.repeatEvery} weeks'}'
                              '${b!.repeatUntil == null ? '' : ' to ${b!.repeatUntil!.day} ${kMonths[b!.repeatUntil!.month - 1].substring(0, 3)}'}'
                          : b!.kind == 'match'
                              ? 'Match'
                              : 'Booking',
              colour: linked ? PT.green : PT.amberText),
      title: title,
      subtitle: isNew ? '' : _when(b!.start, b!.end),
      actions: [
        if (!isNew)
          PitchButton('Remove',
              danger: true,
              onTap: c.busy
                  ? null
                  : () async {
                      final err = await c.deleteBooking(b!,
                          following: _following && b!.repeats);
                      if (!context.mounted) return;
                      if (err != null) return pitchSnack(context, err);
                      Navigator.pop(context, true);
                    }),
        PitchButton(isNew ? 'Add booking' : 'Save',
            accent: accent,
            // An away match has no pitch; it still saves (Ken, 2026-11-16).
            onTap: c.busy || (_pitch == null && b?.offsite != true)
                ? null
                : () async {
                    if (isNew &&
                        _groupId == null &&
                        _title.text.trim().isEmpty) {
                      return pitchSnack(
                          context, 'Pick a group, or fill in One-off.');
                    }
                    final p = <String, dynamic>{
                      if (!isNew) 'booking_id': b!.bookingId,
                      'pitch_id': _pitch?.pitchId,
                      'part': _part,
                      'starts_at': isoLocal(_start),
                      'ends_at': isoLocal(end),
                      'kind': _kind,
                      'status': _pitch == null ? 'offsite' : 'confirmed',
                      if (!linked) 'title': _title.text.trim(),
                      if (!linked) 'group_id': _groupId,
                      'note': _note.text.trim(),
                      if (_kind == 'match') 'referee': _ref.text.trim(),
                      if (_kind == 'match')
                        'dressing_rooms': _rooms.text.trim(),
                      'following': _following,
                    };
                    if (clash &&
                        !await pitchInUseOk(context, c,
                            pitch: _pitch!,
                            start: _start,
                            end: end,
                            part: _part,
                            except: b?.bookingId,
                            kind: _kind)) {
                      return;
                    }
                    if (!context.mounted) return;
                    if (_weekly &&
                        _pitch != null &&
                        (isNew || _following) &&
                        !await pitchFutureOk(context, c,
                            pitchId: _pitch!.pitchId,
                            part: _part,
                            start: _start,
                            end: end,
                            bookingId: b?.bookingId,
                            groupId: linked ? null : _groupId,
                            kind: _kind,
                            every: _repeat)) {
                      return;
                    }
                    if (!context.mounted) return;
                    final err = await c.saveBookingRepeat(p,
                        weekly: linked || !_repeatChanged ? null : _weekly,
                        until: _until,
                        every: _weekly ? _repeat : 1);
                    if (!context.mounted) return;
                    if (err != null) return pitchSnack(context, err);
                    Navigator.pop(context, true);
                  }),
      ],
      children: [
        if (!linked) ...[
          // Shared slot: another group in the same pitch and time (Ken
          // 2026-12-18).
          if (!isNew &&
              b!.kind == 'training' &&
              (_pitch?.shareable ?? false)) ...[
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                  onPressed: c.busy
                      ? null
                      : () async {
                          final ok = await showPitchSheet<bool>(
                              context,
                              BookingSheet(
                                  c: c,
                                  pitch: _pitch,
                                  at: b!.start,
                                  minutes:
                                      b!.end.difference(b!.start).inMinutes));
                          if (ok == true && context.mounted) {
                            Navigator.pop(context, true);
                          }
                        },
                  icon: Icon(Icons.group_add_outlined, color: accent, size: 18),
                  label: Text('Add another group here',
                      style: PT.inter(14.5,
                          weight: FontWeight.w600, color: accent))),
            ),
            const SizedBox(height: 8),
          ],
          // Type to narrow the list (Ken 2026-12-18).
          PitchGroupPicker(
              groups: groups,
              selected: _groupId,
              noneLabel: 'No group (one-off)',
              onPick: (v) => setState(() => _groupId = v)),
          const SizedBox(height: 16),
        ],
        if (isNew) ...[
          Text('What', style: PT.inter(14, color: PT.muted)),
          const SizedBox(height: 10),
          _Chips<String>(
              values: const ['training', 'match', 'other'],
              label: (k) => k[0].toUpperCase() + k.substring(1),
              selected: _kind,
              accent: accent,
              onPick: (k) => setState(() {
                    _kind = k;
                    _minutes = board.durations.minutesFor(k, null);
                    _repeat = k == 'training' ? 1 : 0;
                  })),
          const SizedBox(height: 16),
        ],
        if (!linked)
          TextField(
              controller: _title,
              style: PT.inter(15),
              // "One-off" makes clear it isn't for teams, which belong in
              // Group (Ken 2026-12-18).
              decoration: _groupId == null
                  ? pitchInput('One-off', hint: 'Birthday parties etc')
                  : pitchInput('Extra label (optional)',
                      hint: 'Blitz, trial game…')),
        const SizedBox(height: 16),
        DropdownButtonFormField<int>(
          initialValue: _pitch?.pitchId,
          isExpanded: true,
          dropdownColor: PT.card2,
          style: PT.inter(15),
          decoration: pitchInput(
              b?.offsite == true && _pitch == null ? 'Away, no pitch' : 'Pitch',
              hint: 'Pick one to play it here'),
          items: [
            for (final p in board.pitches)
              DropdownMenuItem(
                  value: p.pitchId,
                  child: Text('${p.name}  ·  ${p.venue}',
                      overflow: TextOverflow.ellipsis)),
          ],
          onChanged: (v) => setState(() {
            _pitch = board.pitch(v);
            if (!PitchPart.options(_pitch?.split ?? 1).contains(_part)) {
              _part = PitchPart.full;
            }
          }),
        ),
        if ((_pitch?.split ?? 1) > 1) ...[
          const SizedBox(height: 16),
          _Chips<int>(
              values: PitchPart.options(_pitch!.split),
              label: (p) => PitchPart.label(p, _pitch!.split),
              selected: _part,
              accent: accent,
              onPick: (p) => setState(() => _part = p)),
        ],
        if (_throwIn != null && dayOf(_throwIn) == dayOf(_start)) ...[
          const SizedBox(height: 16),
          _PitchFrom(
              throwIn: _throwIn,
              start: _start,
              accent: accent,
              onPick: (m) => setState(() {
                    final end = _start.add(Duration(minutes: _minutes));
                    _start = _throwIn.subtract(Duration(minutes: m));
                    _minutes = end.difference(_start).inMinutes;
                    _time.text = timeOf(_start);
                  })),
        ],
        const SizedBox(height: 16),
        Row(children: [
          Expanded(
            child: TextField(
              controller: _time,
              enabled: !_fixedTime,
              style: PT.inter(15),
              decoration: pitchInput('Starts', hint: '18:40'),
              onChanged: (v) {
                final m = parseHhmm(v);
                if (m != null) setState(() => _start = atMinutes(_start, m));
              },
            ),
          ),
          const SizedBox(width: 8),
          IconButton(
              onPressed:
                  _minutes > 15 ? () => setState(() => _minutes -= 5) : null,
              icon: Icon(Icons.remove, color: PT.muted, size: 18)),
          Text('$_minutes min', style: PT.inter(15, weight: FontWeight.w600)),
          IconButton(
              onPressed: () => setState(() => _minutes += 5),
              icon: Icon(Icons.add, color: PT.muted, size: 18)),
        ]),
        if (_pitch != null) ...[
          const SizedBox(height: 10),
          Text(
              '${kWeekdays[_start.weekday - 1]} ${timeOf(_start)}–${timeOf(end)}'
              '${_pitch!.slotAt(_start.weekday, minutesOf(_start)) == null ? ' · outside the club\'s slots' : ''}',
              style: PT.inter(13.5, color: PT.muted)),
        ],
        if (clash)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text('That part of ${_pitch!.name} is already in use then.',
                style: PT.inter(14, color: PT.redText)),
          ),
        if (_kind == 'match') ...[
          const SizedBox(height: 16),
          TextField(
              controller: _ref,
              style: PT.inter(15),
              decoration: pitchInput('Referee')),
          const SizedBox(height: 16),
          TextField(
              controller: _rooms,
              style: PT.inter(15),
              decoration: pitchInput('Dressing rooms', hint: '1 & 2')),
        ],
        const SizedBox(height: 16),
        TextField(
            controller: _note,
            style: PT.inter(15),
            decoration: pitchInput('Note (optional)')),
        if (!linked && b?.gameId == null) ...[
          const SizedBox(height: 20),
          Text('Repeats', style: PT.inter(14, color: PT.muted)),
          const SizedBox(height: 10),
          _Chips<int>(
              values: const [0, 1, 2],
              label: (v) => switch (v) {
                    0 => 'This week only',
                    1 => 'Every week',
                    _ => 'Every 2 weeks',
                  },
              selected: _repeat,
              accent: accent,
              onPick: (v) => setState(() => _repeat = v)),
          if (_weekly) ...[
            const SizedBox(height: 16),
            Row(children: [
              Expanded(
                child: InkWell(
                  onTap: _pickStart,
                  child: InputDecorator(
                    decoration: pitchInput('Start date'),
                    child: Row(children: [
                      Expanded(
                          child:
                              Text(_date(dayOf(_start)), style: PT.inter(15))),
                      Icon(Icons.calendar_today_outlined,
                          size: 18, color: PT.muted),
                    ]),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: InkWell(
                  onTap: _pickUntil,
                  child: InputDecorator(
                    decoration: pitchInput('End date'),
                    child: Row(children: [
                      Expanded(
                        child: Text(
                            _until == null ? 'No end date' : _date(_until!),
                            style: PT.inter(15,
                                color: _until == null ? PT.muted : PT.text)),
                      ),
                      if (_until != null)
                        InkWell(
                            onTap: () => setState(() => _until = null),
                            child: Icon(Icons.close, size: 18, color: PT.muted))
                      else
                        Icon(Icons.calendar_today_outlined,
                            size: 18, color: PT.muted),
                    ]),
                  ),
                ),
              ),
            ]),
            const SizedBox(height: 8),
            Text(
                _until == null
                    ? 'Carries on ${_repeat == 1 ? 'each week' : 'every $_repeat weeks'} until you stop it.'
                    : 'Added to ${_repeat == 1 ? 'every week' : 'every $_repeat weeks'} up to that date now, so later '
                        'weeks show it straight away.',
                style: PT.inter(12.5, color: PT.muted)),
            if (_repeat == 2) ...[
              const SizedBox(height: 6),
              Text(
                  'To swap a slot with another group, book them every 2 '
                  'weeks starting the week after.',
                  style: PT.inter(12.5, color: PT.text)),
            ],
          ],
        ],
        if (!isNew && b!.repeats && _weekly) ...[
          const SizedBox(height: 20),
          Text('Changes apply to', style: PT.inter(14, color: PT.muted)),
          const SizedBox(height: 10),
          _Chips<bool>(
              values: const [true, false],
              label: (v) => v ? 'This and following weeks' : 'This week only',
              selected: _following,
              accent: accent,
              onPick: (v) => setState(() => _following = v)),
        ],
        if (linked) ...[
          const SizedBox(height: 16),
          Text(
              'The team\'s event shows this pitch. Moving the slot more than '
              '45 minutes from the event\'s time unlinks it, and the coach keeps their own time.',
              style: PT.inter(13, color: PT.muted)),
        ],
      ],
    );
  }
}

// ------------------------------------------------------------------ close

class ClosePitchSheet extends StatefulWidget {
  const ClosePitchSheet({super.key, required this.c, this.pitch});
  final PitchController c;
  final Pitch? pitch;
  @override
  State<ClosePitchSheet> createState() => _ClosePitchSheetState();
}

class _ClosePitchSheetState extends State<ClosePitchSheet> {
  late Pitch? _pitch = widget.pitch ??
      (widget.c.board!.pitches.isEmpty ? null : widget.c.board!.pitches.first);
  late DateTime _from = widget.c.day;
  late DateTime _to = widget.c.day;
  final _reason = TextEditingController(text: 'Waterlogged');

  Future<DateTime?> _date(DateTime d) => showDatePicker(
      context: context,
      initialDate: d,
      firstDate: DateTime(d.year - 1),
      lastDate: DateTime(d.year + 2));

  String _d(DateTime d) =>
      '${kWeekdays[d.weekday - 1]} ${d.day} ${kMonths[d.month - 1].substring(0, 3)}';

  /// Set when a closure group is picked instead of one pitch.
  ClosureGroup? _group;

  @override
  Widget build(BuildContext context) {
    final c = widget.c;
    final board = c.board!;
    final ids = _group?.pitchIds ?? [if (_pitch != null) _pitch!.pitchId];
    final affected = board.bookings
        .where((b) =>
            ids.contains(b.pitchId) &&
            b.confirmed &&
            !dayOf(b.start).isBefore(_from) &&
            !dayOf(b.start).isAfter(_to))
        .length;
    final groups = [
      for (final g in c.closureGroups)
        if (g.pitchIds.isNotEmpty) g
    ];
    final what = _group?.name ?? _pitch?.name ?? '';
    return _Frame(
      title: 'Close a pitch',
      subtitle:
          'Bookings stay put so you can move them; the board shows the pitch shaded.',
      actions: [
        PitchButton('Cancel', onTap: () => Navigator.pop(context)),
        PitchButton('Close $what',
            accent: c.club.accent,
            onTap: ids.isEmpty || c.busy
                ? null
                : () async {
                    final err = _group != null
                        ? await c.closeGroup(
                            _group!, _from, _to, _reason.text.trim())
                        : await c.closePitch(
                            _pitch!.pitchId, _from, _to, _reason.text.trim());
                    if (!context.mounted) return;
                    if (err != null) return pitchSnack(context, err);
                    Navigator.pop(context, true);
                  }),
      ],
      children: [
        DropdownButtonFormField<String>(
          initialValue: _group != null
              ? 'g${_group!.groupId}'
              : _pitch == null
                  ? null
                  : 'p${_pitch!.pitchId}',
          isExpanded: true,
          dropdownColor: PT.card2,
          style: PT.inter(15),
          decoration: pitchInput(groups.isEmpty ? 'Pitch' : 'Pitch or group'),
          items: [
            for (final g in groups)
              DropdownMenuItem(
                  value: 'g${g.groupId}',
                  child: Text('${g.name} (all ${g.pitchIds.length} pitches)',
                      overflow: TextOverflow.ellipsis)),
            for (final p in board.pitches)
              DropdownMenuItem(value: 'p${p.pitchId}', child: Text(p.name)),
          ],
          onChanged: (v) => setState(() {
            if (v == null) return;
            final id = int.parse(v.substring(1));
            if (v.startsWith('g')) {
              _group = groups.firstWhere((g) => g.groupId == id);
            } else {
              _group = null;
              _pitch = board.pitch(id);
            }
          }),
        ),
        if (_group != null) ...[
          const SizedBox(height: 6),
          Text(
              [
                for (final id in _group!.pitchIds)
                  if (board.pitch(id) != null) board.pitch(id)!.name
              ].join(', '),
              style: PT.inter(13, color: PT.muted)),
        ],
        const SizedBox(height: 10),
        Row(children: [
          Expanded(
              child: PitchButton('From ${_d(_from)}', compact: true,
                  onTap: () async {
            final d = await _date(_from);
            if (d != null) {
              setState(() {
                _from = dayOf(d);
                if (_to.isBefore(_from)) _to = _from;
              });
            }
          })),
          const SizedBox(width: 8),
          Expanded(
              child:
                  PitchButton('To ${_d(_to)}', compact: true, onTap: () async {
            final d = await _date(_to);
            if (d != null && !dayOf(d).isBefore(_from)) {
              setState(() => _to = dayOf(d));
            }
          })),
        ]),
        const SizedBox(height: 10),
        TextField(
            controller: _reason,
            style: PT.inter(15),
            decoration: pitchInput('Reason')),
        const SizedBox(height: 10),
        Text(
            affected == 0
                ? 'Nothing booked on ${_group == null ? 'it' : 'them'} this week.'
                : '$affected booking${affected == 1 ? '' : 's'} this week will need a new pitch.',
            style:
                PT.inter(14, color: affected == 0 ? PT.muted : PT.amberText)),
      ],
    );
  }
}

/// Group box for booking sheets: a drop-down you can also type in, which
/// narrows the list to groups whose name contains what is typed (Ken
/// 2026-12-18). Groups are listed A to Z.
class PitchGroupPicker extends StatelessWidget {
  const PitchGroupPicker(
      {super.key,
      required this.groups,
      required this.selected,
      required this.onPick,
      this.noneLabel});

  final List<PitchGroup> groups;
  final int? selected;
  final ValueChanged<int?> onPick;

  /// Label of a "no group" choice; none is offered when null.
  final String? noneLabel;

  @override
  Widget build(BuildContext context) {
    final sorted = [...groups]
      ..sort((a, b) => pitchNameCompare(a.label, b.label));
    final d = pitchInput('Group');
    return DropdownMenu<int?>(
      key: ValueKey(selected),
      initialSelection: selected,
      expandedInsets: EdgeInsets.zero,
      enableFilter: true,
      enableSearch: true,
      requestFocusOnTap: true,
      // Store 3.0.1's icon font has no arrow_drop_up (Shorebird patch).
      selectedTrailingIcon: const Icon(Icons.arrow_drop_down),
      label: Text('Group', style: PT.inter(14, color: PT.muted)),
      hintText: 'Type to search',
      textStyle: PT.inter(15),
      menuHeight: 320,
      inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: PT.bg,
          isDense: true,
          contentPadding: d.contentPadding,
          hintStyle: PT.inter(14, color: PT.muted),
          border: d.border,
          enabledBorder: d.enabledBorder),
      menuStyle: MenuStyle(backgroundColor: WidgetStatePropertyAll(PT.card2)),
      dropdownMenuEntries: [
        if (noneLabel != null)
          DropdownMenuEntry<int?>(
              value: null,
              label: noneLabel!,
              style: MenuItemButton.styleFrom(foregroundColor: PT.muted)),
        for (final g in sorted)
          DropdownMenuEntry<int?>(
              value: g.groupId,
              label: g.label,
              style: MenuItemButton.styleFrom(foregroundColor: PT.text)),
      ],
      onSelected: onPick,
    );
  }
}
