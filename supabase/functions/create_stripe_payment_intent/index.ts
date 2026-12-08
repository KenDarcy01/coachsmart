// create_stripe_payment_intent: retired 2026-12-08 (unused; pre-Christmas lock-down, Ken "All five").
// The original code is in git history: git log -- supabase/functions/create_stripe_payment_intent
// To restore: git checkout <commit before retirement> -- supabase/functions/create_stripe_payment_intent and push to main.
Deno.serve(() =>
  new Response(JSON.stringify({ error: "retired" }), {
    status: 410,
    headers: { "Content-Type": "application/json" },
  }));
