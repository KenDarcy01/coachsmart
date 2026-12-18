// Check for problems before publishing a week (Ken 2026-12-18). Plain rules
// only, no AI: everything here comes from the board already loaded.

import 'package:flutter/material.dart';
import 'v3_pitch_controller.dart';
import 'v3_pitch_models.dart';
import 'v3_pitch_sheets.dart';
import 'v3_pitch_theme.dart';

/// One thing worth a look before publishing.
class PitchIssue {
  const PitchIssue(this.must, this.text, {this.day});

  /// true = must look at (clashes, closed pitch, home match with no pitch).
  final bool must;
  final String text;

  /// The day to open on the board for "Show", when there is one.
  final DateTime? day;
}

String _when(DateTime d) =>
    '${kWeekdays[d.weekday - 1]} ${d.day} ${kMonths[d.month - 1].substring(0, 3)} ${timeOf(d)}';

String _norm(String s) => s.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

/// Problems in the week shown, worst first, then by time.
List<PitchIssue> pitchWeekIssues(PitchController c) {
  final board = c.board;
  if (board == null) return const [];
  final monday = c.monday;
  final days = [for (var i = 0; i < 7; i++) monday.add(Duration(days: i))];
  bool inWeek(DateTime d) => mondayOf(d) == monday;
  String where(Booking b) => board.pitch(b.pitchId)?.name ?? 'a pitch';
  final out = <(DateTime, PitchIssue)>[];
  void add(bool must, String text, DateTime at) =>
      out.add((at, PitchIssue(must, text, day: dayOf(at))));

  // Clashes: the same part of a pitch, or pitches on one ground.
  for (final d in days) {
    for (final (a, b) in board.clashesOn(d)) {
      // Training sharing with training is not a clash (Ken 2026-12-18),
      // so every pair here involves a match or other booking.
      add(
          true,
          'Clash on ${where(a)}: ${c.titleOf(a)} and ${c.titleOf(b)}, '
          '${_when(a.start.isBefore(b.start) ? b.start : a.start)}',
          a.start);
    }
  }

  // Two trainings at once on a pitch that can't be shared.
  for (final d in days) {
    for (final (a, b) in board.doubledOn(d)) {
      add(
          false,
          '${c.titleOf(a)} and ${c.titleOf(b)} are both on ${where(a)}, '
          'which can\'t be shared, '
          '${_when(a.start.isBefore(b.start) ? b.start : a.start)}',
          a.start);
    }
  }

  final confirmed = [
    for (final b in board.bookings)
      if (b.confirmed && !b.offsite && b.pitchId != null && inWeek(b.start)) b
  ];

  for (final b in confirmed) {
    // Booked on a closed pitch.
    final shut = board.closureOn(b.pitchId!, b.start);
    if (shut != null) {
      add(
          true,
          '${c.titleOf(b)} is on ${where(b)}, which is closed'
          '${shut.reason.isEmpty ? '' : ' (${shut.reason})'}, ${_when(b.start)}',
          b.start);
    }

    // At a time the pitch can't be used (outside held slots, no lights...).
    final s = minutesOf(b.start), e = s + b.end.difference(b.start).inMinutes;
    final blocked = board
        .blocksOn(b.pitchId!, b.start.weekday)
        .any((x) => x.slot.opens < e && s < x.slot.closes);
    if (blocked) {
      add(
          false,
          '${c.titleOf(b)} on ${where(b)} is at an unavailable time, '
          '${_when(b.start)}',
          b.start);
    }

    // A match with no referee or dressing rooms.
    if (b.kind == 'match') {
      final miss = [
        if (b.referee.trim().isEmpty) 'referee',
        if (b.dressingRooms.trim().isEmpty) 'dressing rooms',
      ];
      if (miss.isNotEmpty) {
        add(
            false,
            '${c.titleOf(b)} has no ${miss.join(' or ')}, ${_when(b.start)}',
            b.start);
      }
    }

    // A group's name typed into One-off instead of picked as the group.
    if (b.groupId == null && b.teamId == null && b.title.trim().isNotEmpty) {
      final t = _norm(b.title);
      for (final g in board.groups) {
        if (_norm(g.name) == t) {
          add(
              false,
              '"${b.title}" is typed in One-off; pick the group ${g.label} '
              'so it counts for that group, ${_when(b.start)}',
              b.start);
          break;
        }
      }
    }
  }

  // Home matches and sessions still waiting for a pitch.
  for (final i in board.inbox(clubName: c.club.name, season: c.season)) {
    if (!inWeek(i.start) || dayOf(i.start).isBefore(c.today)) continue;
    add(i.kind == 'match', '${i.title} has no pitch yet, ${_when(i.start)}',
        i.start);
  }

  if (c.unreadChanges > 0) {
    out.add((
      monday.add(const Duration(days: 9)),
      PitchIssue(false,
          '${c.unreadChanges} change${c.unreadChanges == 1 ? '' : 's'} to official fixtures not looked at yet (Fixtures tab)')
    ));
  }

  out.sort((a, b) =>
      a.$2.must != b.$2.must ? (a.$2.must ? -1 : 1) : a.$1.compareTo(b.$1));
  return [for (final (_, i) in out) i];
}

/// What the list sheet hands back.
enum PitchCheckChoice { publish, close, show }

