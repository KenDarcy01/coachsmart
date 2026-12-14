// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: publish the club training diary.
//
// Two callers, one set of checks (parse.ts):
//
// 1. The club Google Sheet's Apps Script (tools/club-diary-sheet/Code.gs)
//      headers: Authorization: Bearer <anon key>, x-diary-secret: <DIARY_SHEET_SECRET>
//      body:    { by: "editor@email", team?: "Senior Football", dryRun?: true, tabs: { Teams, Exercises, Sessions, <team tabs> } }
//    Who can publish = who can edit that sheet; the script holds the shared secret.
//    team = publish just that team (the library is still saved); otherwise every Live team.
//    Teams set up on the diary dashboard's wizard (diary_team_setup.managed_on = 'web')
//    are skipped until an admin hands them back to the sheet.
//
// 2. The diary dashboard's Set up wizard (clontarf-gaa/diary/wizard/), with a diary admin's JWT
//      { action: "wizard_load" }                       teams I cover, sessions, test sessions
//      { action: "wizard_team", team }                 that team's current setup
//      { action: "wizard_save", team, setup }          check, save, and publish if setup.status is live
//      { action: "wizard_hand_back", team }            let the sheet manage the team again
//      { action: "library_load" }                      the club library (exercises, tests, sessions) and where it's used
//      { action: "library_save", lib }                 all-team admins: check and save it, then re-publish dashboard-managed Live teams
//      { action: "library_hand_back" }                 let the sheet's Exercises and Sessions tabs be the library again
//      { action: "demo_load" }                         all-team admins: which teams hold demo testing data
//      { action: "demo_seed", team, level }            all-team admins: give a team (no testing yet) demo testing data
//      { action: "demo_clear" }                        all-team admins: remove all of the club's demo testing data
//    The library (exercises, sessions, tests) is read from the database and laid out as
//    sheet tabs (fromdb.ts), so the same build() checks it.
//
// Nothing is saved if anything has an error; errors come back with tab and row.
// Each team's code must be a team with the diary switched on (teams.diary, set by Ken),
// all of a sheet's teams must be in one club, and earlier blocks a team already had are kept.
//
// Fitness testing rides on the same publish: tests (Exercises, Type Test), test
// sessions (Kind Test) and each team's "4 · Test days" go to testing_publish, for
// teams whose Testing is Live (or that were testing before, to switch them off).
// Juvenile teams can't be Live. The diary-tests function serves the results.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { build, keepEarlier, sameSecret, tidy, type Built, type Plan } from "./parse.ts";
import { dbToLib, libraryTabs, libToDb, teamTabs, type Lib, type Setup } from "./fromdb.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    if (req.headers.has("x-diary-secret")) return await fromSheet(req, sb);
    return await fromWizard(req, sb);
  } catch (e) {
    if (e instanceof HttpError) return json({ ok: false, error: e.message, errors: [e.message] }, e.status);
    console.error(e);
    return json({ ok: false, error: "Something went wrong", errors: ["Something went wrong"] }, 500);
  }
});

