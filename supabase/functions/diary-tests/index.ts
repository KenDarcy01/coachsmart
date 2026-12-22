// deno-lint-ignore-file no-explicit-any
// Club diary fitness testing (clontarf-gaa/diary/). Design: https://claude.ai/artifact/JzUj8hQQjJvxTFVXhLjdmc
//
// Tests, test sessions and test days are set on the club diary sheet and saved by
// diary-sheet-publish (testing_publish). This function serves the diary pages,
// with the signed-in user's JWT:
//      { action: "me", team }                              a player's tests, days and approved results
//      { action: "coach", team, day? }                     the coach's test day: squad, entries, scores
//      { action: "set", team, day, member, test, value }   one result (blank value deletes it)
//      { action: "away", team, day, member, status }       absent / injured / null
//      { action: "approve", team, day, on }                publish the day's results to players, or take them back
//      { action: "mine", team, day, member, test, value }  a player's own result, from the test day until it is approved
//
// Only teams with Testing Live on the sheet's Teams tab answer; any other team gets the
// same "not found" as a team that doesn't exist. Juvenile teams never go Live.
// Coaches = Coach, Admin or SuperUser on the team in CoachSmart, or a diary admin for it.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { readValue, tidy } from "./parse.ts";
import { scoreDay, shape, type ScoreTest, type Values } from "./score.ts";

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
const NOT_FOUND = "Not found";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(jwt).catch(() => ({ data: { user: null } } as any));
    if (!user || !user.email) throw new HttpError(401, "Please sign in");
    const body = await req.json().catch(() => ({}));
    const ctx = await context(sb, user, Number(body.team));

    switch (body.action) {
      case "me": return json(await me(sb, ctx));
      case "coach": return json(await coach(sb, ctx, body.day));
      case "set": return json(await setValue(sb, ctx, body));
      case "away": return json(await setAway(sb, ctx, body));
      case "approve": return json(await approve(sb, ctx, body));
      case "mine": return json(await setMine(sb, ctx, body));
      case "history": return json(await history(sb, ctx));
      default: throw new HttpError(400, "Unknown action");
    }
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Something went wrong" }, 500);
  }
});

// ---------------------------------------------------------------- who and what
async function context(sb: any, user: any, teamId: number) {
  if (!teamId) throw new HttpError(404, NOT_FOUND);
  const [{ data: team }, { data: setup }, { data: who, error: whoErr }, { data: demo }] = await Promise.all([
    sb.from("teams").select("team_id, team_name, club_id, team_juvenile, team_female, diary").eq("team_id", teamId).maybeSingle(),
    sb.from("testing_teams").select("live, players_see").eq("team_id", teamId).maybeSingle(),
    sb.rpc("testing_whoami", { p_user: user.id, p_email: user.email, p_team: teamId }),
    sb.from("testing_demo").select("team_id").eq("team_id", teamId).maybeSingle(),
  ]);
  if (whoErr) throw whoErr;
  const members: number[] = (who && who.members) || [];
  const isCoach = !!(who && who.coach);
  // Not a testing team, or not on it: the same answer as no such team.
  // A team holding demo data shows testing to its coaches only.
  if (!team || !team.diary || team.team_juvenile || !setup || !setup.live || (!members.length && !isCoach) || (demo && !isCoach)) {
    throw new HttpError(404, NOT_FOUND);
  }
  const { data: rows, error } = await sb.from("testing_team_tests")
    .select("pos, scored, test:testing_tests(id, name, unit, better, decimals, how, target, ic_men_avg, ic_men_sd, ic_women_avg, ic_women_sd, ic_source)")
    .eq("team_id", teamId).order("pos");
  if (error) throw error;
  const women = team.team_female === true;
  const tests = (rows || []).filter((r: any) => r.test).map((r: any) => ({
    id: r.test.id, name: r.test.name, unit: r.test.unit, better: r.test.better, decimals: r.test.decimals,
    how: r.test.how, target: r.test.target, scored: r.scored && r.test.better !== "none",
    ic_avg: women ? r.test.ic_women_avg : r.test.ic_men_avg, ic_sd: women ? r.test.ic_women_sd : r.test.ic_men_sd,
    ic_source: r.test.ic_source,
  }));
  return { user, email: String(user.email).toLowerCase(), team, setup, members, isCoach, tests, demo: !!demo };
}
type Ctx = Awaited<ReturnType<typeof context>>;

