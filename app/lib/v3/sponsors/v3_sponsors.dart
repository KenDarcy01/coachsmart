// Club sponsors in v3 (2026-11-25, thread "Explore advertising in
// CoachSmart"). A club's officers add their sponsor on
// coachsmart.app/club/sponsors.html; v3 shows one card on Home, event screens
// and live scores, and counts it once it has been on screen for a second.
//
// Server rules (get_my_sponsors / sponsor_seen): drafts are shown only to the
// club's officers and super users and never counted; a child's own login gets
// no sponsors. Counts are totals per day, team and screen; nobody's activity
// is kept. Google Analytics gets sponsor_seen / sponsor_tap with ids only.
//
// Carousel (Ken 2026-12-16): a slot (whole club, or one team) can have
// several live sponsors. V3SponsorCarousel shows them in turn on one card of
// fixed height (the tallest of them), slides on its own every slide_secs
// (set per club on the ClubSmart Partners page) and can be swiped. A sponsor
// is counted only once its own card has been on screen for a second, once
// per appearance of the carousel, however often it comes round again.

import 'dart:async';
import 'dart:math';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';

import '/backend/supabase/supabase.dart';
import '/flutter_flow/flutter_flow_util.dart';
import '../home/v3_home_cards.dart';
import '../tracking/v3_track.dart';
import '../v3_theme.dart';

class V3Sponsor {
  V3Sponsor.fromJson(Map j)
      : id = _i(j['sponsor_id']),
        clubId = _i(j['club_id']),
        teamId = j['team_id'] == null ? null : _i(j['team_id']),
        teamName = '${j['team_name'] ?? ''}',
        name = '${j['name'] ?? ''}',
        tagline = '${j['tagline'] ?? ''}',
        linkUrl = '${j['link_url'] ?? ''}',
        logoUrl = '${j['logo_url'] ?? ''}',
        bannerUrl = '${j['banner_url'] ?? ''}',
        cardStyle = '${j['card_style'] ?? 'logo'}',
        cardColour = _colour('${j['card_colour'] ?? ''}'),
        live = j['status'] == 'live',
        homeSize = '${j['home_size'] ?? ''}',
        slideSecs =
            j['slide_secs'] == null ? 5 : _i(j['slide_secs']).clamp(2, 60),
        onHome = j['on_home'] != false,
        onEvents = j['on_events'] != false,
        onLive = j['on_live'] != false;

  final int id, clubId;

  /// Set for a team sponsor: only that team's events and live scores.
  final int? teamId;

  /// The team's name for a team sponsor (Our sponsors page groups by it).
  final String teamName;
  final String name, tagline, linkUrl, logoUrl;

  /// Full banner image (Ken 2026-12-17): when [cardStyle] is 'banner' and a
  /// banner was uploaded, that one wide image (5:1) is the whole card.
  final String bannerUrl, cardStyle;
  bool get isBanner => cardStyle == 'banner' && bannerUrl.isNotEmpty;
  final Color? cardColour;
  final bool live, onHome, onEvents, onLive;

  /// Size on club Home picked on the ClubSmart Partners page (Ken
  /// 2026-11-29); '' = large.
  final String homeSize;

  /// Seconds on the card before the next sponsor of the slot slides in.
  final int slideSecs;

  bool showsOn(V3SponsorPlace p) => switch (p) {
        V3SponsorPlace.home => onHome && teamId == null,
        V3SponsorPlace.event => onEvents,
        V3SponsorPlace.live => onLive,
        // Our sponsors carousel and page: every sponsor at the club.
        V3SponsorPlace.sponsors => true,
      };

  static int _i(Object? v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
  static Color? _colour(String s) {
    final m = RegExp(r'^#([0-9a-fA-F]{6})$').firstMatch(s);
    return m == null ? null : Color(0xFF000000 | int.parse(m[1]!, radix: 16));
  }
}

/// sponsors = the club's "Our sponsors" carousel on club Home and the Our
/// sponsors page (Ken 2026-12-17): every club and team sponsor at the club.
enum V3SponsorPlace { home, event, live, sponsors }

/// Loads the signed-in user's sponsors once and keeps them for the session.
class V3Sponsors {
  V3Sponsors._();

  static final notifier = ValueNotifier<int>(0);
  static List<V3Sponsor> _sponsors = const [];
  static final Map<int, int> _clubOfTeam = {};
  static Future<void>? _loading;
  static DateTime? _loadedAt;

