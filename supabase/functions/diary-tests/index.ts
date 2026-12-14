// deno-lint-ignore-file no-explicit-any
// Club diary fitness testing (clontarf-gaa/diary/). Design: https://claude.ai/artifact/JzUj8hQQjJvxTFVXhLjdmc
//
// Two kinds of caller:
//   1. The testing sheet's Apps Script (tools/testing-sheet/Code.gs), with header
//      x-diary-secret = DIARY_SHEET_SECRET:   { by, team?, dryRun?, tabs }  → publish
//   2. The diary pages, with the signed-in user's JWT:
//      { action: "me", team }                              a player's tests, days and approved results
//      { action: "coach", team, day? }                     the coach's test day: squad, entries, scores
//      { action: "set", team, day, member, test, value }   one result (blank value deletes it)
//      { action: "away", team, day, member, status }       absent / injured / null
//      { action: "approve", team, day, on }                publish the day's results to players, or take them back
//
// Only teams that are Live on the testing sheet answer; any other team gets the
// same "not found" as a team that doesn't exist. Juvenile teams never go Live.
// Coaches = Coach, Admin or SuperUser on the team in CoachSmart, or a diary admin for it.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { build, readValue, sameSecret, tidy } from "./parse.ts";
import { scoreDay, type ScoreTest, type Values } from "./score.ts";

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
    if (req.headers.has("x-diary-secret")) return await publish(req, sb);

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
  const [{ data: team }, { data: setup }, { data: who, error: whoErr }] = await Promise.all([
    sb.from("teams").select("team_id, team_name, club_id, team_juvenile, team_female, diary").eq("team_id", teamId).maybeSingle(),
    sb.from("testing_teams").select("live, players_see").eq("team_id", teamId).maybeSingle(),
    sb.rpc("testing_whoami", { p_user: user.id, p_email: user.email, p_team: teamId }),
  ]);
  if (whoErr) throw whoErr;
  const members: number[] = (who && who.members) || [];
  const isCoach = !!(who && who.coach);
  // Not a testing team, or not on it: the same answer as no such team.
  if (!team || !team.diary || team.team_juvenile || !setup || !setup.live || (!members.length && !isCoach)) {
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
  return { user, email: String(user.email).toLowerCase(), team, setup, members, isCoach, tests };
}
type Ctx = Awaited<ReturnType<typeof context>>;

const scoreTests = (ctx: Ctx): ScoreTest[] => ctx.tests.map((t: any) => ({
  id: t.id, better: t.better, scored: t.scored,
  ic_avg: t.ic_avg === null ? null : Number(t.ic_avg), ic_sd: t.ic_sd === null ? null : Number(t.ic_sd),
}));

async function days(sb: any, ctx: Ctx) {
  const { data, error } = await sb.from("testing_days").select("id, day, name, approved_at, approved_by").eq("team_id", ctx.team.team_id).order("day");
  if (error) throw error;
  return data || [];
}

/** Values and absences for some days, keyed by day id. */
async function entries(sb: any, dayIds: number[]) {
  const values: Record<number, Values> = {}, away: Record<number, Record<string, string>> = {};
  if (!dayIds.length) return { values, away };
  const [r, a] = await Promise.all([
    sb.from("testing_results").select("day_id, member_id, test_id, value").in("day_id", dayIds).limit(20000),
    sb.from("testing_absences").select("day_id, member_id, status").in("day_id", dayIds),
  ]);
  if (r.error) throw r.error;
  if (a.error) throw a.error;
  for (const x of r.data || []) ((values[x.day_id] ||= {})[x.member_id] ||= {})[x.test_id] = Number(x.value);
  for (const x of a.data || []) (away[x.day_id] ||= {})[x.member_id] = x.status;
  return { values, away };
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
    const s = scoreDay(scoreTests(ctx), v, aw);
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
    return { day_id: d.id, day: d.day, name: d.name, squad, ranked: ctx.setup.players_see !== "own" ? s.ranked : null, mine, board };
  });

  return {
    team: { team_id: ctx.team.team_id, team_name: ctx.team.team_name },
    coach: ctx.isCoach, players_see: ctx.setup.players_see,
    tests: ctx.tests,
    days: all.map((d: any) => ({ id: d.id, day: d.day, name: d.name, approved: !!d.approved_at })),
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
  const { values, away } = await entries(sb, [day.id, ...(prev ? [prev.id] : [])]);
  const v = values[day.id] || {}, aw = away[day.id] || {};
  const s = scoreDay(scoreTests(ctx), v, new Set(Object.keys(aw)));
  const squad: Record<string, any> = {};
  for (const [k, st] of Object.entries(s.squad)) if (st) squad[k] = { n: st.n, mean: st.mean, sd: st.sd };
  return {
    team: { team_id: ctx.team.team_id, team_name: ctx.team.team_name, female: !!ctx.team.team_female },
    me: ctx.email,
    tests: ctx.tests,
    days: all.map((d: any) => ({ id: d.id, day: d.day, name: d.name, approved_at: d.approved_at, approved_by: d.approved_by })),
    day: { id: day.id, day: day.day, name: day.name, approved_at: day.approved_at, approved_by: day.approved_by },
    prev: prev ? { id: prev.id, day: prev.day, name: prev.name, values: values[prev.id] || {} } : null,
    roster: (roster || []).map((m: any) => ({ member_id: m.member_id, name: fullName(m) })),
    values: v, away: aw,
    scores: s.players, rank: s.rank, squad,
  };
}

