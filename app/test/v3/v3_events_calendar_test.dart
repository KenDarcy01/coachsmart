import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:coach_smart_v2/backend/schema/structs/index.dart';
import 'package:coach_smart_v2/v3/home/v3_events_calendar.dart';
import 'package:coach_smart_v2/v3/home/v3_home_data.dart';

// Wednesday 9 December 2026, as in the mock-ups.
final today = DateTime(2026, 12, 9);
final now = DateTime(2026, 12, 9, 18, 0);

EventsStruct ev(int id, DateTime t,
        {String type = 'Training', String status = 'active'}) =>
    EventsStruct.fromMap({
      'event_id': id,
      'event_date_time': '${t.toIso8601String()}+00:00',
      'event_date_time_formatted': '',
      'event_title': 'Football Training',
      'event_type': type,
      'event_status': status,
      'team_id': 7,
      'club_id': 1,
    });

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('calendar dates', () {
    test('weeks run Monday to Sunday', () {
      expect(weekStart(DateTime(2026, 12, 9, 18)), DateTime(2026, 12, 7));
      expect(weekStart(DateTime(2026, 12, 7)), DateTime(2026, 12, 7));
      expect(weekStart(DateTime(2026, 12, 13, 23, 59)), DateTime(2026, 12, 7));
      // Across a month and a year end.
      expect(weekStart(DateTime(2027, 1, 2)), DateTime(2026, 12, 28));
    });

    test('a week is seven days on, across the clock change', () {
      // Clocks go back on Sunday 25 October 2026 in Ireland.
      expect(addDays(DateTime(2026, 10, 19), 7), DateTime(2026, 10, 26));
      expect(daysBetween(DateTime(2026, 10, 19), DateTime(2026, 10, 26)), 7);
      expect(daysBetween(DateTime(2026, 12, 9), DateTime(2026, 12, 7)), -2);
    });

    test('month grid', () {
      // December 2026 starts on a Tuesday: 30 Nov to 3 Jan, five rows.
      final dec = DateTime(2026, 12);
      expect(monthGridStart(dec), DateTime(2026, 11, 30));
      expect(monthRows(dec), 5);
      expect(monthEnd(dec), DateTime(2026, 12, 31));
      // February 2027 starts on a Monday and has 28 days: four rows.
      expect(monthRows(DateTime(2027, 2)), 4);
      // May 2027 starts on a Saturday: six rows.
      expect(monthRows(DateTime(2027, 5)), 6);
    });
  });

  group('events for the calendar', () {
    final events = [
      ev(1, DateTime(2026, 12, 9, 20, 15)),
      ev(2, DateTime(2026, 12, 12, 11, 30)),
      ev(3, DateTime(2026, 12, 12, 10, 0), type: 'Match'),
      ev(4, DateTime(2026, 12, 13, 11, 0), type: 'match'),
      ev(5, DateTime(2026, 12, 13, 15, 0), status: 'cancelled'),
      ev(6, DateTime(2026, 12, 14, 18, 30)),
    ];

    test('dots: one per event still on, matches first', () {
      final dots = eventDots(events);
      expect(dots[DateTime(2026, 12, 9)], [false]);
      expect(dots[DateTime(2026, 12, 12)], [true, false]);
      // The cancelled event on the 13th has no dot.
      expect(dots[DateTime(2026, 12, 13)], [true]);
      expect(dots[DateTime(2026, 12, 10)], isNull);
    });

    test('eventsBetween takes both end days in', () {
      final week =
          eventsBetween(events, DateTime(2026, 12, 7), DateTime(2026, 12, 13));
      expect(week.map((e) => e.eventId), [1, 2, 3, 4, 5]);
      final day =
          eventsBetween(events, DateTime(2026, 12, 12), DateTime(2026, 12, 12));
      expect(day.map((e) => e.eventId), [2, 3]);
    });

    test('the next event keeps its mark in a later week', () {
      expect(nextEventIdOf(events), 1);
      final nextWeek =
          eventsBetween(events, DateTime(2026, 12, 14), DateTime(2026, 12, 20));
      final items = buildTimeline(nextWeek, now,
          quietToday: false, nextEventId: nextEventIdOf(events));
      // No "Nothing on today" row and no pulsing dot in next week's list.
      expect(items.length, 1);
      expect(items.single.quiet, isFalse);
      expect(items.single.isNext, isFalse);
    });

    test('a picked day with nothing on today shows the quiet row', () {
      final items = buildTimeline(const [], now, nextEventId: 1);
      expect(items.single.quiet, isTrue);
    });
  });

  // ---- the widget ------------------------------------------------------------

  Widget host({
    DateTime? week,
    DateTime? month,
    DateTime? selected,
    bool monthMode = false,
    Map<DateTime, List<bool>> dots = const {},
    VoidCallback? onAll,
    ValueChanged<DateTime>? onDay,
    ValueChanged<int>? onStep,
    VoidCallback? onToday,
    ValueChanged<bool>? onToggle,
  }) =>
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: V3EventsCalendar(
              today: today,
              week: week ?? DateTime(2026, 12, 7),
              month: month ?? DateTime(2026, 12),
              selected: selected,
              monthMode: monthMode,
              open: monthMode ? 1 : 0,
              dots: dots,
              onAll: onAll ?? () {},
              onDay: onDay ?? (_) {},
              onStep: onStep ?? (_) {},
              onToday: onToday ?? () {},
              onToggle: onToggle ?? (_) {},
            ),
          ),
        ),
      );

  testWidgets('this week: All, seven days, Month button', (tester) async {
    await tester.pumpWidget(host());
    expect(find.text('This week'), findsOneWidget);
    expect(find.text('7 – 13 Dec'), findsOneWidget);
    expect(find.text('All'), findsOneWidget);
    expect(find.text('events'), findsOneWidget);
    for (final d in ['7', '8', '9', '10', '11', '12', '13']) {
      expect(find.text(d), findsOneWidget);
    }
    expect(find.text('14'), findsNothing);
    expect(find.text('Month'), findsOneWidget);
    // Nowhere earlier to go, so no Today button.
    expect(find.text('Today'), findsNothing);
    expect(find.text('Match'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a day can be picked, but not one that has passed',
      (tester) async {
    final picked = <DateTime>[];
    await tester.pumpWidget(host(onDay: picked.add));
    await tester.tap(find.text('10'));
    await tester.tap(find.text('8')); // Tuesday has gone
    expect(picked, [DateTime(2026, 12, 10)]);
  });

  testWidgets('arrows, Month and All call back', (tester) async {
    final steps = <int>[];
    final toggles = <bool>[];
    var all = 0;
    await tester.pumpWidget(host(
        selected: DateTime(2026, 12, 10),
        onStep: steps.add,
        onToggle: toggles.add,
        onAll: () => all++));
    await tester.tap(find.bySemanticsLabel('Next week'));
    // Back is off on the current week.
    await tester.tap(find.bySemanticsLabel('Week before'), warnIfMissed: false);
    await tester.tap(find.text('Month'));
    await tester.tap(find.text('All'));
    expect(steps, [1]);
    expect(toggles, [true]);
    expect(all, 1);
  });

  testWidgets('another week shows Today and lets you go back', (tester) async {
    final steps = <int>[];
    var todayTaps = 0;
    await tester.pumpWidget(host(
        week: DateTime(2026, 12, 14),
        onStep: steps.add,
        onToday: () => todayTaps++));
    expect(find.text('Next week'), findsOneWidget);
    await tester.tap(find.text('Today'));
    await tester.tap(find.bySemanticsLabel('Week before'));
    expect(todayTaps, 1);
    expect(steps, [-1]);
    await tester.pumpWidget(host(week: DateTime(2026, 12, 28)));
    expect(find.text('28 Dec – 3 Jan'), findsOneWidget);
  });

  testWidgets('five events on a day show as a number', (tester) async {
    await tester.pumpWidget(host(dots: {
      DateTime(2026, 12, 12): [true, false, false, false, false],
      DateTime(2026, 12, 10): [false, false],
    }));
    expect(find.text('5'), findsOneWidget);
    expect(find.bySemanticsLabel('Saturday 12 December, 5 events'),
        findsOneWidget);
    expect(find.bySemanticsLabel('Thursday 10 December, 2 events'),
        findsOneWidget);
  });

  testWidgets('month open: whole month, key, Week button', (tester) async {
    final picked = <DateTime>[];
    final toggles = <bool>[];
    await tester.pumpWidget(
        host(monthMode: true, onDay: picked.add, onToggle: toggles.add));
    expect(find.text('December'), findsOneWidget);
    expect(find.text('2026'), findsOneWidget);
    expect(find.text('events'), findsOneWidget);
    expect(find.text('31'), findsOneWidget);
    expect(find.text('Match'), findsOneWidget);
    expect(find.text('Training and other'), findsOneWidget);
    // 30 November heads the grid but belongs to another month.
    await tester.tap(find.text('30').first, warnIfMissed: false);
    await tester.tap(find.text('17'));
    await tester.tap(find.text('Week'));
    expect(picked, [DateTime(2026, 12, 17)]);
    expect(toggles, [false]);
    expect(tester.takeException(), isNull);
  });

  testWidgets('fits a narrow phone', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(week: DateTime(2026, 12, 21)));
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(host(monthMode: true, month: DateTime(2027, 9)));
    expect(tester.takeException(), isNull);
  });
}
