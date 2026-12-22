// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: the club diary admin webpage (<club>/diary/admin/).
// Diary admins only (diary_admins: team_id NULL = every team, else that team).
// Called with the admin's JWT. Every save is one item and saves on its own;
// nothing players see changes until a team is published.
//
//   { action: "load", club? }                       everything the admin can edit for one club
//   { action: "block_save", block }                 a team's block: name, start, weeks, aim, plan by, weekly pattern, ready
//   { action: "block_copy", id, name, start_on }    start the next block from this one (sessions copied, not ready)
//   { action: "block_delete", id }
//   { action: "session_save", session }             one session of a block: header + exercises with doses per week
//   { action: "session_copy", id }                  a copy in the same block
//   { action: "session_delete", id }
//   { action: "exercise_save", exercise }           the club's exercise list (renaming updates every session)
//   { action: "exercise_delete", id }
//   { action: "change_save" | "change_delete" }     one-off swaps on a date in a block
//   { action: "note_save" | "note_delete" }         notes and events per team
//   { action: "test_save" | "test_delete" }         fitness tests (club)
//   { action: "battery_save" | "battery_delete" }   sets of tests (club)
//   { action: "testing_team_save", team, live, players_see }
//   { action: "test_day_save" | "test_day_delete" } test days per team
//   { action: "demo_load" | "demo_seed" | "demo_clear" }   demo testing data (every-team admins)
//   { action: "group_save", group }                 a group in a block: name, colour, aim, its own weekly pattern
//   { action: "group_delete", id }
//   { action: "group_move", block_id, user_ids, group_id }   put players in a group (group_id null = no group)
//   { action: "groups_copy", block_id, from_block }  same groups (and players) as another block
//   { action: "players", team }                     the team's diary players, with latest test results
//   { action: "preview", team, drafts }             the plan players would see, plus the team's CoachSmart events
//   { action: "publish", team }                     players see it from now on
//
// Club-wide things (exercises edited or removed, tests, batteries, demo data) need an
// admin for every team. Any admin can add an exercise. Testing appears only for
// every-team admins and teams that already test (teams not testing never hear of it).
// Juvenile teams can't test. Nothing here is tied to one club.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { addDay, buildPlan, dowOf, endOf, overlap } from "./plan.ts";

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
const fail = (message: string) => { throw new HttpError(422, message); };
const must = (r: { data: any; error: any }): any => { if (r.error) throw r.error; return r.data; };

const tidy = (v: unknown, n = 500) => String(v ?? "").replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").trim().slice(0, n);
const one = (v: unknown, n = 120) => tidy(v, n).replace(/\n/g, " ");
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const isTime = (s: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(s);
const timeOrBlank = (v: unknown, what = "Time") => {
  const t = one(v, 5);
  if (t && !isTime(t)) fail(`${what} "${t}" should be like 19:30, or blank for any time`);
  return t ? t.padStart(5, "0") : "";
};
const KINDS = ["gym", "speed", "run"];
const LOGS = ["kgxreps", "kg", "cm", "s", "reps", "time"];
const UNITS = ["kg", "cm", "s", "reps", "points", "m:ss"];
const BETTER = ["higher", "lower", "none"];
const SEE = ["own", "rank", "leaderboard"];
const numOrNull = (v: unknown, what: string) => {
  const s = one(v, 20).replace(",", ".");
  if (!s) return null;
  if (!/^-?\d+(\.\d+)?$/.test(s)) fail(`${what} should be a number`);
  return +s;
};

type Ctx = { sb: any; me: string; all: boolean; club: number; clubs: any[]; teams: any[]; teamIds: number[] };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(jwt).catch(() => ({ data: { user: null } } as any));
    if (!user || !user.email) throw new HttpError(401, "Please sign in");
    const body = await req.json().catch(() => ({}));
    const ctx = await context(sb, String(user.email).toLowerCase(), body.club);
    const res = await route(ctx, body);
    return json({ ok: true, ...res });
  } catch (e) {
    if (e instanceof HttpError) return json({ ok: false, error: e.message }, e.status);
    const msg = String((e as any)?.message || "");
    if ((e as any)?.code === "23505") return json({ ok: false, error: "That name is already used. Pick another." }, 422);
    console.error(e);
    return json({ ok: false, error: "Something went wrong" + (msg ? ": " + msg : "") }, 500);
  }
});

// ---------------------------------------------------------------- who
async function context(sb: any, me: string, wantClub: unknown): Promise<Ctx> {
  const mine = must(await sb.from("diary_admins").select("team_id").eq("email", me));
  if (!mine || !mine.length) throw new HttpError(403, "The diary admin pages are for diary admins only. Ask your club's diary admin to add you.");
  const all = mine.some((a: any) => a.team_id === null);
  let q = sb.from("teams").select("team_id, team_name, team_unique_code, club_id, team_juvenile").eq("diary", true).order("team_name");
  if (!all) q = q.in("team_id", mine.map((a: any) => a.team_id));
  const teams = must(await q) || [];
  if (!teams.length) throw new HttpError(403, "None of your teams has the diary switched on yet.");
  const clubIds = [...new Set<number>(teams.map((t: any) => t.club_id))];
  const club = clubIds.includes(Number(wantClub)) ? Number(wantClub) : clubIds[0];
  const clubs = must(await sb.from("clubs").select("club_id, club_name").in("club_id", clubIds)) || [];
  const here = teams.filter((t: any) => t.club_id === club);
  return { sb, me, all, club, clubs, teams: here, teamIds: here.map((t: any) => t.team_id) };
}
const teamOf = (ctx: Ctx, id: unknown) => {
  const t = ctx.teams.find((x) => x.team_id === Number(id));
  if (!t) throw new HttpError(403, "You are not a diary admin for that team.");
  return t;
};
const clubOnly = (ctx: Ctx) => { if (!ctx.all) throw new HttpError(403, "Only admins for every team can change this, because the whole club shares it."); };
async function blockOf(ctx: Ctx, id: unknown) {
  const b = must(await ctx.sb.from("diary_blocks").select("*").eq("id", Number(id)).maybeSingle());
  if (!b) fail("That block no longer exists. Refresh the page.");
  teamOf(ctx, b.team_id);
  return b;
}
async function sessionOf(ctx: Ctx, id: unknown) {
  const s = must(await ctx.sb.from("diary_sessions").select("*").eq("id", Number(id)).maybeSingle());
  if (!s || !s.block_id) fail("That session no longer exists. Refresh the page.");
  const b = await blockOf(ctx, s.block_id);
  return { s, b };
}
async function edited(ctx: Ctx, teamIds: number[]) {
  if (!teamIds.length) return;
  const now = new Date().toISOString();
  must(await ctx.sb.from("diary_team_edits").upsert(teamIds.map((t) => ({ team_id: t, edited_at: now, edited_by: ctx.me }))));
}
// Every block in the club (any team, diary on or off): exercises are shared by all of them.
async function clubSessions(ctx: Ctx) {
  const teams = (must(await ctx.sb.from("teams").select("team_id").eq("club_id", ctx.club)) || []).map((t: any) => t.team_id);
  return teams.length ? must(await ctx.sb.from("diary_blocks").select("id, team_id, name").in("team_id", teams)) || [] : [];
}

