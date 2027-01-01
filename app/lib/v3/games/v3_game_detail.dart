// A game's detail: [V3GameDetailView] is the body (badges, set-up, the
// diagram, how-to-play steps, variations as "make it harder" lines,
// teaching points, video), reusable anywhere; [V3GameDetailPage] is the full
// page from webviews/games-resource-v2.html (heart, Edit and Delete gates,
// PDF card, My Notes).
import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:cached_network_image_platform_interface/cached_network_image_platform_interface.dart'
    show ImageRenderMethodForWeb;
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../v3_theme.dart';
import 'v3_game_card.dart';
import 'v3_game_change.dart';
import 'v3_game_edit_page.dart';
import 'v3_game_models.dart';
import 'v3_games_api.dart';
import 'v3_image_viewer.dart';
import '../web/v3_web_page.dart';
import '../v3_crest_image.dart';
import '../session_plan/v3_plan_link_sheet.dart';
import '../session_plan/v3_session_plan_api.dart';
import '../v3_share.dart';
import '../tracking/v3_track.dart';

/// Opens a video (or any link) in the browser / YouTube app.
Future<bool> openGameVideo(String url) async {
  final uri = Uri.tryParse(url.trim());
  if (uri == null) return false;
  try {
    return await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    return false;
  }
}

/// The body of a game's detail, without page chrome.
///
/// * [header] goes first (the page puts the PDF button there).
/// * [footer] goes last (the page puts My Notes there).
/// * [variationsLabel]: 'Variations' as the web page and game card PDF say;
///   Session plan may pass 'Make it harder' as its PDF does.
/// * [onOpenImage] taps on the diagram; default opens [V3ImageViewerPage].
class V3GameDetailView extends StatelessWidget {
  const V3GameDetailView({
    super.key,
    required this.game,
    this.header,
    this.footer,
    this.variationsLabel = 'Variations',
    this.onOpenImage,
    this.padding = const EdgeInsets.fromLTRB(16, 12, 16, 32),
    this.shrinkWrap = false,
    this.hero = false,
    this.clubName = '',
    this.heroActions,
  });

  final V3Game game;
  final Widget? header;
  final Widget? footer;
  final String variationsLabel;
  final VoidCallback? onOpenImage;
  final EdgeInsets padding;

  /// True when placed inside another scroll view.
  final bool shrinkWrap;

  /// The game page layout (Ken 2026-12-11): the name, the club line, one row
  /// of chips and Watch beside [header], then set-up, then the picture (with
  /// a Play button when the game has an animation). Off for session plans.
  final bool hero;

  /// The owning club's name for the club line ([hero] only).
  final String clubName;

  /// Replaces the Watch + [header] row under the heading ([hero] only).
  final Widget? heroActions;

  @override
  Widget build(BuildContext context) {
    final g = game;
    final kc = gameKindColor(g.kind);
    final typeColor = g.kind == GameKind.game ? V3.text : kc;
    final steps = g.steps;
    final ideas = g.harderIdeas;
    final animated = isAnimatedDrill(g.video);
    // No Play button over the picture (Ken 2026-12-11: it looked like a
    // video preview); Watch under the heading opens the animation.
    const Widget? play = null;
    final pictures = <Widget>[
      if (g.phasePictures.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(bottom: 22),
          child: V3GamePictures(game: g, overlay: play),
        )
      else if (g.image.trim().isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(bottom: 22),
          // Kept while scrolled out of view, so coming back up does not
          // load it again (reloads were failing on iPhone home-screen web).
          child: _KeepAlive(
              child: _withOverlay(
                  play,
                  V3GameImage(
                    url: g.image.trim(),
                    gameId: g.gameId,
                    onTap: onOpenImage ??
                        () => Navigator.of(context).push(MaterialPageRoute(
                            settings:
                                const RouteSettings(name: 'V3ImageViewerPage'),
                            builder: (_) => V3ImageViewerPage(
                                imageUrl: g.image.trim(), title: g.name))),
                  ))),
        ),
    ];
    final children = <Widget>[
      if (hero) ...[
        _HeroTitle(game: g, clubName: clubName),
        const SizedBox(height: 14),
        if (heroActions != null)
          heroActions!
        else if (animated || header != null)
          Row(children: [
            if (animated) ...[
              Expanded(
                  child:
                      _WatchButton(onTap: () => openAnimatedDrill(context, g))),
              const SizedBox(width: 10),
            ],
            if (header != null) Expanded(child: header!),
          ]),
        const SizedBox(height: 22),
      ] else if (header != null) ...[
        header!,
        const SizedBox(height: 16)
      ],
      if (!hero &&
          (g.codes.isNotEmpty ||
              g.types.isNotEmpty ||
              g.skills.isNotEmpty)) ...[
        Wrap(spacing: 6, runSpacing: 6, children: [
          for (final s in g.codes) V3GameTag(s, color: V3.green, size: 14),
          for (final t in g.types) V3GameTag(t, color: typeColor, size: 14),
          for (final s in g.skills) V3GameTag(s, size: 14),
        ]),
        const SizedBox(height: 18),
      ],
      if (g.setup.trim().isNotEmpty)
        _Section('Setup', [_SetupCard(textLines(g.setup))]),
      ...pictures,
      if (g.howToPlay.trim().isNotEmpty)
        _Section('How to Play', [
          if (g.phases case final phases?)
            // Phase headings (Ken 2026-12-11): pill + title, grey timing
            // note, then the steps, numbered from 1 again in each phase.
            for (final (i, b) in phases.indexed) ...[
              if (b.tag.isNotEmpty) _PhaseHead(b, first: i == 0),
              for (final l in b.intro) _Para(l),
              for (var k = 0; k < b.steps.length; k++) _Step(k + 1, b.steps[k])
            ]
          else ...[
            for (final l in steps.intro) _Para(l),
            for (var i = 0; i < steps.steps.length; i++)
              _Step(i + 1, steps.steps[i])
          ],
        ]),
      if (g.variations.trim().isNotEmpty)
        _Section(variationsLabel, [
          for (final idea in ideas.isEmpty ? [g.variations.trim()] : ideas)
            _IconLine(Icons.trending_up, idea, V3.amberText),
        ]),
      if (g.teachingPoints.trim().isNotEmpty)
        _Section('Teaching Points', [
          for (final l in textLines(g.teachingPoints))
            _IconLine(Icons.check_circle_outline, l, V3.green),
        ]),
      if (g.video.trim().isNotEmpty && !(hero && animated))
        animated
            ? _Section('Animation', [_AnimationTile(game: g)])
            : _Section('Video', [_VideoTile(g.video)]),
      if (footer != null) footer!,
    ];
    return ListView(
      padding: padding,
      shrinkWrap: shrinkWrap,
      physics: shrinkWrap ? const NeverScrollableScrollPhysics() : null,
      children: children,
    );
  }
}

