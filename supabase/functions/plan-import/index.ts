// deno-lint-ignore-file no-explicit-any
// plan-import (Ken 2026-12-13): "Upload a plan" in v3. A coach uploads photos or a document
// of a session plan (private bucket plan-uploads, row in public.plan_imports); a scheduled
// Claude thread builds the branded plan (tools/plan-import/RUNBOOK.md). No paid AI here.
//
// POST { action: "files", id, token }   (the thread; called with the public anon key)
//   -> { files: [{ name, mime, url }] }  signed links (1 hour) to the upload's files, only
//      while the upload is being built and only with the worker_token plan_worker_claim gave.
// POST { action: "notify", id }          (service role, from plan_worker_finish / _fail)
//   -> push to the coach: "Your plan is ready" or "We couldn't build your plan".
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

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);

// A refused upload (Ken 2026-12-13): email Ken who sent it and why; an inappropriate one has
// its files deleted straight away. Runs once per upload (files emptied / emailed flag in progress).
async function refused(sb: any, p: any) {
  if (p.progress?.refusal_emailed) return;
  const inappropriate = p.fail_kind === "inappropriate";
  if (inappropriate) {
    const paths = (Array.isArray(p.files) ? p.files : []).map((f: any) => String(f.path || "")).filter(Boolean);
    if (paths.length) {
      const { error } = await sb.storage.from(BUCKET).remove(paths);
      if (error) console.warn("refused remove", p.id, error.message);
      else await sb.from("plan_imports").update({ files: [] }).eq("id", p.id);
    }
  }
  const [{ data: u }, { data: t }] = await Promise.all([
    sb.from("users").select("first_name, last_name, email:email_address").eq("user_id", p.user_id).maybeSingle(),
    sb.from("teams").select("team_name, clubs(club_name)").eq("team_id", p.team_id).maybeSingle(),
  ]);
  const coach = [u?.first_name, u?.last_name].filter(Boolean).join(" ") || "A coach";
  const what = p.kind === "plan" ? "session plan" : p.kind === "game" ? "game" : "games document";
  const key = Deno.env.get("RESEND_API_KEY");
  const to = (Deno.env.get("HEALTH_REPORT_TO") || "ken.darcy@gmail.com").split(",").map((x) => x.trim()).filter(Boolean);
  if (key) {
    const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1b1f24">
      <p><b>${inappropriate ? "Inappropriate upload refused" : "Upload refused"}</b></p>
      <p>${esc(coach)}${u?.email ? ` (${esc(u.email)})` : ""} sent a ${what} for ${esc(t?.team_name || "a team")}${(t as any)?.clubs?.club_name ? `, ${esc((t as any).clubs.club_name)}` : ""}.</p>
      <p>Why: ${esc(p.error || "not given")}</p>
      <p style="color:#6b7280">Upload ${p.id}. ${inappropriate ? "The files were deleted straight away." : "The files are deleted after 30 days."} The coach got a push with the reason. Three refusals in a week pause their uploads.</p></div>`;
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: "CoachSmart <no-reply@coachsmart.app>", to,
        subject: `${inappropriate ? "Inappropriate upload" : "Upload refused"}: ${coach}, ${t?.team_name || "team"}`, html }),
    }).catch((e) => ({ ok: false, status: String(e) } as any));
    if (!r.ok) console.warn("refusal email", p.id, r.status);
  }
  await sb.from("plan_imports").update({ progress: { ...(p.progress || {}), refusal_emailed: true } }).eq("id", p.id);
}

async function notify(sb: any, id: number) {
  const { data: p } = await sb.from("plan_imports")
    .select("id, user_id, team_id, status, title, error, event_id, kind, fail_kind, files, progress").eq("id", id).maybeSingle();
  if (!p || !["ready", "saved", "failed"].includes(p.status)) return { sent: 0 };
  if (p.status === "failed") await refused(sb, p).catch((e) => console.warn("refused", id, String(e)));
  const { data: u0 } = await sb.from("users").select("fcm_token, first_name, email_address").eq("user_id", p.user_id).maybeSingle();
  const u = u0 ? { ...u0, email: u0.email_address } : null;
  let when = "";
  if (p.event_id) {
    const { data: e } = await sb.from("events").select("event_date_time").eq("event_id", p.event_id).maybeSingle();
    when = dayLabel(e?.event_date_time ?? null);
  }
  const games = p.kind === "games" || p.kind === "game";
  const one = p.kind === "game";
  const ok = p.status !== "failed";
  // Built uploads go live straight away (Ken 2026-12-13); the coach edits them like any other.
  let title = games
    ? (ok ? (one ? "Your game is ready" : "Your games are ready")
      : (one ? "We couldn't build your game" : "We couldn't build your games"))
    : (ok ? "Your plan is ready" : "We couldn't build your plan");
  let body = games
    ? (ok
      ? (one
        ? `${p.title || "Your game"} is ready. Only you can see it until you add it to your club library.`
        : `${p.title || "Your games"} are ready. Only you can see them until you add them to your club library.`)
      : `${p.error || "We couldn't read it."} Tap to try again.`)
    : ok
    ? `${p.title || "Your session plan"}${when ? ` for ${when}` : ""} is in your plans. Tap to open it.`
    : `${p.error || "We couldn't read it."} Tap to try again.`;
  // A change to a game the coach already has (Ken 2027-01-01).
  if (p.kind === "change") {
    title = ok ? "Your changes are ready" : "We couldn't make your changes";
    body = ok
      ? `${p.title || "Your game"} has been updated. Tap to see it. You can undo the change on the game page.`
      : `${p.error || "We couldn't follow the changes."} Your game is unchanged.`;
  }
  // Push first; anyone with no token (web users) or whose push fails gets an email instead (Ken 2027-01-02).
  let res = "no token";
  if (u?.fcm_token) {
    res = await sendPush(String(u.fcm_token), id, title, body).catch((e) => `err ${e}`);
    if (res === "dead") await sb.from("users").update({ fcm_token: null }).eq("user_id", p.user_id);
    else if (res !== "ok") console.warn("FCM", id, res);
  }
  if (res === "ok") return { sent: 1, via: "push" };
  const mailed = await notifyEmail(u, id, title, body).catch((e) => `err ${e}`);
  if (mailed !== "ok") console.warn("notify email", id, mailed);
  return { sent: mailed === "ok" ? 1 : 0, via: mailed === "ok" ? "email" : "none", push: res };
}

// The same words as the push, by email, with a button into the app.
async function notifyEmail(u: any, id: number, title: string, body: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  const to = String(u?.email || "").trim();
  if (!key) return "no key";
  if (!to.includes("@")) return "no email";
  const link = "https://coachsmart-v3.web.app/";
  const hi = u?.first_name ? `Hi ${esc(String(u.first_name))},` : "Hi,";
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1b1f24;max-width:520px">
    <p style="font-size:18px;font-weight:700;margin:0 0 12px">${esc(title)}</p>
    <p>${hi}</p>
    <p>${esc(body.replace(/ Tap to (open it|see it|try again)\./, ""))}</p>
    <p style="margin:20px 0"><a href="${link}" style="background:#87c232;color:#14181b;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;display:inline-block">Open CoachSmart</a></p>
    <p style="color:#6b7280;font-size:13px">Or open the CoachSmart app on your phone. Upload ${id}.</p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "CoachSmart <no-reply@coachsmart.app>", to: [to], subject: title, html }),
  }).catch((e) => ({ ok: false, status: String(e) } as any));
  return r.ok ? "ok" : `status ${r.status}`;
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