// ---------------------------------------------------------------- routes
async function route(ctx: Ctx, b: any): Promise<Record<string, unknown>> {
  switch (b.action) {
    case "load": return await load(ctx);
    case "block_save": return await blockSave(ctx, b.block || {});
    case "block_copy": return await blockCopy(ctx, b);
    case "block_delete": return await blockDelete(ctx, b.id);
    case "session_save": return await sessionSave(ctx, b.session || {});
    case "session_copy": return await sessionCopy(ctx, b.id);
    case "session_delete": return await sessionDelete(ctx, b.id);
    case "exercise_save": return await exerciseSave(ctx, b.exercise || {});
    case "exercise_delete": return await exerciseDelete(ctx, b.id);
    case "change_save": return await changeSave(ctx, b.change || {});
    case "change_delete": return await changeDelete(ctx, b.id);
    case "note_save": return await noteSave(ctx, b.note || {});
    case "note_delete": return await noteDelete(ctx, b.id);
    case "test_save": return await testSave(ctx, b.test || {});
    case "test_delete": return await testDelete(ctx, b.id);
    case "battery_save": return await batterySave(ctx, b.battery || {});
    case "battery_delete": return await batteryDelete(ctx, b.id);
    case "testing_team_save": return await testingTeamSave(ctx, b);
    case "test_day_save": return await testDaySave(ctx, b.day || {});
    case "test_day_delete": return await testDayDelete(ctx, b.id);
    case "demo_load": return await demoLoad(ctx);
    case "demo_seed": return await demoSeed(ctx, b);
    case "demo_clear": return await demoClear(ctx);
    case "group_save": return await groupSave(ctx, b.group || {});
    case "group_delete": return await groupDelete(ctx, b.id);
    case "group_move": return await groupMove(ctx, b);
    case "groups_copy": return await groupsCopy(ctx, b);
    case "players": return await players(ctx, b.team);
    case "preview": return await preview(ctx, b);
    case "publish": return await publish(ctx, b.team);
    default: throw new HttpError(400, "Unknown action");
  }
}

// ---------------------------------------------------------------- load
async function load(ctx: Ctx) {
  const { sb, teamIds, club } = ctx;
  const ids = teamIds.length ? teamIds : [0];
  const [blocks, edits, plans, notes, exercises, tests, testingTeams, testDays, demo] = await Promise.all([
    sb.from("diary_blocks").select("*").in("team_id", ids).order("start_on"),
    sb.from("diary_team_edits").select("*").in("team_id", ids),
    sb.from("diary_plan").select("team_id, published_at, published_by").in("team_id", ids).order("id", { ascending: false }).limit(500),
    sb.from("diary_team_notes").select("*").in("team_id", ids).order("from_day"),
    sb.from("diary_exercises").select("id, name, type, video, cue").eq("club_id", club).order("name"),
    sb.from("testing_tests").select("*").eq("club_id", club).order("pos"),
    sb.from("testing_teams").select("team_id, live, players_see").in("team_id", ids),
    sb.from("testing_days").select("id, team_id, day, name, session, tests, approved_at").in("team_id", ids).order("day"),
    sb.from("testing_demo").select("team_id").in("team_id", ids),
  ]).then((rs) => rs.map(must)) as any[][];
  const blockIds = (blocks || []).map((x: any) => x.id);
  const sessions = must(await sb.from("diary_sessions").select("id, block_id, name, kind, minutes, note, ready, pos, updated_at")
    .or(`block_id.in.(${(blockIds.length ? blockIds : [0]).join(",")}),and(block_id.is.null,club_id.eq.${club})`)
    .order("pos").order("id")) || [];
  const sIds = sessions.map((s: any) => s.id);
  const items = sIds.length ? must(await sb.from("diary_session_items").select("session_id, pos, section, section_note, exercise, rest, doses, log").in("session_id", sIds).order("pos").limit(10000)) || [] : [];
  const groups = blockIds.length ? must(await sb.from("diary_groups").select("*").in("block_id", blockIds).order("pos").order("id")) || [] : [];
  const members = blockIds.length ? must(await sb.from("diary_group_members").select("block_id, user_id, from_day, group_id").in("block_id", blockIds).order("from_day").limit(20000)) || [] : [];
  const changes = blockIds.length ? must(await sb.from("diary_changes").select("*").in("block_id", blockIds).order("day")) || [] : [];
  const dayIds = (testDays || []).map((d: any) => d.id);
  const results = dayIds.length ? must(await sb.from("testing_results").select("day_id, test_id").in("day_id", dayIds).limit(20000)) || [] : [];
  const absences = dayIds.length ? must(await sb.from("testing_absences").select("day_id").in("day_id", dayIds).limit(20000)) || [] : [];
  const testIdsWithResults = new Set(must(await sb.from("testing_results").select("test_id, test:testing_tests!inner(club_id)").eq("test.club_id", club).limit(20000)).map((r: any) => r.test_id));

  const itemsOf = (id: number) => items.filter((i: any) => i.session_id === id).map(({ session_id: _s, ...i }: any) => i);
  const training = sessions.filter((s: any) => s.block_id).map((s: any) => ({ ...s, items: itemsOf(s.id) }));
  const batteries = sessions.filter((s: any) => !s.block_id && s.kind === "test").map((s: any) => ({ id: s.id, name: s.name, minutes: s.minutes, note: s.note, tests: itemsOf(s.id).map((i: any) => i.exercise) }));
  const testing = (testingTeams || []);
  const demoTeams = new Set((demo || []).map((d: any) => d.team_id));
  const canTest = ctx.all || testing.length > 0;

  const used: Record<string, string[]> = {};
  for (const s of training) for (const i of s.items) {
    const bl = (blocks || []).find((x: any) => x.id === s.block_id);
    const t = ctx.teams.find((x) => x.team_id === bl?.team_id);
    const where = `${short(t?.team_name)} · ${bl?.name} · ${s.name}`;
    const k = i.exercise.toLowerCase();
    (used[k] ||= []); if (!used[k].includes(where)) used[k].push(where);
  }
  const clubRow = ctx.clubs.find((c: any) => c.club_id === club);
  return {
    me: ctx.me, all: ctx.all,
    club: { club_id: club, name: clubRow?.club_name || "" },
    clubs: ctx.clubs.map((c: any) => ({ club_id: c.club_id, name: c.club_name })),
    teams: ctx.teams.map((t) => {
      const pub = (plans || []).find((p: any) => p.team_id === t.team_id);
      const ed = (edits || []).find((e: any) => e.team_id === t.team_id);
      const tt = testing.find((x: any) => x.team_id === t.team_id);
      return {
        team_id: t.team_id, name: t.team_name, code: t.team_unique_code, juvenile: !!t.team_juvenile,
        published_at: pub?.published_at || null, published_by: pub?.published_by || null,
        unpublished: !!ed && (!pub || ed.edited_at > pub.published_at), edited_at: ed?.edited_at || null, edited_by: ed?.edited_by || null,
        testing: canTest ? (tt ? { live: tt.live, players_see: tt.players_see } : null) : undefined,
        demo: demoTeams.has(t.team_id),
      };
    }),
    blocks: blocks || [],
    groups, members,
    sessions: training,
    changes,
    notes: notes || [],
    exercises: (exercises || []).map((e: any) => ({ ...e, used: used[e.name.toLowerCase()] || [] })),
    testing: canTest ? {
      tests: (tests || []).map((t: any) => ({ ...t, has_results: testIdsWithResults.has(t.id), batteries: batteries.filter((b: any) => b.tests.includes(t.name)).map((b: any) => b.name) })),
      batteries,
      days: (testDays || []).map((d: any) => ({ ...d, has_results: results.some((r: any) => r.day_id === d.id) || absences.some((a: any) => a.day_id === d.id) })),
    } : null,
  };
}
const short = (n: unknown) => String(n || "").replace(/^clontarf\s+/i, "");