  /// Fetches again when [force] or when the last load is over 5 minutes old
  /// (Ken 2026-11-28: a new team partner should show without a restart).
  static Future<void> load({bool force = false}) {
    final fresh = _loadedAt != null &&
        DateTime.now().difference(_loadedAt!) < const Duration(minutes: 5);
    if (!force && fresh) return Future.value();
    return _loading ??= _fetch().whenComplete(() => _loading = null);
  }

  static Future<void> _fetch() async {
    try {
      final r = await SupaFlow.client.rpc('get_my_sponsors');
      apply(r is Map ? r : const {});
      _loadedAt = DateTime.now();
      notifier.value++;
    } catch (_) {
      // No sponsor card is better than a broken screen.
    }
  }

  /// Takes a get_my_sponsors answer (tests call it directly).
  static void apply(Map m) {
    {
      _clubOfTeam.clear();
      for (final t in (m['teams'] as List? ?? const [])) {
        if (t is Map) {
          _clubOfTeam[V3Sponsor._i(t['team_id'])] = V3Sponsor._i(t['club_id']);
        }
      }
      _sponsors = [
        for (final s in (m['sponsors'] as List? ?? const []))
          if (s is Map) V3Sponsor.fromJson(s)
      ];
    }
  }

  static int? clubOfTeam(int? teamId) =>
      teamId == null ? null : _clubOfTeam[teamId];

  /// The club-wide sponsors of a club (several take turns).
  static List<V3Sponsor> clubAll(int? clubId, V3SponsorPlace place) => [
        if (clubId != null)
          for (final s in _sponsors)
            if (s.clubId == clubId && s.teamId == null && s.showsOn(place)) s
      ];

  /// Only the team's own sponsors, never the club's (event details, Ken
  /// 2026-11-28).
  static List<V3Sponsor> teamOnlyAll(int? teamId, V3SponsorPlace place) => [
        if (teamId != null)
          for (final s in _sponsors)
            if (s.teamId == teamId && s.showsOn(place)) s
      ];

  /// A team's own sponsors when it has any (Ken, 2026-11-25), else its
  /// club's.
  static List<V3Sponsor> forTeamAll(int? teamId, V3SponsorPlace place) {
    if (teamId == null) return const [];
    final own = teamOnlyAll(teamId, place);
    if (own.isNotEmpty) return own;
    return clubAll(clubOfTeam(teamId) ?? _clubOfSponsoredTeam(teamId), place);
  }

  // Team sponsors come for every team of the user's clubs (club-wide live
  // matches), so a team the user isn't on can still be placed in its club.
  static int? _clubOfSponsoredTeam(int teamId) {
    for (final s in _sponsors) {
      if (s.teamId == teamId) return s.clubId;
    }
    return null;
  }

  /// When the team isn't one of the user's (a club-wide live match) and the
  /// user sees club-wide sponsors of just one club, those.
  static List<V3Sponsor> onlyOneAll(V3SponsorPlace place) {
    final xs = [
      for (final s in _sponsors)
        if (s.teamId == null && s.showsOn(place)) s
    ];
    return xs.map((s) => s.clubId).toSet().length == 1 ? xs : const [];
  }

  /// Home: the club-wide sponsors of the picked team's club, else of the
  /// first club that has any. Team sponsors never show on Home.
  static List<V3Sponsor> forHomeAll(int? teamId) {
    final picked = clubAll(clubOfTeam(teamId), V3SponsorPlace.home);
    if (picked.isNotEmpty || (teamId != null && teamId > 0)) return picked;
    for (final s in _sponsors) {
      if (s.showsOn(V3SponsorPlace.home)) {
        return clubAll(s.clubId, V3SponsorPlace.home);
      }
    }
    return const [];
  }

  // Single-sponsor forms (first of the slot), kept for callers and tests.
  /// Our sponsors (Ken 2026-12-17): every sponsor at the club, club
  /// partners first, then each team's partners by team name.
  static List<V3Sponsor> clubEvery(int? clubId) {
    final xs = [
      for (final s in _sponsors)
        if (s.clubId == clubId) s
    ];
    xs.sort((a, b) {
      if ((a.teamId == null) != (b.teamId == null)) {
        return a.teamId == null ? -1 : 1;
      }
      final t = a.teamName.toLowerCase().compareTo(b.teamName.toLowerCase());
      return t != 0 ? t : a.id.compareTo(b.id);
    });
    return xs;
  }