/// A game's phase pictures (games.game_images, two or more): one at a time
/// under its label ("PHASE 2  Add defenders"), swipe or tap the dots to move
/// between them, tap the picture to open it full screen. The frame takes the
/// tallest picture's shape so the page does not jump while swiping.
class V3GamePictures extends StatefulWidget {
  const V3GamePictures({super.key, required this.game, this.overlay});
  final V3Game game;

  /// Drawn in the middle of the pictures (the game page's Play button).
  final Widget? overlay;

  @override
  State<V3GamePictures> createState() => _V3GamePicturesState();
}

class _V3GamePicturesState extends State<V3GamePictures>
    with AutomaticKeepAliveClientMixin {
  final _pages = PageController();
  int _at = 0;

  // Kept while scrolled out of view, so coming back up does not load the
  // pictures again (reloads were failing on iPhone home-screen web).
  @override
  bool get wantKeepAlive => true;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  void _go(int i) => _pages.animateToPage(i,
      duration: const Duration(milliseconds: 260), curve: Curves.easeOut);

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final g = widget.game;
    final pics = g.phasePictures;
    final known = [
      for (final p in pics)
        if (p.ratio > 0) p.ratio
    ];
    // Unknown sizes: the shape of a pitch diagram (portrait, about 4 x 5).
    final ratio = (known.isEmpty ? 1.25 : known.reduce((a, b) => a > b ? a : b))
        .clamp(0.5, 1.6);
    final p = pics[_at.clamp(0, pics.length - 1)];
    final (tag, title) = p.tagAndTitle;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
              color: V3.green, borderRadius: BorderRadius.circular(20)),
          child: Text(
              (tag.isNotEmpty ? tag : '${_at + 1} of ${pics.length}')
                  .toUpperCase(),
              style: V3.inter(12,
                  weight: FontWeight.w700, color: V3.bg, letterSpacing: 0.6)),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Text(title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: V3.inter(16, weight: FontWeight.w600)),
        ),
      ]),
      const SizedBox(height: 10),
      LayoutBuilder(builder: (context, box) {
        final w = box.maxWidth.isFinite ? box.maxWidth : 400.0;
        return SizedBox(
          height: w * ratio,
          child: _withOverlay(
              widget.overlay,
              PageView.builder(
                controller: _pages,
                itemCount: pics.length,
                onPageChanged: (i) => setState(() => _at = i),
                // Each page is kept once seen, so swiping back does not load
                // it again (those reloads fail on iPhone home-screen web).
                itemBuilder: (context, i) => _KeepAlive(
                    child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 2),
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: V3GameImage(
                      key: ValueKey(pics[i].url),
                      url: pics[i].url,
                      gameId: g.gameId,
                      onTap: () => Navigator.of(context).push(MaterialPageRoute(
                          settings:
                              const RouteSettings(name: 'V3ImageViewerPage'),
                          builder: (_) => V3ImageViewerPage(
                              imageUrl: pics[i].url,
                              title: g.name,
                              subtitle: pics[i].label))),
                    ),
                  ),
                )),
              )),
        );
      }),
      const SizedBox(height: 10),
      Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        for (var i = 0; i < pics.length; i++)
          GestureDetector(
            key: ValueKey('game-picture-dot-$i'),
            behavior: HitTestBehavior.opaque,
            onTap: () => _go(i),
            child: Padding(
              padding: const EdgeInsets.all(6),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                width: i == _at ? 22 : 9,
                height: 9,
                decoration: BoxDecoration(
                    color: i == _at ? V3.green : V3.barGrey,
                    borderRadius: BorderRadius.circular(5)),
              ),
            ),
          ),
      ]),
    ]);
  }
}

/// Keeps its child when a list scrolls it out of view.
class _KeepAlive extends StatefulWidget {
  const _KeepAlive({required this.child});
  final Widget child;

  @override
  State<_KeepAlive> createState() => _KeepAliveState();
}

class _KeepAliveState extends State<_KeepAlive>
    with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return widget.child;
  }
}

/// A game's diagram. If it fails to load it says so with a "Tap to try
/// again" box (it used to vanish, which looked like the game had no
/// picture), retries twice by itself, and logs the failure to analytics.
class V3GameImage extends StatefulWidget {
  const V3GameImage(
      {super.key,
      required this.url,
      this.gameId = 0,
      this.onTap,
      this.radius = 14,
      this.spinner = true});
  final String url;
  final int gameId;
  final VoidCallback? onTap;
  final double radius;

  /// Spinner while loading; false shows a plain grey box (session plans).
  final bool spinner;

  @override
  State<V3GameImage> createState() => _V3GameImageState();
}

class _V3GameImageState extends State<V3GameImage> {
  int _attempt = 0;
  bool _failed = false;

  void _onError(Object error) {
    if (_failed) return;
    _failed = true;
    V3Track.event('game_image_failed', {
      'game_id': widget.gameId,
      'attempt': _attempt,
      'error': '$error'.length > 90 ? '$error'.substring(0, 90) : '$error',
    });
    // Two quiet retries, a moment apart, before asking the coach to tap.
    if (_attempt < 2) {
      Future.delayed(Duration(milliseconds: 600 * (_attempt + 1)), _retry);
    }
  }

  Future<void> _retry() async {
    if (!mounted) return;
    if (kIsWeb) {
      _webImage.evict();
    } else {
      await CachedNetworkImage.evictFromCache(widget.url);
    }
    if (!mounted) return;
    setState(() {
      _attempt++;
      _failed = false;
    });
  }

