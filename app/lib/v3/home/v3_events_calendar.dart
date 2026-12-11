// The Events calendar (Ken, 2026-12-11): a week of days over the events with
// an All button at the top left, arrows to step a week, and a Month button
// (or a drag on the handle) that slides the week down into the whole month.
// One dot per event under a day: white for a match, green for the rest, and
// a number from four events up. Mock-ups: app-v3/events-redesign/.
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../v3_theme.dart';
import 'v3_home_data.dart';

const double kCalHeader = 44;
const double kCalLetters = 18;
const double kCalRow = 42;
const double kCalLegend = 24;
const double kCalHandle = 18;

class V3EventsCalendar extends StatelessWidget {
  const V3EventsCalendar({
    super.key,
    required this.today,
    required this.week,
    required this.month,
    required this.selected,
    required this.monthMode,
    required this.open,
    required this.dots,
    required this.onAll,
    required this.onDay,
    required this.onStep,
    required this.onToday,
    required this.onToggle,
  });

  /// Today's date; earlier days are greyed out and cannot be picked (the
  /// events list only holds today onwards).
  final DateTime today;

  /// The Monday of the week shown while the month is closed.
  final DateTime week;

  /// The first of the month shown while the month is open.
  final DateTime month;

  /// The picked day, or null for All.
  final DateTime? selected;

  /// Month is open (or opening); false once Week is asked for.
  final bool monthMode;

  /// 0 = one week showing, 1 = the whole month; in between while it slides.
  final double open;

  /// One entry per event on a day, true for a match (see [eventDots]).
  final Map<DateTime, List<bool>> dots;

  final VoidCallback onAll;
  final ValueChanged<DateTime> onDay;

  /// -1 / +1: a week back or on, or a month while the month is open.
  final ValueChanged<int> onStep;
  final VoidCallback onToday;

  /// true to open the month, false to go back to the week.
  final ValueChanged<bool> onToggle;

  /// The calendar's height for a month at a point in the slide.
  static double height(DateTime month, double open) =>
      kCalHeader +
      kCalLetters +
      kCalRow * (1 + (monthRows(month) - 1) * open) +
      kCalLegend * open +
      kCalHandle;

  bool get _showMonth => monthMode || open > 0;

  /// The period on screen holds today, so there is nowhere earlier to go.
  bool get _current => monthMode
      ? sameDay(monthStart(month), monthStart(today))
      : sameDay(week, weekStart(today));

  static String _range(DateTime monday) {
    final sunday = addDays(monday, 6);
    final end = DateFormat('d MMM').format(sunday);
    return monday.month == sunday.month
        ? '${monday.day} – $end'
        : '${DateFormat('d MMM').format(monday)} – $end';
  }

