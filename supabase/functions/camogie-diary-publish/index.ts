// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: publish the Dublin minor camogie diary plan from its Google Sheet.
// A copy of diary-sheet-publish (Clontarf senior diary) kept separate on purpose
// (Ken, 2026-12-09): its own secret, its own camogie_diary_* tables.
//
//   POST /functions/v1/camogie-diary-publish
//   headers: Authorization: Bearer <anon key>, x-diary-secret: <CAMOGIE_DIARY_SECRET>
//   body:    { by: "coach@email", dryRun?: true, tabs: { Settings: [[...]], Blocks, Sessions, Schedule, Notes } }
//
// Called only by the Apps Script in the coaches' sheet (tools/camogie-diary-sheet/Code.gs).
// Who can publish = who can edit that sheet; the script holds the shared secret.
// Each tab arrives as rows of cells (first row = headings, dates already yyyy-mm-dd).
// parse.ts checks everything; nothing is saved if any row has an error, and the
// errors go back to the coach with tab and row number. dryRun returns the plan
// without saving it.
//
// The saved plan has the shape coachsmart.app/dublin-gaa/minor-camogie/ draws:
// blocks, sessions by code, and the team schedule by date. Player rows (their
// own schedule for a day, or coach notes) go to camogie_diary_player_days by email.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { build, sameSecret, tidy } from "./parse.ts";
import { buildSimple } from "./simple.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!sameSecret(req.headers.get("x-diary-secret") ?? "", Deno.env.get("CAMOGIE_DIARY_SECRET") ?? "")) {
    return json({ error: "This sheet is not allowed to publish. Check the DIARY_SECRET script property." }, 403);
  }

  let body: { by?: string; dryRun?: boolean; simple?: boolean; tabs?: Record<string, unknown> };
  try { body = await req.json(); } catch { return json({ error: "Not JSON" }, 400); }

  // The simple sheet (Ken, 2026-12-10): one Events tab, published automatically.
  // Keeps the blocks of the plan already live (they set the week count in the header).
  if (body.simple) {
    const out = buildSimple((body.tabs ?? {}).Events);
    if (out.errors.length) return json({ ok: false, errors: out.errors, warnings: out.warnings }, 422);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: prev } = await sb.from("camogie_diary_plan").select("plan").order("id", { ascending: false }).limit(1).maybeSingle();
    const blocks = (prev?.plan as any)?.blocks ?? [];
    const plan = { simple: true, form: "", weights: "", blocks, sessions: {}, days: {}, notes: {}, extras: out.extras, cslinks: out.cslinks };
    if (body.dryRun) return json({ ok: true, dryRun: true, summary: out.summary, warnings: out.warnings, plan });
    const { error } = await sb.rpc("camogie_diary_publish", { p_plan: plan, p_players: [], p_by: tidy(body.by) || null });
    if (error) {
      console.error("camogie_diary_publish failed", error);
      return json({ ok: false, errors: ["Saving failed: " + error.message] }, 500);
    }
    return json({ ok: true, summary: out.summary, warnings: out.warnings });
  }

  const { errors, warnings, plan, players = [], summary } = build(body.tabs ?? {});
  if (errors.length) return json({ ok: false, errors, warnings }, 422);
  if (body.dryRun) return json({ ok: true, dryRun: true, summary, warnings, plan, players });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await sb.rpc("camogie_diary_publish", { p_plan: plan, p_players: players, p_by: tidy(body.by) || null });
  if (error) {
    console.error("camogie_diary_publish failed", error);
    return json({ ok: false, errors: ["Saving failed: " + error.message] }, 500);
  }

  const unmatched: string[] = data?.unmatched ?? [];
  unmatched.forEach((e) => warnings.push(`${e} has no CoachSmart login yet. Their rows are saved and will show once they sign up with that email.`));
  return json({ ok: true, summary, warnings });
});
