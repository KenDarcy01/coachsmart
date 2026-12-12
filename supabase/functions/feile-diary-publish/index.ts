// Supabase Edge Function: publish the Féile 2027 diary (Clontarf Girls 2012)
// from the coaches' Google Sheet.
//
//   POST /functions/v1/feile-diary-publish
//   headers: Authorization: Bearer <anon key>, x-diary-secret: <FEILE_DIARY_SECRET>
//   body:    { by: "editor@email", dryRun?: true, tabs: { Teams, Phases, Exercises, Sessions, "Girls 2012" } }
//
// Called only by the Apps Script in the Féile sheet (tools/feile-diary-sheet/Code.gs).
// Who can publish = who can edit that sheet; the script holds the shared secret.
// parse.ts checks everything; nothing is saved if any row has an error, and the
// errors go back with tab and row number. dryRun saves nothing.
//
// Kept apart from the club diary (diary-sheet-publish) on purpose: that one
// replaces club 1's whole library on every publish. This one only adds a row to
// feile_diary_plan (one per publish, newest wins). Nothing about the girls is
// stored: no ticks, no names.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { build, sameSecret, tidy } from "./parse.ts";

const TEAM_CODE = "TMA47A5"; // Clontarf Girls 2012 (team 75)

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!sameSecret(req.headers.get("x-diary-secret") ?? "", Deno.env.get("FEILE_DIARY_SECRET") ?? "")) {
    return json({ error: "This sheet is not allowed to publish. Check the DIARY_SECRET script property." }, 403);
  }

  let body: { by?: string; dryRun?: boolean; tabs?: Record<string, unknown> };
  try { body = await req.json(); } catch { return json({ error: "Not JSON" }, 400); }

  const { errors, warnings, code, summary, plan } = build(body.tabs ?? {});
  if (!errors.length && code !== TEAM_CODE) errors.push(`Teams: the team code should be ${TEAM_CODE} (Clontarf Girls 2012). This sheet only publishes the Féile diary.`);
  if (errors.length || !plan) return json({ ok: false, errors, warnings }, 422);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: team, error: tErr } = await sb.from("teams").select("team_id").eq("team_unique_code", TEAM_CODE).maybeSingle();
  if (tErr || !team) return json({ ok: false, errors: ["Could not find the Girls 2012 team in CoachSmart" + (tErr ? ": " + tErr.message : "")] }, 500);

  if (body.dryRun) return json({ ok: true, dryRun: true, summary, warnings });

  const { error } = await sb.from("feile_diary_plan").insert({ team_id: team.team_id, plan, published_by: tidy(body.by) || null });
  if (error) {
    console.error("feile_diary_plan insert failed", error);
    return json({ ok: false, errors: ["Saving failed: " + error.message] }, 500);
  }
  return json({ ok: true, summary, warnings });
});