/// The list of problems, with Email me this list, Publish anyway and Close.
/// "Show" on a row pops with [PitchCheckChoice.show] and the day in [shown].
class PitchCheckSheet extends StatefulWidget {
  const PitchCheckSheet(
      {super.key, required this.c, required this.issues, required this.onShow});
  final PitchController c;
  final List<PitchIssue> issues;
  final ValueChanged<DateTime> onShow;

  @override
  State<PitchCheckSheet> createState() => _PitchCheckSheetState();
}

class _PitchCheckSheetState extends State<PitchCheckSheet> {
  PitchController get c => widget.c;
  List<PitchIssue> get issues => widget.issues;
  ValueChanged<DateTime> get onShow => widget.onShow;

  /// Email button: null = not sent, '' = sending, else the address it went
  /// to. One send per list, so it can't be pressed five times (Ken
  /// 2026-12-18).
  String? _sentTo;
  String? _emailError;

  String get _weekLabel {
    final m = c.monday;
    return '${m.day} ${kMonths[m.month - 1]}';
  }

  Future<void> _email() async {
    if (_sentTo != null) return;
    setState(() {
      _sentTo = '';
      _emailError = null;
    });
    try {
      final to = await c.api.emailCheck(c.club.clubId, c.monday, [
        for (final i in issues)
          {
            'must': i.must,
            'text': i.text,
            if (i.day != null)
              'day':
                  '${i.day!.year}-${i.day!.month.toString().padLeft(2, '0')}-${i.day!.day.toString().padLeft(2, '0')}',
          }
      ]);
      if (mounted) setState(() => _sentTo = to.isEmpty ? 'you' : to);
    } catch (_) {
      if (mounted) {
        setState(() {
          _sentTo = null;
          _emailError = "The email didn't send. Try again.";
        });
      }
    }
  }

  Widget _emailButton() {
    final sent = _sentTo;
    if (sent == null) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        PitchButton('Email me this list',
            outline: c.club.accent, onTap: _email),
        if (_emailError != null)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text(_emailError!, style: PT.inter(13.5, color: PT.redText)),
          ),
      ]);
    }
    if (sent.isEmpty) {
      return Container(
        padding: const EdgeInsets.symmetric(vertical: 14),
        alignment: Alignment.center,
        decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: PT.line)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          SizedBox(
              width: 16,
              height: 16,
              child: CircularProgressIndicator(
                  strokeWidth: 2, color: c.club.accent)),
          const SizedBox(width: 10),
          Text('Sending…', style: PT.inter(15, color: PT.muted)),
        ]),
      );
    }
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 14),
      decoration: BoxDecoration(
          color: PT.green.withValues(alpha: 0.10),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: PT.green)),
      child: Row(children: [
        Icon(Icons.check_circle, color: PT.green, size: 20),
        const SizedBox(width: 10),
        Expanded(
            child: Text('Emailed to $sent',
                style: PT.inter(15, weight: FontWeight.w600))),
      ]),
    );
  }

  Widget _section(String title, Color colour, List<PitchIssue> list,
          BuildContext context) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
          padding: const EdgeInsets.only(top: 14, bottom: 6),
          child: Row(children: [
            Container(
                width: 10,
                height: 10,
                decoration:
                    BoxDecoration(color: colour, shape: BoxShape.circle)),
            const SizedBox(width: 8),
            Text('$title (${list.length})',
                style: PT.inter(15, weight: FontWeight.w700)),
          ]),
        ),
        for (final i in list)
          Container(
            margin: const EdgeInsets.only(bottom: 6),
            padding: const EdgeInsets.fromLTRB(12, 10, 6, 10),
            decoration: BoxDecoration(
                color: PT.bg,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: PT.line)),
            child: Row(children: [
              Expanded(child: Text(i.text, style: PT.inter(14))),
              if (i.day != null)
                TextButton(
                    onPressed: () {
                      Navigator.pop(context, PitchCheckChoice.show);
                      onShow(i.day!);
                    },
                    child: Text('Show',
                        style: PT.inter(14,
                            weight: FontWeight.w600, color: c.club.accent))),
            ]),
          ),
      ]);

  @override
  Widget build(BuildContext context) {
    final must = issues.where((i) => i.must).toList();
    final worth = issues.where((i) => !i.must).toList();
    final h = MediaQuery.sizeOf(context).height;
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
                issues.isEmpty
                    ? 'No problems found'
                    : '${issues.length} thing${issues.length == 1 ? '' : 's'} to look at',
                style: PT.tight(20)),
            const SizedBox(height: 4),
            Text('Week of $_weekLabel', style: PT.inter(14, color: PT.muted)),
            if (issues.isNotEmpty)
              ConstrainedBox(
                constraints: BoxConstraints(maxHeight: h * 0.55),
                child: SingleChildScrollView(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (must.isNotEmpty)
                          _section('Must look at', PT.redText, must, context),
                        if (worth.isNotEmpty)
                          _section(
                              'Worth a look', PT.amberText, worth, context),
                      ]),
                ),
              ),
            const SizedBox(height: 16),
            if (issues.isNotEmpty) ...[
              _emailButton(),
              const SizedBox(height: 8),
            ],
            Row(children: [
              Expanded(
                  child: PitchButton('Close',
                      onTap: () =>
                          Navigator.pop(context, PitchCheckChoice.close))),
              const SizedBox(width: 8),
              Expanded(
                  child: PitchButton(
                      issues.isEmpty ? 'Publish' : 'Publish anyway',
                      accent: c.club.accent,
                      onTap: () =>
                          Navigator.pop(context, PitchCheckChoice.publish))),
            ]),
          ]),
    );
  }
}
