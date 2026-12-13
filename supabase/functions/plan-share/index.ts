// Supabase Edge Function: session plan share links (Ken 2026-12-13).
//
// A link is https://coachsmart.app/s/<club>?k=<token>. The page fetches the plan
// live from here each time it opens, so a link can be turned off and then stops
// working for everyone. Nothing is downloaded: pictures come back as signed URLs
// that run out after an hour.
//
// POST JSON, Authorization: Bearer <user JWT> (optional for "view"):
//   {action:"create", plan_id, audience:"club"|"team"|"anyone", expires:"24h"|"7d"|"session", event_id?}
//   {action:"list",   plan_id}         my links for the plan that still work
//   {action:"revoke", share_id}        turn one of my links off
//   {action:"view",   k}               what the page shows
//
// Who can open a link (Ken picked all three, club coaches by default):
//   club    signed-in coaches/admins (role level 30+) of the club
//   team    signed-in active members of the team (coaches, players, parents)
//   anyone  no sign-in, until it runs out or is turned off
// The coach who made the link can always open it. Anyone else gets only the
// club's name and crest: no drill names, pictures or text.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const SUPA = "https://gyfporsbdftvtakdvukt.supabase.co";
const SITE = "https://coachsmart.app";
const crestOf = (clubId: number) => `${SUPA}/storage/v1/object/public/crests/club-${clubId}-e.png`;
const PHASES = ["pre_session", "warm_up", "cool_down", "post_session"];

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
function newToken(n = 12) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => ALPHA[x % ALPHA.length]).join("");
}