  // On the web the picture is a plain <img> the browser looks after
  // (Ken 2026-12-10: on the iPhone home-screen app, pictures decoded by the
  // app went blank after scrolling or swiping, and once that happened a
  // reload failed too). The browser keeps and redraws its own pictures.
  late NetworkImage _webImage = NetworkImage(widget.url,
      webHtmlElementStrategy: WebHtmlElementStrategy.prefer);

  @override
  void didUpdateWidget(V3GameImage old) {
    super.didUpdateWidget(old);
    if (old.url != widget.url) {
      _webImage = NetworkImage(widget.url,
          webHtmlElementStrategy: WebHtmlElementStrategy.prefer);
    }
  }

  Widget _placeholder() => Container(
      height: widget.spinner ? 200 : 160,
      color: V3.card2,
      alignment: Alignment.center,
      child: widget.spinner
          ? const CircularProgressIndicator(color: V3.green)
          : null);

  // Fills the picture's space when it has one (a phase page), so the whole
  // area can be tapped to try again.
  Widget _failedBox() => LayoutBuilder(
      builder: (_, box) => Container(
            height: box.maxHeight.isFinite ? box.maxHeight : 160,
            color: V3.card2,
            alignment: Alignment.center,
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const Icon(Icons.refresh, color: V3.green, size: 30),
              const SizedBox(height: 8),
              Text("Picture didn't load", style: V3.inter(16)),
              const SizedBox(height: 2),
              Text('Tap to try again', style: V3.inter(14, color: V3.muted)),
            ]),
          ));

  Widget _web() => GestureDetector(
        onTap: () => _failed ? _retry() : widget.onTap?.call(),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(widget.radius),
          child: Image(
            key: ValueKey(_attempt),
            image: _webImage,
            width: double.infinity,
            fit: BoxFit.fitWidth,
            frameBuilder: (_, child, frame, sync) =>
                frame == null && !sync ? _placeholder() : child,
            errorBuilder: (_, error, __) {
              _onError(error);
              return _failedBox();
            },
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    if (kIsWeb) return _web();
    final dpr = MediaQuery.devicePixelRatioOf(context);
    return LayoutBuilder(builder: (context, box) {
      // Decode at the size shown, not the full 1800px upload: full-size
      // diagrams use ~13 MB each on the GPU and iPhone Safari drops them
      // (black boxes after scrolling, or a failed load). HttpGet on web so
      // the resize applies there too (HtmlImage ignores it).
      final w = box.maxWidth.isFinite ? box.maxWidth : 400.0;
      final px = (w * dpr).round().clamp(200, 1200);
      return GestureDetector(
        onTap: () => _failed ? _retry() : widget.onTap?.call(),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(widget.radius),
          child: CachedNetworkImage(
            key: ValueKey(_attempt),
            imageUrl: widget.url,
            width: double.infinity,
            fit: BoxFit.fitWidth,
            memCacheWidth: px,
            imageRenderMethodForWeb: ImageRenderMethodForWeb.HttpGet,
            placeholder: (_, __) => Container(
                height: widget.spinner ? 200 : 160,
                color: V3.card2,
                alignment: Alignment.center,
                child: widget.spinner
                    ? const CircularProgressIndicator(color: V3.green)
                    : null),
            errorWidget: (_, __, error) {
              _onError(error);
              return _failedBox();
            },
          ),
        ),
      );
    });
  }
}

class _Section extends StatelessWidget {
  const _Section(this.label, this.children);
  final String label;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 22),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label.toUpperCase(),
            style: V3.inter(13,
                weight: FontWeight.w700, color: V3.green, letterSpacing: 1.2)),
        const SizedBox(height: 10),
        ...children,
      ]),
    );
  }
}

/// "PHASE 2" pill with the phase title beside it and the timing note under
/// it; a thin rule above every phase but the first.
class _PhaseHead extends StatelessWidget {
  const _PhaseHead(this.block, {required this.first});
  final PhaseBlock block;
  final bool first;
  @override
  Widget build(BuildContext context) => Container(
        margin: EdgeInsets.only(top: first ? 0 : 8, bottom: 12),
        padding: EdgeInsets.only(top: first ? 0 : 16),
        decoration: first
            ? null
            : const BoxDecoration(
                border: Border(top: BorderSide(color: V3.line, width: 1)),
              ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: V3.green,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    block.tag.toUpperCase(),
                    style: V3.inter(
                      12,
                      weight: FontWeight.w700,
                      color: V3.bg,
                      letterSpacing: 0.6,
                    ),
                  ),
                ),
                if (block.title.isNotEmpty) ...[
                  const SizedBox(width: 10),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 1),
                      child: Text(
                        block.title,
                        style:
                            V3.inter(16, weight: FontWeight.w600, height: 1.3),
                      ),
                    ),
                  ),
                ],
              ],
            ),
            if (block.sub.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(block.sub,
                  style: V3.inter(14, color: V3.muted, height: 1.4)),
            ],
          ],
        ),
      );
}

class _Para extends StatelessWidget {
  const _Para(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Text(text, style: V3.inter(16, height: 1.55)),
      );
}

class _Step extends StatelessWidget {
  const _Step(this.n, this.text);
  final int n;
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            width: 28,
            height: 28,
            alignment: Alignment.center,
            decoration:
                const BoxDecoration(color: V3.green, shape: BoxShape.circle),
            child: Text('$n',
                style: V3.inter(14, weight: FontWeight.w700, color: V3.bg)),
          ),
          const SizedBox(width: 12),
          Expanded(
              child: Padding(
            padding: const EdgeInsets.only(top: 3),
            child: Text(text, style: V3.inter(16, height: 1.5)),
          )),
        ]),
      );
}

class _IconLine extends StatelessWidget {
  const _IconLine(this.icon, this.text, this.color);
  final IconData icon;
  final String text;
  final Color color;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(icon, color: color, size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(child: Text(text, style: V3.inter(16, height: 1.5))),
        ]),
      );
}

/// True for a CoachSmart animated drill (coachsmart.app/drills/play.html?game=N).
bool isAnimatedDrill(String url) {
  final u = Uri.tryParse(url.trim());
  return u != null &&
      u.host.endsWith('coachsmart.app') &&
      u.path.startsWith('/drills/play.html');
}