async function dayOf(sb: any, ctx: Ctx, id: unknown) {
  const { data } = await sb.from("testing_days").select("id, day, approved_at").eq("id", Number(id)).eq("team_id", ctx.team.team_id).maybeSingle();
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
  const test = ctx.tests.find((t: any) => t.id === Number(body.test));
  if (!test) throw new HttpError(404, "That test isn't on this team");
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
  const { error } = await sb.from("testing_results").upsert({ ...key, value, entered_by: ctx.email, updated_at: new Date().toISOString() });
  if (error) throw error;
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

// ---------------------------------------------------------------- the testing sheet
async function publish(req: Request, sb: any) {
  if (!sameSecret(req.headers.get("x-diary-secret") ?? "", Deno.env.get("DIARY_SHEET_SECRET") ?? "")) {
    return json({ ok: false, errors: ["This sheet is not allowed to publish. Check the DIARY_SECRET script property."] }, 403);
  }
  let body: { by?: string; team?: string; dryRun?: boolean; tabs?: Record<string, unknown[][]> };
  try { body = await req.json(); } catch { return json({ ok: false, errors: ["Not JSON"] }, 400); }
  const { errors, warnings, tests, teams } = build(body.tabs ?? {}, tidy(body.team) || undefined);
  if (errors.length) return json({ ok: false, errors, warnings }, 422);

  const { data: diaryTeams, error: tErr } = await sb.from("teams").select("team_id, team_name, team_unique_code, club_id, team_juvenile").eq("diary", true);
  if (tErr) return json({ ok: false, errors: ["Could not read teams: " + tErr.message] }, 500);
  const out: any[] = [], clubs = new Set<number>();
  for (const t of teams) {
    const hits = (diaryTeams || []).filter((x: any) => tidy(x.team_unique_code).toUpperCase() === t.code);
    if (hits.length !== 1) { errors.push(`${t.tab}: team code ${t.code} isn't a CoachSmart team with the diary switched on`); continue; }
    if (hits[0].team_juvenile && t.live) { errors.push(`${t.tab}: ${hits[0].team_name} is a juvenile team. Testing isn't available for juvenile teams yet, so set Status to Off.`); continue; }
    clubs.add(hits[0].club_id);
    out.push({ team_id: hits[0].team_id, live: t.live, players_see: t.players_see, tests: t.tests, days: t.days });
  }
  if (clubs.size > 1) errors.push("These teams are in different clubs. One sheet is for one club.");
  if (!out.length && !errors.length) errors.push("No team tabs to publish");
  if (errors.length) return json({ ok: false, errors, warnings }, 422);

  const summary = `${tests.length} test(s); ` + teams.map((t) => `${t.tab}: ${t.live ? "Live" : "Off"}, ${t.tests.length} test(s), ${t.days.length} test day(s)`).join("; ");
  if (body.dryRun) return json({ ok: true, dryRun: true, summary, warnings });
  const { data, error } = await sb.rpc("testing_publish", { p_club: [...clubs][0], p_tests: tests, p_teams: out, p_by: tidy(body.by) || null });
  if (error) {
    console.error("testing_publish failed", error);
    return json({ ok: false, errors: ["Saving failed: " + error.message] }, 500);
  }
  if (data && data.days_kept_with_results) warnings.push(`${data.days_kept_with_results} test day(s) no longer on the sheet were kept because results were entered for them.`);
  return json({ ok: true, summary, warnings });
}