// ---------------------------------------------------------------- 1. the sheet
async function fromSheet(req: Request, sb: any) {
  if (!sameSecret(req.headers.get("x-diary-secret") ?? "", Deno.env.get("DIARY_SHEET_SECRET") ?? "")) {
    return json({ error: "This sheet is not allowed to publish. Check the DIARY_SECRET script property." }, 403);
  }
  let body: { by?: string; team?: string; dryRun?: boolean; tabs?: Record<string, unknown> };
  try { body = await req.json(); } catch { return json({ error: "Not JSON" }, 400); }

  const diaryTeams = await diaryTeamsByCode(sb);
  const tabs = body.tabs ?? {};

  // The library comes from the database once it is managed on the dashboard.
  const codes = new Set(Object.entries(tabs).filter(([k]) => /^teams$/i.test(k.trim())).flatMap(([, g]) =>
    (Array.isArray(g) ? g : []).flatMap((r: unknown) => (Array.isArray(r) ? r : []).map((c) => tidy(c).toUpperCase()))));
  const clubIds: number[] = [...new Set<number>(diaryTeams.filter((t: any) => codes.has(tidy(t.team_unique_code).toUpperCase())).map((t: any) => t.club_id))];
  const preWarn: string[] = [];
  if (clubIds.length === 1) {
    const { data: cs } = await sb.from("diary_club_setup").select("library_on").eq("club_id", clubIds[0]).maybeSingle();
    if (cs && cs.library_on === "web") {
      for (const k of Object.keys(tabs)) if (/^(exercises|library|sessions)$/i.test(k.trim())) delete (tabs as any)[k];
      Object.assign(tabs, libraryTabs(await libraryFor(sb, clubIds[0])));
      preWarn.push("The exercises, tests and sessions came from the diary dashboard's library (Set up > Library), not this sheet's Exercises and Sessions tabs.");
    }
  }

  const built = build(tabs, tidy(body.team));
  built.warnings.unshift(...preWarn);
  if (built.errors.length) return json({ ok: false, errors: built.errors, warnings: built.warnings }, 422);

  // Skip teams now managed on the dashboard.
  const { data: web } = await sb.from("diary_team_setup").select("team_id").eq("managed_on", "web");
  const webIds = new Set((web || []).map((x: any) => x.team_id));
  const keep: Built["teams"] = [];
  for (const t of built.teams || []) {
    const hit = diaryTeams.find((x: any) => tidy(x.team_unique_code).toUpperCase() === t.coachsmart);
    if (hit && webIds.has(hit.team_id)) {
      const why = `${t.tab} is now set up on the diary dashboard (Set up tab), so its tab here wasn't published. To manage it from the sheet again, choose "Hand this team back to the Google Sheet" there.`;
      if (body.team) return json({ ok: false, errors: [why], warnings: built.warnings }, 422);
      built.warnings.push(why);
      continue;
    }
    keep.push(t);
  }
  built.teams = keep;
  if (!keep.length && body.team) return json({ ok: false, errors: ["Nothing to publish"], warnings: built.warnings }, 422);
  return json(...await publish(sb, built, tidy(body.by) || null, !!body.dryRun, diaryTeams));
}

async function diaryTeamsByCode(sb: any) {
  const { data, error } = await sb.from("teams").select("team_id, team_name, team_unique_code, club_id, team_juvenile").eq("diary", true);
  if (error) throw new HttpError(500, "Could not read teams: " + error.message);
  return data || [];
}

