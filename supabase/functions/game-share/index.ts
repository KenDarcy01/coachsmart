// Supabase Edge Function: what a shared game link may show (Ken 2026-12-11).
//
//   GET /functions/v1/game-share?id=647   one game, for coachsmart.app/g/<id>
//   GET /functions/v1/game-share?list=1   link-preview data for every active game
//                                         (the website build writes the
//                                          WhatsApp preview tags from it)
//
// Public (no JWT). A public game (club_id null) returns its drill content.
// A club's game returns only the club's name and crest: club drills open in
// the app, and only for that club's coaches and admins, so nothing of the
// drill (name, picture, text) ever leaves through a shared link.
//
// Share links for club and private games (Ken 2027-01-01, like session plan links):
// the Game card on the game page offers a PDF or a link. A link is
// https://coachsmart.app/g/<id>/?k=<token>, read live from here, so it can be
// turned off. POST JSON, Authorization: Bearer <user JWT> (optional for "view"):
//   {action:"create", game_id, audience:"club"|"anyone", expires:"24h"|"7d", club_id?}
//   {action:"list",   game_id}         my links for the game that still work
//   {action:"revoke", share_id}        turn one of my links off
//   {action:"view",   k}               what the page shows
//   club    signed-in coaches/admins (role level 30+) of the link's club
//   anyone  no sign-in, until it runs out or is turned off
// The coach who made the link can always open it. Anyone else gets only the
// club's name and crest.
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
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": status === 200 ? "public, max-age=300" : "no-store" },
  });

const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const crest = (clubId: number) =>
  `https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/crests/club-${clubId}-e.png`;
const firstLine = (s: unknown) =>
  tidy(String(s ?? "").split(/\n/).map((l) => l.replace(/^[\s•\-–*\d.)]+/, "").trim()).find((l) => l) ?? "");

const SUPA = "https://gyfporsbdftvtakdvukt.supabase.co";
const GAME_ADMINS = ["ken.darcy@gmail.com"];
const noStore = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
function newToken(n = 12) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => ALPHA[x % ALPHA.length]).join("");
}

async function userOf(db: SupabaseClient, req: Request): Promise<{ id: string; email: string } | null> {
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return null;
  const { data } = await db.auth.getUser(jwt);
  return data?.user ? { id: data.user.id, email: (data.user.email || "").toLowerCase() } : null;
}

// Clubs where the user is a coach/admin (role level 30+), as my_coach_clubs().
async function coachClubs(db: SupabaseClient, uid: string): Promise<Set<number>> {
  const out = new Set<number>();
  const { data: um } = await db.from("user_member_link").select("member_id").eq("user_id", uid).eq("status", "active");
  const ids = (um ?? []).map((r: any) => r.member_id).filter(Boolean);
  if (!ids.length) return out;
  const { data } = await db.from("member_team_link")
    .select("team_id, teams!member_team_link_team_id_fkey(club_id), member_team_role_link(roles(role_level))")
    .in("member_id", ids).eq("status", "active");
  for (const l of (data ?? []) as any[]) {
    const lvl = Math.max(0, ...(l.member_team_role_link ?? []).map((r: any) => Number(r.roles?.role_level) || 0));
    if (lvl >= 30 && l.teams?.club_id) out.add(Number(l.teams.club_id));
  }
  return out;
}

const hex = (c: string | null | undefined) => (c ? (c.startsWith("#") ? c : "#" + c) : null);
async function clubInfo(db: SupabaseClient, clubId: number | null) {
  if (!clubId) return null;
  const { data: c } = await db.from("clubs")
    .select("club_id, club_name, crest, primary_colour, secondary_colour, third_colour").eq("club_id", clubId).maybeSingle();
  return {
    club_id: clubId, club_name: tidy(c?.club_name), crest: crest(clubId), crest_fallback: c?.crest ?? null,
    colours: [c?.primary_colour, c?.secondary_colour, c?.third_colour].map(hex).filter(Boolean),
  };
}

// Stored pictures may be signed links; hand out fresh ones that last an hour.
async function resign(db: SupabaseClient, url: unknown): Promise<string> {
  const u = tidy(url);
  const m = /\/storage\/v1\/object\/(?:sign|public|authenticated)\/([^/]+)\/([^?]+)/.exec(u);
  if (!m || !u.startsWith(SUPA) || u.includes("/object/public/")) return u;
  const { data } = await db.storage.from(m[1]).createSignedUrl(decodeURIComponent(m[2]), 3600);
  return data?.signedUrl ?? "";
}

const GAME_COLS = "game_id, game_name, game_setup, game_how_to_play, game_variations, game_teaching_points, game_image, game_images, game_video, game_code, game_type, game_skill, club_id, is_active, created_by, private_to";

