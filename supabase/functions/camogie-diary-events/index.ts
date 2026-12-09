// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: the Dublin Minor Camogie team's CoachSmart events, live,
// for the minor camogie diary (website/dublin-gaa/minor-camogie/) and its dashboard.
//
// The diary shows two sources together (Ken, 2026-12-09): these events (team
// training, S&C and games, as the management keep them in CoachSmart) and the
// coaches' Google Sheet (published by camogie-diary-publish) for everything else.
//
//   POST /functions/v1/camogie-diary-events   with the signed-in user's JWT
//   body: { from?: "2026-12-01", to?: "2027-06-30" }
//
// Team members and diary admins only (camogie_diary_allowed). Returns only what a diary needs (like team-diary):
// date, time, type, code, title, opposition, meet time, venue, cancelled. Event details
// are never returned (they can hold players' names). Times are wall-clock
// (events.event_date_time_2).
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";

const TEAM_CODE = "TMU6R2A"; // Dublin Minor Camogie (team 112, Dublin GAA)

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const isDay = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
// "TBC" carries no information for a player.
const known = (s: unknown) => { const t = tidy(s); return t && !/^tbc\.?$/i.test(t) ? t : null; };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(jwt).catch(() => ({ data: { user: null } } as any));
    if (!user) return json({ error: "Please sign in" }, 401);
    // Only the team and diary admins (Ken, 2026-12-09).
    const { data: allowed, error: accessErr } = await sb.rpc("camogie_diary_allowed", { p_uid: user.id });
    if (accessErr) throw accessErr;
    if (!allowed) return json({ error: "This diary is for the Dublin Minor Camogie team only" }, 403);

    const body = await req.json().catch(() => ({}));
    const from = isDay(body.from) ? body.from : "2026-01-01";
    const to = isDay(body.to) ? body.to : "2027-12-31";
    if (to < from || Date.parse(to) - Date.parse(from) > 800 * 864e5) return json({ error: "Bad date range" }, 400);

    const { data: team } = await sb.from("teams").select("team_id, team_name").eq("team_unique_code", TEAM_CODE).maybeSingle();
    if (!team) return json({ error: "Team not found" }, 404);

    const [{ data: events, error }, { data: codes }, { data: types }] = await Promise.all([
      sb.from("events")
        .select("event_id, event_title, event_date_time_2, meet_time, opposition, location_name, status, event_type_id, event_code_id")
        .eq("team_id", team.team_id)
        .gte("event_date_time_2", `${from}T00:00:00`)
        .lte("event_date_time_2", `${to}T23:59:59`)
        .order("event_date_time_2"),
      sb.from("event_codes").select("code_id, event_code"),
      sb.from("event_types").select("event_type_id, event_type"),
    ]);
    if (error) throw error;
    const codeName = new Map((codes || []).map((c: any) => [c.code_id, c.event_code]));
    const typeName = new Map((types || []).map((t: any) => [t.event_type_id, t.event_type]));

    const out = (events || [])
      .filter((e: any) => e.status !== "deleted")
      .map((e: any) => {
        const dt = String(e.event_date_time_2 || "");
        return {
          id: e.event_id,
          date: dt.slice(0, 10),
          start: dt.slice(11, 16),
          type: typeName.get(e.event_type_id) || null,
          code: codeName.get(e.event_code_id) || null,
          title: tidy(e.event_title),
          opposition: known(e.opposition),
          meet: known(e.meet_time),
          location: known(e.location_name),
          cancelled: e.status === "cancelled",
        };
      });
    return json({ team: team.team_name, events: out });
  } catch (e) {
    console.error(e);
    return json({ error: "Something went wrong" }, 500);
  }
});
