// The floating bottom menu in the Strava style (Ken picked mock B,
// 2026-11-18, app-v3/home-menu-pill/): the tabs sit in a rounded, slightly
// see-through pill, the open tab in its own darker pill; Add event is a
// round green + beside it, since it is an action rather than a page.
// Shared by the home page (Home, Events) and the Coaching page, which keeps
// the same menu (Ken, 2026-12-13).
import 'package:flutter/material.dart';

import '../v3_theme.dart';

/// One tab of the [V3MenuPill].
class V3MenuTab {
  V3MenuTab(this.label, this.icon, this.onTap,
      {this.active = false, this.badge = 0});
  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final bool active;
  final int badge;
}

class V3MenuPill extends StatelessWidget {
  const V3MenuPill({super.key, required this.tabs, this.onAdd});

  final List<V3MenuTab> tabs;

  /// The round green + (Add event); hidden when null.
  final VoidCallback? onAdd;

  @override
  Widget build(BuildContext context) {
    const shadow = [
      BoxShadow(color: Color(0x8C000000), blurRadius: 28, offset: Offset(0, 8)),
    ];
    return DecoratedBox(
      // Fades the page out under the pill so it never sits on a hard edge.
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0x0014181B), Color(0xD914181B)],
          stops: [0, 0.55],
        ),
      ),
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 12),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
          child: Row(
            children: [
              Expanded(
                child: Container(
                  height: 64,
                  padding: const EdgeInsets.all(5),
                  decoration: BoxDecoration(
                    color: const Color(0xE61E222B),
                    borderRadius: BorderRadius.circular(32),
                    border: Border.all(color: const Color(0x12FFFFFF)),
                    boxShadow: shadow,
                  ),
                  child: Row(
                    children: [
                      for (final t in tabs)
                        Expanded(
                          child: Material(
                            color: t.active ? V3.tabBar : Colors.transparent,
                            shape: StadiumBorder(
                              side: t.active
                                  ? const BorderSide(color: Color(0x2E87C232))
                                  : BorderSide.none,
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: InkWell(
                              onTap: t.onTap,
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Badge(
                                    isLabelVisible: t.badge > 0,
                                    label: Text(
                                        t.badge > 9 ? '9+' : '${t.badge}',
                                        style: V3.inter(11,
                                            weight: FontWeight.w700,
                                            color: Colors.white)),
                                    backgroundColor: V3.red,
                                    offset: const Offset(8, -6),
                                    child: Icon(
                                      t.icon,
                                      size: 24,
                                      color: t.active ? V3.green : V3.text,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    t.label,
                                    style: V3.inter(
                                      12,
                                      weight: FontWeight.w600,
                                      color: t.active ? V3.green : V3.text,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              if (onAdd != null) ...[
                const SizedBox(width: 10),
                Container(
                  width: 64,
                  height: 64,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    boxShadow: shadow,
                  ),
                  child: Material(
                    color: V3.green,
                    shape: const CircleBorder(),
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      onTap: onAdd,
                      child: Semantics(
                        button: true,
                        label: 'Add event',
                        child: const Icon(Icons.add_rounded,
                            size: 34, color: V3.bg),
                      ),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
