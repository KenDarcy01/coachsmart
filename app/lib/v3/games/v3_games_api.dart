// Backend calls for the games library, the same ones
// webviews/games-resource-v2.html makes:
//   users.default_club             -> my club (club games + edit gate)
//   clubs.club_name                -> the "club" tag on club games
//   games (kGameColumns)           -> public games + my club's games + the
//                                     games of every club I coach in + the
//                                     games shared with those clubs
//   game_clubs                     -> which club games are shared with my
//                                     clubs, with each club's own pictures
//   rpc my_coach_clubs             -> clubs where I'm a coach or admin
//   rpc get_user_game_links        -> my favourite game ids
//   rpc toggle_user_game_link      -> add / remove a favourite
//   game_coach_notes               -> my private notes per game
//   fn generate-game-card-pdf      -> the PDF card (base64)
//   fn ai-process-game             -> update_game / delete_game
//
// Pages take a [V3GamesApi] so tests (and previews) can pass
// [V3OfflineGamesApi] and run with no network.
import 'dart:convert';

import 'package:flutter/foundation.dart';

import '/auth/supabase_auth/auth_util.dart';
import '/backend/supabase/supabase.dart';
import 'v3_game_models.dart';
import '/v3/tracking/v3_track.dart';
import '/v3/sport/v3_sport.dart';

/// Thrown by [V3GamesApi] calls with a message fit to show the coach.
class V3GamesError implements Exception {
  V3GamesError(this.message);
  final String message;
  @override
  String toString() => message;
}

/// What the edit form changes (the update_game payload).
class GameEdit {
  const GameEdit({
    required this.name,
    required this.codes,
    required this.types,
    required this.setup,
    required this.howToPlay,
    required this.variations,
    required this.teachingPoints,
    required this.video,
    this.imagePng,
    this.removeImage = false,
  });
  final String name;
  final List<String> codes, types;
  final String setup, howToPlay, variations, teachingPoints, video;

  /// A new picture (a sketch rendered to PNG), or null to keep the current.
  final Uint8List? imagePng;

  /// Remove the current picture (ignored when [imagePng] is set).
  final bool removeImage;
}

/// Live Supabase implementation. Subclass (or use [V3OfflineGamesApi]) to
/// fake it.
class V3GamesApi {
  const V3GamesApi();

  /// The signed-in auth user id.
  String get userId => currentUserUid;

  /// The signed-in email (for the game admin delete gate).
  String get userEmail => currentUserEmail;

  /// users.default_club for the signed-in user, or null.
  Future<int?> myClubId() async {
    if (userId.isEmpty) return null;
    final r = await SupaFlow.client
        .from('users')
        .select('default_club')
        .eq('user_id', userId)
        .maybeSingle();
    final v = r?['default_club'];
    return v is int ? v : int.tryParse('${v ?? ''}');
  }

  /// Query string that brands an animated drill (coachsmart.app/drills/play.html) with the
  /// signed-in user's default club, as the game card PDF does: club id, name and colours.
  /// Empty (CoachSmart branding) when there is no default club.
  Future<String> drillBrandQuery() async {
    try {
      final club = await myClubId();
      if (club == null || club <= 0) return '';
      final r = await SupaFlow.client
          .from('clubs')
          .select('club_name, primary_colour, secondary_colour, third_colour')
          .eq('club_id', club)
          .maybeSingle();
      if (r == null) return '';
      final q = <String, String>{
        'club': '$club',
        'name': '${r['club_name'] ?? ''}',
        'c': '${r['primary_colour'] ?? ''}',
        'c2': '${r['secondary_colour'] ?? ''}',
        'c3': '${r['third_colour'] ?? ''}',
      }..removeWhere((_, v) => v.isEmpty);
      return Uri(queryParameters: q).query;
    } catch (_) {
      return '';
    }
  }