  static V3Sponsor? forClub(int? clubId, V3SponsorPlace place) =>
      clubAll(clubId, place).firstOrNull;
  static V3Sponsor? teamOnly(int? teamId, V3SponsorPlace place) =>
      teamOnlyAll(teamId, place).firstOrNull;
  static V3Sponsor? forTeam(int? teamId, V3SponsorPlace place) =>
      forTeamAll(teamId, place).firstOrNull;
  static V3Sponsor? onlyOne(V3SponsorPlace place) {
    final xs = onlyOneAll(place);
    return xs.length == 1 ? xs.first : null;
  }

  static V3Sponsor? forHome(int? teamId) => forHomeAll(teamId).firstOrNull;

  static void count(V3Sponsor s, V3SponsorPlace place, String kind,
      {int? eventId, int? teamId}) {
    if (s.live) {
      unawaited(SupaFlow.client.rpc('sponsor_seen', params: {
        'p_sponsor_id': s.id,
        'p_placement': place.name,
        'p_kind': kind,
        'p_event_id': eventId,
        'p_team_id': teamId,
      }).then((_) {}, onError: (_) {}));
    }
    V3Track.event(kind == 'tap' ? 'sponsor_tap' : 'sponsor_seen', {
      'sponsor_id': s.id,
      'placement': place.name,
      'club_id': s.clubId,
      'team_id': teamId,
      'event_id': eventId,
      'draft': !s.live,
    });
  }
}

/// The sponsor card. Counts one view per time it appears, once at least half
/// of it has been on screen for a second.
class V3SponsorCard extends StatefulWidget {
  const V3SponsorCard({
    super.key,
    required this.sponsor,
    required this.place,
    this.eventId,
    this.teamId,
    this.size = V3CardSize.slim,
    this.canCount = true,
    this.onCounted,
  });

  /// False while the card is not the one showing in a carousel (or is the
  /// invisible copy that sizes it): it is then never counted.
  final bool canCount;

  /// Called once the card's view has been counted.
  final VoidCallback? onCounted;

  /// Club Home shows it bigger (Ken 2026-11-29); elsewhere the slim row.
  final V3CardSize size;
  final V3Sponsor sponsor;
  final V3SponsorPlace place;
  final int? eventId, teamId;

  @override
  State<V3SponsorCard> createState() => _V3SponsorCardState();
}

class _V3SponsorCardState extends State<V3SponsorCard> {
  Timer? _tick;
  int _visibleMs = 0;
  bool _counted = false;

  @override
  void initState() {
    super.initState();
    _tick = Timer.periodic(const Duration(milliseconds: 250), (_) => _check());
  }

  @override
  void didUpdateWidget(V3SponsorCard old) {
    super.didUpdateWidget(old);
    if (old.sponsor.id != widget.sponsor.id ||
        old.eventId != widget.eventId ||
        old.teamId != widget.teamId) {
      _counted = false;
      _visibleMs = 0;
      _tick ??=
          Timer.periodic(const Duration(milliseconds: 250), (_) => _check());
    }
  }

  void _check() {
    if (!mounted || _counted) return;
    if (!widget.canCount) {
      _visibleMs = 0;
      return;
    }
    final box = context.findRenderObject();
    final route = ModalRoute.of(context);
    if (box is! RenderBox || !box.hasSize || !box.attached) return;
    if (route != null && !route.isCurrent) {
      _visibleMs = 0;
      return;
    }
    final screen = MediaQuery.sizeOf(context);
    final top = box.localToGlobal(Offset.zero).dy;
    final h = box.size.height;
    final shown =
        (top + h).clamp(0.0, screen.height) - top.clamp(0.0, screen.height);
    if (h > 0 && shown >= h / 2) {
      _visibleMs += 250;
      if (_visibleMs >= 1000) {
        _counted = true;
        _tick?.cancel();
        _tick = null;
        V3Sponsors.count(widget.sponsor, widget.place, 'view',
            eventId: widget.eventId, teamId: widget.teamId);
        widget.onCounted?.call();
      }
    } else {
      _visibleMs = 0;
    }
  }

  @override
  void dispose() {
    _tick?.cancel();
    super.dispose();
  }

  void _tap() {
    final s = widget.sponsor;
    V3Sponsors.count(s, widget.place, 'tap',
        eventId: widget.eventId, teamId: widget.teamId);
    if (s.linkUrl.isNotEmpty) launchURL(s.linkUrl);
  }

