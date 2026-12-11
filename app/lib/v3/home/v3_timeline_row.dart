// One row of the v3 Events timeline: the day (first row of a day), the rail
// with its dot, then the event card: crest and team, reply, squad, title
// and tags, time and venue, attendance bar and counts (option A, Ken
// 2026-12-11).
// Spec: docs/design/home-v3/HOME-V3-DESIGN.md §5.3 to §5.10, §6.
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '/backend/schema/structs/index.dart';
import '../v3_crest_image.dart';
import '../v3_theme.dart';
import 'v3_home_data.dart';

/// Where the rail sits, measured from the row's left edge: 44 px day column,
/// 4 px gap, then the centre of the 24 px dot column.
const double kRailDayWidth = 32;
const double kRailDotWidth = 20;
const double kRailGap = 4;
const double kRailX = kRailDayWidth + kRailGap + kRailDotWidth / 2;

Color get _railFaint => V3.green.withValues(alpha: .18);
const Color _mutedSpec = Color(0xFFA1A1A2);
const Color _faint = Color(0xFF7D828B);
const Color _softRed = Color(0xFFC2545A);
const Color _softRedText = Color(0xFFE98C90);

class V3TimelineRow extends StatelessWidget {
  const V3TimelineRow({
    super.key,
    required this.item,
    required this.now,
    required this.isCoach,
    required this.busy,
    required this.firstRow,
    required this.nextDayGreen,
    this.crestUrl,
    required this.clubName,
    required this.onTap,
    required this.onReply,
  });

  final TimelineItem item;
  final DateTime now;
  final bool isCoach; // role 30+ on this team: three equal-weight numbers
  final bool busy; // a reply is being saved
  final bool firstRow; // the rail starts solid green and fades over 120 px
  final bool nextDayGreen; // this row's day numeral is the next event's day
  final String? crestUrl;
  final String clubName;
  final VoidCallback onTap;
  final void Function(int responseId) onReply;

  EventsStruct get e => item.event!;