  /// The club the game card PDF is branded with (the signed-in user's default
  /// club): id and its colours, for the little card picture on the game page.
  /// Null when there is no default club (the PDF is then CoachSmart green).
  /// Kept for the session: one lookup however many games are opened.
  Future<({int club, List<String> colours})?> cardBrand() {
    if (_cardBrandUser != userId) _cardBrand = null;
    _cardBrandUser = userId;
    return _cardBrand ??= () async {
      try {
        final club = await myClubId();
        if (club == null || club <= 0) return null;
        final r = await SupaFlow.client
            .from('clubs')
            .select('primary_colour, secondary_colour, third_colour')
            .eq('club_id', club)
            .maybeSingle();
        return (
          club: club,
          colours: [
            '${r?['primary_colour'] ?? ''}',
            '${r?['secondary_colour'] ?? ''}',
            '${r?['third_colour'] ?? ''}',
          ],
        );
      } catch (_) {
        _cardBrand = null;
        return null;
      }
    }();
  }

  static Future<({int club, List<String> colours})?>? _cardBrand;
  static String? _cardBrandUser;

  /// clubs.club_name for each of [ids] (missing ones left out).
  Future<Map<int, String>> clubNames(List<int> ids) async {
    if (ids.isEmpty) return const {};
    try {
      final rows = await SupaFlow.client
          .from('clubs')
          .select('club_id, club_name')
          .inFilter('club_id', ids);
      return {
        for (final r in rows as List)
          if (r['club_id'] is int)
            r['club_id'] as int: '${r['club_name'] ?? ''}'
      };
    } catch (_) {
      return const {};
    }
  }

  /// clubs.club_name, '' when unknown.
  Future<String> clubName(int clubId) async {
    try {
      final r = await SupaFlow.client
          .from('clubs')
          .select('club_name')
          .eq('club_id', clubId)
          .maybeSingle();
      return '${r?['club_name'] ?? ''}';
    } catch (_) {
      return '';
    }
  }

  /// Clubs where I'm a coach or admin on a team (role level 30 and up), by
  /// id with their names. Ken 2026-12-10: a coach sees the games of every
  /// club they coach in, not only the club on their Profile.
  Future<Map<int, String>> coachClubs() async {
    try {
      final rows = await SupaFlow.client.rpc('my_coach_clubs');
      return parseClubNames(rows);
    } catch (_) {
      return const {};
    }
  }

  /// Public games plus the games of [clubId] and of [moreClubs] (never any
  /// other club's), for [clubId]'s sport only (multi-sport, Ken 2026-11-14).
  Future<List<V3Game>> games(int? clubId,
      {Iterable<int> moreClubs = const []}) async {
    final sport = await V3Sport.forClub(clubId);
    final ids = {if (clubId != null) clubId, ...moreClubs}.toList()..sort();
    // Hidden (low quality) games have is_active = false (Ken, 2026-11-11).
    final q = SupaFlow.client
        .from('games')
        .select(kGameColumns)
        .eq('is_active', true)
        .eq('sport_id', sport.id);
    final shares = await _shares(clubIds: ids);
    final shared = {for (final s in shares) s.gameId}.toList()..sort();
    final rows = ids.isNotEmpty
        ? await q.or('club_id.is.null,club_id.in.(${ids.join(',')})'
            '${shared.isEmpty ? '' : ',game_id.in.(${shared.join(',')})'}')
        : await q.isFilter('club_id', null);
    return [
      for (final g in parseGames(rows))
        applyShare(g, shares, myClubId: clubId, myClubs: ids.toSet())
    ];
  }

  /// game_clubs rows for [clubIds] (or for one [gameId]); the row rules
  /// return only clubs I'm in. Empty on any error, so lists still load.
  Future<List<V3GameShare>> _shares(
      {Iterable<int> clubIds = const [], int? gameId}) async {
    try {
      if (gameId == null && clubIds.isEmpty) return const [];
      var q = SupaFlow.client
          .from('game_clubs')
          .select('game_id,club_id,game_image,game_images');
      if (gameId != null) q = q.eq('game_id', gameId);
      if (clubIds.isNotEmpty) q = q.inFilter('club_id', clubIds.toList());
      return parseShares(await q);
    } catch (_) {
      return const [];
    }
  }