// The tests done on a day: its test session's, or all the team's.
const testsOn = (ctx: Ctx, d: any) => (Array.isArray(d.tests) ? ctx.tests.filter((t: any) => d.tests.includes(t.name)) : ctx.tests);
const idsOn = (ctx: Ctx, d: any) => testsOn(ctx, d).map((t: any) => t.id);
const scoreTests = (tests: any[]): ScoreTest[] => tests.map((t: any) => ({
  id: t.id, better: t.better, scored: t.scored,
  ic_avg: t.ic_avg === null ? null : Number(t.ic_avg), ic_sd: t.ic_sd === null ? null : Number(t.ic_sd),
}));

async function days(sb: any, ctx: Ctx) {
  const { data, error } = await sb.from("testing_days").select("id, day, name, tests, approved_at, approved_by").eq("team_id", ctx.team.team_id).order("day");
  if (error) throw error;
  return data || [];
}

/** Values and absences for some days, keyed by day id. */
async function entries(sb: any, dayIds: number[]) {
  const values: Record<number, Values> = {}, away: Record<number, Record<string, string>> = {};
  const byPlayer: Record<number, Record<string, number[]>> = {};
  if (!dayIds.length) return { values, away, byPlayer };
  const [r, a] = await Promise.all([
    sb.from("testing_results").select("day_id, member_id, test_id, value, by_player").in("day_id", dayIds).limit(20000),
    sb.from("testing_absences").select("day_id, member_id, status").in("day_id", dayIds),
  ]);
  if (r.error) throw r.error;
  if (a.error) throw a.error;
  for (const x of r.data || []) {
    ((values[x.day_id] ||= {})[x.member_id] ||= {})[x.test_id] = Number(x.value);
    if (x.by_player) ((byPlayer[x.day_id] ||= {})[x.member_id] ||= []).push(x.test_id);
  }
  for (const x of a.data || []) (away[x.day_id] ||= {})[x.member_id] = x.status;
  return { values, away, byPlayer };
}

const fullName = (m: any) => [m.first_name, m.last_name].filter(Boolean).join(" ") || "Player";

// ---------------------------------------------------------------- player
async function me(sb: any, ctx: Ctx) {
  const all = await days(sb, ctx);
  const approved = all.filter((d: any) => d.approved_at);
  const { values, away } = await entries(sb, approved.map((d: any) => d.id));
  const { data: roster } = await sb.rpc("testing_roster", { p_team: ctx.team.team_id });
  const names: Record<string, string> = {};
  for (const m of roster || []) names[m.member_id] = fullName(m);
  // Only the caller's members who are players on the team (a coach has no results of their own).
  const players = ctx.members.filter((id) => names[id]);
  const myMembers = players.map((id) => ({ member_id: id, name: names[id] }));

  const results = approved.map((d: any) => {
    const v = values[d.id] || {}, aw = new Set(Object.keys(away[d.id] || {}));
    const s = scoreDay(scoreTests(testsOn(ctx, d)), v, aw);
    const squad: Record<string, any> = {};
    for (const [k, st] of Object.entries(s.squad)) if (st) squad[k] = { n: st.n, mean: st.mean, sd: st.sd };
    const mine: Record<string, any> = {};
    for (const m of players) {
      if (away[d.id]?.[m]) { mine[m] = { away: away[d.id][m] }; continue; }
      if (!v[m]) continue;
      mine[m] = {
        values: v[m], ...s.players[m],
        rank: ctx.setup.players_see !== "own" ? s.rank[m] ?? null : null,
      };
    }
    const board = ctx.setup.players_see === "leaderboard"
      ? Object.entries(s.rank).sort((a, b) => a[1] - b[1]).map(([m, r]) => ({ rank: r, name: names[m] || "Player", avg: s.players[m].avg, tsa: s.players[m].tsa, me: players.includes(Number(m)) }))
      : null;
    // The squad's shape without its ends (lo/hi would be one team-mate's own result).
    const sh = shape(testsOn(ctx, d), v, aw);
    const mid = (x: any) => { const { lo: _l, hi: _h, ...rest } = x; return rest; };
    const spread: Record<string, any> = {}, size: Record<string, any> = {};
    for (const [k, x] of Object.entries(sh.spread)) spread[k] = mid(x);
    for (const [k, x] of Object.entries(sh.size)) size[k] = { ratio: mid(x.ratio), fit: x.fit };
    const tot = sh.tot ? { ids: sh.tot.ids, ratio: mid(sh.tot.ratio), fit: sh.tot.fit } : null;
    return { day_id: d.id, day: d.day, name: d.name, tests: idsOn(ctx, d), squad, ranked: ctx.setup.players_see !== "own" ? s.ranked : null, mine, board,
      shape: { spread, size, bw: sh.bw, tot } };
  });

  // Days a player can still type their own results on: from the day itself until a coach approves it.
  const today = new Date().toISOString().slice(0, 10);
  const open = all.filter((d: any) => !d.approved_at && d.day <= today);
  const draft: Record<number, Record<string, any>> = {};
  if (open.length && players.length) {
    const e = await entries(sb, open.map((d: any) => d.id));
    for (const d of open) {
      draft[d.id] = {};
      for (const m of players) draft[d.id][m] = { values: e.values[d.id]?.[m] || {}, away: e.away[d.id]?.[m] || null };
    }
  }

  return {
    team: { team_id: ctx.team.team_id, team_name: ctx.team.team_name },
    coach: ctx.isCoach, players_see: ctx.setup.players_see,
    draft,
    // Demo data hides the team's real players (only made-up ones are on the roster), so say so.
    demo: ctx.demo,
    tests: ctx.tests,
    days: all.map((d: any) => ({ id: d.id, day: d.day, name: d.name, tests: idsOn(ctx, d), approved: !!d.approved_at })),
    members: myMembers,
    results,
  };
}