/// Opens an animated drill full screen inside the app, branded with the
/// user's default club (CoachSmart when none), like the game card PDF.
Future<void> openAnimatedDrill(BuildContext context, V3Game g) async {
  final brand = await const V3GamesApi().drillBrandQuery();
  if (!context.mounted) return;
  final base = g.video.trim();
  final url =
      brand.isEmpty ? base : '$base${base.contains('?') ? '&' : '?'}$brand';
  V3Track.event('drill_animation_open', {'game_id': g.gameId});
  await Navigator.of(context).push(MaterialPageRoute(
      settings: const RouteSettings(name: 'V3DrillAnimation'),
      builder: (_) => V3WebPage(title: g.name, url: url)));
}

/// The animation tile: the game's whole picture (sized to the picture, not
/// cropped) with a play button over it.
class _AnimationTile extends StatelessWidget {
  const _AnimationTile({required this.game});
  final V3Game game;

  @override
  Widget build(BuildContext context) {
    final img = game.image.trim();
    void open() => openAnimatedDrill(context, game);
    const green = ColoredBox(color: Color(0xFF2E7D32));
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      GestureDetector(
        onTap: open,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: Stack(children: [
            if (img.isNotEmpty)
              CachedNetworkImage(
                  imageUrl: img,
                  width: double.infinity,
                  fit: BoxFit.fitWidth,
                  placeholder: (_, __) =>
                      const AspectRatio(aspectRatio: 4 / 5, child: green),
                  errorWidget: (_, __, ___) =>
                      const AspectRatio(aspectRatio: 16 / 9, child: green))
            else
              const AspectRatio(aspectRatio: 16 / 9, child: green),
            const Positioned.fill(child: ColoredBox(color: Color(0x40000000))),
            Positioned.fill(
              child: Center(
                child: Container(
                  width: 64,
                  height: 64,
                  decoration: const BoxDecoration(
                      color: V3.green, shape: BoxShape.circle),
                  child: const Icon(Icons.play_arrow,
                      color: Colors.black, size: 40),
                ),
              ),
            ),
          ]),
        ),
      ),
      const SizedBox(height: 10),
      _MediaButton(
          icon: Icons.play_circle_outline,
          label: 'Play the animation',
          onTap: open),
    ]);
  }
}

class _VideoTile extends StatelessWidget {
  const _VideoTile(this.url);
  final String url;

  @override
  Widget build(BuildContext context) {
    final id = youtubeIdOf(url);
    void open() async {
      final ok = await openGameVideo(url);
      if (!ok && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text('Could not open the video',
                style: V3.inter(14, color: V3.bg)),
            backgroundColor: V3.amber));
      }
    }

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (id != null)
        GestureDetector(
          onTap: open,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: AspectRatio(
              aspectRatio: 16 / 9,
              child: Stack(fit: StackFit.expand, children: [
                CachedNetworkImage(
                    imageUrl: youtubeThumb(id),
                    fit: BoxFit.cover,
                    errorWidget: (_, __, ___) =>
                        const ColoredBox(color: Colors.black)),
                const ColoredBox(color: Color(0x33000000)),
                Center(
                  child: Container(
                    width: 64,
                    height: 64,
                    decoration: const BoxDecoration(
                        color: Color(0xCC000000), shape: BoxShape.circle),
                    child: const Icon(Icons.play_arrow,
                        color: Colors.white, size: 40),
                  ),
                ),
              ]),
            ),
          ),
        ),
      const SizedBox(height: 10),
      _MediaButton(
          icon: Icons.play_arrow,
          label: id != null ? 'Open in YouTube' : 'Open video',
          onTap: open),
    ]);
  }
}

class _MediaButton extends StatelessWidget {
  const _MediaButton(
      {required this.icon,
      required this.label,
      this.onTap,
      this.busy = false,
      this.wide = false});
  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final bool busy;

  /// Fills its width with the label centred (beside Watch).
  final bool wide;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: V3.card,
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: V3.line)),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: busy ? null : onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
              mainAxisSize: wide ? MainAxisSize.max : MainAxisSize.min,
              mainAxisAlignment:
                  wide ? MainAxisAlignment.center : MainAxisAlignment.start,
              children: [
                busy
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                            strokeWidth: 2.5, color: V3.green))
                    : Icon(icon, color: V3.green, size: 22),
                const SizedBox(width: 10),
                Text(label,
                    style:
                        V3.inter(16, weight: FontWeight.w600, color: V3.green)),
              ]),
        ),
      ),
    );
  }
}

/// The full game page.
///
/// * [favourites]: the page's shared favourites (hearts stay in step).
/// * [myClubId]: users.default_club; a club game of this club shows Edit.
/// * [onChanged]: called with the saved game after an edit.
/// * [onDeleted]: called with the id after a delete (the page then pops).
/// * [showNotes]: My Notes (private, game_coach_notes); on by default.
class V3GameDetailPage extends StatefulWidget {
  const V3GameDetailPage({
    super.key,
    required this.game,
    required this.api,
    required this.favourites,
    this.myClubId,
    this.onChanged,
    this.onDeleted,
    this.showNotes = true,
  });

  final V3Game game;
  final V3GamesApi api;
  final V3GameFavourites favourites;
  final int? myClubId;
  final ValueChanged<V3Game>? onChanged;
  final ValueChanged<int>? onDeleted;
  final bool showNotes;

  @override
  State<V3GameDetailPage> createState() => _V3GameDetailPageState();
}

class _V3GameDetailPageState extends State<V3GameDetailPage> {
  late V3Game _g = widget.game;
  bool _pdfBusy = false;
  String _clubName = '';

  @override
  void initState() {
    super.initState();
    final club = _g.clubId;
    if (club != null) {
      widget.api.clubName(club).then((n) {
        if (mounted && n.isNotEmpty) setState(() => _clubName = n);
      });
    }
  }

