// Bigger pictures on club Home (Ken 2026-11-29, thread "Make Home partner
// and fundraiser images bigger"): partner, fundraiser and An Tarbh Times
// cards come in three sizes. Small is the slim row with a 2:1 thumbnail,
// Medium a half-width picture beside the words, Large the full-width 2:1
// picture with the words under it. Tapping a fundraiser opens a sheet with
// the whole picture and its details before the link.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '/backend/supabase/supabase.dart';
import '/flutter_flow/flutter_flow_util.dart';
import '../messages/v3_messages_models.dart';
import '../tracking/v3_track.dart';
import '../v3_theme.dart';

/// Ken 2026-11-29: Small = picture beside the words, Medium = a shorter
/// (3:1) picture with the words under it, Large = the full 2:1 picture with
/// the words under it. Slim is the old one-line row, kept for event screens,
/// live scores and the Events tab.
enum V3CardSize { slim, small, medium, large }

/// A size saved in ClubSmart ('small' / 'medium' / 'large'), else [fallback].
V3CardSize v3SizeOf(String s, V3CardSize fallback) => switch (s) {
      'small' => V3CardSize.small,
      'medium' => V3CardSize.medium,
      'large' => V3CardSize.large,
      _ => fallback,
    };

/// The picture of a card: a photo fills its 2:1 box; a logo sits whole on
/// white with room around it.
Widget v3CardImage(String url,
    {required bool logo, double radius = 0, Widget? fallback}) {
  final img = Image.network(url,
      fit: logo ? BoxFit.contain : BoxFit.cover,
      width: double.infinity,
      height: double.infinity,
      filterQuality: FilterQuality.high,
      errorBuilder: (_, __, ___) => fallback ?? const SizedBox());
  return ClipRRect(
    borderRadius: BorderRadius.circular(radius),
    child: Container(
      color: logo ? Colors.white : V3.card2,
      padding: logo ? const EdgeInsets.all(6) : EdgeInsets.zero,
      child: img,
    ),
  );
}

/// Medium and Large layouts shared by the partner and fundraiser cards.
class V3PictureCard extends StatelessWidget {
  const V3PictureCard({
    super.key,
    required this.size,
    required this.imageUrl,
    required this.logo,
    required this.label,
    required this.labelColour,
    required this.title,
    this.subtitle = '',
    this.button,
    this.borderColour,
    this.background,
    required this.onTap,
    this.semantics,
  });

  final V3CardSize size;
  final String imageUrl;
  final bool logo;
  final String label;
  final Color labelColour;
  final String title, subtitle;

  /// A button label (fundraisers); null shows a chevron.
  final String? button;
  final Color? borderColour, background;
  final VoidCallback onTap;
  final String? semantics;

  Widget _label() => Text(label.toUpperCase(),
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: V3
          .inter(10.5, weight: FontWeight.w700, color: labelColour)
          .copyWith(letterSpacing: 1.2));

  Widget _trailing() => button == null
      ? const Icon(Icons.chevron_right, color: V3.green)
      : Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          decoration: BoxDecoration(
              color: V3.green, borderRadius: BorderRadius.circular(10)),
          child: Text(button!,
              style: V3.inter(14, weight: FontWeight.w700, color: V3.bg)),
        );

  @override
  Widget build(BuildContext context) {
    final bg = background ?? V3.card;
    final edge = borderColour ??
        Color.alphaBlend(Colors.white.withValues(alpha: 0.12), bg);
    final hasImage = imageUrl.isNotEmpty;
    final words = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        _label(),
        const SizedBox(height: 3),
        Text(title,
            maxLines: size != V3CardSize.small || button != null ? 1 : 2,
            overflow: TextOverflow.ellipsis,
            style: V3.inter(size == V3CardSize.small ? 15 : 16.5,
                weight: FontWeight.w700, height: 1.25)),
        if (subtitle.isNotEmpty &&
            (size != V3CardSize.small || button == null)) ...[
          const SizedBox(height: 2),
          Text(subtitle,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: V3.inter(12.5, color: V3.text.withValues(alpha: 0.72))),
        ],
        if (size == V3CardSize.small && button != null) ...[
          const SizedBox(height: 8),
          _trailing(),
        ],
      ],
    );
    final Widget body = size != V3CardSize.small
        ? Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (hasImage)
                AspectRatio(
                    aspectRatio: size == V3CardSize.large ? 2 : 3,
                    child: v3CardImage(imageUrl, logo: logo)),
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 11, 12, 13),
                child: Row(children: [
                  Expanded(child: words),
                  const SizedBox(width: 10),
                  _trailing(),
                ]),
              ),
            ],
          )
        : Padding(
            padding: const EdgeInsets.all(10),
            child: Row(children: [
              // Half the card for the picture (Ken 2026-11-29: a fixed
              // 150px left half the row empty on wide screens).
              if (hasImage) ...[
                Expanded(
                    child: AspectRatio(
                        aspectRatio: 2,
                        child: v3CardImage(imageUrl, logo: logo, radius: 10))),
                const SizedBox(width: 12),
              ],
              Expanded(child: words),
              if (button == null) _trailing(),
            ]),
          );
    return Semantics(
      button: true,
      label: semantics ?? '$label $title',
      child: Material(
        color: bg,
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Container(
            foregroundDecoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: edge),
            ),
            child: body,
          ),
        ),
      ),
    );
  }
}