// Relative luminance; the page's accent is the first club colour dark enough
// to read on white (the play.html rule), else CoachSmart's dark.
function lum(h: string | null | undefined) {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || "");
  if (!m) return 1;
  const n = parseInt(m[1], 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const hex = (c: string | null | undefined) => (c ? (c.startsWith("#") ? c : "#" + c) : null);

async function userOf(db: SupabaseClient, req: Request): Promise<string | null> {
  const h = req.headers.get("authorization") || "";
  const jwt = h.replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return null;
  const { data } = await db.auth.getUser(jwt);
  return data?.user?.id ?? null;
}

// The user's active team links (through their active member profiles).
async function teamLinks(db: SupabaseClient, uid: string): Promise<any[]> {
  const { data: um } = await db.from("user_member_link").select("member_id").eq("user_id", uid).eq("status", "active");
  const ids = (um ?? []).map((r: any) => r.member_id).filter(Boolean);
  if (!ids.length) return [];
  const { data } = await db.from("member_team_link")
    .select("team_id, teams!member_team_link_team_id_fkey(club_id), member_team_role_link(roles(role_level))")
    .in("member_id", ids).eq("status", "active");
  return data ?? [];
}

// Clubs where the user is a coach/admin (role level 30+), as my_coach_clubs().
async function coachClubs(db: SupabaseClient, uid: string): Promise<Set<number>> {
  const out = new Set<number>();
  for (const l of await teamLinks(db, uid)) {
    const lvl = Math.max(0, ...(l.member_team_role_link ?? []).map((r: any) => Number(r.roles?.role_level) || 0));
    if (lvl >= 30 && l.teams?.club_id) out.add(Number(l.teams.club_id));
  }
  return out;
}

async function teamMember(db: SupabaseClient, uid: string, teamId: number): Promise<boolean> {
  return (await teamLinks(db, uid)).some((l) => Number(l.team_id) === teamId);
}

// "Brand as" choices (Ken 2026-12-13): the coach's clubs (role 30+) in the same sport as
// the plan's default club. Shown in the share sheet only when there are two or more.
async function brandChoices(db: SupabaseClient, uid: string, defaultClub: number | null) {
  const ids = [...await coachClubs(db, uid)];
  if (defaultClub && !ids.includes(Number(defaultClub))) ids.push(Number(defaultClub));
  if (!ids.length) return [];
  const { data } = await db.from("clubs").select("club_id, club_name, sport_id").in("club_id", ids);
  const rows = (data ?? []) as any[];
  const sportOf = (c: any) => Number(c?.sport_id) || 1;
  const def = rows.find((c) => Number(c.club_id) === Number(defaultClub));
  const sport = def ? sportOf(def) : null;
  return rows.filter((c) => sport == null || sportOf(c) === sport)
    .map((c) => ({ club_id: Number(c.club_id), club_name: String(c.club_name ?? "").trim(), crest: crestOf(Number(c.club_id)) }))
    .sort((a, b) => (a.club_id === Number(defaultClub) ? -1 : b.club_id === Number(defaultClub) ? 1 : a.club_name.localeCompare(b.club_name)));
}

// The plan's default club for a share: the session's club, else the uploaded plan's
// club (plan_json.brand_club_id, plan-import), else the coach's default club, else the plan's.
async function planDefaultClub(db: SupabaseClient, uid: string, p: any, ev: any): Promise<number | null> {
  const { data: me } = await db.from("users").select("default_club").eq("user_id", uid).maybeSingle();
  return ev?.club_id ?? (Number(p?.brand_club_id) || null) ?? me?.default_club ?? p?.club_id ?? null;
}

async function clubInfo(db: SupabaseClient, clubId: number | null) {
  if (!clubId) return { club_id: null, club_name: "", crest: null, accent: "#14181b", colours: [] as string[] };
  const { data: c } = await db.from("clubs")
    .select("club_id, club_name, crest, primary_colour, secondary_colour, third_colour")
    .eq("club_id", clubId).maybeSingle();
  const colours = [c?.primary_colour, c?.secondary_colour, c?.third_colour].map(hex).filter(Boolean) as string[];
  return {
    club_id: clubId,
    club_name: c?.club_name ?? "",
    crest: crestOf(clubId),
    crest_fallback: c?.crest ?? null,
    accent: colours.find((x) => lum(x) < 0.35) ?? "#14181b",
    colours,
  };
}

// Plan pictures are saved as long-lived signed links; hand out fresh ones that
// last an hour instead.
async function resign(db: SupabaseClient, url: unknown): Promise<string> {
  const u = String(url ?? "").trim();
  const m = /\/storage\/v1\/object\/(?:sign|public|authenticated)\/([^/]+)\/([^?]+)/.exec(u);
  if (!m || !u.startsWith(SUPA)) return u;
  const [, bucket, path] = m;
  if (u.includes("/object/public/")) return u;
  const { data } = await db.storage.from(bucket).createSignedUrl(decodeURIComponent(path), 3600);
  return data?.signedUrl ?? "";
}

const asList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean)
    : String(v ?? "").split(/\n/).map((x) => x.replace(/^[\s•\-–*]+/, "").trim()).filter(Boolean);

// Plans keep a copy of each game's picture from the day they were made. Games
// get reworked (new pictures, animations), so show the game's current picture
// and animation when the drill matches an active game: by game_id, else by name,
// preferring the link's club, then public games (Ken 2026-12-13).
type LiveGame = { game_id: number; game_name: string; club_id: number | null; game_image: string | null; game_video: string | null; game_images: any };
async function liveGames(db: SupabaseClient, pj: any, clubId: number | null): Promise<(p: any) => LiveGame | null> {
  const parts = [pj?.pre_session, pj?.warm_up, ...(Array.isArray(pj?.drills) ? pj.drills : []), pj?.cool_down, pj?.post_session].filter((x) => x && typeof x === "object");
  const names = [...new Set(parts.map((x: any) => String(x.game_name ?? "").trim()).filter(Boolean))];
  const ids = [...new Set(parts.map((x: any) => Number(x.game_id)).filter((n) => Number.isInteger(n) && n > 0))];
  const rows: LiveGame[] = [];
  if (names.length) {
    const { data } = await db.from("games").select("game_id, game_name, club_id, game_image, game_video, game_images").eq("is_active", true).in("game_name", names);
    rows.push(...((data ?? []) as LiveGame[]));
  }
  if (ids.length) {
    const { data } = await db.from("games").select("game_id, game_name, club_id, game_image, game_video, game_images").eq("is_active", true).in("game_id", ids);
    rows.push(...((data ?? []) as LiveGame[]));
  }
  const rank = (g: LiveGame) => (clubId != null && Number(g.club_id) === Number(clubId) ? 0 : g.club_id == null ? 1 : 2);
  return (p: any) => {
    const id = Number(p?.game_id);
    const byId = rows.find((g) => g.game_id === id);
    if (byId) return byId;
    const n = String(p?.game_name ?? "").trim();
    const m = rows.filter((g) => g.game_name === n).sort((a, b) => rank(a) - rank(b));
    return m[0] ?? null;
  };
}