  void _snack(String text, {bool warn = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(text,
            textAlign: TextAlign.center, style: V3.inter(14, color: V3.bg)),
        backgroundColor: warn ? V3.amber : V3.green));
  }

  /// A private game from my upload goes into the club library.
  Future<void> _release() async {
    final ok = await widget.api.releaseGame(_g.gameId);
    if (!mounted) return;
    if (ok) setState(() => _g = _g.copyWith(isPrivate: false));
    _snack(ok ? 'Added to your club library' : 'Could not add it, try again',
        warn: !ok);
  }

  Future<void> _toggleFav() async {
    final msg = await widget.favourites.toggle(_g.gameId);
    _snack(msg, warn: msg.startsWith('Could'));
  }

  /// A game linked to two or more of my clubs: which club's crest and
  /// colours go on the card (Ken 2026-12-13). Null = cancelled.
  Future<int?> _pickBrand(List<int> ids) async {
    final names = await widget.api.clubNames(ids);
    if (!mounted) return null;
    return showModalBottomSheet<int>(
      context: context,
      backgroundColor: V3.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 14, 8, 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text('Which club is this card for?', style: V3.tight(20)),
            const SizedBox(height: 4),
            Text('Its crest and colours go on the PDF',
                style: V3.inter(14, color: V3.muted)),
            const SizedBox(height: 8),
            for (final id in ids)
              ListTile(
                key: ValueKey('card-brand-$id'),
                minTileHeight: 60,
                leading: V3CrestImage(
                    'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/crests/club-$id-e.png',
                    size: 36),
                title: Text(names[id] ?? 'Club',
                    style: V3.inter(17, weight: FontWeight.w600)),
                onTap: () => Navigator.of(ctx).pop(id),
              ),
          ]),
        ),
      ),
    );
  }

  Future<void> _pdf() async {
    final ids = _g.tagClubIds.toSet().toList();
    int? brandAs;
    if (ids.length > 1) {
      brandAs = await _pickBrand(ids);
      if (brandAs == null || !mounted) return;
    }
    setState(() => _pdfBusy = true);
    try {
      final (bytes, name) =
          await widget.api.gameCardPdf(_g.gameId, brandAs: brandAs);
      if (!mounted) return;
      // Desktop web saves the card; phones get the share tray (Ken).
      await V3Share.pdf(context, bytes,
          name: name, title: _g.name, downloadOnDesktop: true);
    } catch (_) {
      _snack('Could not generate PDF — please try again', warn: true);
    } finally {
      if (mounted) setState(() => _pdfBusy = false);
    }
  }

  /// The Game card's one Share (Ken 2027-01-01): the PDF, or a link. A public
  /// game's link opens for anyone; a club or private game's link works like a
  /// session plan link (club coaches, or anyone for 24 hours / 7 days).
  Future<void> _share() async {
    final pick = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: V3.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 14, 8, 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text('Share this game', style: V3.tight(20)),
            const SizedBox(height: 8),
            _shareRow(ctx, 'pdf', Icons.picture_as_pdf_outlined,
                'Game card PDF', 'A4 or phone, in club colours'),
            _shareRow(
                ctx,
                'link',
                Icons.link,
                'Link',
                _g.clubId == null && !_g.isPrivate
                    ? 'Opens on any phone, no app needed'
                    : 'Your club\'s coaches, or anyone for a set time'),
          ]),
        ),
      ),
    );
    if (!mounted || pick == null) return;
    V3Track.event('game_share', {'game_id': _g.gameId, 'as': pick});
    if (pick == 'pdf') return _pdf();
    if (_g.clubId == null && !_g.isPrivate) {
      await V3Share.text(
          context, '${_g.name}\nhttps://coachsmart.app/g/${_g.gameId}',
          subject: _g.name,
          desktopCopy: 'https://coachsmart.app/g/${_g.gameId}',
          copiedNote: 'Link copied');
      return;
    }
    await showPlanLinkSheet(context,
        planId: '',
        title: _g.name,
        call: spLiveCall,
        fn: 'game-share',
        target: {'game_id': _g.gameId},
        intro: 'A page with the game, its pictures and the animation. '
            'Nothing to download, and you can turn it off.',
        track: 'game_link');
  }

  Widget _shareRow(BuildContext ctx, String value, IconData icon, String title,
          String sub) =>
      ListTile(
        key: ValueKey('game-share-$value'),
        minTileHeight: 64,
        leading: Container(
          width: 40,
          height: 40,
          decoration:
              const BoxDecoration(color: V3.green, shape: BoxShape.circle),
          child: Icon(icon, color: V3.bg, size: 20),
        ),
        title: Text(title, style: V3.inter(17, weight: FontWeight.w600)),
        subtitle: Text(sub, style: V3.inter(14, color: V3.muted)),
        onTap: () => Navigator.of(ctx).pop(value),
      );

  /// After "Undo changes": the game as now stored.
  Future<void> _reload() async {
    final g = await widget.api.gameById(_g.gameId);
    if (g == null || !mounted) return;
    setState(() => _g = g);
    widget.onChanged?.call(g);
  }

  Future<void> _edit() async {
    final saved = await Navigator.of(context).push<V3Game>(MaterialPageRoute(
        settings: const RouteSettings(name: 'V3GameEditPage'),
        builder: (_) => V3GameEditPage(game: _g, api: widget.api)));
    if (saved == null || !mounted) return;
    setState(() => _g = saved);
    widget.onChanged?.call(saved);
  }

  Future<void> _delete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: V3.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text('Delete this game?', style: V3.tight(20)),
        content: Text(deleteGameText(_g),
            style: V3.inter(16, color: V3.muted, height: 1.45)),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: Text('Cancel', style: V3.inter(16, color: V3.muted))),
          TextButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: Text('Delete',
                  style: V3.inter(16,
                      weight: FontWeight.w700, color: V3.redText))),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await widget.api.deleteGame(_g.gameId);
      widget.favourites.forget(_g.gameId);
      widget.onDeleted?.call(_g.gameId);
      _snack('Game deleted');
      if (mounted) Navigator.of(context).maybePop();
    } catch (e) {
      _snack(
          e is V3GamesError ? e.message : 'Could not delete — please try again',
          warn: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final canEdit =
        _g.canEdit(widget.myClubId, email: widget.api.userEmail);
    final canDelete =
        _g.canDelete(userId: widget.api.userId, email: widget.api.userEmail);
    return Scaffold(
      backgroundColor: V3.bg,
      appBar: AppBar(
        backgroundColor: V3.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
            icon: const Icon(Icons.chevron_left, color: V3.green, size: 40),
            onPressed: () => Navigator.of(context).maybePop()),
        titleSpacing: 0,
        // The name is shown big under the picture (Ken picked A, 2026-12-11).
        title: null,
        actions: [
          // Share lives on the Game card now: PDF or link (Ken 2027-01-01).
          if (_g.canFavourite)
            ListenableBuilder(
              listenable: widget.favourites,
              builder: (_, __) => V3HeartButton(
                  on: widget.favourites.isFav(_g.gameId),
                  onPressed: _toggleFav),
            ),
          if (canDelete)
            IconButton(
                tooltip: 'Delete game',
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                icon: const Icon(Icons.delete_outline, color: V3.redText),
                onPressed: _delete),
          if (canEdit)
            IconButton(
                tooltip: 'Edit game',
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                icon: const Icon(Icons.edit_outlined, color: V3.green),
                onPressed: _edit),
          const SizedBox(width: 4),
        ],
      ),
      body: V3GameDetailView(
        game: _g,
        hero: true,
        clubName: _clubName,
        heroActions:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (_g.isPrivate) ...[
            _PrivateBanner(onRelease: _release),
            const SizedBox(height: 12),
          ],
          _GameActions(
            game: _g,
            api: widget.api,
            pdfBusy: _pdfBusy,
            onPdf: _share,
          ),
          // The coach who uploaded this game can ask for changes (Ken 2027-01-01).
          if (widget.api is! V3OfflineGamesApi)
            V3GameChangeCard(
              key: ValueKey('change-${_g.gameId}'),
              gameId: _g.gameId,
              gameName: _g.name,
              code: _g.codes.length == 1 ? _g.codes.first : null,
              onUndone: _reload,
            ),
        ]),
        header: _MediaButton(
            icon: Icons.picture_as_pdf_outlined,
            label: _pdfBusy ? 'Generating…' : 'Share',
            busy: _pdfBusy,
            wide: true,
            onTap: _share),
        footer: widget.showNotes
            ? V3GameNotes(
                key: ValueKey(_g.gameId), gameId: _g.gameId, api: widget.api)
            : null,
      ),
    );
  }
}