/** Saves a checked build: the library, each team's plan, and testing. Returns [body, status]. */
async function publish(sb: any, built: Built, by: string | null, dryRun: boolean, diaryTeams: any[]): Promise<[unknown, number]> {
  const { errors, warnings, library, tests = [], teams = [] } = built;
  const found: any[] = [];
  for (const t of teams) {
    const hits = diaryTeams.filter((x: any) => tidy(x.team_unique_code).toUpperCase() === t.coachsmart);
    if (!hits.length) errors.push(`Teams: ${t.tab}: team code ${t.coachsmart} isn't a CoachSmart team with the diary switched on. Check the code, or ask Ken to switch the diary on for it.`);
    else if (hits.length > 1) errors.push(`Teams: ${t.tab}: more than one CoachSmart team has the code ${t.coachsmart}`);
    else found.push(hits[0]);
  }
  const clubs = [...new Set(found.map((t) => t.club_id))];
  if (clubs.length > 1) errors.push("Teams: these teams are in different clubs. One sheet is for one club.");
  if (errors.length) return [{ ok: false, errors, warnings }, 422];
  if (!clubs.length) return [{ ok: true, dryRun, summary: "No teams to publish", warnings }, 200];

  // Testing: Live teams, plus any team that was testing before (so Off or blank switches it off).
  const ids = found.map((t) => t.team_id);
  const { data: wasTesting, error: wErr } = await sb.from("testing_teams").select("team_id").in("team_id", ids);
  if (wErr) return [{ ok: false, errors: ["Could not read testing teams: " + wErr.message] }, 500];
  const had = new Set((wasTesting || []).map((x: any) => x.team_id));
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
  if (errors.length) return [{ ok: false, errors, warnings }, 422];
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
  if (dryRun) return [{ ok: true, dryRun: true, summary, warnings, teams: out }, 200];

  const { error } = await sb.rpc("diary_publish_club", { p_club: clubs[0], p_library: library, p_teams: out, p_by: by });
  if (error) {
    console.error("diary_publish_club failed", error);
    return [{ ok: false, errors: ["Saving failed: " + error.message] }, 500];
  }
  if (doTesting) {
    const { data, error: tErr } = await sb.rpc("testing_publish", { p_club: clubs[0], p_tests: tests, p_teams: testingOut, p_by: by });
    if (tErr) {
      console.error("testing_publish failed", tErr);
      return [{ ok: false, errors: ["The diary plan was saved, but saving the testing failed: " + tErr.message] }, 500];
    }
    if (data && data.days_kept_with_results) warnings.push(`${data.days_kept_with_results} test day(s) no longer listed were kept because results were entered for them.`);
    if (data && Array.isArray(data.demo_skipped) && data.demo_skipped.length) {
      const names = found.filter((x: any) => data.demo_skipped.includes(x.team_id)).map((x: any) => x.team_name);
      warnings.push(`Testing for ${names.join(", ") || "some teams"} was left as it is because they hold demo data. Remove the demo data (dashboard, Set up) to publish their testing.`);
    }
  }
  return [{ ok: true, summary, warnings }, 200];
}