// The game as the page shows it, with the link club's own pictures when the game
// is shared with that club (game_clubs).
async function gameOut(db: SupabaseClient, g: any, clubId: number | null) {
  let image = g.game_image, images = Array.isArray(g.game_images) ? g.game_images : [];
  if (clubId && Number(clubId) !== Number(g.club_id)) {
    const { data: sh } = await db.from("game_clubs").select("game_image, game_images").eq("game_id", g.game_id).eq("club_id", clubId).maybeSingle();
    if (sh?.game_image) image = sh.game_image;
    if (Array.isArray(sh?.game_images) && sh!.game_images.length) images = sh!.game_images;
  }
  const pics = [];
  for (const p of images) { const url = await resign(db, p?.url); if (url) pics.push({ url, label: tidy(p?.label) }); }
  return {
    id: g.game_id, name: tidy(g.game_name), setup: g.game_setup ?? "", how_to_play: g.game_how_to_play ?? "",
    variations: g.game_variations ?? "", teaching_points: g.game_teaching_points ?? "",
    image: await resign(db, image), images: pics, video: tidy(g.game_video),
    codes: g.game_code ?? [], types: g.game_type ?? [], skills: g.game_skill ?? [],
  };
}

const linkOf = (s: any) => `https://coachsmart.app/g/${s.game_id}/?k=${s.token}`;
const shareOut = (s: any) => ({
  share_id: s.share_id, url: linkOf(s), audience: s.audience, club_id: s.club_id, expires_at: s.expires_at,
  opens: s.opens, created_at: s.created_at, last_opened_at: s.last_opened_at,
});

// The clubs a link to this game can go to: the game's own club and the clubs it is
// shared with (game_clubs) where the user coaches; the game's club for its maker
// or a game admin.
async function linkClubs(db: SupabaseClient, user: { id: string; email: string }, g: any): Promise<number[]> {
  const { data: sh } = await db.from("game_clubs").select("club_id").eq("game_id", g.game_id);
  const all = [g.club_id, ...((sh ?? []) as any[]).map((r) => r.club_id)].filter((x) => x != null).map(Number);
  const mine = await coachClubs(db, user.id);
  const out = all.filter((c) => mine.has(c));
  const maker = g.created_by === user.id || g.private_to === user.id || GAME_ADMINS.includes(user.email);
  if (maker && g.club_id != null && !out.includes(Number(g.club_id))) out.unshift(Number(g.club_id));
  return [...new Set(out)];
}