/// My Notes: a private note per game (game_coach_notes). Saves 2 seconds
/// after typing stops, when the box loses focus, or on Save.
class V3GameNotes extends StatefulWidget {
  const V3GameNotes({super.key, required this.gameId, required this.api});
  final int gameId;
  final V3GamesApi api;

  @override
  State<V3GameNotes> createState() => _V3GameNotesState();
}

class _V3GameNotesState extends State<V3GameNotes> {
  final _ctrl = TextEditingController();
  final _focus = FocusNode();
  Timer? _timer;
  bool _dirty = false, _saving = false;
  String _hint = '';

  @override
  void initState() {
    super.initState();
    _focus.addListener(() {
      if (!_focus.hasFocus && _dirty) _save();
    });
    _load();
  }

  Future<void> _load() async {
    try {
      final n = await widget.api.note(widget.gameId);
      if (!mounted || _dirty) return;
      _ctrl.text = n;
    } catch (_) {}
  }

  @override
  void dispose() {
    _timer?.cancel();
    if (_dirty) widget.api.saveNote(widget.gameId, _ctrl.text).ignore();
    _ctrl.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _changed(String _) {
    _timer?.cancel();
    setState(() {
      _dirty = true;
      _hint = 'Unsaved changes';
    });
    _timer = Timer(const Duration(seconds: 2), _save);
  }

  Future<void> _save() async {
    _timer?.cancel();
    if (_saving) return;
    setState(() => _saving = true);
    final text = _ctrl.text;
    try {
      await widget.api.saveNote(widget.gameId, text);
      if (!mounted) return;
      setState(() {
        _dirty = _ctrl.text != text;
        _hint = 'Saved';
      });
      Timer(const Duration(milliseconds: 2500), () {
        if (mounted && !_dirty) setState(() => _hint = '');
      });
    } catch (_) {
      if (mounted) setState(() => _hint = 'Could not save');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('MY NOTES',
          style: V3.inter(13,
              weight: FontWeight.w700, color: V3.green, letterSpacing: 1.2)),
      const SizedBox(height: 10),
      TextField(
        controller: _ctrl,
        focusNode: _focus,
        onChanged: _changed,
        minLines: 4,
        maxLines: null,
        style: V3.inter(16, height: 1.45),
        cursorColor: V3.green,
        decoration: InputDecoration(
          hintText: 'Add your private coaching notes for this drill…',
          hintStyle: V3.inter(16, color: V3.muted),
          filled: true,
          fillColor: V3.card,
          contentPadding: const EdgeInsets.all(14),
          enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: const BorderSide(color: V3.line)),
          focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: const BorderSide(color: V3.green)),
        ),
      ),
      const SizedBox(height: 8),
      Row(children: [
        Expanded(child: Text(_hint, style: V3.inter(14, color: V3.muted))),
        SizedBox(
          height: 44,
          child: FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: V3.green,
                foregroundColor: V3.bg,
                disabledBackgroundColor: V3.greenTint,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12))),
            onPressed: _saving ? null : _save,
            child: Text('Save',
                style: V3.inter(16, weight: FontWeight.w700, color: V3.bg)),
          ),
        ),
      ]),
    ]);
  }
}

/// [child] with [overlay] in its middle; only the overlay itself takes taps,
/// so swipes and taps elsewhere still reach the picture.
Widget _withOverlay(Widget? overlay, Widget child) => overlay == null
    ? child
    : Stack(children: [
        child,
        Positioned.fill(child: Center(child: overlay)),
      ]);

/// The solid green "Watch" button beside the PDF card.
class _WatchButton extends StatelessWidget {
  const _WatchButton({required this.onTap, this.label = 'Watch'});
  final VoidCallback onTap;
  final String label;

  @override
  Widget build(BuildContext context) => Material(
        color: V3.green,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              const Icon(Icons.play_arrow, color: V3.bg, size: 22),
              const SizedBox(width: 8),
              Text(label,
                  style: V3.inter(16, weight: FontWeight.w700, color: V3.bg)),
            ]),
          ),
        ),
      );
}