  @override
  Widget build(BuildContext context) {
    final rows = _showMonth ? monthRows(month) : 1;
    final gridStart = _showMonth ? monthGridStart(month) : week;
    // The week on screen stays where it is while the month slides out
    // around it.
    final weekRow =
        _showMonth ? (daysBetween(gridStart, week) ~/ 7).clamp(0, rows - 1) : 0;
    final gridHeight = kCalRow * (1 + (rows - 1) * open);
    var dragged = 0.0;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onVerticalDragStart: (_) => dragged = 0,
      onVerticalDragUpdate: (d) => dragged += d.delta.dy,
      onVerticalDragEnd: (d) {
        final v = d.primaryVelocity ?? 0;
        if (dragged > 18 || v > 250) {
          if (!monthMode) onToggle(true);
        } else if (dragged < -18 || v < -250) {
          if (monthMode) onToggle(false);
        }
      },
      onHorizontalDragEnd: (d) {
        final v = d.primaryVelocity ?? 0;
        if (v < -200) onStep(1);
        if (v > 200 && !_current) onStep(-1);
      },
      child: ColoredBox(
        color: V3.bg,
        child: SizedBox(
          height: height(month, open),
          child: Column(
            children: [
              SizedBox(height: kCalHeader, child: _header()),
              SizedBox(
                height: kCalLetters + gridHeight,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SizedBox(width: 12),
                    _allButton(),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Column(
                        children: [
                          SizedBox(height: kCalLetters, child: _letters()),
                          SizedBox(
                            height: gridHeight,
                            child: ClipRect(
                              child: OverflowBox(
                                alignment: Alignment.topCenter,
                                minHeight: rows * kCalRow,
                                maxHeight: rows * kCalRow,
                                child: Transform.translate(
                                  offset: Offset(
                                      0, -weekRow * kCalRow * (1 - open)),
                                  child: Column(
                                    children: [
                                      for (var r = 0; r < rows; r++)
                                        SizedBox(
                                          height: kCalRow,
                                          child: Row(
                                            children: [
                                              for (var c = 0; c < 7; c++)
                                                Expanded(
                                                  child: _cell(addDays(
                                                      gridStart, r * 7 + c)),
                                                ),
                                            ],
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                  ],
                ),
              ),
              SizedBox(
                height: kCalLegend * open,
                child: open == 0
                    ? null
                    : ClipRect(
                        child: OverflowBox(
                          alignment: Alignment.topCenter,
                          minHeight: kCalLegend,
                          maxHeight: kCalLegend,
                          child: Opacity(opacity: open, child: _legend()),
                        ),
                      ),
              ),
              SizedBox(height: kCalHandle, child: _handle()),
            ],
          ),
        ),
      ),
    );
  }

  // ---- header: title, Today, Month / Week, arrows --------------------------

  Widget _header() {
    String title;
    var sub = '';
    if (monthMode) {
      title = DateFormat('MMMM').format(month);
      sub = '${month.year}';
    } else {
      final ahead = daysBetween(weekStart(today), week) ~/ 7;
      if (ahead == 0) {
        title = 'This week';
        sub = _range(week);
      } else if (ahead == 1) {
        title = 'Next week';
      } else {
        title = _range(week);
      }
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 4, 12, 8),
      child: Row(
        children: [
          Expanded(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                children: [
                  Text(title, style: V3.tight(17, weight: FontWeight.w700)),
                  if (sub.isNotEmpty) ...[
                    const SizedBox(width: 7),
                    Text(sub, style: V3.inter(13, color: V3.muted)),
                  ],
                ],
              ),
            ),
          ),
          if (!_current) ...[
            const SizedBox(width: 6),
            _HeaderButton(
              label: 'Back to today',
              padding: const EdgeInsets.symmetric(horizontal: 10),
              onTap: onToday,
              child: Text('Today',
                  style:
                      V3.inter(13, weight: FontWeight.w700, color: V3.green)),
            ),
          ],
          const SizedBox(width: 6),
          _HeaderButton(
            label: monthMode ? 'Show one week' : 'Show the month',
            outlined: true,
            onTap: () => onToggle(!monthMode),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(monthMode ? 'Week' : 'Month',
                    style: V3.inter(13, weight: FontWeight.w700)),
                const SizedBox(width: 2),
                Icon(
                    monthMode
                        ? Icons.keyboard_arrow_up_rounded
                        : Icons.keyboard_arrow_down_rounded,
                    size: 20,
                    color: V3.green),
              ],
            ),
          ),
          const SizedBox(width: 6),
          _HeaderButton(
            label: monthMode ? 'Month before' : 'Week before',
            square: true,
            onTap: _current ? null : () => onStep(-1),
            child: Icon(Icons.chevron_left_rounded,
                size: 22, color: _current ? const Color(0xFF4D525B) : V3.green),
          ),
          const SizedBox(width: 6),
          _HeaderButton(
            label: monthMode ? 'Next month' : 'Next week',
            square: true,
            onTap: () => onStep(1),
            child: const Icon(Icons.chevron_right_rounded,
                size: 22, color: V3.green),
          ),
        ],
      ),
    );
  }

  // ---- All ----------------------------------------------------------------

  Widget _allButton() {
    final on = selected == null;
    return SizedBox(
      width: 50,
      height: kCalLetters + kCalRow - 2,
      child: Semantics(
        button: true,
        selected: on,
        label: monthMode ? 'All month' : 'All week',
        child: Material(
          color: on ? V3.green : V3.card,
          borderRadius: BorderRadius.circular(13),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onAll,
            child: ExcludeSemantics(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text('All',
                      style: V3.inter(15,
                          weight: FontWeight.w700,
                          color: on ? V3.bg : V3.text,
                          height: 1.1)),
                  const SizedBox(height: 2),
                  Text(monthMode ? 'month' : 'week',
                      style: V3.inter(10,
                          weight: FontWeight.w600,
                          color: on ? const Color(0xFF2C3D12) : V3.muted,
                          height: 1.1)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  // ---- weekday letters ------------------------------------------------------

  static const _wd = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

  Widget _letters() {
    // Today's letter is green while its week is the one showing.
    final todayColumn =
        !_showMonth && sameDay(week, weekStart(today)) ? today.weekday - 1 : -1;
    return ExcludeSemantics(
      child: Row(
        children: [
          for (var c = 0; c < 7; c++)
            Expanded(
              child: Center(
                child: Text(
                  _wd[c],
                  style: V3.inter(10,
                      weight: FontWeight.w700,
                      color: c == todayColumn ? V3.green : V3.muted,
                      letterSpacing: .5,
                      height: 1.1),
                ),
              ),
            ),
        ],
      ),
    );
  }

  // ---- one day ----------------------------------------------------------------

  Widget _cell(DateTime d) {
    final outside = _showMonth && d.month != month.month;
    final past = d.isBefore(today);
    final isToday = sameDay(d, today);
    final on = selected != null && sameDay(d, selected!);
    final list = dots[d] ?? const <bool>[];
    // A day of another month can only be picked from the week view.
    final enabled = !past && !(outside && monthMode);
    final fade = past ? .38 : (outside ? 1 - .7 * open : 1.0);
    final events = list.isEmpty
        ? 'no events'
        : (list.length == 1 ? '1 event' : '${list.length} events');
    return Semantics(
      button: enabled,
      selected: on,
      label: '${DateFormat('EEEE d MMMM').format(d)}, $events',
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: enabled ? () => onDay(d) : null,
        child: ExcludeSemantics(
          child: Opacity(
            opacity: fade,
            child: Container(
              margin: const EdgeInsets.symmetric(horizontal: 1.5, vertical: 1),
              decoration: BoxDecoration(
                color: on ? V3.green : Colors.transparent,
                borderRadius: BorderRadius.circular(11),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    '${d.day}',
                    maxLines: 1,
                    softWrap: false,
                    overflow: TextOverflow.visible,
                    style: V3
                        .tight(17,
                            weight: FontWeight.w700,
                            color: on ? V3.bg : (isToday ? V3.green : V3.text),
                            height: 1.1)
                        .copyWith(
                            fontFeatures: const [FontFeature.tabularFigures()]),
                  ),
                  const SizedBox(height: 3),
                  SizedBox(height: 10, child: _dots(list, on)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// Up to three dots, matches (white) first; from four events a number,
  /// white when any of them is a match.
  Widget _dots(List<bool> list, bool on) {
    if (list.isEmpty) return const SizedBox();
    Color colour(bool match) =>
        on ? (match ? Colors.white : V3.bg) : (match ? V3.text : V3.green);
    if (list.length > 3) {
      return Text(
        '${list.length}',
        style: V3.inter(10,
            weight: FontWeight.w700,
            color: colour(list.any((m) => m)),
            height: 1),
      );
    }
    return Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        for (var i = 0; i < list.length; i++)
          Container(
            width: 5,
            height: 5,
            margin: EdgeInsets.only(left: i == 0 ? 0 : 3),
            decoration:
                BoxDecoration(color: colour(list[i]), shape: BoxShape.circle),
          ),
      ],
    );
  }

  // ---- key under the month, and the handle -------------------------------------

  Widget _legend() {
    Widget item(Color c, String label) => Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: c, shape: BoxShape.circle),
            ),
            const SizedBox(width: 5),
            Text(label,
                style: V3.inter(11.5,
                    weight: FontWeight.w600, color: V3.muted, height: 1.1)),
          ],
        );
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        item(V3.text, 'Match'),
        const SizedBox(width: 14),
        item(V3.green, 'Training and other'),
      ],
    );
  }

  Widget _handle() => Semantics(
        button: true,
        label: monthMode ? 'Show one week' : 'Show the month',
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => onToggle(!monthMode),
          child: Center(
            child: Container(
              width: 38,
              height: 4,
              decoration: BoxDecoration(
                color: const Color(0xFF454B56),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
        ),
      );
}

/// A small rounded button in the calendar's header row.
class _HeaderButton extends StatelessWidget {
  const _HeaderButton({
    required this.label,
    required this.child,
    required this.onTap,
    this.square = false,
    this.outlined = false,
    this.padding = const EdgeInsets.fromLTRB(11, 0, 7, 0),
  });

  final EdgeInsets padding;

  final String label;
  final Widget child;
  final VoidCallback? onTap;
  final bool square;
  final bool outlined;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      enabled: onTap != null,
      label: label,
      child: Material(
        color: V3.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(10),
          side: outlined
              ? const BorderSide(color: Color(0xFF343A45))
              : BorderSide.none,
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: ExcludeSemantics(
            child: Container(
              height: 32,
              width: square ? 32 : null,
              alignment: Alignment.center,
              padding: square ? EdgeInsets.zero : padding,
              child: child,
            ),
          ),
        ),
      ),
    );
  }
}