async function handlePost(db: SupabaseClient, req: Request): Promise<Response> {
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");
  const user = await userOf(db, req);
  const now = new Date();

  if (action === "view") {
    const k = String(body.k ?? "").trim();
    if (!/^[A-Za-z0-9]{6,32}$/.test(k)) return noStore({ state: "missing" });
    const { data: s } = await db.from("game_shares").select("*").eq("token", k).maybeSingle();
    if (!s) return noStore({ state: "missing" });
    const club = await clubInfo(db, s.club_id);
    if (s.revoked_at) return noStore({ state: "off", club });
    if (s.expires_at && new Date(s.expires_at) < now) return noStore({ state: "expired", club });
    const mine = user != null && user.id === s.created_by;
    let allowed = s.audience === "anyone" || mine || (user != null && GAME_ADMINS.includes(user.email));
    if (!allowed && user && s.club_id) allowed = (await coachClubs(db, user.id)).has(Number(s.club_id));
    if (!allowed) return noStore({ state: user ? "not_allowed" : "sign_in", audience: s.audience, club });
    const { data: g } = await db.from("games").select(GAME_COLS).eq("game_id", s.game_id).maybeSingle();
    if (!g || !g.is_active) return noStore({ state: "off", club });
    if (!mine) await db.from("game_shares").update({ opens: (s.opens ?? 0) + 1, last_opened_at: now.toISOString() }).eq("share_id", s.share_id);
    const { data: by } = await db.from("users").select("first_name, last_name").eq("user_id", s.created_by).maybeSingle();
    return noStore({
      state: "ok", audience: s.audience, expires_at: s.expires_at, mine, club,
      shared_by: [by?.first_name, by?.last_name].filter(Boolean).join(" ").trim(),
      game: await gameOut(db, g, s.club_id),
    });
  }

  if (!user) return noStore({ error: "Sign in first" }, 401);

  if (action === "create" || action === "list") {
    const gameId = Number(body.game_id);
    if (!Number.isInteger(gameId) || gameId <= 0) return noStore({ error: "Bad request" }, 400);
    const { data: g } = await db.from("games").select(GAME_COLS).eq("game_id", gameId).maybeSingle();
    if (!g || !g.is_active) return noStore({ error: "Game not found" }, 404);
    const clubs = await linkClubs(db, user, g);
    const { data: names } = clubs.length ? await db.from("clubs").select("club_id, club_name").in("club_id", clubs) : { data: [] as any[] };
    const nameOf = (id: any) => tidy((names ?? []).find((c: any) => Number(c.club_id) === Number(id))?.club_name);
    const { data: me } = await db.from("users").select("default_club").eq("user_id", user.id).maybeSingle();
    const def = clubs.includes(Number(me?.default_club)) ? Number(me!.default_club) : (clubs[0] ?? null);
    const brandList = clubs.map((c) => ({ club_id: c, club_name: nameOf(c), crest: crest(c) }));

    if (action === "list") {
      const { data } = await db.from("game_shares").select("*")
        .eq("game_id", gameId).eq("created_by", user.id).is("revoked_at", null).order("share_id", { ascending: false });
      const live = (data ?? []).filter((s: any) => !s.expires_at || new Date(s.expires_at) > now);
      return noStore({ shares: live.map((x: any) => ({ ...shareOut(x), club_name: nameOf(x.club_id) })), club_id: def, clubs: brandList.length > 1 ? brandList : [] });
    }

    const audience = String(body.audience ?? "club");
    if (!["club", "anyone"].includes(audience)) return noStore({ error: "Bad request" }, 400);
    if (!clubs.length) return noStore({ error: "no_club" }, 403);
    const pick = Number(body.club_id) || def;
    if (!clubs.includes(pick)) return noStore({ error: "not_your_club" }, 403);
    let expires: string | null = null;
    if (audience === "anyone") expires = new Date(now.getTime() + (String(body.expires) === "24h" ? 1 : 7) * 864e5).toISOString();
    // One club link per game and club: share the same one again.
    if (audience === "club") {
      const { data: old } = await db.from("game_shares").select("*")
        .eq("game_id", gameId).eq("created_by", user.id).eq("audience", "club").eq("club_id", pick).is("revoked_at", null)
        .order("share_id", { ascending: false }).limit(1).maybeSingle();
      if (old) return noStore({ share: shareOut(old), club_name: nameOf(pick) });
    }
    const { data: s, error } = await db.from("game_shares")
      .insert({ token: newToken(), game_id: gameId, created_by: user.id, audience, club_id: pick, expires_at: expires })
      .select("*").single();
    if (error) throw error;
    return noStore({ share: shareOut(s), club_name: nameOf(pick) });
  }

  if (action === "revoke") {
    const { data, error } = await db.from("game_shares").update({ revoked_at: now.toISOString() })
      .eq("share_id", Number(body.share_id)).eq("created_by", user.id).is("revoked_at", null).select("share_id");
    if (error) throw error;
    return noStore({ ok: (data ?? []).length > 0 });
  }
  return noStore({ error: "Unknown action" }, 400);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = new URL(req.url);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    if (req.method === "POST") return await handlePost(db, req);

    if (url.searchParams.get("list")) {
      const { data, error } = await db.from("games")
        .select("game_id, game_name, game_setup, game_image, club_id, clubs!games_club_id_fkey(club_name)")
        .eq("is_active", true);
      if (error) throw error;
      return json((data ?? []).map((g: any) => g.club_id == null
        ? { id: g.game_id, kind: "public", title: tidy(g.game_name), description: firstLine(g.game_setup), image: tidy(g.game_image) }
        : { id: g.game_id, kind: "club", title: `A ${tidy(g.clubs?.club_name) || "club"} drill`, description: "Open it in CoachSmart", image: crest(g.club_id) }));
    }

    const id = Number(url.searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) return json({ error: "No game" }, 400);
    const { data: g, error } = await db.from("games")
      .select("game_id, game_name, game_setup, game_how_to_play, game_variations, game_teaching_points, game_image, game_images, game_video, game_code, game_type, game_skill, club_id, is_active, clubs!games_club_id_fkey(club_name)")
      .eq("game_id", id).maybeSingle();
    if (error) throw error;
    if (!g || !g.is_active) return json({ error: "This drill is not available" }, 404);
    if (g.club_id != null) {
      return json({ kind: "club", id, club_id: g.club_id, club_name: tidy((g as any).clubs?.club_name), crest: crest(g.club_id) });
    }
    return json({
      kind: "public", id,
      name: tidy(g.game_name), setup: g.game_setup ?? "", how_to_play: g.game_how_to_play ?? "",
      variations: g.game_variations ?? "", teaching_points: g.game_teaching_points ?? "",
      image: tidy(g.game_image), images: Array.isArray(g.game_images) ? g.game_images : [],
      video: tidy(g.game_video), codes: g.game_code ?? [], types: g.game_type ?? [], skills: g.game_skill ?? [],
    });
  } catch (e) {
    console.error("game-share", e);
    return json({ error: "Something went wrong" }, 500);
  }
});
