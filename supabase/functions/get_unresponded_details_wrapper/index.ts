// get_unresponded_details_wrapper: retired 2026-12-08 (unused; pre-Christmas lock-down, Ken "All five").
// The original code is in git history: git log -- supabase/functions/get_unresponded_details_wrapper
// To restore: git checkout <commit before retirement> -- supabase/functions/get_unresponded_details_wrapper and push to main.
Deno.serve(() =>
  new Response(JSON.stringify({ error: "retired" }), {
    status: 410,
    headers: { "Content-Type": "application/json" },
  }));
