// A game opened from a shared link (coachsmart.app/g/<id> -> /g?id=<id>),
// Ken 2026-12-11. Public games open for anyone signed in. A club's game opens
// only for that club's coaches and admins (role level 30 and up, the same
// clubs as the games list's my_coach_clubs); anyone else gets a friendly note.
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '/auth/supabase_auth/auth_util.dart';
import '../web/v3_web_page.dart';

import '../tracking/v3_track.dart';
import '../v3_crest_image.dart';
import '../v3_theme.dart';
import 'v3_game_detail.dart';
import 'v3_game_models.dart';
import 'v3_games_api.dart';

/// What a shared link may open for this user.
enum SharedGameAccess { open, clubOnly, missing }

/// Public games open for everyone; a club's game only when the club is one
/// the user coaches in ([coachClubs]).
SharedGameAccess sharedGameAccess(V3Game? g, Map<int, String> coachClubs) {
  if (g == null) return SharedGameAccess.missing;
  final club = g.clubId;
  if (club == null || coachClubs.containsKey(club)) {
    return SharedGameAccess.open;
  }
  return SharedGameAccess.clubOnly;
}

/// The page for a club or private game's share link [k] (Ken 2027-01-01),
/// with the user's token [jwt] in the fragment (never sent to a server).
String sharedGameUrl(int gameId, String k, String jwt) {
  final key = Uri.encodeQueryComponent(k.trim());
  final tk = jwt.isEmpty ? '' : '#tk=${Uri.encodeComponent(jwt)}';
  return 'https://coachsmart.app/g/$gameId/?k=$key$tk';
}

class V3SharedGamePage extends StatefulWidget {
  const V3SharedGamePage(
      {super.key, required this.gameId, this.api, this.k = ''});
  static const routeName = 'V3SharedGame';
  static const routePath = 'g';

  final int gameId;
  final V3GamesApi? api;

  /// A share link's token: the link decides who may open it, so the page
  /// shows the coachsmart.app page full screen instead.
  final String k;

  @override
  State<V3SharedGamePage> createState() => _V3SharedGamePageState();
}

class _V3SharedGamePageState extends State<V3SharedGamePage> {
  late final V3GamesApi _api = widget.api ?? const V3GamesApi();
  late final V3GameFavourites _favs = V3GameFavourites(_api);
  V3Game? _game;
  SharedGameAccess? _access;
  String _clubName = '';
  int? _clubId;

  @override
  void initState() {
    super.initState();
    if (widget.k.isEmpty) _load();
  }

  Future<void> _load() async {
    final results = await Future.wait([
      _api.gameById(widget.gameId),
      _api.coachClubs(),
    ]);
    final g = results[0] as V3Game?;
    final clubs = results[1] as Map<int, String>;
    final access = sharedGameAccess(g, clubs);
    V3Track.event(
        'shared_game_open', {'game_id': widget.gameId, 'access': access.name});
    // A club's game the user can't see comes back empty (row rules), so
    // ask for the club's name separately to say whose drill it is.
    var club = g?.clubId;
    var name = '';
    if (access != SharedGameAccess.open) {
      final info = await _api.sharedGameClub(widget.gameId);
      club = info?.$1 ?? club;
      name = info?.$2 ?? '';
    }
    if (!mounted) return;
    setState(() {
      _game = access == SharedGameAccess.open ? g : null;
      _access = name.isNotEmpty ? SharedGameAccess.clubOnly : access;
      _clubId = club;
      _clubName = name;
    });
    if (_game != null) _favs.load();
  }

  void _back() {
    if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    } else {
      context.go('/');
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.k.isNotEmpty) {
      return V3WebPage(
          title: 'Game',
          url: sharedGameUrl(widget.gameId, widget.k, currentJwtToken));
    }
    if (_access == SharedGameAccess.open && _game != null) {
      return PopScope(
        canPop: Navigator.of(context).canPop(),
        onPopInvokedWithResult: (did, _) {
          if (!did) context.go('/');
        },
        child: V3GameDetailPage(game: _game!, api: _api, favourites: _favs),
      );
    }
    return Scaffold(
      backgroundColor: V3.bg,
      appBar: AppBar(
        backgroundColor: V3.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
            icon: const Icon(Icons.chevron_left, color: V3.green, size: 40),
            onPressed: _back),
      ),
      body: _access == null
          ? const Center(child: CircularProgressIndicator(color: V3.green))
          : Center(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(28, 0, 28, 80),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  if (_access == SharedGameAccess.clubOnly && _clubId != null)
                    V3CrestImage(
                        'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/crests/club-$_clubId-e.png',
                        size: 96)
                  else
                    const Icon(Icons.sports_outlined,
                        color: V3.muted, size: 64),
                  const SizedBox(height: 18),
                  Text(
                      _access == SharedGameAccess.clubOnly
                          ? 'A ${_clubName.isEmpty ? 'club' : _clubName} drill'
                          : 'Drill not found',
                      textAlign: TextAlign.center,
                      style: V3.tight(24)),
                  const SizedBox(height: 10),
                  Text(
                      _access == SharedGameAccess.clubOnly
                          ? 'This drill is for ${_clubName.isEmpty ? 'the club\'s' : '$_clubName'} coaches and admins.'
                          : 'This drill may have been removed.',
                      textAlign: TextAlign.center,
                      style: V3.inter(16, color: V3.muted, height: 1.45)),
                  const SizedBox(height: 26),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      style: FilledButton.styleFrom(
                          backgroundColor: V3.green,
                          foregroundColor: V3.bg,
                          padding: const EdgeInsets.symmetric(vertical: 15),
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14))),
                      onPressed: () => context.go('/'),
                      child: Text('Go to CoachSmart',
                          style: V3.inter(16,
                              weight: FontWeight.w700, color: V3.bg)),
                    ),
                  ),
                ]),
              ),
            ),
    );
  }
}