/// Height a fundraiser card of [size] takes at [width] (the swipe row
/// needs a fixed height).
double v3FundraiserHeight(V3CardSize size, double width) => switch (size) {
      V3CardSize.slim => 74,
      // Half-width 2:1 picture plus 10px padding and the border.
      V3CardSize.small => ((width - 32) / 4 + 22).clamp(104.0, 400.0),
      V3CardSize.medium => width / 3 + 74,
      V3CardSize.large => width / 2 + 74,
    };

/// Fundraiser tapped on Home: the whole picture, its words and the button,
/// before anyone leaves the app (Ken 2026-11-29).
Future<void> showFundraiserSheet(
    BuildContext context, AppMessage m, VoidCallback onGo) {
  V3Track.event('fundraiser_sheet');
  final label = m.linkLabel.isEmpty ? 'Buy tickets' : m.linkLabel;
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: V3.card,
    shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
    builder: (ctx) => SafeArea(
      top: false,
      child: ConstrainedBox(
        constraints:
            BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.9),
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 5,
                  margin: const EdgeInsets.only(top: 10, bottom: 12),
                  decoration: BoxDecoration(
                      color: V3.barGrey,
                      borderRadius: BorderRadius.circular(3)),
                ),
              ),
              if (m.imageUrl.isNotEmpty)
                // The whole picture, never cropped.
                Image.network(m.imageUrl,
                    fit: BoxFit.fitWidth,
                    width: double.infinity,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink()),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                        [
                          'FUNDRAISER',
                          if (m.fromName.isNotEmpty) m.fromName.toUpperCase(),
                        ].join(' · '),
                        style: V3
                            .inter(11,
                                weight: FontWeight.w700, color: V3.amberText)
                            .copyWith(letterSpacing: 1.1)),
                    const SizedBox(height: 5),
                    Text(m.title,
                        style:
                            V3.tight(22, weight: FontWeight.w700, height: 1.2)),
                    if (m.priceLabel.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(m.priceLabel,
                          style: V3.inter(14.5,
                              weight: FontWeight.w600, color: V3.amberText)),
                    ],
                    if (m.body.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(m.body,
                          style: V3.inter(15, color: V3.text, height: 1.5)),
                    ],
                    if (m.linkUrl.isNotEmpty) ...[
                      const SizedBox(height: 18),
                      FilledButton(
                        onPressed: () {
                          Navigator.pop(ctx);
                          onGo();
                        },
                        style: FilledButton.styleFrom(
                            backgroundColor: V3.green,
                            foregroundColor: V3.bg,
                            minimumSize: const Size(0, 50),
                            shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12))),
                        child: Text(label,
                            style: V3.inter(16,
                                weight: FontWeight.w700, color: V3.bg)),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

// ---- An Tarbh Times --------------------------------------------------------

/// A club's newest approved newsletter edition, while it is the latest
/// and under 7 days old (get_club_newsletters decides).
class ClubNewsletter {
  ClubNewsletter.fromJson(Map j)
      : issueId = _i(j['issue_id']),
        clubId = _i(j['club_id']),
        issueNo = _i(j['issue_no']),
        title = '${j['title'] ?? ''}',
        weekStart = DateTime.tryParse('${j['week_start']}'),
        weekEnd = DateTime.tryParse('${j['week_end']}'),
        shareToken = '${j['share_token'] ?? ''}',
        headline = '${j['headline'] ?? ''}',
        photoPath = '${j['photo_path'] ?? ''}';