  /// One game by id, null when it doesn't exist or I can't see it.
  Future<V3Game?> gameById(int gameId) async {
    try {
      final r = await SupaFlow.client
          .from('games')
          .select(kGameColumns)
          .eq('game_id', gameId)
          .eq('is_active', true)
          .maybeSingle();
      if (r == null) return null;
      final g = V3Game.fromJson(r);
      if (g.clubId == null) return g;
      final shares = await _shares(gameId: gameId);
      if (shares.isEmpty) return g;
      return applyShare(g, shares, myClubId: await myClubId());
    } catch (_) {
      return null;
    }
  }

  /// The owning club (id, name) of a shared game, from the public
  /// game-share function; null for a public game or when unknown.
  Future<(int, String)?> sharedGameClub(int gameId) async {
    try {
      final r = await SupaFlow.client.functions.invoke('game-share',
          method: HttpMethod.get, queryParameters: {'id': '$gameId'});
      final d = r.data;
      if (d is Map && d['kind'] == 'club' && d['club_id'] is int) {
        return (d['club_id'] as int, '${d['club_name'] ?? ''}');
      }
    } catch (_) {}
    return null;
  }

  /// My favourite game ids.
  Future<Set<int>> favouriteIds() async =>
      parseFavouriteIds(await SupaFlow.client.rpc('get_user_game_links'));

  /// Flips a favourite on the server (the RPC toggles; it takes no state).
  Future<void> toggleFavourite(int gameId) async {
    await SupaFlow.client
        .rpc('toggle_user_game_link', params: {'p_game_id': gameId});
    V3Track.event('favourite_toggled', {'game_id': gameId});
  }

  /// My private coaching note for a game, '' when none.
  Future<String> note(int gameId) async {
    final r = await SupaFlow.client
        .from('game_coach_notes')
        .select('notes')
        .eq('game_id', gameId)
        .maybeSingle();
    return '${r?['notes'] ?? ''}';
  }

  /// Saves my note (upsert on game_id + user_id).
  Future<void> saveNote(int gameId, String notes) async {
    if (userId.isEmpty) throw V3GamesError('Could not save');
    await SupaFlow.client.from('game_coach_notes').upsert(
        {'game_id': gameId, 'user_id': userId, 'notes': notes},
        onConflict: 'game_id,user_id');
    V3Track.event('coach_note_saved', {'game_id': gameId});
  }

  /// The printable game card. Returns the PDF bytes and its file name.
  /// [brandAs]: one of my clubs to brand the card with instead of my default
  /// club (a game linked to two or more of my clubs; the server checks it).
  Future<(Uint8List, String)> gameCardPdf(int gameId, {int? brandAs}) async {
    final r = await _invoke('generate-game-card-pdf', {
      'game_id': gameId,
      'user_id': userId,
      'platform': 'mobile',
      if (brandAs != null) 'brand_as': brandAs,
    });
    final pdf = '${r['pdf'] ?? ''}';
    if (pdf.isEmpty) throw V3GamesError('No PDF came back');
    final name = '${r['filename'] ?? 'game-card.pdf'}';
    return (base64Decode(pdf), name);
  }

  /// Makes one of my private (uploaded) games a normal club game.
  Future<bool> releaseGame(int gameId) async {
    try {
      final r = await SupaFlow.client
          .rpc('game_release', params: {'p_game_id': gameId});
      return r == true;
    } catch (_) {
      return false;
    }
  }