// ---------------------------------------------------------------- blocks
async function blockSave(ctx: Ctx, x: any) {
  const team = teamOf(ctx, x.team_id);
  const prev = x.id ? await blockOf(ctx, x.id) : null;
  if (prev && prev.team_id !== team.team_id) fail("A block can't move to another team. Copy it instead.");
  const name = one(x.name, 80);
  if (!name) fail("Give the block a name, e.g. Off-season Block 3");
  const start = one(x.start_on, 10);
  if (!isDay(start)) fail("Pick a start date");
  if (dowOf(start) !== 1) fail("A block starts on a Monday");
  const weeks = Math.floor(Number(x.weeks));
  if (!(weeks >= 1 && weeks <= 52)) fail("Weeks should be 1 to 52");
  const own = prev ? (must(await ctx.sb.from("diary_sessions").select("id").eq("block_id", prev.id)) || []).map((s: any) => s.id) : [];
  const pattern = cleanPattern(x.pattern, own);
  const others = (must(await ctx.sb.from("diary_blocks").select("id, name, start_on, weeks").eq("team_id", team.team_id)) || []).filter((o: any) => o.id !== prev?.id);
  const clash = overlap([...others, { id: -1, name, start_on: start, weeks }]);
  if (clash) fail(`This overlaps ${clash.find((c: any) => c.id !== -1)!.name} (${clash.find((c: any) => c.id !== -1)!.start_on}). A team does one block at a time: change the start date or the weeks.`);
  const row = {
    team_id: team.team_id, name, start_on: start, weeks, aim: tidy(x.aim, 500) || null, plan_by: one(x.plan_by, 120) || null,
    pattern, ready: !!x.ready, updated_at: new Date().toISOString(), updated_by: ctx.me,
  };
  const saved = prev
    ? must(await ctx.sb.from("diary_blocks").update(row).eq("id", prev.id).select().single())
    : must(await ctx.sb.from("diary_blocks").insert(row).select().single());
  await edited(ctx, [team.team_id]);
  const warnings: string[] = [];
  if (prev) {
    const out = must(await ctx.sb.from("diary_changes").select("day").eq("block_id", prev.id)).filter((c: any) => c.day < start || c.day > endOf(row));
    if (out.length) warnings.push(`${out.length} change(s) on Changes and notes are now outside the block, so players won't see them.`);
  }
  return { block: saved, warnings };
}

function cleanPattern(list: unknown, own: number[]) {
  return (Array.isArray(list) ? list : []).slice(0, 30).map((p: any) => {
    const day = Math.floor(Number(p.day));
    if (!(day >= 1 && day <= 7)) fail("A pattern row has no day");
    const sid = p.session_id ? Number(p.session_id) : null;
    if (sid && !own.includes(sid)) fail("A pattern row uses a session that isn't in this block");
    const note = one(p.note, 200);
    return { day, time: timeOrBlank(p.time), session_id: sid, note };
  }).filter((p: any) => p.session_id || p.note);
}

async function blockCopy(ctx: Ctx, x: any) {
  const src = await blockOf(ctx, x.id);
  const start = one(x.start_on, 10) || addDay(endOf(src), 1);
  const name = one(x.name, 80) || `${src.name} (copy)`;
  const weeks = x.weeks ? Math.floor(Number(x.weeks)) : src.weeks;
  const nb = (await blockSave(ctx, { team_id: src.team_id, name, start_on: start, weeks, aim: src.aim, plan_by: src.plan_by, pattern: [], ready: false })).block as any;
  const sessions = must(await ctx.sb.from("diary_sessions").select("*").eq("block_id", src.id).order("pos").order("id")) || [];
  const map: Record<number, number> = {};
  for (const s of sessions) {
    const ns = must(await ctx.sb.from("diary_sessions").insert({ club_id: s.club_id, block_id: nb.id, name: s.name, kind: s.kind, minutes: s.minutes, note: s.note, ready: s.ready, pos: s.pos, updated_by: ctx.me }).select("id").single());
    map[s.id] = ns.id;
    const items = must(await ctx.sb.from("diary_session_items").select("pos, section, section_note, exercise, rest, doses, log").eq("session_id", s.id)) || [];
    if (items.length) must(await ctx.sb.from("diary_session_items").insert(items.map((i: any) => ({ ...i, session_id: ns.id }))));
  }
  const pattern = (src.pattern || []).map((p: any) => ({ ...p, session_id: p.session_id ? map[p.session_id] || null : null })).filter((p: any) => p.session_id || p.note);
  const saved = must(await ctx.sb.from("diary_blocks").update({ pattern, copied_from: src.id }).eq("id", nb.id).select().single());
  await copyGroups(ctx, src, saved, map);
  return { block: saved };
}

async function blockDelete(ctx: Ctx, id: unknown) {
  const b = await blockOf(ctx, id);
  must(await ctx.sb.from("diary_blocks").delete().eq("id", b.id));
  await edited(ctx, [b.team_id]);
  return { warnings: b.ready ? ["If players already had this block, they keep seeing it until you publish the team again."] : [] };
}

// ---------------------------------------------------------------- sessions
async function sessionSave(ctx: Ctx, x: any) {
  let block: any, prev: any = null;
  if (x.id) { const r = await sessionOf(ctx, x.id); prev = r.s; block = r.b; }
  else block = await blockOf(ctx, x.block_id);
  const name = one(x.name, 60);
  if (!name) fail("Give the session a name, e.g. Gym 1");
  const kind = one(x.kind, 10).toLowerCase();
  if (!KINDS.includes(kind)) fail("Pick Gym, Speed or Run");
  const minutes = x.minutes === "" || x.minutes == null ? null : Math.floor(Number(x.minutes));
  if (minutes !== null && !(minutes >= 0 && minutes <= 600)) fail("Minutes should be a number");
  const exNames = new Map((must(await ctx.sb.from("diary_exercises").select("name").eq("club_id", ctx.club)) || []).map((e: any) => [e.name.toLowerCase(), e.name]));
  const items = (Array.isArray(x.items) ? x.items : []).slice(0, 80).map((i: any, n: number) => {
    const ex = one(i.exercise, 120);
    if (!ex) return null;
    const known = exNames.get(ex.toLowerCase());
    if (!known) fail(`${ex} isn't on the Exercises page. Add it there first (or pick it from the list).`);
    const doses = (Array.isArray(i.doses) ? i.doses : []).slice(0, 52).map((d: unknown) => one(d, 80));
    const log = LOGS.includes(String(i.log || "")) ? String(i.log) : null;
    return { pos: n + 1, section: one(i.section, 80) || null, section_note: tidy(i.section_note, 500) || null, exercise: known, rest: one(i.rest, 30) || null, doses, log };
  }).filter(Boolean) as any[];
  const ready = !!x.ready;
  if (ready && !items.length) fail("A session marked Ready needs at least one exercise. Untick Ready to save it as a placeholder.");
  if (ready) for (const i of items) if (!i.doses.slice(0, block.weeks).some(Boolean)) fail(`${i.exercise} has no dose for week 1`);
  // One note per section: the first one typed wins for the whole section.
  const noteOf: Record<string, string | null> = {};
  for (const i of items) { const k = i.section || ""; if (!(k in noteOf) || (!noteOf[k] && i.section_note)) noteOf[k] = i.section_note; }
  for (const i of items) i.section_note = noteOf[i.section || ""] || null;
  const row = { club_id: ctx.club, block_id: block.id, name, kind, minutes, note: tidy(x.note, 1000) || null, ready, updated_at: new Date().toISOString(), updated_by: ctx.me };
  let saved: any;
  if (prev) saved = must(await ctx.sb.from("diary_sessions").update(row).eq("id", prev.id).select().single());
  else {
    const n = (must(await ctx.sb.from("diary_sessions").select("pos").eq("block_id", block.id).order("pos", { ascending: false }).limit(1)) || [])[0];
    saved = must(await ctx.sb.from("diary_sessions").insert({ ...row, pos: (n?.pos || 0) + 1 }).select().single());
  }
  must(await ctx.sb.from("diary_session_items").delete().eq("session_id", saved.id));
  if (items.length) must(await ctx.sb.from("diary_session_items").insert(items.map((i) => ({ ...i, session_id: saved.id }))));
  await edited(ctx, [block.team_id]);
  return { session: { ...saved, items } };
}

