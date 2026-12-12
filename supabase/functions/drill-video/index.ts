// deno-lint-ignore-file no-explicit-any
// drill-video (Ken 2026-12-12): "Download video" for animated drills in v3.
//
// The videos are made in advance by a free GitHub job (.github/workflows/drill-videos.yml,
// tools/drills-kit/videos-job.js), one MP4 per game per club colour, in the private bucket
// drill-videos. Branding follows the animation and game card PDF: the coach's default club,
// CoachSmart green when none.
//
// POST { game }  (signed-in user)
//   -> { url, name }      a signed link (1 hour) to the ready video
//   -> { queued: true }   not made yet for this club: a request is saved, the job makes it
//                         and sends a push "Your drill video is ready"
//   Club games: only coaches (role level 30+) of the home club or a club it is shared with.
// POST { action: "notify", ids: [request ids] }  (service role, from the job)
//   -> sends the "ready" push to each requester and marks the requests done.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { SignJWT, importPKCS8 } from "https://esm.sh/jose@5.4.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

const URL_ = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

function roleOf(jwt: string): string {
  try {
    const part = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part + "===".slice((part.length + 3) % 4))).role || "";
  } catch {
    return "";
  }
}

const slug = (s: string) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "drill";

async function fcmAccess() {
  const sa = JSON.parse(Deno.env.get("FIREBASE_SERVICE_ACCOUNT") || "{}");
  const key = await importPKCS8(String(sa.private_key || "").replace(/\\n/g, "\n"), "RS256");
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }).setProtectedHeader({ alg: "RS256", typ: "JWT" }).sign(key);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const j = await r.json();
  return { token: String(j.access_token || ""), project: String(sa.project_id || "") };
}

async function sendPush(fcm: { token: string; project: string }, to: string, game: number, title: string, body: string) {
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${fcm.project}/messages:send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${fcm.token}` },
    body: JSON.stringify({
      message: {
        token: to,
        notification: { title, body },
        data: { drill_video_game: String(game), link_page: "" },
        apns: {
          headers: { "apns-priority": "10", "apns-push-type": "alert" },
          payload: { aps: { alert: { title, body }, sound: "default", "thread-id": "drill-videos" } },
        },
        android: { priority: "high", notification: { sound: "default", click_action: "FLUTTER_NOTIFICATION_CLICK" } },
      },
    }),
  });
  if (res.ok) return "ok";
  const txt = await res.text();
  return /UNREGISTERED|registration-token-not-registered/i.test(txt) ? "dead" : `err ${res.status} ${txt.slice(0, 120)}`;
}

async function notify(sb: any, ids: number[]) {
  const { data: reqs } = await sb.from("drill_video_requests")
    .select("id, game_id, brand, user_id").in("id", ids).is("done_at", null);
  const list = (reqs || []) as any[];
  if (!list.length) return { sent: 0 };
  const games = [...new Set(list.map((r) => r.game_id))];
  const users = [...new Set(list.map((r) => r.user_id))];
  const { data: g } = await sb.from("games").select("game_id, game_name").in("game_id", games);
  const { data: u } = await sb.from("users").select("user_id, fcm_token").in("user_id", users);
  const name = new Map((g || []).map((x: any) => [x.game_id, x.game_name]));
  const tok = new Map((u || []).map((x: any) => [x.user_id, x.fcm_token]));
  const fcm = await fcmAccess();
  const told = new Set<string>(); // one push per user and game
  let sent = 0;
  for (const r of list) {
    const k = `${r.user_id}:${r.game_id}`;
    const to = tok.get(r.user_id);
    if (to && !told.has(k)) {
      told.add(k);
      const res = await sendPush(fcm, String(to), r.game_id, "Your drill video is ready",
        `${name.get(r.game_id) ?? "Your drill"}: tap to open it, then Download video.`).catch((e) => `err ${e}`);
      if (res === "ok") sent++;
      else if (res === "dead") await sb.from("users").update({ fcm_token: null }).eq("user_id", r.user_id);
      else console.warn("FCM", r.id, res);
    }
  }
  await sb.from("drill_video_requests").update({ done_at: new Date().toISOString() }).in("id", list.map((r) => r.id));
  return { sent, requests: list.length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const body = await req.json().catch(() => ({}));
  const sb = createClient(URL_, SERVICE);

  if (body.action === "notify") {
    if (roleOf(jwt) !== "service_role") return json({ error: "Forbidden" }, 403);
    const ids = (Array.isArray(body.ids) ? body.ids : []).map(Number).filter(Boolean);
    return json(await notify(sb, ids));
  }

  const { data: au } = await sb.auth.getUser(jwt);
  const uid = au?.user?.id;
  if (!uid) return json({ error: "Please sign in" }, 401);
  const game = Number(body.game);
  if (!game) return json({ error: "No game" }, 400);

  const { data: g } = await sb.from("games")
    .select("game_id, game_name, club_id, game_video, is_active").eq("game_id", game).maybeSingle();
  if (!g || !String(g.game_video || "").includes("drills/play.html")) return json({ error: "This game has no animation" }, 404);

  // Club games: coaches of the home club or a club it is shared with.
  if (g.club_id) {
    const asUser = createClient(URL_, ANON, { global: { headers: { Authorization: `Bearer ${jwt}` } } });
    const { data: mine } = await asUser.rpc("my_coach_clubs");
    const coach = new Set(((mine || []) as any[]).map((c) => Number(c.club_id)));
    const { data: shared } = await sb.from("game_clubs").select("club_id").eq("game_id", game);
    const allowed = [g.club_id, ...((shared || []) as any[]).map((s) => s.club_id)].map(Number);
    if (!allowed.some((c) => coach.has(c))) return json({ error: "Only the club's coaches can download this video" }, 403);
  }

  const { data: me } = await sb.from("users").select("default_club").eq("user_id", uid).maybeSingle();
  const club = Number(me?.default_club) || 0;
  let brand = "cs";
  if (club > 0) {
    const { data: c } = await sb.from("clubs").select("club_id").eq("club_id", club).maybeSingle();
    if (c) brand = `club-${club}`;
  }

  const { data: v } = await sb.from("drill_videos").select("path").eq("game_id", game).eq("brand", brand).maybeSingle();
  if (v?.path) {
    const name = `${slug(g.game_name || "drill")}.mp4`;
    const { data: s, error } = await sb.storage.from("drill-videos").createSignedUrl(v.path, 3600, { download: name });
    if (error || !s?.signedUrl) return json({ error: "Could not get the video" }, 500);
    return json({ url: s.signedUrl, name });
  }

  // Not made yet for this club: queue it once per user (the job checks every 15 minutes).
  const { data: open } = await sb.from("drill_video_requests").select("id")
    .eq("game_id", game).eq("brand", brand).eq("user_id", uid).is("done_at", null).limit(1);
  if (!open?.length) await sb.from("drill_video_requests").insert({ game_id: game, brand, user_id: uid });
  return json({ queued: true });
});
