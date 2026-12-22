import 'package:web/web.dart' as web;

import '/backend/supabase/supabase.dart';

Future<void> adoptHandoverSession() async {
  String? rt;
  try {
    // index.html moves the token out of the address bar before Flutter
    // loads (2026-12-22), so a link copied while the page starts never
    // carries a login. The #fragment is the fallback for an old cached page.
    final store = web.window.sessionStorage;
    rt = store.getItem('cs_rt');
    store.removeItem('cs_rt');
    final loc = web.window.location;
    final hash = loc.hash;
    if (rt == null && hash.startsWith('#cs_rt=')) {
      rt = Uri.decodeComponent(hash.substring('#cs_rt='.length));
      // Never leave the token in the address bar or history.
      web.window.history
          .replaceState(null, '', '${loc.pathname}${loc.search}');
    }
  } catch (_) {
    return;
  }
  if (rt == null || rt.isEmpty) return;
  try {
    await SupaFlow.client.auth.setSession(rt);
  } catch (_) {
    // Expired or already used: the page asks for a normal sign-in.
  }
}