  final int issueId, clubId, issueNo;
  final String title, shareToken, headline, photoPath;
  final DateTime? weekStart, weekEnd;

  static int _i(Object? v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;

  String get url => 'https://coachsmart.app/club/news.html?i=$shareToken';

  String get photoUrl => photoPath.isEmpty
      ? ''
      : 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/newsletter/$photoPath';

  String get weekLabel {
    final a = weekStart, b = weekEnd;
    if (a == null || b == null) return '';
    final f = DateFormat('d MMM');
    return a.month == b.month
        ? '${a.day} to ${f.format(b)}'
        : '${f.format(a)} to ${f.format(b)}';
  }
}

class V3Newsletters {
  V3Newsletters._();
  static final notifier = ValueNotifier<int>(0);
  static Map<int, ClubNewsletter> _byClub = const {};
  static Set<int> _opened = {};
  static const _openedKey = 'v3_newsletter_opened';

  static ClubNewsletter? forClub(int clubId) => _byClub[clubId];
  static bool isNew(ClubNewsletter n) => !_opened.contains(n.issueId);

  static Future<void> load(List<int> clubIds) async {
    if (clubIds.isEmpty) return;
    try {
      final p = await SharedPreferences.getInstance();
      _opened = {
        for (final s in p.getStringList(_openedKey) ?? const <String>[])
          if (int.tryParse(s) != null) int.parse(s)
      };
      final r = await SupaFlow.client
          .rpc('get_club_newsletters', params: {'p_club_ids': clubIds});
      _byClub = {
        for (final j in (r is List ? r : const []))
          if (j is Map)
            ClubNewsletter.fromJson(j).clubId: ClubNewsletter.fromJson(j)
      };
      notifier.value++;
    } catch (_) {
      // No card is better than a broken Home.
    }
  }

  static Future<void> open(ClubNewsletter n) async {
    V3Track.event('newsletter_open', {'club_id': n.clubId, 'issue': n.issueNo});
    launchURL(n.url);
    if (_opened.add(n.issueId)) {
      notifier.value++;
      try {
        final p = await SharedPreferences.getInstance();
        await p.setStringList(
            _openedKey, [for (final i in _opened) '$i'].take(40).toList());
      } catch (_) {}
    }
  }
}

/// The newspaper card. Cream paper, the masthead in blackletter.
class V3NewsletterCard extends StatelessWidget {
  const V3NewsletterCard(this.n, {super.key, this.size = V3CardSize.large});
  final ClubNewsletter n;
  final V3CardSize size;

  static const _paper = Color(0xFFF6F1E6);
  static const _ink = Color(0xFF1A1A1A);
  static const _red = Color(0xFFC8102E);

  @override
  Widget build(BuildContext context) {
    final fresh = V3Newsletters.isNew(n);
    final mastStyle = GoogleFonts.grenzeGotisch(
        fontSize: size == V3CardSize.small ? 22 : 32,
        fontWeight: FontWeight.w700,
        height: 1,
        color: _ink);
    final meta = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: Text(
              ['Edition ${n.issueNo}', n.weekLabel]
                  .where((s) => s.isNotEmpty)
                  .join(' · ')
                  .toUpperCase(),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: V3
                  .inter(10.5,
                      weight: FontWeight.w600, color: const Color(0xFF6A6355))
                  .copyWith(letterSpacing: 0.9)),
        ),
        if (fresh) ...[
          const SizedBox(width: 6),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            decoration: BoxDecoration(
                color: _red, borderRadius: BorderRadius.circular(5)),
            child: Text('NEW',
                style:
                    V3.inter(10, weight: FontWeight.w700, color: Colors.white)),
          ),
        ],
      ],
    );
    final headline = n.headline.isEmpty
        ? const SizedBox.shrink()
        : Text(n.headline,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: V3.tight(size == V3CardSize.small ? 15 : 18,
                weight: FontWeight.w700, height: 1.2, color: _ink));
    final read = Row(children: [
      Expanded(
        child: Text("Read this week's edition",
            style: V3.inter(13.5, weight: FontWeight.w600, color: _ink)),
      ),
      const Icon(Icons.chevron_right, color: _red, size: 20),
    ]);

    final Widget body = switch (size) {
      V3CardSize.small => Padding(
          padding: const EdgeInsets.fromLTRB(14, 11, 10, 11),
          child: Row(children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Flexible(
                        child: Text(n.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: mastStyle)),
                  ]),
                  const SizedBox(height: 3),
                  meta,
                  if (n.headline.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    headline,
                  ],
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: _red),
          ]),
        ),
      _ => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 12),
              padding: const EdgeInsets.fromLTRB(0, 10, 0, 6),
              decoration: const BoxDecoration(
                  border: Border(bottom: BorderSide(color: _ink, width: 2))),
              child: Column(children: [
                Text(n.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.center,
                    style: mastStyle),
                const SizedBox(height: 4),
                meta,
              ]),
            ),
            if (size == V3CardSize.large) ...[
              if (n.photoUrl.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
                  child: AspectRatio(
                      aspectRatio: 2,
                      child: v3CardImage(n.photoUrl, logo: false, radius: 6)),
                ),
              Padding(
                  padding: const EdgeInsets.fromLTRB(12, 9, 12, 0),
                  child: headline),
            ] else
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
                child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (n.photoUrl.isNotEmpty) ...[
                        SizedBox(
                            width: 120,
                            height: 80,
                            child: v3CardImage(n.photoUrl,
                                logo: false, radius: 6)),
                        const SizedBox(width: 12),
                      ],
                      Expanded(child: headline),
                    ]),
              ),
            Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 8, 10), child: read),
          ],
        ),
    };

    return Semantics(
      button: true,
      label: '${n.title}, edition ${n.issueNo}${fresh ? ', new' : ''}',
      child: Material(
        color: _paper,
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: InkWell(onTap: () => V3Newsletters.open(n), child: body),
      ),
    );
  }
}