// ---------------------------------------------------------------- 2. the dashboard wizard
async function fromWizard(req: Request, sb: any) {
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await sb.auth.getUser(jwt).catch(() => ({ data: { user: null } } as any));
  if (!user || !user.email) throw new HttpError(401, "Please sign in");
  const me = String(user.email).toLowerCase();
  const { data: mine, error: mErr } = await sb.from("diary_admins").select("team_id").eq("email", me);
  if (mErr) throw mErr;
  if (!mine || !mine.length) throw new HttpError(403, "The set-up wizard is for diary admins only.");
  const allTeams = mine.some((a: any) => a.team_id === null);
  let q = sb.from("teams").select("team_id, team_name, team_unique_code, club_id, team_juvenile").eq("diary", true).order("team_name");
  if (!allTeams) q = q.in("team_id", mine.map((a: any) => a.team_id));
  const { data: teams, error: tErr } = await q;
  if (tErr) throw tErr;
  if (!teams || !teams.length) throw new HttpError(403, "The set-up wizard is for diary admins only.");

  const body = await req.json().catch(() => ({}));
  const team = body.team !== undefined ? teams.find((t: any) => String(t.team_id) === String(body.team)) : null;
  if (!["wizard_load", "library_load", "library_save", "library_hand_back", "demo_load", "demo_clear"].includes(body.action) && !team) throw new HttpError(403, "You are not an admin for that team");

  switch (body.action) {
    case "wizard_load": return json(await wizardLoad(sb, teams, allTeams));
    case "wizard_team": return json(await wizardTeam(sb, team));
    case "wizard_save": {
      const [res, status] = await wizardSave(sb, team, body.setup || {}, me);
      return json(res, status);
    }
    case "library_load": return json(await libraryLoad(sb, teams, allTeams));
    case "library_save": {
      if (!allTeams) throw new HttpError(403, "Only admins for every team can change the club library.");
      const [res, status] = await librarySave(sb, teams, body.lib || {}, me);
      return json(res, status);
    }
    case "library_hand_back": {
      if (!allTeams) throw new HttpError(403, "Only admins for every team can change the club library.");
      const { error } = await sb.from("diary_club_setup").upsert({ club_id: teams[0].club_id, library_on: "sheet", saved_at: new Date().toISOString(), saved_by: me });
      if (error) throw error;
      return json({ ok: true });
    }
    // Demo testing data (made-up players kept out of every CoachSmart list), for
    // admins of every team: see what is there, add it to a team, remove it all.
    case "demo_load": {
      if (!allTeams) throw new HttpError(403, "Only admins for every team can manage demo data.");
      const club = teams[0].club_id;
      const [{ data: demo, error: dErr }, { data: live, error: lErr }, { data: players, error: pErr }] = await Promise.all([
        sb.from("testing_demo").select("team_id, level, created_at").eq("club_id", club),
        sb.from("testing_teams").select("team_id").in("team_id", teams.map((t: any) => t.team_id)),
        sb.from("testing_demo_players").select("team_id").in("team_id", teams.map((t: any) => t.team_id)),
      ]);
      if (dErr || lErr || pErr) throw dErr || lErr || pErr;
      const count: Record<string, number> = {};
      for (const p of players || []) count[p.team_id] = (count[p.team_id] || 0) + 1;
      return json({
        teams: teams.map((t: any) => {
          const d = (demo || []).find((x: any) => x.team_id === t.team_id);
          return { team_id: t.team_id, team_name: t.team_name, juvenile: !!t.team_juvenile,
            demo: d ? { level: d.level, created_at: d.created_at, players: count[t.team_id] || 0 } : null,
            testing: (live || []).some((x: any) => x.team_id === t.team_id) };
        }),
      });
    }
    case "demo_seed": {
      if (!allTeams) throw new HttpError(403, "Only admins for every team can manage demo data.");
      const level = body.level === "junior" ? "junior" : "senior";
      const { data, error } = await sb.rpc("testing_demo_seed", { p_team: team.team_id, p_level: level, p_players: 30, p_by: me });
      if (error) return json({ ok: false, error: error.message }, 422);
      return json({ ok: true, ...data });
    }
    case "demo_clear": {
      if (!allTeams) throw new HttpError(403, "Only admins for every team can manage demo data.");
      const { data, error } = await sb.rpc("testing_demo_clear", { p_club: teams[0].club_id });
      if (error) throw error;
      return json({ ok: true, ...data });
    }
    case "wizard_hand_back": {
      const { error } = await sb.from("diary_team_setup").update({ managed_on: "sheet", saved_at: new Date().toISOString(), saved_by: me }).eq("team_id", team.team_id);
      if (error) throw error;
      return json({ ok: true });
    }
    default: throw new HttpError(400, "Unknown action");
  }
}

async function libraryFor(sb: any, club: number) {
  const [ex, se, te] = await Promise.all([
    sb.from("diary_exercises").select("name, type, video, cue").eq("club_id", club).order("id"),
    sb.from("diary_sessions").select("id, name, kind, minutes, note").eq("club_id", club).order("id"),
    sb.from("testing_tests").select("name, unit, better, decimals, how, target, ic_men_avg, ic_men_sd, ic_women_avg, ic_women_sd, ic_source").eq("club_id", club).order("pos"),
  ]);
  for (const r of [ex, se, te]) if (r.error) throw r.error;
  const ids = (se.data || []).map((x: any) => x.id);
  const it = ids.length
    ? await sb.from("diary_session_items").select("session_id, pos, section, section_note, exercise, rest, doses").in("session_id", ids).limit(5000)
    : { data: [], error: null };
  if (it.error) throw it.error;
  return { exercises: ex.data || [], sessions: se.data || [], items: it.data || [], tests: te.data || [] };
}