// ---------------------------------------------------------------- coach
function needCoach(ctx: Ctx) {
  if (!ctx.isCoach) throw new HttpError(403, "Only the team's coaches can do this");
}

async function coach(sb: any, ctx: Ctx, dayId?: number) {
  needCoach(ctx);
  const all = await days(sb, ctx);
  if (!all.length) return { team: ctx.team, tests: ctx.tests, days: [], roster: [] };
  const today = new Date().toISOString().slice(0, 10);
  const day = all.find((d: any) => d.id === Number(dayId))
    || all.find((d: any) => d.day === today)
    || [...all].reverse().find((d: any) => d.day <= today)
    || all[0];
  const prev = [...all].reverse().find((d: any) => d.day < day.day && d.approved_at);
  const { data: roster, error } = await sb.rpc("testing_roster", { p_team: ctx.team.team_id });
  if (error) throw error;
  const e2 = await entries(sb, [day.id, ...(prev ? [prev.id] : [])]);
  const { values, away } = e2;
  const v = values[day.id] || {}, aw = away[day.id] || {};
  const tests = testsOn(ctx, day);
  const s = scoreDay(scoreTests(tests), v, new Set(Object.keys(aw)));
  const squad: Record<string, any> = {};
  for (const [k, st] of Object.entries(s.squad)) if (st) squad[k] = { n: st.n, mean: st.mean, sd: st.sd };
  return {
    team: { team_id: ctx.team.team_id, team_name: ctx.team.team_name, female: !!ctx.team.team_female },
    me: ctx.email,
    tests,
    days: all.map((d: any) => ({ id: d.id, day: d.day, name: d.name, approved_at: d.approved_at, approved_by: d.approved_by })),
    day: { id: day.id, day: day.day, name: day.name, approved_at: day.approved_at, approved_by: day.approved_by },
    prev: prev ? { id: prev.id, day: prev.day, name: prev.name, values: values[prev.id] || {} } : null,
    roster: (roster || []).map((m: any) => ({ member_id: m.member_id, name: fullName(m) })),
    values: v, away: aw, by_player: e2.byPlayer[day.id] || {},
    scores: s.players, rank: s.rank, squad,
  };
}

// ---------------------------------------------------------------- coach dashboard
// Every test day with its scores, for the dashboard's Testing tab: squad trends,
// attendance and each player over time. Draft (unapproved) days are included and flagged.
async function history(sb: any, ctx: Ctx) {
  needCoach(ctx);
  const all = await days(sb, ctx);
  const today = new Date().toISOString().slice(0, 10);
  const { data: roster, error } = await sb.rpc("testing_roster", { p_team: ctx.team.team_id });
  if (error) throw error;
  const { values, away } = await entries(sb, all.filter((d: any) => d.day <= today).map((d: any) => d.id));
  const out = all.map((d: any) => {
    const base = { id: d.id, day: d.day, name: d.name, tests: idsOn(ctx, d), approved: !!d.approved_at, done: d.day <= today };
    if (!base.done) return base;
    const v = values[d.id] || {}, aw = away[d.id] || {};
    const s = scoreDay(scoreTests(testsOn(ctx, d)), v, new Set(Object.keys(aw)));
    const squad: Record<string, any> = {};
    for (const [k, st] of Object.entries(s.squad)) if (st) squad[k] = { n: st.n, mean: st.mean, sd: st.sd };
    const players: Record<string, any> = {};
    for (const m of Object.keys(v)) if (!aw[m]) players[m] = { values: v[m], ...s.players[m], rank: s.rank[m] ?? null };
    return { ...base, squad, players, away: aw, ranked: s.ranked, shape: shape(testsOn(ctx, d), v, new Set(Object.keys(aw))) };
  });
  return {
    team: { team_id: ctx.team.team_id, team_name: ctx.team.team_name, female: !!ctx.team.team_female },
    demo: ctx.demo, players_see: ctx.setup.players_see, tests: ctx.tests,
    roster: (roster || []).map((m: any) => ({ member_id: m.member_id, name: fullName(m) })),
    days: out,
  };
}