  /// Saves an edit of a club game. Returns the game as now stored.
  Future<V3Game> updateGame(V3Game g, GameEdit e) async {
    // Editing a private uploaded game puts it in the club library (Ken 2026-12-13).
    if (g.isPrivate) await releaseGame(g.gameId);
    final payload = <String, dynamic>{
      'action': 'update_game',
      'game_id': g.gameId,
      'game_name': e.name,
      'game_code': e.codes,
      'game_type': e.types,
      'game_skill': g.skills,
      'game_age': g.ages,
      'game_setup': e.setup,
      'game_how_to_play': e.howToPlay,
      'game_variations': e.variations,
      'game_teaching_points': e.teachingPoints,
      'game_video': e.video,
    };
    if (e.imagePng != null) {
      payload['image_base64'] = base64Encode(e.imagePng!);
      payload['image_mime_type'] = 'image/png';
    } else if (e.removeImage) {
      payload['game_image_remove'] = true;
    }
    final r = await _invoke('ai-process-game', payload);
    if (r['success'] != true) {
      throw V3GamesError('${r['error'] ?? 'Save failed'}');
    }
    return applyEdit(g, e,
        newImage:
            r.containsKey('game_image') ? '${r['game_image'] ?? ''}' : null);
  }

  /// Deletes a game for everyone (the edge function checks the gate).
  Future<void> deleteGame(int gameId) async {
    final r = await _invoke(
        'ai-process-game', {'action': 'delete_game', 'game_id': gameId});
    if (r['success'] != true) {
      throw V3GamesError('${r['error'] ?? 'Delete failed'}');
    }
  }

  Future<Map<String, dynamic>> _invoke(
      String fn, Map<String, dynamic> body) async {
    V3Track.feature(fn, body['action']);
    try {
      final res = await SupaFlow.client.functions.invoke(fn, body: body);
      final d = res.data;
      if (d is Map) return Map<String, dynamic>.from(d);
      if (d is String && d.isNotEmpty) {
        final j = jsonDecode(d);
        if (j is Map) return Map<String, dynamic>.from(j);
      }
      return {};
    } on FunctionException catch (e) {
      final det = e.details;
      final msg = det is Map ? det['error'] : null;
      throw V3GamesError(msg != null ? '$msg' : 'Server error ${e.status}');
    }
  }
}

/// The game as it looks after [e] is saved (newImage null = unchanged,
/// '' = removed).
V3Game applyEdit(V3Game g, GameEdit e, {String? newImage}) => g.copyWith(
      name: e.name,
      codes: e.codes,
      types: e.types,
      setup: e.setup,
      howToPlay: e.howToPlay,
      variations: e.variations,
      teachingPoints: e.teachingPoints,
      video: e.video,
      image: newImage ?? (e.removeImage && e.imagePng == null ? '' : null),
    );

/// In-memory [V3GamesApi] for widget tests and previews: no network, every
/// write succeeds and is kept in memory.
class V3OfflineGamesApi extends V3GamesApi {
  V3OfflineGamesApi({
    List<V3Game> games = const [],
    Set<int>? favourites,
    Map<int, String>? notes,
    this.clubId,
    this.club = '',
    this.coaching = const {},
    this.uid = 'test-user',
    this.email = 'coach@example.com',
    this.brandColours = const [],
  })  : allGames = [...games],
        favourites = favourites ?? <int>{},
        notes = notes ?? <int, String>{};

  final List<V3Game> allGames;
  final Set<int> favourites;
  final Map<int, String> notes;
  final int? clubId;
  final String club;

  /// [coachClubs]: other clubs I coach in, id to name.
  final Map<int, String> coaching;
  final String uid, email;

  /// The default club's colours for [cardBrand] (club = [clubId]).
  final List<String> brandColours;

  /// Calls made, in order (for test assertions).
  final List<String> calls = [];

