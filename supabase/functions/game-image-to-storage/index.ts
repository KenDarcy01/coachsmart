// deno-lint-ignore-file no-explicit-any
// Moves a game's pictures into Supabase storage (Ken: every image lives in storage,
// not on the website). For the game named in the body, each of game_image and
// game_details_image that is not already a coachsmartimages URL is fetched, stored
// at coachsmartimages/games/<game_id>-image|details.<ext> and replaced by a 10-year
// signed URL, like ai-process-game does for uploads. The same goes for each picture in
// game_images (a drill's phases): stored at games/<game_id>-p<n>.<ext>, and a PNG's
// width and height are noted on the entry (w, h) so the app can lay it out before it loads.
//
// Service role only (the Authorization header must carry a service_role JWT); a
// migration wakes it through pg_net the way gaa_sync_wake wakes gaa-sync.
// A game shared with other clubs (Ken 2026-12-12) has a game_clubs row per club with that club's own
// picture set (game_image + game_images in the club's colour): those move too, to
// games/<game_id>-c<club_id>-image.<ext> and games/<game_id>-c<club_id>-p<n>.<ext>.
// POST { game_id } -> { game_id, moved: { game_image?, game_details_image?, game_images? }, clubs: { <club_id>: [...] }, skipped: [...], failed: [...] }
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";

const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
const COLS: Array<[string, string]> = [["game_image", "image"], ["game_details_image", "details"]];

function roleOf(req: Request): string | null {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("Authorization") || "");
  if (!m) return null;
  try {
    const payload = JSON.parse(atob(m[1].split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload?.role ?? null;
  } catch {
    return null;
  }
}

const IN_STORAGE = /\/storage\/v1\/object\/(sign|public)\/coachsmartimages\//;

/** Fetches a picture, stores it at coachsmartimages/<path>.<ext> and returns its signed URL (and a PNG's size). */
async function toStorage(sb: any, url: string, path: string): Promise<{ url: string; w?: number; h?: number }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch ${res.status}`);
  const ct = (res.headers.get("content-type") || "").split(";")[0].trim() || "image/png";
  if (!/^image\/(png|jpeg|gif|webp)$/.test(ct)) throw new Error(`not an image: ${ct}`);
  const ext = ct === "image/png" ? "png" : ct === "image/gif" ? "gif" : ct === "image/webp" ? "webp" : "jpg";
  const bytes = new Uint8Array(await res.arrayBuffer());
  const full = `${path}.${ext}`;
  const { error: upErr } = await sb.storage.from("coachsmartimages").upload(full, bytes, { contentType: ct, upsert: true });
  if (upErr) throw new Error(upErr.message);
  const { data: signed } = await sb.storage.from("coachsmartimages").createSignedUrl(full, TEN_YEARS);
  if (!signed?.signedUrl) throw new Error("no signed url");
  const out: { url: string; w?: number; h?: number } = { url: signed.signedUrl };
  if (ct === "image/png" && bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    out.w = dv.getUint32(16); out.h = dv.getUint32(20);
  }
  return out;
}

serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  if (roleOf(req) !== "service_role") return new Response("service role only", { status: 403 });

  const body = await req.json().catch(() => ({}));
  const gameId = Number(body?.game_id);
  if (!gameId) return new Response(JSON.stringify({ error: "game_id required" }), { status: 400 });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data: game, error } = await sb.from("games")
    .select("game_id, game_image, game_details_image, game_images").eq("game_id", gameId).maybeSingle();
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  if (!game) return new Response(JSON.stringify({ error: "no such game" }), { status: 404 });

  const moved: Record<string, string> = {}, skipped: string[] = [], failed: string[] = [];
  for (const [col, suffix] of COLS) {
    const url: string | null = (game as any)[col];
    if (!url) { skipped.push(`${col}: empty`); continue; }
    if (IN_STORAGE.test(url)) { skipped.push(`${col}: already in storage`); continue; }
    try {
      moved[col] = (await toStorage(sb, url, `games/${gameId}-${suffix}`)).url;
    } catch (e: any) {
      failed.push(`${col}: ${e?.message ?? e}`);
    }
  }

  // The phase pictures: entries keep their label; only the url (and size) changes.
  const pics: any[] = Array.isArray((game as any).game_images) ? (game as any).game_images : [];
  let picsMoved = 0;
  const newPics: any[] = [];
  for (const [i, p] of pics.entries()) {
    const url = typeof p?.url === "string" ? p.url : "";
    if (!url || IN_STORAGE.test(url)) { if (url) skipped.push(`game_images[${i}]: already in storage`); newPics.push(p); continue; }
    try {
      const s = await toStorage(sb, url, `games/${gameId}-p${i + 1}`);
      newPics.push({ ...p, url: s.url, ...(s.w && s.h ? { w: s.w, h: s.h } : {}) });
      picsMoved++;
    } catch (e: any) {
      failed.push(`game_images[${i}]: ${e?.message ?? e}`);
      newPics.push(p);
    }
  }
  if (picsMoved) (moved as any).game_images = newPics;

  if (Object.keys(moved).length) {
    const { error: updErr } = await sb.from("games").update(moved).eq("game_id", gameId);
    if (updErr) failed.push(`update: ${updErr.message}`);
  }
  // Each sharing club's own picture set (game_clubs).
  const clubs: Record<string, string[]> = {};
  const { data: shares } = await sb.from("game_clubs")
    .select("club_id, game_image, game_images").eq("game_id", gameId);
  for (const sh of (shares ?? []) as any[]) {
    const c = sh.club_id, upd: Record<string, unknown> = {};
    const cover: string = sh.game_image || "";
    if (cover && !IN_STORAGE.test(cover)) {
      try { upd.game_image = (await toStorage(sb, cover, `games/${gameId}-c${c}-image`)).url; }
      catch (e: any) { failed.push(`club ${c} game_image: ${e?.message ?? e}`); }
    }
    const list: any[] = Array.isArray(sh.game_images) ? sh.game_images : [];
    let n = 0;
    const out: any[] = [];
    for (const [i, p] of list.entries()) {
      const url = typeof p?.url === "string" ? p.url : "";
      if (!url || IN_STORAGE.test(url)) { out.push(p); continue; }
      try {
        const st = await toStorage(sb, url, `games/${gameId}-c${c}-p${i + 1}`);
        out.push({ ...p, url: st.url, ...(st.w && st.h ? { w: st.w, h: st.h } : {}) });
        n++;
      } catch (e: any) {
        failed.push(`club ${c} game_images[${i}]: ${e?.message ?? e}`);
        out.push(p);
      }
    }
    if (n) upd.game_images = out;
    if (Object.keys(upd).length) {
      const { error: e2 } = await sb.from("game_clubs").update(upd).eq("game_id", gameId).eq("club_id", c);
      if (e2) failed.push(`club ${c} update: ${e2.message}`);
      else clubs[c] = Object.keys(upd);
    }
  }

  console.log(JSON.stringify({ game_id: gameId, moved: Object.keys(moved), clubs, skipped, failed }));
  return new Response(JSON.stringify({ game_id: gameId, moved, clubs, skipped, failed }), {
    headers: { "content-type": "application/json" },
  });
});