async function wizardLoad(sb: any, teams: any[], allTeams: boolean) {
  const ids = teams.map((t) => t.team_id);
  const [pr, st, tt] = await Promise.all([
    sb.from("diary_programmes").select("team_id, name, start_on, weeks, plan_by").in("team_id", ids),
    sb.from("diary_team_setup").select("team_id, managed_on, setup").in("team_id", ids),
    sb.from("testing_teams").select("team_id, live, players_see").in("team_id", ids),
  ]);
  for (const r of [pr, st, tt]) if (r.error) throw r.error;
  const lib = await libraryFor(sb, teams[0].club_id);
  return {
    host: "web",
    // Admins of single teams only hear about testing if their team already tests.
    testing: allTeams ? true : false,
    teams: teams.map((t) => {
      const p = (pr.data || []).find((x: any) => x.team_id === t.team_id);
      const s = (st.data || []).find((x: any) => x.team_id === t.team_id);
      const x = (tt.data || []).find((y: any) => y.team_id === t.team_id);
      const w = s && s.managed_on === "web" ? s.setup || {} : null;
      return {
        team_id: t.team_id, name: t.team_name, code: t.team_unique_code,
        programme: w ? w.programme : p?.name || "", start: w ? w.start : p?.start_on || "", weeks: w ? w.weeks : p?.weeks || 0,
        plan_by: w ? w.plan_by || "" : p?.plan_by || "", status: w ? w.status : p ? "live" : "draft",
        testing: x ? (x.live ? "live" : "off") : "", players_see: x?.players_see || "own",
        managed_on: s ? s.managed_on : "sheet", can_test: !t.team_juvenile,
      };
    }),
    sessions: {
      training: lib.sessions.filter((s: any) => s.kind !== "test").map((s: any) => s.name),
      test: lib.sessions.filter((s: any) => s.kind === "test").map((s: any) => ({
        name: s.name,
        tests: lib.items.filter((i: any) => i.session_id === s.id).sort((a: any, b: any) => a.pos - b.pos).map((i: any) => i.exercise),
      })),
    },
  };
}

async function wizardTeam(sb: any, team: any) {
  const { data: s } = await sb.from("diary_team_setup").select("managed_on, setup").eq("team_id", team.team_id).maybeSingle();
  if (s && s.managed_on === "web" && s.setup) {
    const x = s.setup;
    return { pattern: x.pattern || [], changes: x.changes || [], notes: x.notes || [], test_days: x.test_days || [] };
  }
  // Otherwise what was last published (from the sheet).
  const [pr, nt, td] = await Promise.all([
    sb.from("diary_programmes").select("pattern, changes").eq("team_id", team.team_id).maybeSingle(),
    sb.from("diary_team_notes").select("type, from_day, to_day, message, start, location").eq("team_id", team.team_id).order("from_day"),
    sb.from("testing_days").select("day, name, session").eq("team_id", team.team_id).order("day"),
  ]);
  return {
    pattern: (pr.data?.pattern || []).map((p: any) => ({ day: p.day, time: p.time === "Any time" ? "" : p.time, session: p.session || "", note: p.note || "" })),
    changes: (pr.data?.changes || []).map((c: any) => ({ date: c.date, time: c.time === "Any time" ? "" : c.time, session: c.session, note: c.note || "" })),
    notes: (nt.data || []).map((n: any) => ({ type: n.type, from: n.from_day, to: n.to_day === n.from_day ? "" : n.to_day, message: n.message, time: n.start || "", where: n.location || "", status: "live" })),
    test_days: (td.data || []).map((d: any) => ({ date: d.day, session: d.session || "", name: d.name === d.session ? "" : d.name })),
  };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
function cleanSetup(x: any): Setup {
  const str = (v: unknown, n = 500) => tidy(v).slice(0, n);
  const date = (v: unknown) => (DATE.test(tidy(v)) ? tidy(v) : str(v, 20));
  const arr = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n) : []);
  return {
    programme: str(x.programme, 120), start: date(x.start), weeks: Math.max(0, Math.min(52, Math.floor(+x.weeks || 0))), plan_by: str(x.plan_by, 120),
    status: x.status === "live" ? "live" : "draft",
    testing: x.testing === "live" ? "live" : x.testing === "off" ? "off" : "",
    players_see: ["own", "rank", "leaderboard"].includes(x.players_see) ? x.players_see : "own",
    pattern: arr(x.pattern, 7).map((p: any) => ({ day: Math.floor(+p.day), time: str(p.time, 5), session: str(p.session, 120), note: str(p.note) })),
    changes: arr(x.changes, 60).map((c: any) => ({ date: date(c.date), time: str(c.time, 5), session: str(c.session, 120), note: str(c.note) })),
    notes: arr(x.notes, 100).map((n: any) => ({ type: n.type === "event" ? "event" : "note", from: date(n.from), to: n.to ? date(n.to) : "", message: str(n.message, 1000),
      time: str(n.time, 5), where: str(n.where, 200), status: n.status === "live" ? "live" : "draft" })),
    test_days: arr(x.test_days, 60).map((d: any) => ({ date: date(d.date), session: str(d.session, 120), name: str(d.name, 120) })),
  };
}

