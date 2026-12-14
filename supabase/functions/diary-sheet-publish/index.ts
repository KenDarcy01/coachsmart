// Supabase Edge Function: publish the club training diary from the club's Google Sheet.
//
//   POST /functions/v1/diary-sheet-publish
//   headers: Authorization: Bearer <anon key>, x-diary-secret: <DIARY_SHEET_SECRET>
//   body:    { by: "editor@email", team?: "Senior Football", dryRun?: true, tabs: { Teams: [[...]], Exercises, Sessions, <team tabs> } }
//
// Called only by the Apps Script in the club sheet (tools/club-diary-sheet/Code.gs).
// Who can publish = who can edit that sheet; the script holds the shared secret.
// parse.ts checks everything; nothing is saved if any row has an error, and the
// errors go back with tab and row number. team = publish just that team (the
// library is still saved); otherwise every Live team. dryRun saves nothing.
//
// Each team's code (Teams tab: CoachSmart's unique team code) must be a team with the diary switched on
// (teams.diary, set by Ken), and all of a sheet's teams must be in one club.
// Earlier blocks a team already had (before the new start date) are kept.
//
// Fitness testing rides on the same publish: tests (Exercises, Type Test), test
// sessions (Kind Test) and each team's "4 · Test days" go to testing_publish, for
// teams whose Testing column is Live (or that were testing before, to switch them
// off). Juvenile teams can't be Live. The diary-tests function serves the results.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { build, keepEarlier, sameSecret, tidy, type Plan } from "./parse.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!sameSecret(req.headers.get("x-diary-secret") ?? "", Deno.env.get("DIARY_SHEET_SECRET") ?? "")) {
    return json({ error: "This sheet is not allowed to publish. Check the DIARY_SECRET script property." }, 403);
  }

  let body: { by?: string; team?: string; dryRun?: boolean; tabs?: Record<string, unknown> };
  try { body = await req.json(); } catch { return json({ error: "Not JSON" }, 400); }

  const { errors, warnings, library, tests = [], teams = [] } = build(body.tabs ?? {}, tidy(body.team));
  if (errors.length) return json({ ok: false, errors, warnings }, 422);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // CoachSmart team codes → diary teams (switched on), all in one club.
  const { data: diaryTeams, error: tErr } = await sb.from("teams").select("team_id, team_name, team_unique_code, club_id, team_juvenile").eq("diary", true);
  if (tErr) return json({ ok: false, errors: ["Could not read teams: " + tErr.message] }, 500);
  const found: { team_id: number; club_id: number; team_name: string; team_juvenile: boolean | null }[] = [];
  for (const t of teams) {
    const hits = (diaryTeams || []).filter((x) => tidy(x.team_unique_code).toUpperCase() === t.coachsmart);
    if (!hits.length) errors.push(`Teams: ${t.tab}: team code ${t.coachsmart} isn't a CoachSmart team with the diary switched on. Check the code, or ask Ken to switch the diary on for it.`);
    else if (hits.length > 1) errors.push(`Teams: ${t.tab}: more than one CoachSmart team has the code ${t.coachsmart}`);
    else found.push(hits[0]);
  }
  const clubs = [...new Set(found.map((t) => t.club_id))];
  if (clubs.length > 1) errors.push("Teams: these teams are in different clubs. One sheet is for one club.");
  if (errors.length) return json({ ok: false, errors, warnings }, 422);

  // Testing: Live teams, plus any team that was testing before (so Off or blank switches it off).
  const ids = found.map((t) => t.team_id);
  const { data: wasTesting, error: wErr } = ids.length
    ? await sb.from("testing_teams").select("team_id").in("team_id", ids)
    : { data: [], error: null };
  if (wErr) return json({ ok: false, errors: ["Could not read testing teams: " + wErr.message] }, 500);
  const had = new Set((wasTesting || []).map((x: { team_id: number }) => x.team_id));
  const testingOut = [];
  for (let i = 0; i < teams.length; i++) {
    const t = teams[i], f = found[i];
    if (!t.testing.live && !had.has(f.team_id)) continue;
    if (t.testing.live && f.team_juvenile) {
      errors.push(`Teams: ${t.tab}: ${f.team_name} is a juvenile team. Testing isn't available for juvenile teams yet, so set Testing to Off.`);
      continue;
    }
    testingOut.push({ team_id: f.team_id, live: t.testing.live, players_see: t.testing.players_see, tests: t.testing.tests, days: t.testing.days });
  }
  if (errors.length) return json({ ok: false, errors, warnings }, 422);
  const doTesting = tests.length > 0 || testingOut.length > 0;

  // Keep each team's earlier blocks.
  const out = [];
  for (let i = 0; i < teams.length; i++) {
    const t = teams[i], id = found[i].team_id;
    const { data: prev } = await sb.from("diary_plan").select("plan").eq("team_id", id).order("id", { ascending: false }).limit(1).maybeSingle();
    out.push({ team_id: id, programme: t.programme, notes: t.notes, plan: keepEarlier(prev?.plan as Plan | undefined, t.plan) });
  }

  const summary = `${library!.exercises.length} exercise(s), ${library!.sessions.length} session(s); ` +
    (teams.map((t) => `${t.tab}: ${t.programme.name}, ${t.programme.weeks} weeks from ${t.programme.start}` +
      (t.testing.live ? `, testing Live with ${t.testing.days.length} test day(s)` : "")).join("; ") || "no teams") +
    (tests.length ? `; ${tests.length} test(s)` : "");
  if (body.dryRun) return json({ ok: true, dryRun: true, summary, warnings, teams: out });

  const { error } = await sb.rpc("diary_publish_club", { p_club: clubs[0], p_library: library, p_teams: out, p_by: tidy(body.by) || null });
  if (error) {
    console.error("diary_publish_club failed", error);
    return json({ ok: false, errors: ["Saving failed: " + error.message] }, 500);
  }
  if (doTesting) {
    const { data, error: tErr2 } = await sb.rpc("testing_publish", { p_club: clubs[0], p_tests: tests, p_teams: testingOut, p_by: tidy(body.by) || null });
    if (tErr2) {
      console.error("testing_publish failed", tErr2);
      return json({ ok: false, errors: ["The diary plan was saved, but saving the testing failed: " + tErr2.message] }, 500);
    }
    if (data && data.days_kept_with_results) warnings.push(`${data.days_kept_with_results} test day(s) no longer on the sheet were kept because results were entered for them.`);
  }
  return json({ ok: true, summary, warnings });
});