async function block(db: SupabaseClient, p: any, kind: string, live?: LiveGame | null): Promise<Record<string, any> | null> {
  if (!p || typeof p !== "object") return null;
  if (live) p = { ...p, game_image: live.game_image || p.game_image, game_video: live.game_video || p.game_video };
  // A game with phase pictures (games.game_images [{url,label}]) shows each one with
  // its "PHASE N" pill, as the game card PDF and the v3 game page do.
  const phases: { url: string; label: string }[] = [];
  const gi = Array.isArray(live?.game_images) ? live!.game_images : [];
  if (gi.length >= 2) {
    for (const x of gi) {
      const url = await resign(db, x?.url);
      if (url) phases.push({ url, label: String(x?.label ?? "").trim() });
    }
  }
  const video = String(p.game_video ?? "").trim();
  const anim = /^https:\/\/coachsmart\.app\/drills\/play\.html\?/.test(video) ? video : "";
  return {
    kind,
    name: String(p.game_name ?? p.title ?? "").trim(),
    mins: Number(p.duration_mins) || null,
    setup: asList(p.setup),
    how: asList(p.description),
    points: asList(p.coaching_points),
    variations: asList(p.variation),
    image: await resign(db, p.game_image),
    phases: phases.length >= 2 ? phases : [],
    animation: anim,
    video: anim ? "" : (/^https?:\/\//.test(video) ? video : ""),
  };
}

// The plan row the link points at. Event plans can be replaced by a new row
// (generate on an event), so follow the event to its current plan.
async function currentPlan(db: SupabaseClient, share: any) {
  const { data: p } = await db.from("session_plans")
    .select("plan_id, plan_json, session_title, event_id, is_active, created_by")
    .eq("plan_id", share.plan_id).maybeSingle();
  if (p?.is_active) return p;
  const ev = share.event_id ?? p?.event_id;
  if (!ev) return null;
  const { data: cur } = await db.from("session_plans")
    .select("plan_id, plan_json, session_title, event_id, is_active, created_by")
    .eq("event_id", ev).eq("is_active", true).order("plan_id", { ascending: false }).limit(1).maybeSingle();
  return cur ?? null;
}

async function eventInfo(db: SupabaseClient, eventId: number | null) {
  if (!eventId) return null;
  const { data: e } = await db.from("events")
    .select("event_id, event_title, event_date_time, location_name, team_id, teams!events_team_id_fkey(team_name, club_id)")
    .eq("event_id", eventId).maybeSingle();
  if (!e) return null;
  return {
    event_id: e.event_id, title: e.event_title ?? "", date_time: e.event_date_time,
    location: e.location_name ?? "", team_id: e.team_id, team_name: (e as any).teams?.team_name ?? "",
    club_id: (e as any).teams?.club_id ?? null,
  };
}

// A match line-up (plan_json.lineup, from plan-import) names players. Shared links show it
// only for adult teams (teams.team_juvenile = false, the live score names rule); under-18
// or unset teams never get the names (Ken 2026-12-13). The coach's own PDF keeps it.
async function lineupFor(db: SupabaseClient, pj: any, teamId: number | null) {
  const lu = pj?.lineup;
  if (!lu || !Array.isArray(lu.teams) || !lu.teams.length) return { lineup: null, hidden: false };
  const tid = Number(lu.team_id) || teamId || null;
  let adult = false;
  if (tid) {
    const { data: t } = await db.from("teams").select("team_juvenile").eq("team_id", tid).maybeSingle();
    adult = t?.team_juvenile === false;
  }
  if (!adult) return { lineup: null, hidden: true };
  const str = (v: any) => String(v ?? "").trim();
  return {
    hidden: false,
    lineup: {
      title: str(lu.title) || "Match",
      pairs: lu.pairs !== false,
      teams: lu.teams.slice(0, 2).map((t: any) => ({
        name: str(t.name), colour: /^#?[0-9a-f]{6}$/i.test(str(t.colour)) ? "#" + str(t.colour).replace("#", "") : "",
        aim: str(t.aim), gk: str(t.gk), players: (Array.isArray(t.players) ? t.players : []).map(str).filter(Boolean),
      })),
      notes: asList(lu.notes),
    },
  };
}

const linkOf = (s: any) => `${SITE}/s/${s.club_id ?? 0}/?k=${s.token}`;
const shareOut = (s: any) => ({
  share_id: s.share_id, url: linkOf(s), audience: s.audience, club_id: s.club_id, expires_at: s.expires_at,
  opens: s.opens, created_at: s.created_at, last_opened_at: s.last_opened_at,
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    // GET ?clubs=1: club names for the link-preview pages the website build writes
    // (coachsmart.app/s/<club> shows "A <club> session plan" and the crest).
    if (req.method === "GET") {
      if (!new URL(req.url).searchParams.get("clubs")) return json({ error: "Bad request" }, 400);
      const { data } = await db.from("clubs").select("club_id, club_name");
      return json((data ?? []).map((c: any) => ({ id: c.club_id, name: String(c.club_name ?? "").trim(), crest: crestOf(c.club_id) })));
    }
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    const uid = await userOf(db, req);
    const now = new Date();

    if (action === "view") {
      const k = String(body.k ?? "").trim();
      if (!/^[A-Za-z0-9]{6,32}$/.test(k)) return json({ state: "missing" });
      const { data: s } = await db.from("session_plan_shares").select("*").eq("token", k).maybeSingle();
      if (!s) return json({ state: "missing" });
      const club = await clubInfo(db, s.club_id);
      if (s.revoked_at) return json({ state: "off", club });
      if (s.expires_at && new Date(s.expires_at) < now) return json({ state: "expired", club });

      const mine = uid != null && uid === s.created_by;
      let allowed = s.audience === "anyone" || mine;
      if (!allowed && uid) {
        const coach = s.club_id ? (await coachClubs(db, uid)).has(Number(s.club_id)) : false;
        allowed = coach || (s.audience === "team" && s.team_id ? await teamMember(db, uid, Number(s.team_id)) : false);
      }
      if (!allowed) {
        return json({ state: uid ? "not_allowed" : "sign_in", audience: s.audience, club, team_name: s.audience === "team" ? (await eventInfo(db, s.event_id))?.team_name ?? "" : "" });
      }

      const p = await currentPlan(db, s);
      if (!p) return json({ state: "off", club });
      const pj: any = p.plan_json ?? {};
      // The link's club (default or the coach's "Brand as" pick) brands the page.
      const brand = club;
      const ev = await eventInfo(db, p.event_id ?? s.event_id);
      const { data: by } = await db.from("users").select("first_name, last_name").eq("user_id", s.created_by).maybeSingle();
      const blocks: any[] = [];
      const match = await liveGames(db, pj, s.club_id ?? null);
      for (const k2 of ["pre_session", "warm_up"]) { const b = await block(db, pj[k2], k2, match(pj[k2])); if (b) blocks.push(b); }
      let n = 0;
      for (const d of (Array.isArray(pj.drills) ? pj.drills : [])) { const b = await block(db, d, "drill", match(d)); if (b) { b.n = ++n; blocks.push(b); } }
      for (const k2 of ["cool_down", "post_session"]) { const b = await block(db, pj[k2], k2, match(pj[k2])); if (b) blocks.push(b); }
      const total = blocks.reduce((t, b) => t + (b.mins || 0), 0) || Number(pj.total_duration_mins) || null;

      if (!mine) {
        await db.from("session_plan_shares").update({ opens: (s.opens ?? 0) + 1, last_opened_at: now.toISOString() }).eq("share_id", s.share_id);
      }
      return json({
        state: "ok", audience: s.audience, expires_at: s.expires_at, mine,
        club: brand,
        shared_by: [by?.first_name, by?.last_name].filter(Boolean).join(" ").trim(),
        title: String(pj.session_title || p.session_title || "Session plan").trim(),
        objective: String(pj.session_objective ?? "").trim(),
        station_setup: asList(pj.station_setup),
        total_mins: total,
        players: Number(pj.player_count) || null,
        coaches: Number(pj.coach_count) || null,
        weather: String(pj.weather?.summary ?? "").trim(),
        stations: String(pj.station_setup ?? "").trim() !== "",
        event: ev ? { title: ev.title, date_time: ev.date_time, location: ev.location, team_name: ev.team_name } : null,
        session_image: await resign(db, pj.session_image),
        blocks,
        lineup: (await lineupFor(db, pj, ev?.team_id ?? null)).lineup,
      });
    }

    if (!uid) return json({ error: "Sign in first" }, 401);

    if (action === "create") {
      const planId = Number(body.plan_id);
      const audience = String(body.audience ?? "club");
      if (!Number.isInteger(planId) || !["club", "team", "anyone"].includes(audience)) return json({ error: "Bad request" }, 400);
      const { data: p } = await db.from("session_plans").select("plan_id, event_id, club_id, created_by, is_active, brand_club_id:plan_json->brand_club_id").eq("plan_id", planId).maybeSingle();
      if (!p) return json({ error: "Plan not found" }, 404);
      if (p.created_by !== uid) {
        const mineClubs = await coachClubs(db, uid);
        if (!p.club_id || !mineClubs.has(Number(p.club_id))) return json({ error: "Not your plan" }, 403);
      }
      const eventId = Number(body.event_id) || p.event_id || null;
      const ev = await eventInfo(db, eventId);
      // The club whose coaches can open it, and whose crest and colours brand it: the
      // coach's "Brand as" pick (one of their clubs in the same sport), else the default.
      const defClub = await planDefaultClub(db, uid, p, ev);
      let clubId = defClub;
      const pick = Number(body.club_id) || 0;
      if (pick && pick !== defClub) {
        const ok = (await brandChoices(db, uid, defClub)).some((c) => c.club_id === pick);
        if (!ok) return json({ error: "not_your_club" }, 403);
        clubId = pick;
      }
      if (audience === "club" && !clubId) return json({ error: "no_club" }, 400);
      if (audience === "team" && !ev?.team_id) return json({ error: "no_team" }, 400);

      let expires: string | null = null;
      if (audience === "anyone") {
        const e = String(body.expires ?? "7d");
        if (e === "24h") expires = new Date(now.getTime() + 864e5).toISOString();
        else if (e === "session" && ev?.date_time) {
          // event_date_time holds Irish clock time labelled UTC; four hours after
          // the start covers the session in summer and winter time.
          expires = new Date(new Date(ev.date_time).getTime() + 4 * 3600e3).toISOString();
          if (new Date(expires) < now) return json({ error: "session_over" }, 400);
        } else expires = new Date(now.getTime() + 7 * 864e5).toISOString();
      }

      // One club link and one team link per plan: share the same one again.
      if (audience !== "anyone") {
        const { data: old } = await db.from("session_plan_shares").select("*")
          .eq("plan_id", planId).eq("created_by", uid).eq("audience", audience).is("revoked_at", null)
          .order("share_id", { ascending: false }).limit(1).maybeSingle();
        if (old && old.club_id === clubId && (audience !== "team" || old.team_id === ev?.team_id)) return json({ share: shareOut(old), club_name: (await clubInfo(db, clubId)).club_name });
      }
      const row = {
        token: newToken(), plan_id: planId, event_id: ev?.event_id ?? null, created_by: uid, audience,
        club_id: clubId, team_id: audience === "team" ? ev!.team_id : (ev?.team_id ?? null), expires_at: expires,
      };
      const { data: s, error } = await db.from("session_plan_shares").insert(row).select("*").single();
      if (error) throw error;
      return json({ share: shareOut(s), club_name: (await clubInfo(db, clubId)).club_name });
    }

    // "Brand as" choices for the PDF (plan may be unsaved): {action:"brands", plan_id?, event_id?}
    if (action === "brands") {
      const planId = Number(body.plan_id) || 0;
      const { data: p } = planId ? await db.from("session_plans").select("plan_id, event_id, club_id, brand_club_id:plan_json->brand_club_id").eq("plan_id", planId).maybeSingle() : { data: null };
      const ev = await eventInfo(db, Number(body.event_id) || p?.event_id || null);
      const defClub = await planDefaultClub(db, uid, p ?? { brand_club_id: body.brand_club_id }, ev);
      const clubs = await brandChoices(db, uid, defClub);
      return json({ club_id: defClub, clubs: clubs.length > 1 ? clubs : [] });
    }

    if (action === "list") {
      const planId = Number(body.plan_id);
      const { data: luRow } = await db.from("session_plans").select("lineup:plan_json->lineup, event_id").eq("plan_id", planId).maybeSingle();
      const luEv = await eventInfo(db, Number(body.event_id) || luRow?.event_id || null);
      const lineupHidden = luRow ? (await lineupFor(db, { lineup: (luRow as any).lineup }, luEv?.team_id ?? null)).hidden : false;
      const { data } = await db.from("session_plan_shares").select("*")
        .eq("plan_id", planId).eq("created_by", uid).is("revoked_at", null)
        .order("share_id", { ascending: false });
      const live = (data ?? []).filter((s: any) => !s.expires_at || new Date(s.expires_at) > now);
      const { data: p } = await db.from("session_plans").select("plan_id, event_id, club_id, brand_club_id:plan_json->brand_club_id").eq("plan_id", planId).maybeSingle();
      const ev = await eventInfo(db, Number(body.event_id) || p?.event_id || null);
      const defClub = p ? await planDefaultClub(db, uid, p, ev) : null;
      const clubs = await brandChoices(db, uid, defClub);
      const ids = [...new Set(live.map((x: any) => x.club_id).filter(Boolean))];
      const { data: names } = ids.length ? await db.from("clubs").select("club_id, club_name").in("club_id", ids) : { data: [] as any[] };
      const nameOf = (id: any) => String((names ?? []).find((c: any) => Number(c.club_id) === Number(id))?.club_name ?? "").trim();
      return json({ shares: live.map((x: any) => ({ ...shareOut(x), club_name: nameOf(x.club_id) })), club_id: defClub, clubs: clubs.length > 1 ? clubs : [], lineup_hidden: lineupHidden });
    }

    if (action === "revoke") {
      const id = Number(body.share_id);
      const { data, error } = await db.from("session_plan_shares").update({ revoked_at: now.toISOString() })
        .eq("share_id", id).eq("created_by", uid).is("revoked_at", null).select("share_id");
      if (error) throw error;
      return json({ ok: (data ?? []).length > 0 });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("plan-share", e);
    return json({ error: "Something went wrong" }, 500);
  }
});
