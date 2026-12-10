// A game's phase pictures (games.game_images) and games from every club a
// coach coaches in (Ken 2026-12-10).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coach_smart_v2/v3/coaching/v3_coaching_page.dart';
import 'package:coach_smart_v2/v3/coaching/v3_plan_draft.dart';
import 'package:coach_smart_v2/v3/games/v3_games.dart';

Map<String, dynamic> row(int id, String name,
        {int? clubId, dynamic pictures, String image = ''}) =>
    {
      'game_id': id,
      'game_name': name,
      'game_age': ['U16'],
      'game_code': ['Hurling', 'Camogie'],
      'game_type': ['Drill'],
      'game_skill': ['Strike'],
      'game_how_to_play': '1. Pass 2. Strike',
      'game_image': image,
      'game_images': pictures,
      'club_id': clubId,
    };

const threePhases = [
  {
    'url': 'https://x.test/p1.png',
    'label': 'Phase 1: The pattern',
    'w': 1418,
    'h': 1760
  },
  {'url': 'https://x.test/p2.png', 'label': 'Phase 2: Add defenders'},
  {'url': '', 'label': 'no url: skipped'},
  {'url': 'https://x.test/p3.png', 'label': 'Rotation'},
];

void main() {
  group('pictures model', () {
    test('parses game_images and skips entries with no url', () {
      final g =
          V3Game.fromJson(row(1, 'Diagonal Delivery', pictures: threePhases));
      expect(g.pictures.length, 3);
      expect(g.phasePictures.length, 3);
      expect(g.pictures.first.ratio, closeTo(1760 / 1418, 1e-9));
      expect(g.pictures[1].ratio, 0);
      expect(g.pictures.first.tagAndTitle, ('Phase 1', 'The pattern'));
      expect(g.pictures[2].tagAndTitle, ('', 'Rotation'));
      expect(g.hasContent, isTrue);
      final back = V3Game.fromJson(g.toJson());
      expect(back.pictures.map((p) => p.url), g.pictures.map((p) => p.url));
      expect(back.pictures.first.width, 1418);
    });

    test('one picture, none, null or junk: no phase pictures', () {
      for (final v in [
        null,
        'junk',
        <Object>[],
        [threePhases.first],
        [1, 'a', null],
      ]) {
        expect(V3Game.fromJson(row(1, 'a', pictures: v)).phasePictures, isEmpty,
            reason: '$v');
      }
    });

    test('club names from my_coach_clubs', () {
      expect(
          parseClubNames([
            {'club_id': 12, 'club_name': 'Dublin GAA'},
            {'club_id': null, 'club_name': 'x'},
            'junk',
          ]),
          {12: 'Dublin GAA'});
      expect(parseClubNames(null), isEmpty);
    });
  });

  group('game page', () {
    testWidgets('phase pictures: label, dots, swipe to the next',
        (tester) async {
      tester.view.physicalSize = const Size(390 * 3, 1600 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      final g = V3Game.fromJson(row(704, 'Diagonal Delivery',
          clubId: 12,
          pictures: threePhases,
          image: 'https://x.test/cover.png'));
      await tester.pumpWidget(
          MaterialApp(home: Scaffold(body: V3GameDetailView(game: g))));
      await tester.pump();
      expect(find.byType(V3GamePictures), findsOneWidget);
      expect(find.text('PHASE 1'), findsOneWidget);
      expect(find.text('The pattern'), findsOneWidget);
      // The cover is not shown on its own when there are phase pictures.
      expect(
          find.byWidgetPredicate(
              (w) => w is V3GameImage && w.url == 'https://x.test/cover.png'),
          findsNothing);
      await tester.tap(find.byKey(const ValueKey('game-picture-dot-1')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
      expect(find.text('PHASE 2'), findsOneWidget);
      expect(find.text('Add defenders'), findsOneWidget);
      await tester.drag(find.byType(PageView), const Offset(-300, 0));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 600));
      expect(find.text('3 OF 3'), findsOneWidget);
      expect(find.text('Rotation'), findsOneWidget);
      // Pages seen are kept (not loaded again when swiping back).
      expect(find.byType(V3GameImage, skipOffstage: false), findsNWidgets(3));
    });

    testWidgets('a game with one picture keeps the single diagram',
        (tester) async {
      final g = V3Game.fromJson(
          row(5, 'Bulldog', image: 'https://x.test/one.png', pictures: []));
      await tester.pumpWidget(
          MaterialApp(home: Scaffold(body: V3GameDetailView(game: g))));
      await tester.pump();
      expect(find.byType(V3GamePictures), findsNothing);
      expect(find.byType(V3GameImage), findsOneWidget);
    });
  });

  group('coach clubs', () {
    testWidgets('games of every club I coach in, tagged with that club',
        (tester) async {
      tester.view.physicalSize = const Size(390 * 3, 1600 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(MaterialApp(
          home: V3CoachingPage(draft: V3PlanDraft(persist: false), testData: {
        'club_id': 11,
        'club_name': 'Kilmacud Crokes',
        'coach_clubs': [
          {'club_id': 11, 'club_name': 'Kilmacud Crokes'},
          {'club_id': 12, 'club_name': 'Dublin GAA'},
        ],
        'games': [
          row(1, 'Public drill'),
          row(2, 'Kilmacud drill', clubId: 11),
          row(3, 'Dublin drill', clubId: 12),
          row(4, 'Other club drill', clubId: 99),
        ],
        'favourites': [],
        'pathways': [],
      })));
      await tester.pumpAndSettle();
      expect(find.text('Public drill'), findsOneWidget);
      expect(find.text('Kilmacud drill'), findsOneWidget);
      expect(find.text('Dublin drill'), findsOneWidget);
      expect(find.text('Other club drill'), findsNothing);
      expect(find.text('Dublin GAA'), findsOneWidget);
      expect(find.text('Kilmacud Crokes'), findsOneWidget);
    });
  });
}
