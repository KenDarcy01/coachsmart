// create-checkout-session: retired 2026-12-08 (unused; pre-Christmas lock-down, Ken "All five").
// The original code is in git history: git log -- supabase/functions/create-checkout-session
// To restore: git checkout <commit before retirement> -- supabase/functions/create-checkout-session and push to main.
Deno.serve(() =>
  new Response(JSON.stringify({ error: "retired" }), {
    status: 410,
    headers: { "Content-Type": "application/json" },
  }));