  @override
  Widget build(BuildContext context) {
    final cancelled = isCancelled(e);
    final top = item.showDay ? 14.0 : 8.0;
    // Each event on its own card so the rows stand apart (Ken, 2026-11-11:
    // they rolled into one; a line between days was tried and dropped).
    return Padding(
      padding: EdgeInsets.only(top: top, bottom: 4),
      child: _RailRow(
        firstRow: firstRow,
        extendUp: top,
        day: item.showDay ? _DayMarker(item.day, green: nextDayGreen) : null,
        dot: _Dot(
          next: item.isNext && !cancelled,
          cancelled: cancelled,
          quiet: false,
        ),
        child: Material(
          color: V3.card,
          borderRadius: BorderRadius.circular(16),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(14, 12, 14, 13),
              child: _body(cancelled),
            ),
          ),
        ),
      ),
    );
  }

  // Option A (Ken, 2026-12-11, mock-ups app-v3/events-redesign/optA-*.png):
  // small crest and team with the reply at the right, the squad pill, the
  // title with its tags, time and venue on one line, then a thin bar with
  // the counts beside it.
  Widget _body(bool cancelled) {
    final asksReplies = !cancelled && e.requestAttendance;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.only(top: 1),
              child: Opacity(opacity: cancelled ? .45 : 1, child: _crest()),
            ),
            const SizedBox(width: 7),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(top: 3),
                child: _teamTitle(cancelled),
              ),
            ),
            if (asksReplies) ...[
              const SizedBox(width: 8),
              _replyControl(),
            ],
          ],
        ),
        if (_hasSquad) ...[
          const SizedBox(height: 7),
          _squadPill(cancelled),
        ],
        const SizedBox(height: 5),
        _title(cancelled),
        const SizedBox(height: 4),
        _times(cancelled),
        if (_venueOwnLine(cancelled)) ...[
          const SizedBox(height: 3),
          _location(),
        ],
        if (asksReplies) ...[
          const SizedBox(height: 11),
          _footer(),
        ],
      ],
    );
  }

  // The title with its tags flowing after it: Match (ties in with the
  // white calendar dot), Paid, Cancelled. A very long title is shortened
  // here rather than with maxLines, which could cut a tag off with it.
  Widget _title(bool cancelled) {
    final full = e.eventTitle.trim();
    final title = full.length > 64 ? '${full.substring(0, 63).trim()}…' : full;
    final tags = [
      if (isMatchEvent(e))
        _Tag(
          'Match',
          color: cancelled ? _faint : V3.text,
          line: cancelled ? V3.barGrey : const Color(0xFF6A707B),
        ),
      if (!cancelled && e.paymentRequired && e.eventPaid)
        const _Tag('Paid', color: V3.green, line: Color(0xFF5D8A22)),
      if (cancelled)
        const _Tag('Cancelled', color: _softRedText, line: Color(0xFF8A3D42)),
    ];
    return Text.rich(
      TextSpan(
        children: [
          TextSpan(
            text: title,
            style: cancelled
                ? const TextStyle(decoration: TextDecoration.lineThrough)
                : null,
          ),
          for (final tag in tags)
            WidgetSpan(
              alignment: PlaceholderAlignment.middle,
              child: Padding(
                padding: const EdgeInsets.only(left: 7),
                child: tag,
              ),
            ),
        ],
      ),
      style: V3.inter(
        17,
        weight: FontWeight.w600,
        color: cancelled ? _faint : V3.text,
        height: 1.3,
      ),
    );
  }

  String get _venue => e.locationName.trim();
  bool _hasMeet(bool cancelled) => e.meetTime.trim().isNotEmpty && !cancelled;

  // With a meet time the two times fill the line, so the venue goes under.
  bool _venueOwnLine(bool cancelled) =>
      _hasMeet(cancelled) && _venue.isNotEmpty;

  TextStyle _timeStyle(Color color) => V3
      .tight(16, weight: FontWeight.w700, color: color, height: 1.2)
      .copyWith(fontFeatures: const [FontFeature.tabularFigures()]);

  // "17:00 · DCC Astro", with the countdown after the time on the next
  // event. With a meet time: "Meet 09:30 · Starts 10:00", meet in white and
  // the start in green (Ken, 2026-11-11).
  Widget _times(bool cancelled) {
    final t = item.time;
    final cd = item.isNext && !cancelled ? countdown(t, now) : '';
    final countdownText = Text(
      cd,
      style: V3.inter(13, weight: FontWeight.w700, color: V3.green),
    );
    if (_hasMeet(cancelled)) {
      return Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 6,
        runSpacing: 2,
        children: [
          _timePair('Meet', e.meetTime.trim(), V3.text),
          Text('·', style: V3.inter(14, color: _mutedSpec)),
          _timePair('Starts', hhmm(t), V3.green),
          if (cd.isNotEmpty) countdownText,
        ],
      );
    }
    final place = cancelled ? _faint : _mutedSpec;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.baseline,
      textBaseline: TextBaseline.alphabetic,
      children: [
        Text(hhmm(t), style: _timeStyle(cancelled ? _faint : V3.text)),
        if (cd.isNotEmpty) ...[
          const SizedBox(width: 6),
          countdownText,
        ],
        if (_venue.isNotEmpty) ...[
          Text(' · ', style: V3.inter(14, color: place)),
          Flexible(
            child: Text(
              _venue,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: V3.inter(14, color: place),
            ),
          ),
        ],
      ],
    );
  }

  // A small grey label then a bold time, e.g. "Meet 17:00".
  Widget _timePair(String label, String time, Color color) {
    return Text.rich(
      TextSpan(
        children: [
          TextSpan(text: '$label ', style: V3.inter(13, color: _mutedSpec)),
          TextSpan(text: time, style: _timeStyle(color)),
        ],
      ),
    );
  }

  // Display only: a tap anywhere on the card opens the event (Ken,
  // 2026-11-12: the venue no longer opens maps from Home).
  Widget _location() {
    return Row(
      children: [
        const Icon(Icons.location_on, size: 14, color: _faint),
        const SizedBox(width: 5),
        Expanded(
          child: Text(
            _venue,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: V3.inter(14, color: _mutedSpec),
          ),
        ),
      ],
    );
  }

  // Crest from clubs.crest; a circle with the club's initial when missing
  // (never the CoachSmart icon).
  Widget _crest() {
    final initial = clubName.isNotEmpty ? clubName[0].toUpperCase() : '?';
    final fallback = Container(
      width: 20,
      height: 20,
      alignment: Alignment.center,
      decoration: const BoxDecoration(
        color: Color(0xFF2A2F39),
        shape: BoxShape.circle,
      ),
      child: Text(
        initial,
        style: V3.tight(11, weight: FontWeight.w700, color: _mutedSpec),
      ),
    );
    return V3CrestImage(crestUrl, size: 20, fallback: fallback);
  }

  // The team beside its crest, quiet grey so the title leads (option A).
  Widget _teamTitle(bool cancelled) {
    return Text(
      e.teamName,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: V3.inter(
        12.5,
        weight: FontWeight.w600,
        color: cancelled ? _faint : _mutedSpec,
        height: 1.3,
        letterSpacing: .2,
      ),
    );
  }

  bool get _hasSquad => e.squadName.isNotEmpty && e.squadId != 0;

  // The squad on its own line as a green-outlined pill with its image
  // (Ken, 2026-11-11: make it stand out).
  Widget _squadPill(bool cancelled) {
    final hasImage = e.squadImage.isNotEmpty;
    return Container(
      padding: EdgeInsets.fromLTRB(hasImage ? 5 : 9, 2, 9, 2),
      decoration: BoxDecoration(
        border: Border.all(
          color: cancelled ? V3.barGrey : V3.green,
          width: 1.5,
        ),
        borderRadius: BorderRadius.circular(9),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (hasImage)
            Padding(
              padding: const EdgeInsets.only(right: 6),
              child: ClipOval(
                child: Image.network(
                  e.squadImage,
                  width: 15,
                  height: 15,
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) =>
                      const SizedBox(width: 15, height: 15),
                ),
              ),
            ),
          Text(
            e.squadName,
            style: V3.inter(
              13,
              weight: FontWeight.w600,
              color: cancelled ? _faint : V3.text,
            ),
          ),
        ],
      ),
    );
  }

  Widget _footer() {
    return Row(
      children: [
        Expanded(child: _bar()),
        const SizedBox(width: 12),
        _counts(),
      ],
    );
  }

  // Attendance as one thin bar: green attending, grey no reply, soft red
  // declined (Ken, 2026-11-11, replacing the dial; thinner with option A).
  Widget _bar() {
    final a = e.acceptedCount, n = e.noResponseCount, d = e.declinedCount;
    final total = a + n + d;
    Widget part(int flex, Color color) => Expanded(
          flex: flex,
          child: Container(
            decoration: BoxDecoration(
              color: color,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
        );
    final parts = [
      if (a > 0) part(a, V3.green),
      if (n > 0) part(n, const Color(0xFF434853)),
      if (d > 0) part(d, _softRed),
    ];
    return Semantics(
      label: attendanceLabel(e),
      child: SizedBox(
        height: 4,
        child: total == 0
            ? Container(
                decoration: BoxDecoration(
                  color: V3.text.withValues(alpha: .12),
                  borderRadius: BorderRadius.circular(2),
                ),
              )
            : Row(
                children: [
                  for (var i = 0; i < parts.length; i++) ...[
                    if (i > 0) const SizedBox(width: 2),
                    parts[i],
                  ],
                ],
              ),
      ),
    );
  }

  // Three small dots (green, grey, red) with the totals beside them.
  Widget _counts() {
    Widget item(Color dot, int n) => Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
            ),
            const SizedBox(width: 4),
            Text(
              '$n',
              style: V3
                  .inter(
                12.5,
                weight: FontWeight.w600,
                color: const Color(0xFFC9CCD1),
                height: 1.2,
              )
                  .copyWith(
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ],
        );
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        item(V3.green, e.acceptedCount),
        const SizedBox(width: 9),
        item(const Color(0xFF6A707B), e.noResponseCount),
        const SizedBox(width: 9),
        item(_softRed, e.declinedCount),
      ],
    );
  }

  // ✓ / ✕ pair until answered, then a Going or Not going pill; nothing when
  // there is no reply and no buttons to give one (Ken, 2026-11-11).
  Widget _replyControl() {
    if (e.responseId == 3) {
      return _pill(Icons.check_rounded, 'Going', V3.green, 'Attending');
    }
    if (e.responseId == 4) {
      return _pill(Icons.close_rounded, 'Not going', _softRedText, 'Declined');
    }
    if (!canReply(e)) return const SizedBox.shrink();
    Widget button(IconData icon, Color fill, Color ink, int id, String label) =>
        Semantics(
          button: true,
          label: label,
          child: Material(
            color: fill,
            borderRadius: BorderRadius.circular(10),
            child: InkWell(
              onTap: busy ? null : () => onReply(id),
              borderRadius: BorderRadius.circular(10),
              child: SizedBox(
                width: 42,
                height: 34,
                child: Center(
                  child: busy
                      ? SizedBox(
                          width: 13,
                          height: 13,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: ink,
                          ),
                        )
                      : Icon(icon, size: id == 3 ? 21 : 18, color: ink),
                ),
              ),
            ),
          ),
        );
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        button(Icons.check_rounded, V3.green, V3.bg, 3, 'Attending'),
        const SizedBox(width: 6),
        button(Icons.close_rounded, const Color(0xFF2F343E), _softRedText, 4,
            'Declined'),
      ],
    );
  }

  Widget _pill(IconData icon, String text, Color color, String label) =>
      Semantics(
        label: label,
        excludeSemantics: true,
        child: Container(
          padding: const EdgeInsets.fromLTRB(8, 5, 10, 5),
          decoration: BoxDecoration(
            color: (color == V3.green ? V3.green : _softRed)
                .withValues(alpha: color == V3.green ? .14 : .16),
            borderRadius: BorderRadius.circular(13),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 14, color: color),
              const SizedBox(width: 4),
              Text(
                text,
                style: V3.inter(12, weight: FontWeight.w700, color: color),
              ),
            ],
          ),
        ),
      );
}

