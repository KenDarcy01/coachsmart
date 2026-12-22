// deno-lint-ignore-file no-explicit-any
// Club diary coach dashboard (clontarf-gaa/diary/dashboard/): what each team's players log.
//
// Who: diary admins (diary_admins). A row with team_id = a team covers that team;
// team_id NULL covers every team with the diary on (Ken). Players can still only
// see their own rows (RLS); this function is the one way to read a team's, and it
// checks the caller first.
//
// POST JSON with the caller's JWT:
//   { action: "load", team? }                 my teams, and for one team: players, ticks, plan, player days, admins
//   { action: "admin_add", team, email, all? } add an admin for the team (all = every team; all-team admins only)
//   { action: "admin_remove", team, id }       remove an admin row (not yourself)
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";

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

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(jwt).catch(() => ({ data: { user: null } } as any));
    if (!user || !user.email) throw new HttpError(401, "Please sign in");
    const me = user.email.toLowerCase();

    // Which teams this admin covers.
    const { data: mine, error: mineErr } = await sb.from("diary_admins").select("team_id").eq("email", me);
    if (mineErr) throw mineErr;
    const allTeams = (mine || []).some((a: any) => a.team_id === null);
    if (!mine || !mine.length) throw new HttpError(403, "The diary dashboard is for diary admins only. Ask an admin to add your email.");
    let q = sb.from("teams").select("team_id, team_name, club_id, team_juvenile").eq("diary", true).order("team_name");
    if (!allTeams) q = q.in("team_id", (mine || []).map((a: any) => a.team_id));
    const { data: teams, error: teamsErr } = await q;
    if (teamsErr) throw teamsErr;
    if (!teams || !teams.length) throw new HttpError(403, "The diary dashboard is for diary admins only. Ask an admin to add your email.");

    const body = await req.json().catch(() => ({}));
    const action = body.action || "load";
    const team = teams.find((t: any) => String(t.team_id) === String(body.team)) || teams[0];
    if (body.team && String(team.team_id) !== String(body.team)) throw new HttpError(403, "You are not an admin for that team");

    if (action === "admin_add") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!EMAIL.test(email)) throw new HttpError(400, "That does not look like an email address");
      if (body.all && !allTeams) throw new HttpError(403, "Only admins for every team can add one");
      const team_id = body.all ? null : team.team_id;
      let dup = sb.from("diary_admins").select("id").eq("email", email);
      dup = team_id === null ? dup.is("team_id", null) : dup.eq("team_id", team_id);
      const { data: exists } = await dup.maybeSingle();
      if (!exists) {
        const { error } = await sb.from("diary_admins").insert({ email, team_id, added_by: me });
        if (error) throw error;
      }
      return json({ admins: await admins(sb, team.team_id) });
    }
    if (action === "admin_remove") {
      const { data: row } = await sb.from("diary_admins").select("id, email, team_id").eq("id", body.id).maybeSingle();
      if (!row || (row.team_id !== null && row.team_id !== team.team_id)) throw new HttpError(404, "Not found");
      if (row.email === me) throw new HttpError(400, "You cannot remove yourself. Ask another admin.");
      if (row.team_id === null && !allTeams) throw new HttpError(403, "Only admins for every team can remove one");
      const { error } = await sb.from("diary_admins").delete().eq("id", row.id);
      if (error) throw error;
      return json({ admins: await admins(sb, team.team_id) });
    }
    if (action !== "load") throw new HttpError(400, "Unknown action");

    // Juvenile teams: information only. No ticks or player details are shown (none are stored).
    const juvenile = team.team_juvenile === true;
    const [players, ticks, plan, days, list] = await Promise.all([
      juvenile ? Promise.resolve({ data: [], error: null }) : sb.rpc("diary_dashboard_players", { p_team: team.team_id }),
      juvenile ? Promise.resolve([]) : all(sb, "diary_ticks", "user_id, day, ticks, updated_at", ["user_id", "day"], team.team_id),
      sb.from("diary_plan").select("plan, published_at, published_by").eq("team_id", team.team_id).order("id", { ascending: false }).limit(1).maybeSingle(),
      all(sb, "diary_player_days", "email, day, slots, extras", ["email", "day"], team.team_id),
      admins(sb, team.team_id),
    ]);
    if (players.error) throw players.error;
    if (plan.error) throw plan.error;
    // Which group each player is in, for blocks the plan has groups for.
    const gBlocks = ((plan.data?.plan?.blocks || []) as any[]).filter((b) => b.groups && b.id).map((b) => b.id);
    const groupRows = gBlocks.length && !juvenile
      ? (await sb.from("diary_group_members").select("block_id, user_id, from_day, group_id").in("block_id", gBlocks).order("from_day").limit(20000)).data || [] : [];
    return json({
      me,
      all_teams: allTeams,
      teams: teams.map((t: any) => ({ team_id: t.team_id, team_name: t.team_name })),
      team: { team_id: team.team_id, team_name: team.team_name, juvenile },
      admins: list,
      players: players.data || [],
      ticks,
      plan: plan.data || null,
      player_days: days,
      group_members: groupRows,
    });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Something went wrong" }, 500);
  }
});

// The team's admins, then the admins for every team.
async function admins(sb: any, team: number) {
  const { data, error } = await sb.from("diary_admins").select("id, email, team_id, added_by, added_at")
    .or(`team_id.eq.${team},team_id.is.null`).order("email");
  if (error) throw error;
  return (data || []).map((a: any) => ({ ...a, all: a.team_id === null }));
}

/** Every row of a team's table, 1000 at a time. */
async function all(sb: any, table: string, cols: string, order: string[], team: number) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = sb.from(table).select(cols).eq("team_id", team);
    for (const c of order) q = q.order(c);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}