async function wizardSave(sb: any, team: any, raw: any, me: string): Promise<[unknown, number]> {
  const setup = cleanSetup(raw);
  if (setup.testing === "live" && team.team_juvenile) {
    return [{ ok: false, errors: ["This is a juvenile team. Testing isn't available for juvenile teams yet."] }, 422];
  }
  const lib = await libraryFor(sb, team.club_id);
  const tab = team.team_name;
  // Checked as if Live, so a draft gets the same checks; only a Live one is published.
  const tabs = { ...libraryTabs(lib), ...teamTabs(tab, tidy(team.team_unique_code).toUpperCase(), setup, true) };
  const built = build(tabs, tab);
  if (built.errors.length) return [{ ok: false, errors: built.errors, warnings: built.warnings }, 422];

  const store = async () => {
    const { error } = await sb.from("diary_team_setup").upsert({ team_id: team.team_id, managed_on: "web", setup, saved_at: new Date().toISOString(), saved_by: me });
    if (error) throw error;
  };
  if (setup.status !== "live") {
    await store();
    return [{ ok: true, saved: true, summary: "Saved as a draft. Players don't see it until you save it as ready.", warnings: built.warnings }, 200];
  }
  const diaryTeams = await diaryTeamsByCode(sb);
  const [res, status] = await publish(sb, built, me, false, diaryTeams);
  if ((res as any).ok) { await store(); (res as any).saved = true; (res as any).published = true; }
  return [res, status];
}

// ---------------------------------------------------------------- the library wizard
/** Where each session and test is in use: sessions by teams' plans and test days, tests that have results. */
async function usage(sb: any, club: number) {
  const { data: clubTeams } = await sb.from("teams").select("team_id, team_name").eq("club_id", club).eq("diary", true);
  const ids = (clubTeams || []).map((t: any) => t.team_id);
  const nameOf = (id: number) => ((clubTeams || []).find((t: any) => t.team_id === id) || {}).team_name || "a team";
  const sessions: Record<string, string[]> = {}, tests: Record<string, string[]> = {};
  const use = (o: Record<string, string[]>, k: string, w: string) => { if (!k) return; (o[k] ||= []); if (!o[k].includes(w)) o[k].push(w); };
  if (!ids.length) return { sessions, tests };
  const [pr, st, td, rs] = await Promise.all([
    sb.from("diary_programmes").select("team_id, pattern, changes").in("team_id", ids),
    sb.from("diary_team_setup").select("team_id, managed_on, setup").in("team_id", ids).eq("managed_on", "web"),
    sb.from("testing_days").select("team_id, session").in("team_id", ids),
    sb.from("testing_results").select("test:testing_tests!inner(name, club_id)").eq("test.club_id", club).limit(5000),
  ]);
  const web = new Set((st.data || []).map((x: any) => x.team_id));
  for (const p of pr.data || []) if (!web.has(p.team_id)) for (const x of [...(p.pattern || []), ...(p.changes || [])]) if (x.session && x.session !== "Off") use(sessions, x.session, nameOf(p.team_id));
  for (const x of st.data || []) {
    const su = x.setup || {};
    for (const y of [...(su.pattern || []), ...(su.changes || [])]) if (y.session && y.session !== "Off") use(sessions, y.session, nameOf(x.team_id));
    for (const y of su.test_days || []) use(sessions, y.session, nameOf(x.team_id) + " test days");
  }
  for (const d of td.data || []) if (d.session) use(sessions, d.session, nameOf(d.team_id) + " test days");
  for (const r of rs.data || []) if (r.test) use(tests, r.test.name, "results already entered");
  return { sessions, tests };
}