async function dayOf(sb: any, ctx: Ctx, id: unknown) {
  const { data } = await sb.from("testing_days").select("id, day, tests, approved_at").eq("id", Number(id)).eq("team_id", ctx.team.team_id).maybeSingle();
  if (!data) throw new HttpError(404, "That test day isn't on this team");
  return data;
}
async function onRoster(sb: any, ctx: Ctx, member: unknown) {
  const { data } = await sb.rpc("testing_roster", { p_team: ctx.team.team_id });
  if (!(data || []).some((m: any) => m.member_id === Number(member))) throw new HttpError(404, "That player isn't on this team");
}

async function setValue(sb: any, ctx: Ctx, body: any) {
  needCoach(ctx);
  const day = await dayOf(sb, ctx, body.day);
  await onRoster(sb, ctx, body.member);
  const test = testsOn(ctx, day).find((t: any) => t.id === Number(body.test));
  if (!test) throw new HttpError(404, "That test isn't on this test day");
  const raw = tidy(body.value);
  const key = { day_id: day.id, member_id: Number(body.member), test_id: test.id };
  if (!raw) {
    const { error } = await sb.from("testing_results").delete().match(key);
    if (error) throw error;
    return { ok: true, value: null };
  }
  const value = readValue(raw, test.unit);
  if (value === null || value < 0 || value > 100000) {
    throw new HttpError(400, test.unit === "m:ss" ? "Type a time like 3:12" : "Type a number");
  }
  const { error } = await sb.from("testing_results").upsert({ ...key, value, entered_by: ctx.email, by_player: false, updated_at: new Date().toISOString() });
  if (error) throw error;
  return { ok: true, value };
}

// A player's own result (or a parent's for their child): only their own members who are on the
// team, only from the test day itself, and only until a coach approves the day.
async function setMine(sb: any, ctx: Ctx, body: any) {
  const member = Number(body.member);
  if (!ctx.members.includes(member)) throw new HttpError(403, "You can only enter your own results");
  const day = await dayOf(sb, ctx, body.day);
  const today = new Date().toISOString().slice(0, 10);
  if (day.day > today) throw new HttpError(400, "You can enter results from the test day itself");
  if (day.approved_at) throw new HttpError(409, "Your coach has approved this day, so ask them to change a result");
  await onRoster(sb, ctx, member);
  const test = testsOn(ctx, day).find((t: any) => t.id === Number(body.test));
  if (!test) throw new HttpError(404, "That test isn't on this test day");
  const raw = tidy(body.value);
  const key = { day_id: day.id, member_id: member, test_id: test.id };
  if (!raw) {
    const { error } = await sb.from("testing_results").delete().match(key);
    if (error) throw error;
    return { ok: true, value: null };
  }
  const value = readValue(raw, test.unit);
  if (value === null || value < 0 || value > 100000) {
    throw new HttpError(400, test.unit === "m:ss" ? "Type a time like 3:12" : "Type a number");
  }
  const { error } = await sb.from("testing_results").upsert({ ...key, value, entered_by: ctx.email, by_player: true, updated_at: new Date().toISOString() });
  if (error) throw error;
  // Typing a result means they turned up: clear an absent / injured mark.
  await sb.from("testing_absences").delete().match({ day_id: day.id, member_id: member });
  return { ok: true, value };
}

async function setAway(sb: any, ctx: Ctx, body: any) {
  needCoach(ctx);
  const day = await dayOf(sb, ctx, body.day);
  await onRoster(sb, ctx, body.member);
  const key = { day_id: day.id, member_id: Number(body.member) };
  if (!body.status) {
    const { error } = await sb.from("testing_absences").delete().match(key);
    if (error) throw error;
  } else {
    if (!["absent", "injured"].includes(body.status)) throw new HttpError(400, "Absent or injured only");
    const { error } = await sb.from("testing_absences").upsert({ ...key, status: body.status, entered_by: ctx.email, updated_at: new Date().toISOString() });
    if (error) throw error;
  }
  return { ok: true };
}

async function approve(sb: any, ctx: Ctx, body: any) {
  needCoach(ctx);
  const day = await dayOf(sb, ctx, body.day);
  const patch = body.on ? { approved_at: new Date().toISOString(), approved_by: ctx.email } : { approved_at: null, approved_by: null };
  const { error } = await sb.from("testing_days").update(patch).eq("id", day.id);
  if (error) throw error;
  return { ok: true, ...patch };
}