/// Keeps rebuilding [builder] when the newsletter cache changes.
class V3NewsletterSlot extends StatelessWidget {
  const V3NewsletterSlot(
      {super.key, required this.clubId, this.size = V3CardSize.large});
  final int clubId;
  final V3CardSize size;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<int>(
        valueListenable: V3Newsletters.notifier,
        builder: (_, __, ___) {
          final n = V3Newsletters.forClub(clubId);
          if (n == null) return const SizedBox.shrink();
          return Padding(
            padding: const EdgeInsets.only(top: 10),
            child: V3NewsletterCard(n,
                key: ValueKey('nl-${n.issueId}'), size: size),
          );
        },
      );
}

/// Fire and forget, for Home's refresh.
void v3LoadNewsletters(List<int> clubIds) =>
    unawaited(V3Newsletters.load(clubIds));

// ---- Home layout -----------------------------------------------------------

/// The order of a club's Home sections, set on the ClubSmart Home layout
/// page (Ken 2026-11-29). Important messages always stay at the top.
class V3HomeLayouts {
  V3HomeLayouts._();
  static final notifier = ValueNotifier<int>(0);
  static Map<int, List<(String, bool)>> _byClub = const {};

  static const defaultOrder = <(String, bool)>[
    ('partner', true),
    // Our sponsors carousel (Ken 2026-12-17), just under the club partner.
    ('sponsors', true),
    ('fundraisers', true),
    ('newsletter', true),
    ('notices', true),
    ('socials', true),
    ('matches', true),
  ];

  static List<(String, bool)> forClub(int clubId) {
    final saved = _byClub[clubId];
    if (saved == null) return defaultOrder;
    // A section added to the app later goes on the end, on.
    return [
      ...saved,
      for (final d in defaultOrder)
        if (!saved.any((e) => e.$1 == d.$1)) d
    ];
  }

  static Future<void> load(List<int> clubIds) async {
    if (clubIds.isEmpty) return;
    try {
      final r = await SupaFlow.client
          .rpc('get_club_home_layouts', params: {'p_club_ids': clubIds});
      final m = <int, List<(String, bool)>>{};
      for (final j in (r is List ? r : const [])) {
        if (j is! Map || j['sections'] is! List) continue;
        final id = j['club_id'] is num
            ? (j['club_id'] as num).toInt()
            : int.tryParse('${j['club_id']}') ?? 0;
        m[id] = [
          for (final e in j['sections'] as List)
            if (e is Map && e['key'] is String)
              (e['key'] as String, e['on'] != false)
        ];
      }
      _byClub = m;
      notifier.value++;
    } catch (_) {
      // The default order is fine.
    }
  }
}

void v3LoadHomeLayouts(List<int> clubIds) =>
    unawaited(V3HomeLayouts.load(clubIds));
