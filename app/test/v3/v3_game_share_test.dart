import 'package:flutter_test/flutter_test.dart';

import 'package:coach_smart_v2/v3/games/v3_games.dart';
import 'package:coach_smart_v2/v3/games/v3_shared_game_page.dart';

// Diagonal Delivery: Dublin's game (club 12), shared with Clontarf (club 1).
final dublin = V3Game.fromJson({
  'game_id': 704,
  'game_name': 'Diagonal Delivery',
  'game_type': ['Drill'],
  'game_image': 'navy-cover.png',
  'game_images': [
    {'url': 'navy-p1.png', 'label': 'Phase 1: The pattern'},
    {'url': 'navy-p2.png', 'label': 'Phase 2: Add defenders'},
  ],
  'club_id': 12,
});

final shares = parseShares([
  {
    'game_id': 704,
    'club_id': 1,
    'game_image': 'red-cover.png',
    'game_images': [
      {'url': 'red-p1.png', 'label': 'Phase 1: The pattern'},
      {'url': 'red-p2.png', 'label': 'Phase 2: Add defenders'},
    ],
  },
  {'game_id': 0, 'club_id': 1}, // bad row, skipped
]);

void main() {
  test('parseShares skips rows with no game or club', () {
    expect(shares.length, 1);
    expect(shares.first.pictures.length, 2);
  });

  test('a Clontarf coach sees it as a Clontarf game in red', () {
    final g = applyShare(dublin, shares, myClubId: 1, myClubs: {1});
    expect(g.clubId, 1);
    expect(g.homeClubId, 12);
    expect(g.ownerClubId, 12);
    expect(g.image, 'red-cover.png');
    expect(g.phasePictures.map((p) => p.url), ['red-p1.png', 'red-p2.png']);
    expect(g.canEdit(1), isFalse, reason: 'only the owning club edits');
    expect(sharedGameAccess(g, {1: 'Clontarf GAA'}), SharedGameAccess.open);
  });

  test('a Dublin coach keeps the navy pictures and Edit', () {
    final g = applyShare(dublin, shares, myClubId: 12, myClubs: {12});
    expect(g.clubId, 12);
    expect(g.homeClubId, isNull);
    expect(g.image, 'navy-cover.png');
    expect(g.canEdit(12), isTrue);
  });

  test('default club decides when I coach in both clubs', () {
    expect(applyShare(dublin, shares, myClubId: 1, myClubs: {1, 12}).image,
        'red-cover.png');
    expect(applyShare(dublin, shares, myClubId: 12, myClubs: {1, 12}).image,
        'navy-cover.png');
    // Default club is a third club: the owner's own set when I'm in it.
    expect(applyShare(dublin, shares, myClubId: 5, myClubs: {1, 5, 12}).image,
        'navy-cover.png');
    // ...else the share of mine.
    expect(applyShare(dublin, shares, myClubId: 5, myClubs: {1, 5}).image,
        'red-cover.png');
  });

  test('a share with no pictures keeps the game\'s own', () {
    final bare = parseShares([
      {'game_id': 704, 'club_id': 1}
    ]);
    final g = applyShare(dublin, bare, myClubId: 1);
    expect(g.clubId, 1);
    expect(g.image, 'navy-cover.png');
    expect(g.phasePictures.length, 2);
  });

  test('public games and other games are untouched', () {
    final pub = V3Game.fromJson({'game_id': 9, 'game_name': 'Public'});
    expect(identical(applyShare(pub, shares, myClubId: 1), pub), isTrue);
    final other =
        V3Game.fromJson({'game_id': 8, 'game_name': 'X', 'club_id': 12});
    expect(identical(applyShare(other, shares, myClubId: 1), other), isTrue);
  });

  test('home club survives toJson / fromJson', () {
    final g = applyShare(dublin, shares, myClubId: 1);
    final back = V3Game.fromJson(g.toJson());
    expect(back.homeClubId, 12);
    expect(back.clubId, 1);
    expect(back.canEdit(1), isFalse);
  });

  test('every club of mine the game is linked to gets a tag', () {
    // In both clubs: both tags, default club first.
    expect(applyShare(dublin, shares, myClubId: 1, myClubs: {1, 12}).tagClubIds,
        [1, 12]);
    expect(
        applyShare(dublin, shares, myClubId: 12, myClubs: {1, 12}).tagClubIds,
        [12, 1]);
    // Only in Clontarf: just Clontarf.
    expect(
        applyShare(dublin, shares, myClubId: 1, myClubs: {1}).tagClubIds, [1]);
    final back = V3Game.fromJson(
        applyShare(dublin, shares, myClubId: 1, myClubs: {1, 12}).toJson());
    expect(back.tagClubIds, [1, 12]);
  });
}