async function sessionCopy(ctx: Ctx, id: unknown) {
  const { s, b } = await sessionOf(ctx, id);
  const names = new Set((must(await ctx.sb.from("diary_sessions").select("name").eq("block_id", b.id)) || []).map((x: any) => x.name.toLowerCase()));
  let name = `${s.name} (copy)`, n = 2;
  while (names.has(name.toLowerCase())) name = `${s.name} (copy ${n++})`;
  const items = must(await ctx.sb.from("diary_session_items").select("section, section_note, exercise, rest, doses, log").eq("session_id", s.id).order("pos")) || [];
  return await sessionSave(ctx, { block_id: b.id, name, kind: s.kind, minutes: s.minutes, note: s.note, ready: false, items });
}

async function sessionDelete(ctx: Ctx, id: unknown) {
  const { s, b } = await sessionOf(ctx, id);
  if ((b.pattern || []).some((p: any) => p.session_id === s.id)) fail(`${s.name} is in ${b.name}'s weekly pattern. Take it out of the pattern first.`);
  const gs = must(await ctx.sb.from("diary_groups").select("name, pattern").eq("block_id", b.id)) || [];
  const inG = gs.filter((g: any) => (g.pattern || []).some((p: any) => p.session_id === s.id)).map((g: any) => g.name);
  if (inG.length) fail(`${s.name} is in the week of ${inG.join(" and ")}. Take it out of ${inG.length > 1 ? "those weeks" : "that week"} first.`);
  const ch = must(await ctx.sb.from("diary_changes").select("day").eq("session_id", s.id)) || [];
  if (ch.length) fail(`${s.name} is used by a change on ${ch.map((c: any) => c.day).join(", ")}. Remove that change first.`);
  must(await ctx.sb.from("diary_sessions").delete().eq("id", s.id));
  await edited(ctx, [b.team_id]);
  return {};
}

