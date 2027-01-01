import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coach_smart_v2/v3/games/v3_games.dart';
import 'package:coach_smart_v2/v3/games/v3_shared_game_page.dart';

V3Game game(int id, {int? clubId}) => V3Game.fromJson({
      'game_id': id,
      'game_name': 'Drill $id',
      'game_code': ['Football'],
      'game_type': ['Drill'],
      'game_setup': 'Full pitch',
      'club_id': clubId,
      'is_active': true,
    });

void main() {
  test('shared link: public opens, club game only for its coaches', () {
    expect(sharedGameAccess(game(1), {}), SharedGameAccess.open);
    expect(sharedGameAccess(game(2, clubId: 1), {1: 'Clontarf GAA'}),
        SharedGameAccess.open);
    expect(sharedGameAccess(game(2, clubId: 1), {12: 'Dublin GAA'}),
        SharedGameAccess.clubOnly);
    expect(sharedGameAccess(null, {}), SharedGameAccess.missing);
  });

  testWidgets('a club drill for a member who is not a coach shows a note',
      (tester) async {
    final api = V3OfflineGamesApi(
        games: [game(9, clubId: 1)], clubId: 1, club: 'Clontarf GAA');
    await tester
        .pumpWidget(MaterialApp(home: V3SharedGamePage(gameId: 9, api: api)));
    await tester.pumpAndSettle();
    expect(find.text('A Clontarf GAA drill'), findsOneWidget);
    expect(find.text('Drill 9'), findsNothing);
  });

  testWidgets('a coach of the club gets the game page, Share on the card',
      (tester) async {
    final api = V3OfflineGamesApi(
        games: [game(9, clubId: 1)], clubId: 1, coaching: {1: 'Clontarf GAA'});
    await tester
        .pumpWidget(MaterialApp(home: V3SharedGamePage(gameId: 9, api: api)));
    await tester.pumpAndSettle();
    expect(find.text('Drill 9'), findsOneWidget);
    // One Share: the Game card offers the PDF or a link (Ken 2027-01-01).
    expect(find.byTooltip('Share game'), findsNothing);
    expect(find.text('PDF or link, in club colours'), findsOneWidget);
  });
}