  @override
  String get userId => uid;
  @override
  String get userEmail => email;
  @override
  Future<int?> myClubId() async => clubId;
  @override
  Future<String> clubName(int clubId) async => club;
  @override
  Future<({int club, List<String> colours})?> cardBrand() async =>
      clubId == null ? null : (club: clubId!, colours: brandColours);
  @override
  Future<Map<int, String>> coachClubs() async => {...coaching};
  @override
  Future<Map<int, String>> clubNames(List<int> ids) async =>
      {for (final i in ids) i: i == clubId ? club : (coaching[i] ?? 'Club $i')};
  @override
  Future<List<V3Game>> games(int? clubId,
          {Iterable<int> moreClubs = const []}) async =>
      [
        for (final g in allGames)
          if (g.clubId == null ||
              g.clubId == clubId ||
              moreClubs.contains(g.clubId))
            g
      ];
  @override
  Future<V3Game?> gameById(int gameId) async {
    for (final g in allGames) {
      if (g.gameId == gameId &&
          (g.clubId == null ||
              g.clubId == clubId ||
              coaching.containsKey(g.clubId))) {
        return g;
      }
    }
    return null;
  }

  @override
  Future<(int, String)?> sharedGameClub(int gameId) async {
    for (final g in allGames) {
      if (g.gameId == gameId && g.clubId != null) {
        return (g.clubId!, coaching[g.clubId] ?? club);
      }
    }
    return null;
  }

  @override
  Future<Set<int>> favouriteIds() async => {...favourites};
  @override
  Future<void> toggleFavourite(int gameId) async {
    calls.add('toggle:$gameId');
    if (!favourites.remove(gameId)) favourites.add(gameId);
  }

  @override
  Future<String> note(int gameId) async => notes[gameId] ?? '';
  @override
  Future<void> saveNote(int gameId, String text) async {
    calls.add('note:$gameId');
    notes[gameId] = text;
  }

  @override
  Future<(Uint8List, String)> gameCardPdf(int gameId, {int? brandAs}) async {
    calls.add(brandAs == null ? 'pdf:$gameId' : 'pdf:$gameId:$brandAs');
    throw V3GamesError('Offline');
  }

  @override
  Future<bool> releaseGame(int gameId) async {
    calls.add('release:$gameId');
    return true;
  }

  @override
  Future<V3Game> updateGame(V3Game g, GameEdit e) async {
    calls.add('update:${g.gameId}');
    final n = applyEdit(g, e,
        newImage: e.imagePng != null ? 'memory://${g.gameId}.png' : null);
    final i = allGames.indexWhere((x) => x.gameId == g.gameId);
    if (i >= 0) allGames[i] = n;
    return n;
  }

  @override
  Future<void> deleteGame(int gameId) async {
    calls.add('delete:$gameId');
    allGames.removeWhere((g) => g.gameId == gameId);
  }
}

/// My favourites, shared by every list and detail view on a page so hearts
/// stay in step. Toggling is optimistic: the heart flips at once and flips
/// back if the server call fails.
class V3GameFavourites extends ChangeNotifier {
  V3GameFavourites(this.api, [Set<int>? initial]) : _ids = {...?initial};

  final V3GamesApi api;
  final Set<int> _ids;

  Set<int> get ids => Set.unmodifiable(_ids);
  bool isFav(int gameId) => _ids.contains(gameId);

  /// Loads from the server; keeps what it has if that fails.
  Future<void> load() async {
    try {
      final s = await api.favouriteIds();
      _ids
        ..clear()
        ..addAll(s);
      notifyListeners();
    } catch (_) {}
  }

  /// Forgets a deleted game.
  void forget(int gameId) {
    if (_ids.remove(gameId)) notifyListeners();
  }

  /// Flips [gameId]. Returns the message to show, as the web page words it.
  Future<String> toggle(int gameId) async {
    final on = !_ids.contains(gameId);
    _set(gameId, on);
    try {
      await api.toggleFavourite(gameId);
      return on ? 'Added to favourites' : 'Removed from favourites';
    } catch (_) {
      _set(gameId, !on);
      return 'Could not save — please try again';
    }
  }

  void _set(int id, bool on) {
    on ? _ids.add(id) : _ids.remove(id);
    notifyListeners();
  }
}
