// The shared bottom menu (home page and Coaching).
import 'package:coach_smart_v2/v3/home/v3_menu_pill.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  Widget pill({
    VoidCallback? onHome,
    VoidCallback? onEvents,
    VoidCallback? onAdd,
    bool coaching = false,
  }) =>
      V3MenuPill(
        tabs: [
          V3MenuTab('Home', Icons.home_rounded, onHome, badge: 3),
          V3MenuTab('Events', Icons.calendar_month_rounded, onEvents,
              active: !coaching),
          V3MenuTab('Coaching', Icons.menu_book_rounded, null,
              active: coaching),
        ],
        onAdd: onAdd,
      );

  testWidgets('tabs, badge and the + button', (tester) async {
    var home = 0, add = 0;
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            bottomNavigationBar:
                pill(onHome: () => home++, onAdd: () => add++))));
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Events'), findsOneWidget);
    expect(find.text('Coaching'), findsOneWidget);
    expect(find.text('3'), findsOneWidget);
    await tester.tap(find.text('Home'));
    await tester.tap(find.byIcon(Icons.add_rounded));
    expect(home, 1);
    expect(add, 1);
  });

  testWidgets('no + without onAdd', (tester) async {
    await tester
        .pumpWidget(MaterialApp(home: Scaffold(bottomNavigationBar: pill())));
    expect(find.byIcon(Icons.add_rounded), findsNothing);
  });
}