/// Name, club line (crest, club, kind, phases) and one scrolling row of
/// code and skill chips, under the game's picture.
class _HeroTitle extends StatelessWidget {
  const _HeroTitle({required this.game, required this.clubName});
  final V3Game game;
  final String clubName;

  @override
  Widget build(BuildContext context) {
    final g = game;
    final phases = g.phasePictures.length;
    final club = g.clubId != null && clubName.isNotEmpty;
    final bits = [
      ...g.types,
      if (phases > 1) '$phases phases',
    ];
    final chips = [
      for (final c in g.codes) V3GameTag(c, color: V3.green, size: 14),
      for (final s in g.skills) V3GameTag(s, size: 14),
    ];
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(g.name, style: V3.tight(26)),
      if (club || bits.isNotEmpty) ...[
        const SizedBox(height: 10),
        Row(children: [
          if (club) ...[
            V3CrestImage(
                'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/crests/club-${g.clubId}-e.png',
                size: 26),
            const SizedBox(width: 8),
          ],
          Expanded(
            child: Text.rich(
              TextSpan(children: [
                if (club)
                  TextSpan(
                      text: clubName,
                      style: V3.inter(15, weight: FontWeight.w700)),
                if (club && bits.isNotEmpty) const TextSpan(text: ' · '),
                TextSpan(text: bits.join(' · ')),
              ]),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: V3.inter(15, color: V3.muted),
            ),
          ),
        ]),
      ],
      if (chips.isNotEmpty) ...[
        const SizedBox(height: 12),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(children: [
            for (final c in chips)
              Padding(padding: const EdgeInsets.only(right: 6), child: c),
          ]),
        ),
      ],
    ]);
  }
}

/// The icon for a set-up line, from its words (Ken picked the icon list,
/// 2026-12-11): phases, balls, cones, bibs, time, the area, players.
IconData setupIcon(String line) {
  final l = line.toLowerCase();
  bool has(String pattern) => RegExp(pattern).hasMatch(l);
  if (has(r'\bphase')) return Icons.layers_outlined;
  if (has(r'\b(ball|balls|sliotar|sliotars|footballs?)\b')) {
    return Icons.sports_baseball_outlined;
  }
  if (has(r'\b(cones?|markers?|poles?|flags?|hurdles?|ladders?)\b')) {
    return Icons.change_history;
  }
  if (has(r'\b(bibs?|defenders?|attackers?|teams?)\b')) {
    return Icons.checkroom_outlined;
  }
  if (has(r'\b(stopwatch|timer|seconds?|minutes?|mins?|whistle)\b')) {
    return Icons.timer_outlined;
  }
  if (has(r'\b(pitch|field|grid|area|box|boxes|square|half|zone|channel|'
      r'metres?|meters?|yards?|m x|goal to goal|width|length)\b')) {
    return Icons.crop_landscape_outlined;
  }
  if (has(r'\b(players?|stations?|groups?|pairs?|lines?|queues?|'
      r'coach|coaches|squad|v)\b')) {
    return Icons.groups_outlined;
  }
  if (has(r'\b(goalkeeper|keeper|goals?|posts?|nets?)\b')) {
    return Icons.sports_handball_outlined;
  }
  return Icons.flag_outlined;
}

/// Set-up as a card: one row per line, each with an icon chip.
class _SetupCard extends StatelessWidget {
  const _SetupCard(this.lines);
  final List<String> lines;

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
            color: V3.card,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: V3.line)),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
        child: Column(children: [
          for (var i = 0; i < lines.length; i++)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 11),
              decoration: BoxDecoration(
                  border: i == lines.length - 1
                      ? null
                      : const Border(bottom: BorderSide(color: V3.line))),
              child:
                  Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(
                      color: V3.green.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(10)),
                  child: Icon(setupIcon(lines[i]), color: V3.green, size: 18),
                ),
                const SizedBox(width: 12),
                Expanded(
                    child: Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(lines[i], style: V3.inter(15.5, height: 1.45)),
                )),
              ]),
            ),
        ]),
      );
}

/// Watch animation, then the game card tile (Ken picked style 1, 2026-12-11).
class _GameActions extends StatelessWidget {
  const _GameActions({
    required this.game,
    required this.api,
    required this.pdfBusy,
    required this.onPdf,
  });
  final V3Game game;
  final V3GamesApi api;
  final bool pdfBusy;
  final VoidCallback onPdf;

  @override
  Widget build(BuildContext context) {
    final animated = isAnimatedDrill(game.video);
    void watch() => openAnimatedDrill(context, game);
    return Column(children: [
      if (animated) ...[
        SizedBox(
            width: double.infinity,
            child: _WatchButton(onTap: watch, label: 'Watch animation')),
        const SizedBox(height: 10),
      ],
      _PdfPreviewCard(game: game, api: api, busy: pdfBusy, onTap: onPdf),
    ]);
  }
}

/// A little picture of the card, what it is, and a share circle.
class _PdfPreviewCard extends StatelessWidget {
  const _PdfPreviewCard(
      {required this.game,
      required this.busy,
      required this.api,
      required this.onTap});
  final V3Game game;
  final V3GamesApi api;
  final bool busy;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: V3.card,
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: V3.line)),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: busy ? null : onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 14, 10),
          child: Row(children: [
            Transform.rotate(
              angle: -0.07,
              child: _MiniGameCard(game: game, api: api),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(busy ? 'Making your card…' : 'Game card',
                        style: V3.inter(16, weight: FontWeight.w800)),
                    const SizedBox(height: 3),
                    Text('PDF or link, in club colours',
                        style: V3.inter(13, color: V3.muted, height: 1.3)),
                  ]),
            ),
            const SizedBox(width: 8),
            Container(
              width: 40,
              height: 40,
              decoration:
                  const BoxDecoration(color: V3.green, shape: BoxShape.circle),
              child: busy
                  ? const Padding(
                      padding: EdgeInsets.all(10),
                      child: CircularProgressIndicator(
                          strokeWidth: 2.5, color: V3.bg))
                  : const Icon(Icons.ios_share, color: V3.bg, size: 20),
            ),
          ]),
        ),
      ),
    );
  }
}