  String get _label => widget.place == V3SponsorPlace.live
      ? 'Live scores sponsored by'
      : widget.place == V3SponsorPlace.sponsors &&
              widget.sponsor.teamId != null &&
              widget.sponsor.teamName.isNotEmpty
          ? '${widget.sponsor.teamName} partner'
          : widget.sponsor.teamId != null
              ? 'Team partner'
              : 'Club partner';

  /// The sponsor's own finished banner as the whole card: 5:1, edge to edge,
  /// rounded like the other cards, with a small partner label above it so it
  /// still reads as an advert. Same size everywhere (events, live, Home).
  Widget _banner(V3Sponsor s) {
    return Semantics(
      button: s.linkUrl.isNotEmpty,
      label: '$_label ${s.name}',
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        // The partner label sits just above the banner, never on it, so it
        // can't cover the sponsor's own artwork.
        Padding(
          padding: const EdgeInsets.only(left: 2, bottom: 5),
          child: Text(_label.toUpperCase(),
              style: V3
                  .inter(10, weight: FontWeight.w700, color: V3.muted)
                  .copyWith(letterSpacing: 1.1)),
        ),
        Material(
          color: V3.card,
          borderRadius: BorderRadius.circular(14),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: _tap,
            child: AspectRatio(
              aspectRatio: 5,
              child: Image.network(s.bannerUrl,
                  fit: BoxFit.cover,
                  filterQuality: FilterQuality.high,
                  errorBuilder: (_, __, ___) => const SizedBox()),
            ),
          ),
        ),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.sponsor;
    final bg = s.cardColour ?? V3.card;
    if (s.isBanner) return _banner(s);
    if (widget.size != V3CardSize.slim) {
      return V3PictureCard(
        size: widget.size,
        imageUrl: s.logoUrl,
        logo: true,
        label: _label,
        labelColour: V3.green,
        title: s.name,
        subtitle: s.tagline,
        background: bg,
        onTap: _tap,
        semantics: '$_label ${s.name}',
      );
    }
    // A light sponsor colour (e.g. gold) gets dark text, and the logo sits
    // straight on the card with no white tile, so a logo on its own coloured
    // background shows with no white rim (Ken 2026-12-17, Intelligent
    // Enterprises gold card).
    final light = bg.computeLuminance() > 0.45;
    final ink = light ? const Color(0xFF14181B) : V3.text;
    final accent = light ? ink : V3.green;
    final edge = light
        ? Color.alphaBlend(Colors.black.withValues(alpha: 0.10), bg)
        : Color.alphaBlend(Colors.white.withValues(alpha: 0.12), bg);
    return Semantics(
      button: s.linkUrl.isNotEmpty,
      label: '$_label ${s.name}',
      child: Material(
        color: bg,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: _tap,
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: edge),
            ),
            child: Row(children: [
              if (s.logoUrl.isNotEmpty) ...[
                // White logo tile with room around the logo, its corners
                // in proportion to the card's (14px card, ~72px tall; 48px
                // tile -> 9px). Ken, 2026-11-25: 4px looked crammed.
                Container(
                  width: 96,
                  height: 48,
                  clipBehavior: Clip.antiAlias,
                  padding: light ? EdgeInsets.zero : const EdgeInsets.all(3),
                  decoration: BoxDecoration(
                    color: light ? null : Colors.white,
                    borderRadius: BorderRadius.circular(9),
                  ),
                  child: Image.network(s.logoUrl,
                      fit: BoxFit.contain,
                      filterQuality: FilterQuality.high,
                      errorBuilder: (_, __, ___) => const SizedBox()),
                ),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_label.toUpperCase(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: V3
                              .inter(10.5,
                                  weight: FontWeight.w700,
                                  color: light
                                      ? ink.withValues(alpha: 0.7)
                                      : accent)
                              .copyWith(letterSpacing: 1.2)),
                      const SizedBox(height: 3),
                      Text(s.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: V3.inter(15,
                              weight: FontWeight.w700, color: ink)),
                      if (s.tagline.isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Text(s.tagline,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: V3.inter(12.5,
                                color: ink.withValues(
                                    alpha: light ? 0.78 : 0.72))),
                      ],
                    ]),
              ),
              if (s.linkUrl.isNotEmpty)
                Icon(Icons.chevron_right, color: accent),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Several sponsors of one slot taking turns on one card (Ken 2026-12-16).
/// One sponsor is just the card. The height is fixed at the tallest card, the
/// card slides on its own every [V3Sponsor.slideSecs] and can be swiped; a
/// touch holds it for one more interval. Starts on a random sponsor so each
/// gets its share of first looks.
class V3SponsorCarousel extends StatefulWidget {
  const V3SponsorCarousel({
    super.key,
    required this.sponsors,
    required this.place,
    this.eventId,
    this.teamId,
    this.size = V3CardSize.slim,
  });

  final List<V3Sponsor> sponsors;
  final V3SponsorPlace place;
  final int? eventId, teamId;
  final V3CardSize size;

  @override
  State<V3SponsorCarousel> createState() => _V3SponsorCarouselState();
}

class _V3SponsorCarouselState extends State<V3SponsorCarousel> {
  static const _loopBase = 10000;
  static final _rand = Random();
  late PageController _pages;
  late int _page;
  Timer? _timer;
  final Set<int> _counted = {};

  List<V3Sponsor> get _xs => widget.sponsors;

  @override
  void initState() {
    super.initState();
    _start();
  }

  void _start() {
    final n = _xs.length;
    _page = n > 1 ? _loopBase * n + _rand.nextInt(n) : 0;
    _pages = PageController(initialPage: _page);
    _restart();
  }

  @override
  void didUpdateWidget(V3SponsorCarousel old) {
    super.didUpdateWidget(old);
    final ids = [for (final s in _xs) s.id].join(',');
    final oldIds = [for (final s in old.sponsors) s.id].join(',');
    if (ids != oldIds ||
        old.eventId != widget.eventId ||
        old.teamId != widget.teamId) {
      _timer?.cancel();
      _pages.dispose();
      _counted.clear();
      _start();
    }
  }

  void _restart() {
    _timer?.cancel();
    if (_xs.length < 2) return;
    final secs = _xs.first.slideSecs;
    _timer = Timer.periodic(Duration(seconds: secs), (_) => _next());
  }

  void _next() {
    if (!mounted || !_pages.hasClients) return;
    final route = ModalRoute.of(context);
    if (route != null && !route.isCurrent) return;
    _pages.nextPage(
        duration: const Duration(milliseconds: 450), curve: Curves.easeInOut);
  }

  @override
  void dispose() {
    _timer?.cancel();
    _pages.dispose();
    super.dispose();
  }

  Widget _card(V3Sponsor s, {required bool counts}) => V3SponsorCard(
        key: ValueKey('sp-${s.id}'),
        sponsor: s,
        place: widget.place,
        eventId: widget.eventId,
        teamId: widget.teamId,
        size: widget.size,
        canCount: counts && !_counted.contains(s.id),
        onCounted: () => _counted.add(s.id),
      );

  @override
  Widget build(BuildContext context) {
    final xs = _xs;
    if (xs.isEmpty) return const SizedBox.shrink();
    if (xs.length == 1) return _card(xs.first, counts: true);
    final n = xs.length;
    final at = _page % n;
    return Listener(
      // Any touch gives the person a full interval before the next slide.
      onPointerDown: (_) => _restart(),
      child: Stack(children: [
        // Invisible copies size the card to the tallest sponsor, so the
        // height never changes as they slide.
        for (final s in xs)
          SizedBox(
            width: double.infinity,
            child: ExcludeSemantics(
              child: IgnorePointer(
                child: Visibility(
                  visible: false,
                  maintainSize: true,
                  maintainAnimation: true,
                  maintainState: true,
                  child: _card(s, counts: false),
                ),
              ),
            ),
          ),
        Positioned.fill(
          child: PageView.builder(
            controller: _pages,
            // Swipe with a mouse too (desktop web app).
            scrollBehavior: ScrollConfiguration.of(context)
                .copyWith(dragDevices: PointerDeviceKind.values.toSet()),
            onPageChanged: (p) => setState(() => _page = p),
            itemBuilder: (_, p) => _card(xs[p % n], counts: p == _page),
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 4,
          child: IgnorePointer(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (var i = 0; i < n; i++)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 250),
                    margin: const EdgeInsets.symmetric(horizontal: 2.5),
                    width: i == at ? 14 : 5,
                    height: 5,
                    decoration: BoxDecoration(
                      color: i == at
                          ? V3.green
                          : Colors.white.withValues(alpha: 0.35),
                      borderRadius: BorderRadius.circular(3),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ]),
    );
  }
}