async function libraryLoad(sb: any, teams: any[], allTeams: boolean) {
  const club = teams[0].club_id;
  const [db, used, cs] = await Promise.all([
    libraryFor(sb, club), usage(sb, club),
    sb.from("diary_club_setup").select("library_on").eq("club_id", club).maybeSingle(),
  ]);
  return { host: "web", editable: allTeams, managed_on: cs.data?.library_on || "sheet", lib: dbToLib(db), used };
}

async function librarySave(sb: any, teams: any[], raw: Lib, me: string): Promise<[unknown, number]> {
  const club = teams[0].club_id;
  const db = libToDb(raw);
  const built = build(libraryTabs(db), "", true);
  if (built.errors.length) return [{ ok: false, errors: built.errors, warnings: built.warnings }, 422];
  const used = await usage(sb, club);
  const names = new Set(db.sessions.map((s) => s.name));
  const missing = Object.entries(used.sessions).filter(([n]) => !names.has(n)).map(([n, w]) => `Session ${n} is used by ${w.join(", ")}, so it can't be removed or renamed`);
  if (missing.length) return [{ ok: false, errors: missing }, 422];

  const { error } = await sb.rpc("diary_publish_club", { p_club: club, p_library: built.library, p_teams: [], p_by: me });
  if (error) return [{ ok: false, errors: ["Saving failed: " + error.message] }, 500];
  const { error: tErr } = await sb.rpc("testing_publish", { p_club: club, p_tests: built.tests || [], p_teams: [], p_by: me });
  if (tErr) return [{ ok: false, errors: ["The library was saved, but saving the tests failed: " + tErr.message] }, 500];
  const { error: cErr } = await sb.from("diary_club_setup").upsert({ club_id: club, library_on: "web", saved_at: new Date().toISOString(), saved_by: me });
  if (cErr) throw cErr;

  // Teams managed on the dashboard that are Live get the new sessions now.
  const warnings = [...built.warnings];
  const { data: clubTeams } = await sb.from("teams").select("team_id, team_name, team_unique_code, club_id, team_juvenile").eq("club_id", club).eq("diary", true);
  const { data: webTeams } = await sb.from("diary_team_setup").select("team_id, setup").eq("managed_on", "web").in("team_id", (clubTeams || []).map((t: any) => t.team_id));
  const lib = await libraryFor(sb, club);
  const updated: string[] = [];
  for (const w of webTeams || []) {
    const team = (clubTeams || []).find((t: any) => t.team_id === w.team_id);
    if (!team || !w.setup || w.setup.status !== "live") continue;
    const setup = cleanSetup(w.setup);
    const b = build({ ...libraryTabs(lib), ...teamTabs(team.team_name, tidy(team.team_unique_code).toUpperCase(), setup, true) }, team.team_name);
    if (b.errors.length) { warnings.push(`${team.team_name} wasn't updated: ${b.errors[0]}`); continue; }
    const [r] = await publish(sb, b, me, false, clubTeams || []);
    if ((r as any).ok) updated.push(team.team_name); else warnings.push(`${team.team_name} wasn't updated: ${((r as any).errors || [])[0] || "error"}`);
  }
  const summary = `${db.exercises.length} exercise(s), ${db.tests.length} test(s), ${db.sessions.length} session(s) saved.` +
    (updated.length ? ` Updated in the diary for ${updated.join(", ")}.` : "") +
    " Teams set up in the Google Sheet get the changes the next time the sheet publishes.";
  return [{ ok: true, saved: true, published: !!updated.length, summary, warnings }, 200];
}