/// Today's "Nothing on today" row (design §6.6).
class V3QuietDayRow extends StatelessWidget {
  const V3QuietDayRow({super.key, required this.day, required this.firstRow});

  final DateTime day;
  final bool firstRow;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 14, bottom: 4),
      child: _RailRow(
        firstRow: firstRow,
        extendUp: 14,
        day: _DayMarker(day, green: false),
        dot: const _Dot(next: false, cancelled: false, quiet: true),
        child: Padding(
          padding: const EdgeInsets.only(top: 12, left: 4),
          child: Text(
            'Nothing on today',
            style: V3.inter(15, color: _mutedSpec),
          ),
        ),
      ),
    );
  }
}

/// Lays out `44 | 24 | 1fr` with the rail drawn behind the dot column so
/// consecutive rows join into one continuous line.
class _RailRow extends StatelessWidget {
  const _RailRow({
    required this.firstRow,
    required this.extendUp,
    required this.day,
    required this.dot,
    required this.child,
  });

  final bool firstRow;
  final double extendUp; // the row's top padding; the rail covers it too
  final Widget? day;
  final Widget dot;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Positioned(
          left: kRailX - 1,
          top: -extendUp,
          bottom: -4,
          width: 2,
          child: _Rail(fadeFromTop: firstRow),
        ),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(width: kRailDayWidth, child: day ?? const SizedBox()),
            const SizedBox(width: kRailGap),
            SizedBox(
              width: kRailDotWidth,
              child: Padding(
                // Level with the crest and team line of the card.
                padding: const EdgeInsets.only(top: 16),
                child: Center(child: dot),
              ),
            ),
            const SizedBox(width: kRailGap),
            Expanded(child: child),
          ],
        ),
      ],
    );
  }
}

