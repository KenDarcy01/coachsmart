// "Our sponsors" page for a club (Ken 2026-12-17, thread "Plan a sponsors page
// for the Féile pack"): opened from See all on the club Home's Our sponsors
// carousel. Club partners first, then each team's partners under the team's
// name. Every sponsor shows as the same card it has elsewhere in the app (its
// banner, or the logo card), and a tap opens its website. Counted as the
// 'sponsors' placement, like the carousel.
import 'package:flutter/material.dart';

import '../v3_crest_image.dart';
import '../v3_theme.dart';
import 'v3_sponsors.dart';

class V3ClubSponsorsPage extends StatelessWidget {
  const V3ClubSponsorsPage({
    super.key,
    required this.clubId,
    required this.clubName,
    this.crest = '',
  });

  final int clubId;
  final String clubName, crest;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: V3.bg,
      appBar: AppBar(
        backgroundColor: V3.bg,
        surfaceTintColor: Colors.transparent,
        foregroundColor: V3.green,
        title:
            Text('Our sponsors', style: V3.tight(20, weight: FontWeight.w700)),
        centerTitle: false,
      ),
      body: ValueListenableBuilder<int>(
        valueListenable: V3Sponsors.notifier,
        builder: (context, _, __) {
          final all = V3Sponsors.clubEvery(clubId);
          final groups = <String, List<V3Sponsor>>{};
          for (final s in all) {
            groups
                .putIfAbsent(s.teamId == null ? '' : s.teamName, () => [])
                .add(s);
          }
          return ListView(
            padding: EdgeInsets.fromLTRB(
                12, 2, 12, 32 + MediaQuery.paddingOf(context).bottom),
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 0, 4, 6),
                child: Row(children: [
                  if (crest.isNotEmpty) ...[
                    V3CrestImage(crest, size: 26),
                    const SizedBox(width: 10),
                  ],
                  Expanded(
                    child: Text('$clubName · thank you for supporting the club',
                        style: V3.inter(14, color: V3.muted)),
                  ),
                ]),
              ),
              if (all.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 24),
                  child: Text('No sponsors to show right now.',
                      textAlign: TextAlign.center,
                      style: V3.inter(15, color: V3.muted)),
                ),
              for (final e in groups.entries) ...[
                Padding(
                  padding: const EdgeInsets.fromLTRB(4, 18, 4, 8),
                  child: Text(
                      (e.key.isEmpty ? 'Club partners' : e.key).toUpperCase(),
                      style: V3
                          .inter(12, weight: FontWeight.w700, color: V3.muted)
                          .copyWith(letterSpacing: 1.4)),
                ),
                for (final s in e.value)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: V3SponsorCard(
                        key: ValueKey('our-sponsor-${s.id}'),
                        sponsor: s,
                        place: V3SponsorPlace.sponsors,
                        teamId: s.teamId),
                  ),
              ],
            ],
          );
        },
      ),
    );
  }
}
