// deno-lint-ignore-file no-explicit-any
// plan-import (Ken 2026-12-13): "Upload a plan" in v3. A coach uploads photos or a document
// of a session plan (private bucket plan-uploads, row in public.plan_imports); a scheduled
// Claude thread builds the branded plan (tools/plan-import/RUNBOOK.md). No paid AI here.
//
// POST { action: "files", id, token }   (the thread; called with the public anon key)
//   -> { files: [{ name, mime, url }] }  signed links (1 hour) to the upload's files, only
//      while the upload is being built and only with the worker_token plan_worker_claim gave.
// POST { action: "notify", id }          (service role, from plan_worker_finish / _fail)
//   -> push to the coach: "Your plan is ready to check" or "We couldn't build your plan".
// POST { action: "tidy" }                (service role, daily cron)
//   -> deletes the files of uploads finished more than 30 days ago.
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
const BUCKET = "plan-uploads";

function roleOf(jwt: string): string {
  try {
    const part = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part + "===".slice((part.length + 3) % 4))).role || "";
  } catch {
    return "";
  }
}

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

async function sendPush(to: string, id: number, title: string, body: string) {
  const fcm = await fcmAccess();
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${fcm.project}/messages:send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${fcm.token}` },
    body: JSON.stringify({
      message: {
        token: to,
        notification: { title, body },
        data: { plan_import_id: String(id), link_page: "" },
        apns: {
          headers: { "apns-priority": "10", "apns-push-type": "alert" },
          payload: { aps: { alert: { title, body }, sound: "default", "thread-id": "plan-uploads" } },
        },
        android: { priority: "high", notification: { sound: "default", click_action: "FLUTTER_NOTIFICATION_CLICK" } },
      },
    }),
  });
  if (res.ok) return "ok";
  const txt = await res.text();
  return /UNREGISTERED|registration-token-not-registered/i.test(txt) ? "dead" : `err ${res.status} ${txt.slice(0, 120)}`;
}

function dayLabel(ts: string | null): string {
  if (!ts) return "";
  // events.event_date_time holds the Irish clock time labelled UTC.
  const d = new Date(ts.endsWith("Z") || ts.includes("+") ? ts : ts + "Z");
  return d.toLocaleDateString("en-IE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

async function notify(sb: any, id: number) {
  const { data: p } = await sb.from("plan_imports")
    .select("id, user_id, status, title, error, event_id, kind").eq("id", id).maybeSingle();
  if (!p || !["ready", "failed"].includes(p.status)) return { sent: 0 };
  const { data: u } = await sb.from("users").select("fcm_token").eq("user_id", p.user_id).maybeSingle();
  if (!u?.fcm_token) return { sent: 0, reason: "no token" };
  let when = "";
  if (p.event_id) {
    const { data: e } = await sb.from("events").select("event_date_time").eq("event_id", p.event_id).maybeSingle();
    when = dayLabel(e?.event_date_time ?? null);
  }
  const games = p.kind === "games" || p.kind === "game";
  const one = p.kind === "game";
  const title = games
    ? (p.status === "ready"
      ? (one ? "Your game is ready to check" : "Your games are ready to check")
      : (one ? "We couldn't build your game" : "We couldn't build your games"))
    : (p.status === "ready" ? "Your plan is ready to check" : "We couldn't build your plan");
  const body = games
    ? (p.status === "ready"
      ? (one
        ? `${p.title || "Your game"}: have a quick look before it goes into your club library.`
        : `${p.title || "Your games"}: have a quick look before they go into your club library.`)
      : `${p.error || "We couldn't read it."} Tap to try again. It doesn't count towards your weekly limit.`)
    : p.status === "ready"
    ? `${p.title || "Your session plan"}${when ? ` for ${when}` : ""}: have a quick look before it goes live.`
    : `${p.error || "We couldn't read it."} Tap to try again. It doesn't count towards your 3 a week.`;
  const res = await sendPush(String(u.fcm_token), id, title, body).catch((e) => `err ${e}`);
  if (res === "dead") await sb.from("users").update({ fcm_token: null }).eq("user_id", p.user_id);
  else if (res !== "ok") console.warn("FCM", id, res);
  return { sent: res === "ok" ? 1 : 0 };
}

async function tidy(sb: any) {
  const cut = new Date(Date.now() - 30 * 86400000).toISOString();
  const { data: rows } = await sb.from("plan_imports").select("id, files")
    .in("status", ["saved", "failed", "cancelled"]).lt("updated_at", cut).order("updated_at", { ascending: false }).limit(500);
  let removed = 0;
  const todo = ((rows || []) as any[]).filter((r) => Array.isArray(r.files) && r.files.length);
  for (const r of todo) {
    const paths = (r.files || []).map((f: any) => String(f.path || "")).filter(Boolean);
    if (paths.length) {
      const { error } = await sb.storage.from(BUCKET).remove(paths);
      if (error) { console.warn("tidy", r.id, error.message); continue; }
      removed += paths.length;
    }
    await sb.from("plan_imports").update({ files: [] }).eq("id", r.id);
  }
  return { uploads: todo.length, removed };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const body = await req.json().catch(() => ({}));
  const sb = createClient(URL_, SERVICE);
  const id = Number(body.id) || 0;

  if (body.action === "notify" || body.action === "tidy") {
    if (roleOf(jwt) !== "service_role") return json({ error: "Forbidden" }, 403);
    return json(body.action === "notify" ? await notify(sb, id) : await tidy(sb));
  }

  if (body.action === "files") {
    const token = String(body.token || "");
    if (!id || token.length < 32) return json({ error: "Forbidden" }, 403);
    const { data: p } = await sb.from("plan_imports")
      .select("id, files, status, worker_token").eq("id", id).maybeSingle();
    if (!p || p.worker_token !== token || !["reading", "building"].includes(p.status)) {
      return json({ error: "Forbidden" }, 403);
    }
    const out = [];
    for (const f of (p.files || []) as any[]) {
      const { data: s } = await sb.storage.from(BUCKET).createSignedUrl(String(f.path), 3600);
      out.push({ name: f.name || String(f.path).split("/").pop(), mime: f.mime || "", url: s?.signedUrl || null });
    }
    return json({ files: out });
  }

  return json({ error: "Unknown action" }, 400);
});