/// The game card PDF in miniature: a club-colour header with the crest and a
/// white name line, a stripe in the second colour, the game picture shown
/// whole, then a few grey text lines. Branded like the PDF, by the viewer's
/// default club (CoachSmart green when there is none).
class _MiniGameCard extends StatelessWidget {
  const _MiniGameCard({required this.game, required this.api});
  final V3Game game;
  final V3GamesApi api;

  static const _pitch = Color(0xFF3C7D3A);

  static Color? _hex(String v) {
    final h = v.trim().replaceFirst('#', '');
    if (!RegExp(r'^[0-9a-fA-F]{6}$').hasMatch(h)) return null;
    return Color(0xFF000000 | int.parse(h, radix: 16));
  }

  static double _lum(Color c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;

  static double _dist(Color a, Color b) =>
      ((a.r - b.r).abs() + (a.g - b.g).abs() + (a.b - b.b).abs()) / 3;

  /// Header and stripe colours, picked as the PDF's theme does: the club's
  /// colours that aren't near white, the stripe a clearly different one (or a
  /// shade of the first).
  static (Color, Color) _theme(List<String> colours) {
    final c = [
      for (final v in colours)
        if (_hex(v) case final x? when _lum(x) < 0.92) x
    ];
    final p = c.isNotEmpty ? c.first : const Color(0xFF2D7A00);
    final s = c.skip(1).where((x) => _dist(x, p) > 0.25).firstOrNull ??
        Color.lerp(p, _lum(p) > 0.3 ? Colors.black : Colors.white,
            _lum(p) > 0.3 ? 0.4 : 0.35)!;
    return (p, s);
  }

  @override
  Widget build(BuildContext context) {
    final img = game.phasePictures.isNotEmpty
        ? game.phasePictures.first.url
        : game.image.trim();
    return FutureBuilder<({int club, List<String> colours})?>(
      future: api.cardBrand(),
      builder: (context, snap) {
        final brand = snap.data;
        final (p, s) = _theme(brand?.colours ?? const []);
        final onP = _lum(p) > 0.45 ? const Color(0xFF14181B) : Colors.white;
        Widget line(double w, Color c, {double h = 2.5}) => Container(
            width: w,
            height: h,
            decoration: BoxDecoration(
                color: c, borderRadius: BorderRadius.circular(h)));
        return Container(
          width: 56,
          height: 78,
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(5),
              boxShadow: const [
                BoxShadow(
                    color: Color(0x80000000),
                    blurRadius: 10,
                    offset: Offset(0, 4))
              ]),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            // Header: crest + "name" bars, as on the PDF hero.
            Container(
              height: 17,
              color: p,
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Row(children: [
                if (brand != null) ...[
                  V3CrestImage(
                      'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/crests/club-${brand.club}-e.png',
                      size: 11),
                  const SizedBox(width: 3),
                ],
                Expanded(
                  child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        line(16, onP.withValues(alpha: 0.6), h: 1.5),
                        const SizedBox(height: 2),
                        line(30, onP, h: 3),
                      ]),
                ),
              ]),
            ),
            Container(height: 2, color: s),
            // The game picture, whole (a cover crop of a wide pitch showed
            // only grass).
            Container(
              height: 34,
              margin: const EdgeInsets.fromLTRB(4, 4, 4, 0),
              decoration: BoxDecoration(
                  color: _pitch, borderRadius: BorderRadius.circular(2)),
              clipBehavior: Clip.antiAlias,
              child: img.isEmpty
                  ? null
                  : kIsWeb
                      // On the web the browser's own <img>, as the big
                      // picture uses (the app-decoded copy never showed on
                      // the iPhone home-screen app: only the green box).
                      ? Image(
                          image: NetworkImage(img,
                              webHtmlElementStrategy:
                                  WebHtmlElementStrategy.prefer),
                          fit: BoxFit.contain,
                          errorBuilder: (_, __, ___) => const SizedBox.shrink())
                      // A small decode (the full 1800px picture went black
                      // on iPhones, as V3GameImage did before 13 Nov).
                      : CachedNetworkImage(
                          imageUrl: img,
                          fit: BoxFit.contain,
                          memCacheWidth: 240,
                          placeholder: (_, __) => const SizedBox.shrink(),
                          errorWidget: (_, __, ___) => const SizedBox.shrink()),
            ),
            // Step lines with numbered dots, like the card body.
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 4, 4, 0),
              child: Column(children: [
                for (final w in const [34.0, 28.0, 31.0]) ...[
                  Row(children: [
                    Container(
                        width: 3,
                        height: 3,
                        decoration:
                            BoxDecoration(color: s, shape: BoxShape.circle)),
                    const SizedBox(width: 2),
                    line(w, const Color(0xFFD5D9DE), h: 2),
                  ]),
                  const SizedBox(height: 2.5),
                ],
              ]),
            ),
          ]),
        );
      },
    );
  }
}

/// "Only you can see this game" on a game built from my upload, with
/// "Add to club library" (Ken 2026-12-13: nothing lands in the club
/// library unchecked).
class _PrivateBanner extends StatelessWidget {
  const _PrivateBanner({required this.onRelease});
  final VoidCallback onRelease;
  @override
  Widget build(BuildContext context) => Container(
        key: const ValueKey('game-private'),
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
        decoration: BoxDecoration(
            color: V3.card,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: V3.line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            const Icon(Icons.lock_outline, color: V3.amber, size: 20),
            const SizedBox(width: 8),
            Expanded(
                child: Text('Only you can see this game',
                    style: V3.inter(15, weight: FontWeight.w700))),
          ]),
          const SizedBox(height: 4),
          Text(
              'We built it from your upload. Check it over, then add it to '
              'your club library. Editing it or using it in a plan adds it too.',
              style: V3.inter(14, color: V3.muted, height: 1.35)),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              key: const ValueKey('game-release'),
              onPressed: onRelease,
              icon: const Icon(Icons.groups_outlined, size: 18),
              label: const Text('Add to club library'),
              style: OutlinedButton.styleFrom(
                  foregroundColor: V3.green,
                  side: const BorderSide(color: V3.green),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  textStyle: V3.inter(15, weight: FontWeight.w700),
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12))),
            ),
          ),
        ]),
      );
}
