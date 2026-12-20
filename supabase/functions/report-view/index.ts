// Supabase Edge Function: password-protected report pages (Ken 2026-12-20).
//
// The page coachsmart.app/r/<slug> asks for a password and posts it here; the
// report's HTML comes back only when the password matches. The content and the
// password's hash live in public.reports, never in the repository.
//
// POST JSON:
//   {action:"view",   slug, password}                    -> {title, html}
//   {action:"upload", secret, slug, title, html, password?, active?, expires_at?}
//   {action:"views",  secret, slug}                      -> recent opens (date, device, ok)
// "secret" is report_secrets.upload, generated in the database.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (h: string) => new Uint8Array((h.match(/../g) || []).map((x) => parseInt(x, 16)));

async function pbkdf2(password: string, saltHex: string, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(saltHex), iterations: iter }, key, 256);
  return hex(bits);
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const device = (ua: string) => (/iPhone|Android.*Mobile|Mobile Safari/i.test(ua) ? "phone" : /iPad|Tablet|Android/i.test(ua) ? "tablet" : "computer");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let body: any = {};
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  const slug = String(body.slug || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return json({ error: "bad slug" }, 400);

  if (body.action === "view") {
    const { data: r } = await db.from("reports").select("title, html, pw_salt, pw_hash, pw_iter, active, expires_at").eq("slug", slug).maybeSingle();
    const live = r && r.active && r.html && r.pw_hash && (!r.expires_at || new Date(r.expires_at) > new Date());
    if (!live) return json({ error: "closed" }, 404);
    // Slow repeated guessing: more than 20 wrong passwords in the last hour locks the page for the hour.
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from("report_views").select("id", { count: "exact", head: true }).eq("slug", slug).eq("ok", false).gte("viewed_at", since);
    if ((count ?? 0) > 20) return json({ error: "locked" }, 429);
    const ok = same(await pbkdf2(String(body.password || ""), r.pw_salt, r.pw_iter), r.pw_hash);
    await db.from("report_views").insert({ slug, ok, device: device(req.headers.get("user-agent") || "") });
    if (!ok) { await new Promise((res) => setTimeout(res, 800)); return json({ error: "wrong" }, 401); }
    return json({ title: r.title, html: r.html });
  }

  // Admin actions need the upload secret from report_secrets.
  const { data: s } = await db.from("report_secrets").select("secret").eq("name", "upload").maybeSingle();
  if (!s || !same(String(body.secret || ""), s.secret)) return json({ error: "forbidden" }, 403);

  if (body.action === "upload") {
    const row: Record<string, unknown> = { slug, updated_at: new Date().toISOString() };
    if (typeof body.title === "string") row.title = body.title;
    if (typeof body.html === "string") row.html = body.html;
    if (typeof body.active === "boolean") row.active = body.active;
    if ("expires_at" in body) row.expires_at = body.expires_at || null;
    if (typeof body.password === "string" && body.password) {
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      row.pw_salt = salt; row.pw_iter = 100000;
      row.pw_hash = await pbkdf2(body.password, salt, 100000);
    }
    const { error } = await db.from("reports").upsert(row, { onConflict: "slug" });
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  }
  if (body.action === "views") {
    const { data } = await db.from("report_views").select("ok, device, viewed_at").eq("slug", slug).order("viewed_at", { ascending: false }).limit(200);
    return json({ views: data ?? [] });
  }
  return json({ error: "unknown action" }, 400);
});