// ---------------------------------------------------------------- exercises (club)
async function exerciseSave(ctx: Ctx, x: any) {
  const name = one(x.name, 120);
  if (!name) fail("The exercise needs a name");
  const video = one(x.video, 500);
  if (video && !/^https?:\/\//i.test(video)) fail("The video should be a link starting https://");
  const row = { club_id: ctx.club, name, type: one(x.type, 60) || null, video: video || null, cue: tidy(x.cue, 500) || null, updated_at: new Date().toISOString(), updated_by: ctx.me };
  const clash = must(await ctx.sb.from("diary_exercises").select("id").eq("club_id", ctx.club).ilike("name", name.replace(/[%_\\]/g, "\\$&")));
  if ((clash || []).some((c: any) => c.id !== Number(x.id))) fail(`${name} is already on the list`);
  if (!x.id) return { exercise: must(await ctx.sb.from("diary_exercises").insert(row).select().single()) };
  clubOnly(ctx);
  const prev = must(await ctx.sb.from("diary_exercises").select("*").eq("id", Number(x.id)).eq("club_id", ctx.club).maybeSingle());
  if (!prev) fail("That exercise no longer exists. Refresh the page.");
  const saved = must(await ctx.sb.from("diary_exercises").update(row).eq("id", prev.id).select().single());
  // Every session in the club uses the new name.
  const blocks = await clubSessions(ctx);
  const sIds = blocks.length ? (must(await ctx.sb.from("diary_sessions").select("id").in("block_id", blocks.map((b: any) => b.id))) || []).map((s: any) => s.id) : [];
  let teams: number[] = [];
  if (sIds.length) {
    const hit = must(await ctx.sb.from("diary_session_items").select("session_id").in("session_id", sIds).eq("exercise", prev.name)) || [];
    if (prev.name !== name && hit.length) must(await ctx.sb.from("diary_session_items").update({ exercise: name }).in("session_id", sIds).eq("exercise", prev.name));
    const sessBlocks = hit.length ? must(await ctx.sb.from("diary_sessions").select("block_id").in("id", hit.map((h: any) => h.session_id))) : [];
    teams = [...new Set<number>(blocks.filter((b: any) => sessBlocks.some((s: any) => s.block_id === b.id)).map((b: any) => b.team_id))];
  }
  await edited(ctx, teams);
  return { exercise: saved };
}

async function exerciseDelete(ctx: Ctx, id: unknown) {
  clubOnly(ctx);
  const e = must(await ctx.sb.from("diary_exercises").select("*").eq("id", Number(id)).eq("club_id", ctx.club).maybeSingle());
  if (!e) return {};
  const blocks = await clubSessions(ctx);
  const sessions = blocks.length ? must(await ctx.sb.from("diary_sessions").select("id, name, block_id").in("block_id", blocks.map((b: any) => b.id))) || [] : [];
  const hit = sessions.length ? must(await ctx.sb.from("diary_session_items").select("session_id").in("session_id", sessions.map((s: any) => s.id)).eq("exercise", e.name)) || [] : [];
  if (hit.length) {
    const where = [...new Set(hit.map((h: any) => { const s = sessions.find((x: any) => x.id === h.session_id); const b = blocks.find((x: any) => x.id === s?.block_id); return `${b?.name} · ${s?.name}`; }))];
    fail(`${e.name} is used in ${where.join(", ")}. Take it out of those sessions first.`);
  }
  must(await ctx.sb.from("diary_exercises").delete().eq("id", e.id));
  return {};
}

// ---------------------------------------------------------------- changes and notes
async function changeSave(ctx: Ctx, x: any) {
  const b = await blockOf(ctx, x.block_id);
  const day = one(x.day, 10);
  if (!isDay(day)) fail("Pick a date");
  if (day < b.start_on || day > endOf(b)) fail(`${day} isn't in ${b.name} (${b.start_on} to ${endOf(b)})`);
  const sid = x.session_id ? Number(x.session_id) : null;
  if (sid) {
    const s = must(await ctx.sb.from("diary_sessions").select("id").eq("id", sid).eq("block_id", b.id).maybeSingle());
    if (!s) fail("Pick a session from this block, or Off");
  }
  let gid: number | null = null;
  if (x.group_id) {
    const g = must(await ctx.sb.from("diary_groups").select("id").eq("id", Number(x.group_id)).eq("block_id", b.id).maybeSingle());
    if (!g) fail("Pick a group from this block, or everyone");
    gid = g.id;
  }
  const row = { block_id: b.id, day, time: timeOrBlank(x.time) || null, session_id: sid, note: one(x.note, 300) || null, group_id: gid, updated_at: new Date().toISOString(), updated_by: ctx.me };
  let saved;
  if (x.id) {
    const prev = must(await ctx.sb.from("diary_changes").select("id, block_id").eq("id", Number(x.id)).maybeSingle());
    if (!prev) fail("That change no longer exists. Refresh the page.");
    await blockOf(ctx, prev.block_id);
    saved = must(await ctx.sb.from("diary_changes").update(row).eq("id", prev.id).select().single());
  } else saved = must(await ctx.sb.from("diary_changes").insert(row).select().single());
  await edited(ctx, [b.team_id]);
  return { change: saved };
}
async function changeDelete(ctx: Ctx, id: unknown) {
  const c = must(await ctx.sb.from("diary_changes").select("id, block_id").eq("id", Number(id)).maybeSingle());
  if (!c) return {};
  const b = await blockOf(ctx, c.block_id);
  must(await ctx.sb.from("diary_changes").delete().eq("id", c.id));
  await edited(ctx, [b.team_id]);
  return {};
}

async function noteSave(ctx: Ctx, x: any) {
  const team = teamOf(ctx, x.team_id);
  const type = x.type === "event" ? "event" : "note";
  const from = one(x.from_day, 10), to = one(x.to_day, 10) || from;
  if (!isDay(from)) fail("Pick the date it starts");
  if (!isDay(to) || to < from) fail("The end date should be on or after the start");
  if ((Date.parse(to) - Date.parse(from)) / 864e5 > 120) fail("A note can run for 120 days at most");
  const message = tidy(x.message, type === "event" ? 120 : 1000);
  if (!message) fail(type === "event" ? "What's the event?" : "Write the note");
  const row = {
    team_id: team.team_id, type, from_day: from, to_day: to, message,
    start: type === "event" ? timeOrBlank(x.start) || null : null, location: type === "event" ? one(x.location, 200) || null : null,
    ready: !!x.ready, updated_at: new Date().toISOString(), updated_by: ctx.me,
  };
  let saved;
  if (x.id) {
    const prev = must(await ctx.sb.from("diary_team_notes").select("id, team_id").eq("id", Number(x.id)).maybeSingle());
    if (!prev) fail("That note no longer exists. Refresh the page.");
    teamOf(ctx, prev.team_id);
    saved = must(await ctx.sb.from("diary_team_notes").update(row).eq("id", prev.id).select().single());
  } else saved = must(await ctx.sb.from("diary_team_notes").insert(row).select().single());
  await edited(ctx, [team.team_id]);
  return { note: saved };
}
async function noteDelete(ctx: Ctx, id: unknown) {
  const n = must(await ctx.sb.from("diary_team_notes").select("id, team_id").eq("id", Number(id)).maybeSingle());
  if (!n) return {};
  teamOf(ctx, n.team_id);
  must(await ctx.sb.from("diary_team_notes").delete().eq("id", n.id));
  await edited(ctx, [n.team_id]);
  return {};
}

// ---------------------------------------------------------------- testing
async function testingTeams(ctx: Ctx) {
  return must(await ctx.sb.from("testing_teams").select("team_id, live, players_see").in("team_id", ctx.teamIds.length ? ctx.teamIds : [0])) || [];
}
async function testingTeamOf(ctx: Ctx, id: unknown) {
  const t = teamOf(ctx, id);
  if (!ctx.all && !(await testingTeams(ctx)).length) throw new HttpError(403, "You are not a diary admin for that team.");
  const demo = must(await ctx.sb.from("testing_demo").select("team_id").eq("team_id", t.team_id).maybeSingle());
  if (demo) fail(`${short(t.team_name)} holds demo testing data. Remove the demo data first (Testing, Demo data).`);
  return t;
}
// The team's tests = every test on its test days, in battery order (as the sheet publish did).
async function syncTeamTests(ctx: Ctx, teamId: number) {
  const days = must(await ctx.sb.from("testing_days").select("tests").eq("team_id", teamId).order("day")) || [];
  const names: string[] = [];
  for (const d of days) for (const n of d.tests || []) if (!names.includes(n)) names.push(n);
  const tests = names.length ? must(await ctx.sb.from("testing_tests").select("id, name, better").eq("club_id", ctx.club).in("name", names)) || [] : [];
  must(await ctx.sb.from("testing_team_tests").delete().eq("team_id", teamId));
  const rows = names.map((n, i) => { const t = tests.find((x: any) => x.name === n); return t ? { team_id: teamId, test_id: t.id, pos: i + 1, scored: t.better !== "none" } : null; }).filter(Boolean);
  if (rows.length) must(await ctx.sb.from("testing_team_tests").insert(rows));
}

async function testSave(ctx: Ctx, x: any) {
  clubOnly(ctx);
  const name = one(x.name, 80);
  if (!name) fail("The test needs a name");
  const unit = one(x.unit, 10).toLowerCase();
  if (!UNITS.includes(unit)) fail(`Unit should be one of ${UNITS.join(", ")}`);
  const better = one(x.better, 10).toLowerCase();
  if (!BETTER.includes(better)) fail("Pick whether higher or lower is better (or not scored)");
  const decimals = x.decimals === "" || x.decimals == null ? 1 : Math.floor(Number(x.decimals));
  if (!(decimals >= 0 && decimals <= 3)) fail("Decimals should be 0 to 3");
  const row: any = {
    club_id: ctx.club, name, unit, better, decimals, how: tidy(x.how, 500) || null, target: one(x.target, 120) || null,
    ic_men_avg: numOrNull(x.ic_men_avg, "IC men average"), ic_men_sd: numOrNull(x.ic_men_sd, "IC men SD"),
    ic_women_avg: numOrNull(x.ic_women_avg, "IC women average"), ic_women_sd: numOrNull(x.ic_women_sd, "IC women SD"), ic_source: tidy(x.ic_source, 300) || null,
  };
  if ((row.ic_men_sd !== null && row.ic_men_sd <= 0) || (row.ic_women_sd !== null && row.ic_women_sd <= 0)) fail("An SD should be above 0");
  if (!x.id) {
    const n = (must(await ctx.sb.from("testing_tests").select("pos").eq("club_id", ctx.club).order("pos", { ascending: false }).limit(1)) || [])[0];
    return { test: must(await ctx.sb.from("testing_tests").insert({ ...row, pos: (n?.pos || 0) + 1 }).select().single()) };
  }
  const prev = must(await ctx.sb.from("testing_tests").select("*").eq("id", Number(x.id)).eq("club_id", ctx.club).maybeSingle());
  if (!prev) fail("That test no longer exists. Refresh the page.");
  const saved = must(await ctx.sb.from("testing_tests").update(row).eq("id", prev.id).select().single());
  if (prev.name !== name) {
    // Batteries and test days list tests by name.
    const bats = must(await ctx.sb.from("diary_sessions").select("id").eq("club_id", ctx.club).is("block_id", null).eq("kind", "test")) || [];
    if (bats.length) must(await ctx.sb.from("diary_session_items").update({ exercise: name }).in("session_id", bats.map((b: any) => b.id)).eq("exercise", prev.name));
    const clubTeams = must(await ctx.sb.from("teams").select("team_id").eq("club_id", ctx.club)) || [];
    const days = must(await ctx.sb.from("testing_days").select("id, tests").in("team_id", clubTeams.map((t: any) => t.team_id)).contains("tests", [prev.name])) || [];
    for (const d of days) must(await ctx.sb.from("testing_days").update({ tests: d.tests.map((n: string) => (n === prev.name ? name : n)) }).eq("id", d.id));
  }
  if (prev.better !== better) must(await ctx.sb.from("testing_team_tests").update({ scored: better !== "none" }).eq("test_id", prev.id));
  return { test: saved };
}
async function testDelete(ctx: Ctx, id: unknown) {
  clubOnly(ctx);
  const t = must(await ctx.sb.from("testing_tests").select("id, name").eq("id", Number(id)).eq("club_id", ctx.club).maybeSingle());
  if (!t) return {};
  const res = must(await ctx.sb.from("testing_results").select("test_id").eq("test_id", t.id).limit(1)) || [];
  if (res.length) fail(`${t.name} has results entered, so it is kept.`);
  const bats = must(await ctx.sb.from("diary_sessions").select("id, name").eq("club_id", ctx.club).is("block_id", null).eq("kind", "test")) || [];
  const inBat = bats.length ? must(await ctx.sb.from("diary_session_items").select("session_id").in("session_id", bats.map((b: any) => b.id)).eq("exercise", t.name)) || [] : [];
  if (inBat.length) fail(`${t.name} is in ${inBat.map((i: any) => bats.find((b: any) => b.id === i.session_id)?.name).join(", ")}. Take it out of the battery first.`);
  must(await ctx.sb.from("testing_team_tests").delete().eq("test_id", t.id));
  must(await ctx.sb.from("testing_tests").delete().eq("id", t.id));
  return {};
}

async function batterySave(ctx: Ctx, x: any) {
  clubOnly(ctx);
  const name = one(x.name, 80);
  if (!name) fail("Give the battery a name, e.g. Full battery");
  const tests = must(await ctx.sb.from("testing_tests").select("name").eq("club_id", ctx.club)) || [];
  const list: string[] = [];
  for (const n of Array.isArray(x.tests) ? x.tests : []) {
    const t = tests.find((y: any) => y.name.toLowerCase() === one(n).toLowerCase());
    if (!t) fail(`${one(n)} isn't a test`);
    if (!list.includes(t.name)) list.push(t.name);
  }
  if (!list.length) fail("Pick at least one test");
  const minutes = x.minutes === "" || x.minutes == null ? null : Math.floor(Number(x.minutes));
  const row = { club_id: ctx.club, block_id: null, name, kind: "test", minutes: minutes !== null && minutes >= 0 ? minutes : null, note: tidy(x.note, 500) || null, ready: true, updated_at: new Date().toISOString(), updated_by: ctx.me };
  let saved, prevName = "";
  if (x.id) {
    const prev = must(await ctx.sb.from("diary_sessions").select("id, name").eq("id", Number(x.id)).eq("club_id", ctx.club).is("block_id", null).maybeSingle());
    if (!prev) fail("That battery no longer exists. Refresh the page.");
    prevName = prev.name;
    saved = must(await ctx.sb.from("diary_sessions").update(row).eq("id", prev.id).select().single());
  } else saved = must(await ctx.sb.from("diary_sessions").insert(row).select().single());
  must(await ctx.sb.from("diary_session_items").delete().eq("session_id", saved.id));
  must(await ctx.sb.from("diary_session_items").insert(list.map((n, i) => ({ session_id: saved.id, pos: i + 1, exercise: n, doses: [] }))));
  // Test days still to come follow the battery; days with results keep the tests they had.
  const clubTeams = (must(await ctx.sb.from("teams").select("team_id").eq("club_id", ctx.club)) || []).map((t: any) => t.team_id);
  const days = must(await ctx.sb.from("testing_days").select("id, team_id, session").in("team_id", clubTeams).in("session", [prevName || name, name])) || [];
  const touched = new Set<number>();
  for (const d of days) {
    const has = (must(await ctx.sb.from("testing_results").select("day_id").eq("day_id", d.id).limit(1)) || []).length;
    must(await ctx.sb.from("testing_days").update(has ? { session: name } : { session: name, tests: list }).eq("id", d.id));
    touched.add(d.team_id);
  }
  for (const t of touched) await syncTeamTests(ctx, t);
  return { battery: { ...saved, tests: list } };
}
async function batteryDelete(ctx: Ctx, id: unknown) {
  clubOnly(ctx);
  const b = must(await ctx.sb.from("diary_sessions").select("id, name").eq("id", Number(id)).eq("club_id", ctx.club).is("block_id", null).eq("kind", "test").maybeSingle());
  if (!b) return {};
  const clubTeams = (must(await ctx.sb.from("teams").select("team_id").eq("club_id", ctx.club)) || []).map((t: any) => t.team_id);
  const days = must(await ctx.sb.from("testing_days").select("day").in("team_id", clubTeams).eq("session", b.name)) || [];
  if (days.length) fail(`${b.name} is used by test days (${days.map((d: any) => d.day).join(", ")}). Change or remove those first.`);
  must(await ctx.sb.from("diary_sessions").delete().eq("id", b.id));
  return {};
}

async function testingTeamSave(ctx: Ctx, x: any) {
  const t = await testingTeamOf(ctx, x.team);
  const live = !!x.live;
  if (live && t.team_juvenile) fail("Testing isn't available for juvenile teams yet.");
  const see = SEE.includes(x.players_see) ? x.players_see : "own";
  must(await ctx.sb.from("testing_teams").upsert({ team_id: t.team_id, live, players_see: see, published_at: new Date().toISOString(), published_by: ctx.me }));
  await syncTeamTests(ctx, t.team_id);
  return {};
}
async function testDaySave(ctx: Ctx, x: any) {
  const t = await testingTeamOf(ctx, x.team_id);
  const day = one(x.day, 10);
  if (!isDay(day)) fail("Pick the test date");
  const bat = must(await ctx.sb.from("diary_sessions").select("id, name").eq("club_id", ctx.club).is("block_id", null).eq("kind", "test").eq("name", one(x.session)).maybeSingle());
  if (!bat) fail("Pick a battery (set of tests)");
  const tests = (must(await ctx.sb.from("diary_session_items").select("exercise").eq("session_id", bat.id).order("pos")) || []).map((i: any) => i.exercise);
  const row: any = { team_id: t.team_id, day, name: one(x.name, 80) || bat.name, session: bat.name, tests };
  if (x.id) {
    const prev = must(await ctx.sb.from("testing_days").select("*").eq("id", Number(x.id)).eq("team_id", t.team_id).maybeSingle());
    if (!prev) fail("That test day no longer exists. Refresh the page.");
    const has = (must(await ctx.sb.from("testing_results").select("day_id").eq("day_id", prev.id).limit(1)) || []).length;
    if (has && (prev.day !== day || prev.session !== bat.name)) fail("Results are already entered for this day, so its date and battery stay as they are. You can still rename it.");
    if (has) delete row.tests;
    must(await ctx.sb.from("testing_days").update(row).eq("id", prev.id));
  } else must(await ctx.sb.from("testing_days").insert(row));
  await syncTeamTests(ctx, t.team_id);
  return {};
}
async function testDayDelete(ctx: Ctx, id: unknown) {
  const d = must(await ctx.sb.from("testing_days").select("id, team_id").eq("id", Number(id)).maybeSingle());
  if (!d) return {};
  await testingTeamOf(ctx, d.team_id);
  const [r, a] = await Promise.all([
    ctx.sb.from("testing_results").select("day_id").eq("day_id", d.id).limit(1),
    ctx.sb.from("testing_absences").select("day_id").eq("day_id", d.id).limit(1),
  ]);
  if ((must(r) || []).length || (must(a) || []).length) fail("Results are already entered for this day, so it is kept.");
  must(await ctx.sb.from("testing_days").delete().eq("id", d.id));
  await syncTeamTests(ctx, d.team_id);
  return {};
}

// ---------------------------------------------------------------- demo testing data
async function demoLoad(ctx: Ctx) {
  clubOnly(ctx);
  const ids = ctx.teamIds.length ? ctx.teamIds : [0];
  const [demo, live, players] = await Promise.all([
    ctx.sb.from("testing_demo").select("team_id, level, created_at").eq("club_id", ctx.club),
    ctx.sb.from("testing_teams").select("team_id").in("team_id", ids),
    ctx.sb.from("testing_demo_players").select("team_id").in("team_id", ids),
  ]).then((rs) => rs.map(must)) as any[][];
  const count: Record<string, number> = {};
  for (const p of players || []) count[p.team_id] = (count[p.team_id] || 0) + 1;
  return {
    teams: ctx.teams.map((t) => {
      const d = (demo || []).find((x: any) => x.team_id === t.team_id);
      return { team_id: t.team_id, team_name: t.team_name, juvenile: !!t.team_juvenile,
        demo: d ? { level: d.level, created_at: d.created_at, players: count[t.team_id] || 0 } : null,
        testing: (live || []).some((x: any) => x.team_id === t.team_id) };
    }),
  };
}
async function demoSeed(ctx: Ctx, x: any) {
  clubOnly(ctx);
  const t = teamOf(ctx, x.team);
  const { data, error } = await ctx.sb.rpc("testing_demo_seed", { p_team: t.team_id, p_level: x.level === "junior" ? "junior" : "senior", p_players: 30, p_by: ctx.me });
  if (error) fail(error.message);
  return { ...data };
}
async function demoClear(ctx: Ctx) {
  clubOnly(ctx);
  return { ...must(await ctx.sb.rpc("testing_demo_clear", { p_club: ctx.club })) };
}

// ---------------------------------------------------------------- groups
const COLOURS = ["#1B3A6B", "#B7791F", "#2F855A", "#7B4FA0", "#C53030", "#2B6CB0", "#4A5568", "#D53F8C"];
const todayIso = () => new Date().toISOString().slice(0, 10);
async function groupOf(ctx: Ctx, id: unknown) {
  const g = must(await ctx.sb.from("diary_groups").select("*").eq("id", Number(id)).maybeSingle());
  if (!g) fail("That group no longer exists. Refresh the page.");
  const b = await blockOf(ctx, g.block_id);
  return { g, b };
}
async function groupSave(ctx: Ctx, x: any) {
  let b: any, prev: any = null;
  if (x.id) { const r = await groupOf(ctx, x.id); prev = r.g; b = r.b; }
  else b = await blockOf(ctx, x.block_id);
  const name = one(x.name ?? prev?.name, 40);
  if (!name) fail("Give the group a name, e.g. Strength");
  const colour = /^#[0-9a-f]{6}$/i.test(String(x.colour || "")) ? String(x.colour) : prev?.colour || COLOURS[0];
  const own = (must(await ctx.sb.from("diary_sessions").select("id").eq("block_id", b.id)) || []).map((s: any) => s.id);
  const pattern = x.pattern === undefined && prev ? prev.pattern : cleanPattern(x.pattern, own);
  const row: any = { block_id: b.id, name, colour, aim: x.aim === undefined ? prev?.aim ?? null : tidy(x.aim, 300) || null, pattern, updated_at: new Date().toISOString(), updated_by: ctx.me };
  let saved;
  if (prev) saved = must(await ctx.sb.from("diary_groups").update(row).eq("id", prev.id).select().single());
  else {
    const all = must(await ctx.sb.from("diary_groups").select("pos, colour").eq("block_id", b.id)) || [];
    if (all.length >= 8) fail("A block can have 8 groups at most");
    if (!x.colour) row.colour = COLOURS.find((c) => !all.some((g: any) => g.colour === c)) || COLOURS[all.length % COLOURS.length];
    row.pos = Math.max(0, ...all.map((g: any) => g.pos)) + 1;
    // The first group starts with the block's own week, so nothing is lost.
    if (!all.length && x.pattern === undefined) row.pattern = b.pattern || [];
    saved = must(await ctx.sb.from("diary_groups").insert(row).select().single());
  }
  if (Array.isArray(x.order)) {
    for (const [i, id] of x.order.entries()) must(await ctx.sb.from("diary_groups").update({ pos: i + 1 }).eq("id", Number(id)).eq("block_id", b.id));
  }
  await edited(ctx, [b.team_id]);
  return { group: saved };
}
async function groupDelete(ctx: Ctx, id: unknown) {
  const { g, b } = await groupOf(ctx, id);
  must(await ctx.sb.from("diary_groups").delete().eq("id", g.id));   // its players go back to "not in a group"; its changes go too
  await edited(ctx, [b.team_id]);
  return {};
}
// Players move from today (or from the block's start, before it starts). Days before
// that keep the group they had, so their ticks still line up with what they did.
async function groupMove(ctx: Ctx, x: any) {
  const b = await blockOf(ctx, x.block_id);
  const users = (Array.isArray(x.user_ids) ? x.user_ids : []).map(String).filter((u: string) => /^[0-9a-f-]{36}$/i.test(u)).slice(0, 200);
  if (!users.length) fail("Pick a player");
  let gid: number | null = null;
  if (x.group_id) {
    const g = must(await ctx.sb.from("diary_groups").select("id").eq("id", Number(x.group_id)).eq("block_id", b.id).maybeSingle());
    if (!g) fail("That group is not in this block. Refresh the page.");
    gid = g.id;
  }
  const t = todayIso(), end = endOf(b);
  const from = t <= b.start_on ? b.start_on : t > end ? end : t;
  must(await ctx.sb.from("diary_group_members").delete().eq("block_id", b.id).in("user_id", users).gte("from_day", from));
  if (gid) must(await ctx.sb.from("diary_group_members").insert(users.map((u: string) => ({ block_id: b.id, user_id: u, from_day: from, group_id: gid, updated_by: ctx.me }))));
  else if (from > b.start_on) {
    // Out of every group from today: a row would need a group, so close it by moving
    // them to the block's first group (what anyone not placed gets anyway).
    const first = (must(await ctx.sb.from("diary_groups").select("id").eq("block_id", b.id).order("pos").order("id").limit(1)) || [])[0];
    if (first) must(await ctx.sb.from("diary_group_members").insert(users.map((u: string) => ({ block_id: b.id, user_id: u, from_day: from, group_id: first.id, updated_by: ctx.me }))));
  }
  const members = must(await ctx.sb.from("diary_group_members").select("block_id, user_id, from_day, group_id").eq("block_id", b.id).order("from_day")) || [];
  return { members, from };
}
async function copyGroups(ctx: Ctx, src: any, dst: any, sessionMap: Record<number, number> | null) {
  const groups = must(await ctx.sb.from("diary_groups").select("*").eq("block_id", src.id).order("pos").order("id")) || [];
  if (!groups.length) return 0;
  const gmap: Record<number, number> = {};
  for (const g of groups) {
    const pattern = sessionMap ? (g.pattern || []).map((p: any) => ({ ...p, session_id: p.session_id ? sessionMap[p.session_id] || null : null })).filter((p: any) => p.session_id || p.note) : [];
    const ng = must(await ctx.sb.from("diary_groups").insert({ block_id: dst.id, name: g.name, colour: g.colour, aim: g.aim, pattern, pos: g.pos, updated_by: ctx.me }).select("id").single());
    gmap[g.id] = ng.id;
  }
  // Each player's group at the end of the old block.
  const rows = must(await ctx.sb.from("diary_group_members").select("user_id, from_day, group_id").eq("block_id", src.id).order("from_day")) || [];
  const last: Record<string, number> = {};
  for (const r of rows) last[r.user_id] = r.group_id;
  const ins = Object.entries(last).filter(([, g]) => gmap[g]).map(([u, g]) => ({ block_id: dst.id, user_id: u, from_day: dst.start_on, group_id: gmap[g], updated_by: ctx.me }));
  if (ins.length) must(await ctx.sb.from("diary_group_members").insert(ins));
  return groups.length;
}
async function groupsCopy(ctx: Ctx, x: any) {
  const dst = await blockOf(ctx, x.block_id), src = await blockOf(ctx, x.from_block);
  if (src.team_id !== dst.team_id) fail("Copy groups from a block of the same team");
  const have = must(await ctx.sb.from("diary_groups").select("id").eq("block_id", dst.id)) || [];
  if (have.length) fail("This block already has groups. Delete them first to copy another block's.");
  const n = await copyGroups(ctx, src, dst, null);
  if (!n) fail(`${src.name} has no groups to copy`);
  await edited(ctx, [dst.team_id]);
  return { copied: n };
}
// The team's diary players (signed up to the diary), each with their latest result per test.
async function players(ctx: Ctx, teamId: unknown) {
  const t = teamOf(ctx, teamId);
  const list = must(await ctx.sb.rpc("diary_dashboard_players", { p_team: t.team_id })) || [];
  const ids = list.map((p: any) => p.user_id);
  const [links, tests] = ids.length ? await Promise.all([
    ctx.sb.from("user_member_link").select("user_id, member_id").in("user_id", ids).eq("status", "active"),
    ctx.sb.from("diary_test_logins").select("user_id, member_id").in("user_id", ids),
  ]).then((rs) => rs.map(must)) as any[][] : [[], []];
  const memberUser: Record<number, string> = {};
  for (const l of [...(links || []), ...(tests || [])]) memberUser[l.member_id] = l.user_id;
  const days = must(await ctx.sb.from("testing_days").select("id, day").eq("team_id", t.team_id)) || [];
  const results = days.length && Object.keys(memberUser).length
    ? must(await ctx.sb.from("testing_results").select("day_id, member_id, test_id, value").in("day_id", days.map((d: any) => d.id)).in("member_id", Object.keys(memberUser).map(Number)).limit(20000)) || [] : [];
  const dayOf = Object.fromEntries(days.map((d: any) => [d.id, d.day]));
  const latest: Record<string, Record<number, { v: number; d: string }>> = {};
  for (const r of results) {
    const u = memberUser[r.member_id]; if (!u || r.value === null) continue;
    const d = dayOf[r.day_id]; const cur = ((latest[u] ||= {})[r.test_id]);
    if (!cur || d > cur.d) latest[u][r.test_id] = { v: Number(r.value), d };
  }
  return {
    players: list.map((p: any) => ({
      user_id: p.user_id, first_name: p.first_name || "", last_name: p.last_name || "",
      test: !!(tests || []).some((x: any) => x.user_id === p.user_id),
      results: Object.fromEntries(Object.entries(latest[p.user_id] || {}).map(([k, v]) => [k, v.v])),
    })).sort((a: any, b: any) => (a.first_name + a.last_name).localeCompare(b.first_name + b.last_name)),
  };
}

// ---------------------------------------------------------------- preview and publish
async function inputFor(ctx: Ctx, teamId: number) {
  const blocks = must(await ctx.sb.from("diary_blocks").select("*").eq("team_id", teamId).order("start_on")) || [];
  const ids = blocks.map((b: any) => b.id);
  const sessions = ids.length ? must(await ctx.sb.from("diary_sessions").select("id, block_id, name, kind, minutes, note, ready").in("block_id", ids)) || [] : [];
  const items = sessions.length ? must(await ctx.sb.from("diary_session_items").select("session_id, pos, section, section_note, exercise, rest, doses, log").in("session_id", sessions.map((s: any) => s.id)).order("pos").limit(10000)) || [] : [];
  const groups = ids.length ? must(await ctx.sb.from("diary_groups").select("*").in("block_id", ids)) || [] : [];
  const [changes, notes, exercises] = await Promise.all([
    ids.length ? ctx.sb.from("diary_changes").select("*").in("block_id", ids) : Promise.resolve({ data: [], error: null }),
    ctx.sb.from("diary_team_notes").select("*").eq("team_id", teamId),
    ctx.sb.from("diary_exercises").select("name, video, cue").eq("club_id", ctx.club),
  ]).then((rs) => rs.map(must)) as any[][];
  return {
    blocks: blocks.map((b: any) => ({ ...b, pattern: b.pattern || [] })),
    sessions: sessions.map((s: any) => ({ ...s, items: items.filter((i: any) => i.session_id === s.id) })),
    changes: changes || [], notes: notes || [], exercises: exercises || [],
    groups: groups.map((g: any) => ({ ...g, pattern: g.pattern || [] })),
  };
}

async function teamEvents(ctx: Ctx, teamId: number, from: string, to: string) {
  const evs = must(await ctx.sb.from("events").select("event_id, event_date_time_2, event_type_id, event_title, opposition, meet_time, location_name, squad_id, status")
    .eq("team_id", teamId).gte("event_date_time_2", from).lt("event_date_time_2", addDay(to, 1)).order("event_date_time_2").limit(500)) || [];
  const live = evs.filter((e: any) => (e.status || "") !== "deleted");
  const typeIds = [...new Set(live.map((e: any) => e.event_type_id).filter(Boolean))];
  const squadIds = [...new Set(live.map((e: any) => e.squad_id).filter(Boolean))];
  const [types, squads] = await Promise.all([
    typeIds.length ? ctx.sb.from("event_types").select("event_type_id, event_type").in("event_type_id", typeIds) : Promise.resolve({ data: [], error: null }),
    squadIds.length ? ctx.sb.from("squads").select("squad_id, squad_name").in("squad_id", squadIds) : Promise.resolve({ data: [], error: null }),
  ]).then((rs) => rs.map(must)) as any[][];
  const blank = (s: unknown) => String(s ?? "").trim() || null;
  // Stored as local time without a zone: read it as written (as diary_team_events does).
  const local = (ts: string) => ({ day: String(ts).slice(0, 10), start: String(ts).slice(11, 16) });
  return live.map((e: any) => {
    const l = local(e.event_date_time_2);
    const sq = (squads || []).find((s: any) => s.squad_id === e.squad_id)?.squad_name;
    return { event_id: e.event_id, day: l.day, start: l.start, type: (types || []).find((t: any) => t.event_type_id === e.event_type_id)?.event_type || null,
      title: blank(e.event_title), opposition: blank(e.opposition), meet: blank(e.meet_time), location: blank(e.location_name),
      squad: sq && sq !== "No Team" ? sq : null, cancelled: e.status === "cancelled" };
  });
}

async function preview(ctx: Ctx, x: any) {
  const t = teamOf(ctx, x.team);
  const built = buildPlan(await inputFor(ctx, t.team_id), { drafts: !!x.drafts });
  if (!built.plan) return { errors: built.errors, warnings: built.warnings };
  const blocks = (built.plan as any).blocks;
  const events = await teamEvents(ctx, t.team_id, blocks[0].from, blocks[blocks.length - 1].to).catch((e) => { console.error("preview events", e); return []; });
  return { team: { team_id: t.team_id, team_name: t.team_name, juvenile: !!t.team_juvenile }, plan: built.plan, events, warnings: built.warnings, errors: built.errors, summary: built.summary };
}

async function publish(ctx: Ctx, teamId: unknown) {
  const t = teamOf(ctx, teamId);
  const built = buildPlan(await inputFor(ctx, t.team_id));
  if (!built.plan || built.errors.length) return { published: false, errors: built.errors, warnings: built.warnings };
  must(await ctx.sb.from("diary_plan").insert({ team_id: t.team_id, plan: built.plan, published_by: ctx.me }));
  return { published: true, summary: built.summary, warnings: built.warnings };
}