class _Rail extends StatelessWidget {
  const _Rail({required this.fadeFromTop});
  final bool fadeFromTop;

  @override
  Widget build(BuildContext context) {
    if (!fadeFromTop) return Container(color: _railFaint);
    return LayoutBuilder(
      builder: (context, c) {
        final h = c.maxHeight.isFinite && c.maxHeight > 0 ? c.maxHeight : 120.0;
        final stop = math.min(1.0, 120 / h);
        return Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [V3.green, _railFaint, _railFaint],
              stops: [0, stop, 1],
            ),
          ),
        );
      },
    );
  }
}

class _DayMarker extends StatelessWidget {
  const _DayMarker(this.day, {required this.green});
  final DateTime day;
  final bool green;

  static const _wd = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

  @override
  Widget build(BuildContext context) {
    // Weekday over the number, both green on the next event's day (option
    // A, Ken 2026-12-11).
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Column(
        children: [
          Text(
            _wd[day.weekday - 1],
            style: V3.inter(
              10,
              weight: FontWeight.w700,
              color: green ? V3.green : _mutedSpec,
              letterSpacing: .6,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            '${day.day}',
            style: V3
                .tight(
              21,
              weight: FontWeight.w800,
              color: green ? V3.green : V3.text,
              height: 1.1,
            )
                .copyWith(
              letterSpacing: -0.5,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ],
      ),
    );
  }
}

/// The rail dot. The next event's dot pulses (unless the system asks for
/// reduced motion); other events get a ringed dot; cancelled a muted ring.
class _Dot extends StatefulWidget {
  const _Dot({
    required this.next,
    required this.cancelled,
    required this.quiet,
  });
  final bool next;
  final bool cancelled;
  final bool quiet;

  @override
  State<_Dot> createState() => _DotState();
}

class _DotState extends State<_Dot> with SingleTickerProviderStateMixin {
  AnimationController? _c;

  @override
  void initState() {
    super.initState();
    if (widget.next) {
      _c = AnimationController(
        vsync: this,
        duration: const Duration(milliseconds: 2200),
      )..repeat();
    }
  }

  @override
  void didUpdateWidget(covariant _Dot old) {
    super.didUpdateWidget(old);
    if (widget.next && _c == null) {
      _c = AnimationController(
        vsync: this,
        duration: const Duration(milliseconds: 2200),
      )..repeat();
    } else if (!widget.next && _c != null) {
      _c!.dispose();
      _c = null;
    }
  }

  @override
  void dispose() {
    _c?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.quiet) {
      return Container(
        width: 8,
        height: 8,
        margin: const EdgeInsets.only(top: 3),
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: V3.bg,
          border: Border.all(color: _mutedSpec.withValues(alpha: .5), width: 2),
        ),
      );
    }
    if (!widget.next) {
      return Container(
        width: 12,
        height: 12,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: V3.bg,
          border: Border.all(
            color: widget.cancelled ? _mutedSpec : V3.green,
            width: 2,
          ),
        ),
      );
    }
    final solid = Container(
      width: 14,
      height: 14,
      decoration: const BoxDecoration(shape: BoxShape.circle, color: V3.green),
    );
    final reduce = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final c = _c;
    if (reduce || c == null) return solid;
    return AnimatedBuilder(
      animation: c,
      builder: (context, _) {
        // 0 → 9 px ring, green 55 % → 0, over the first 70 % of the cycle.
        final p = math.min(1.0, c.value / .7);
        return Container(
          width: 14,
          height: 14,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: V3.green,
            boxShadow: [
              BoxShadow(
                color: V3.green.withValues(alpha: .55 * (1 - p)),
                spreadRadius: 9 * p,
              ),
            ],
          ),
        );
      },
    );
  }
}

/// A small outlined tag after the title: MATCH, PAID, CANCELLED.
class _Tag extends StatelessWidget {
  const _Tag(this.text, {required this.color, required this.line});
  final String text;
  final Color color;
  final Color line;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(5),
        border: Border.all(color: line, width: 1),
      ),
      child: Text(
        text.toUpperCase(),
        style: V3.inter(
          10,
          weight: FontWeight.w700,
          color: color,
          letterSpacing: .8,
          height: 1.2,
        ),
      ),
    );
  }
}
