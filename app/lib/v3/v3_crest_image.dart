// Club crests for v3: cached on the phone (CachedNetworkImage) in a slot of
// fixed size, transparent while loading, so nothing jumps or pops in.
// Crests move to the public Supabase "crests" bucket as small PNGs with a
// long cache header (2026-11-11); the URLs come from clubs.crest.
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';

class V3CrestImage extends StatelessWidget {
  const V3CrestImage(this.url, {super.key, required this.size, this.fallback});

  final String? url;
  final double size;

  /// Shown when there is no URL or the image fails; empty space otherwise.
  final Widget? fallback;

  @override
  Widget build(BuildContext context) {
    final u = url ?? '';
    final empty = fallback ?? const SizedBox.shrink();
    return SizedBox(
      width: size,
      height: size,
      // Crests saved with the white edge already in the image (club-N-e.png,
      // Ken 2026-12-10) are drawn as they are, so the edge isn't doubled.
      child: u.isEmpty
          ? empty
          : _hasOwnEdge(u)
              ? _img(u, empty)
              : _outlined(u, empty),
    );
  }

  static final _ownEdge = RegExp(r'-e\.png(\?|$)');
  static bool _hasOwnEdge(String u) => _ownEdge.hasMatch(u);

  // Ken 2026-11-28: white edge that follows the crest's own shape,
  // thin: about 3% of its size, 1.5px at most (Ken 2026-11-29: too thick).
  Widget _outlined(String u, Widget empty) {
    final w = (size * 0.03).clamp(0.8, 1.5);
    Widget img() => _img(u, empty);
    const dirs = [
      Offset(1, 0),
      Offset(-1, 0),
      Offset(0, 1),
      Offset(0, -1),
      Offset(0.7, 0.7),
      Offset(-0.7, 0.7),
      Offset(0.7, -0.7),
      Offset(-0.7, -0.7)
    ];
    // On phones (Ken's iPhone crashed on launch with 1018, 2026-11-29) the
    // edge is drawn with one shared image and a paint colour, so there are
    // no extra layers or image loaders: eight white copies, then the crest.
    if (!kIsWeb) {
      final provider = CachedNetworkImageProvider(u);
      return Stack(clipBehavior: Clip.none, children: [
        for (final d in dirs)
          Positioned.fill(
            child: Transform.translate(
              offset: d * w,
              child: Image(
                image: provider,
                width: size,
                height: size,
                fit: BoxFit.contain,
                color: Colors.white,
                colorBlendMode: BlendMode.srcIn,
                gaplessPlayback: true,
                excludeFromSemantics: true,
                errorBuilder: (_, __, ___) => const SizedBox.shrink(),
              ),
            ),
          ),
        Positioned.fill(
          child: Image(
            image: provider,
            width: size,
            height: size,
            fit: BoxFit.contain,
            gaplessPlayback: true,
            errorBuilder: (_, __, ___) => empty,
          ),
        ),
      ]);
    }
    return Stack(clipBehavior: Clip.none, children: [
      for (final d in dirs)
        Positioned.fill(
          child: Transform.translate(
            offset: d * w,
            child: ColorFiltered(
                colorFilter:
                    const ColorFilter.mode(Colors.white, BlendMode.srcIn),
                child: img()),
          ),
        ),
      Positioned.fill(child: img()),
    ]);
  }

  Widget _img(String u, Widget empty) {
    return SizedBox(
      width: size,
      height: size,
      child: u.isEmpty
          ? empty
          // On the web, CachedNetworkImage draws through an HTML platform
          // view that goes black after leaving and coming back to a page
          // (Ken, 2026-11-11), so the web uses Image.network and the
          // browser cache (crests carry a one-year cache header).
          : kIsWeb
              ? Image.network(u,
                  width: size,
                  height: size,
                  fit: BoxFit.contain,
                  gaplessPlayback: true,
                  frameBuilder: (_, child, frame, sync) =>
                      sync || frame != null ? child : const SizedBox.shrink(),
                  errorBuilder: (_, __, ___) => empty)
              : CachedNetworkImage(
                  imageUrl: u,
                  width: size,
                  height: size,
                  fit: BoxFit.contain,
                  fadeInDuration: const Duration(milliseconds: 120),
                  fadeOutDuration: Duration.zero,
                  placeholder: (_, __) => const SizedBox.shrink(),
                  errorWidget: (_, __, ___) => empty,
                ),
    );
  }
}

/// Loads each crest once into memory so the tiles and cards draw at once.
final Set<String> _precached = {};

void precacheCrests(BuildContext context, Iterable<String?> urls) {
  for (final u in urls) {
    if (u == null || u.isEmpty || !_precached.add(u)) continue;
    final ImageProvider p =
        kIsWeb ? NetworkImage(u) : CachedNetworkImageProvider(u);
    precacheImage(p, context, onError: (_, __) => _precached.remove(u));
  }
}
