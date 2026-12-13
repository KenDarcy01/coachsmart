// A session plan opened from a shared link (Ken 2026-12-13):
// coachsmart.app/s/<club>?k=<token> -> "Open in CoachSmart" -> /s?k=<token>.
// The branded page itself lives on coachsmart.app/s; the app shows it full
// screen and hands it the signed-in user's token (in the fragment, never sent
// to a server) so club-coach and team links open without a second sign-in.
import 'package:flutter/material.dart';

import '/auth/supabase_auth/auth_util.dart';
import '../tracking/v3_track.dart';
import '../web/v3_web_page.dart';

/// The page address for share token [k], with the user's token [jwt].
String sharedPlanUrl(String k, String jwt) {
  final key = Uri.encodeQueryComponent(k.trim());
  final tk = jwt.isEmpty ? '' : '#tk=${Uri.encodeComponent(jwt)}';
  return 'https://coachsmart.app/s/0/?k=$key$tk';
}

class V3SharedPlanPage extends StatelessWidget {
  const V3SharedPlanPage({super.key, required this.k});
  static const routeName = 'V3SharedPlan';
  static const routePath = 's';

  final String k;

  @override
  Widget build(BuildContext context) {
    V3Track.event('shared_plan_open', {});
    return V3WebPage(
        title: 'Session plan', url: sharedPlanUrl(k, currentJwtToken));
  }
}
