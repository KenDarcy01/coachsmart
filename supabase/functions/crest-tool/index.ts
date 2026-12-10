// Crest tool. Saves a club crest into the public `crests` bucket with a
// one-year cache header and points clubs.crest at it.
//
// 2026-12-10 (Ken): every crest is stored WITH a thin white edge that follows
// its shape, so v2, v3, web, ClubSmart, PDFs and emails all show it with no
// per-screen code. Saved as club-<id>-e.png; v3 (V3CrestImage) sees the "-e"
// and doesn't draw its own edge on top. Steps: trim see-through border, drop
// stray specks, scale to fit (area average down, bilinear up), pad, add a
// white edge 2.5% of the size (anti-aliased, from a distance transform).
// Old files (club-<id>.png, -510, -1024 ...) are kept as backups.
//
// Calls (anon key, one club at a time):
//   ?club_id=N                  make club N's crest from the URL in clubs.crest
//   &from=<url>                 use a better original instead (only
//                               https://coachsmart.app/crests/*.png or this
//                               project's crests bucket)
//   &size=256..1024             output size, default 512
//   &raw=1                      store the `from` file byte for byte (already
//                               edged by hand, e.g. tools/crest-edge/bake.py)
// Without club_id it does every club whose crest is not yet an -e.png.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { decode, Image } from "https://deno.land/x/imagescript@1.3.0/mod.ts";

const EDGE = 0.025;
const BUCKET_URL = "https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/crests/";

function trimBox(a: Uint8ClampedArray, W: number, H: number) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (a[(y * W + x) * 4 + 3] > 16) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// Premultiplied float RGBA of the box (x0,y0,w,h) scaled to tw x th.
function scale(src: Uint8ClampedArray, W: number, x0: number, y0: number, w: number, h: number, tw: number, th: number) {
  const out = new Float32Array(tw * th * 4);
  const sx = w / tw, sy = h / th;
  const px = (x: number, y: number, c: number) => {
    const i = ((y0 + y) * W + x0 + x) * 4, a = src[i + 3] / 255;
    return c === 3 ? a : (src[i + c] / 255) * a;
  };
  for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
    const o = (ty * tw + tx) * 4;
    if (sx >= 1) { // area average
      const ax = tx * sx, bx = ax + sx, ay = ty * sy, by = ay + sy;
      let tot = 0; const acc = [0, 0, 0, 0];
      for (let y = Math.floor(ay); y < Math.min(h, Math.ceil(by)); y++) {
        const wy = Math.min(by, y + 1) - Math.max(ay, y);
        for (let x = Math.floor(ax); x < Math.min(w, Math.ceil(bx)); x++) {
          const wgt = wy * (Math.min(bx, x + 1) - Math.max(ax, x));
          for (let c = 0; c < 4; c++) acc[c] += px(x, y, c) * wgt;
          tot += wgt;
        }
      }
      for (let c = 0; c < 4; c++) out[o + c] = acc[c] / tot;
    } else { // bilinear
      const fx = Math.min(w - 1, Math.max(0, (tx + 0.5) * sx - 0.5)), fy = Math.min(h - 1, Math.max(0, (ty + 0.5) * sy - 0.5));
      const xa = Math.floor(fx), ya = Math.floor(fy), xb = Math.min(w - 1, xa + 1), yb = Math.min(h - 1, ya + 1);
      const dx = fx - xa, dy = fy - ya;
      for (let c = 0; c < 4; c++) {
        out[o + c] = (px(xa, ya, c) * (1 - dx) + px(xb, ya, c) * dx) * (1 - dy) + (px(xa, yb, c) * (1 - dx) + px(xb, yb, c) * dx) * dy;
      }
    }
  }
  return out;
}

// Clears bits of the crest smaller than 0.2% of it (stray specks).
function dropSpecks(img: Float32Array, S: number) {
  const n = S * S, seen = new Uint8Array(n), stack = new Int32Array(n);
  const on = (i: number) => img[i * 4 + 3] > 0.06;
  let total = 0;
  for (let i = 0; i < n; i++) if (on(i)) total++;
  const comp: number[] = [];
  for (let s = 0; s < n; s++) {
    if (seen[s] || !on(s)) continue;
    comp.length = 0; let top = 0; stack[top++] = s; seen[s] = 1;
    while (top) {
      const i = stack[--top]; comp.push(i);
      const x = i % S, y = (i / S) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= S || yy >= S) continue;
        const j = yy * S + xx;
        if (!seen[j] && on(j)) { seen[j] = 1; stack[top++] = j; }
      }
    }
    if (comp.length < 0.002 * total) for (const i of comp) img.fill(0, i * 4, i * 4 + 4);
  }
}

// Squared Euclidean distance transform (Felzenszwalb), 1D pass.
function edt1(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}

function edged(src: Image, S: number): Image {
  const box = trimBox(src.bitmap, src.width, src.height);
  if (!box) throw new Error("crest is empty");
  const r = S * EDGE, pad = Math.ceil(r + 2), inner = S - 2 * pad;
  const sc = Math.min(inner / box.w, inner / box.h);
  const w = Math.max(1, Math.round(box.w * sc)), h = Math.max(1, Math.round(box.h * sc));
  const part = scale(src.bitmap, src.width, box.x0, box.y0, box.w, box.h, w, h);
  const img = new Float32Array(S * S * 4), ox = (S - w) >> 1, oy = (S - h) >> 1;
  for (let y = 0; y < h; y++) img.set(part.subarray(y * w * 4, (y + 1) * w * 4), ((oy + y) * S + ox) * 4);
  dropSpecks(img, S);
  // distance from every pixel to the crest
  const INF = 1e12, g = new Float64Array(S * S);
  for (let i = 0; i < S * S; i++) g[i] = img[i * 4 + 3] > 0.5 ? 0 : INF;
  const f = new Float64Array(S), d = new Float64Array(S), v = new Int32Array(S), z = new Float64Array(S + 1);
  for (let x = 0; x < S; x++) {
    for (let y = 0; y < S; y++) f[y] = g[y * S + x];
    edt1(f, S, d, v, z);
    for (let y = 0; y < S; y++) g[y * S + x] = d[y];
  }
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) f[x] = g[y * S + x];
    edt1(f, S, d, v, z);
    for (let x = 0; x < S; x++) g[y * S + x] = d[x];
  }
  const out = new Image(S, S), b = out.bitmap;
  for (let i = 0; i < S * S; i++) {
    const a = img[i * 4 + 3];
    const e = Math.max(a, Math.min(1, Math.max(0, r + 0.5 - Math.sqrt(g[i]))));
    const oa = a + e * (1 - a);
    for (let c = 0; c < 3; c++) {
      const col = oa > 0 ? (img[i * 4 + c] + e * (1 - a)) / oa : 0;
      b[i * 4 + c] = Math.round(Math.min(1, col) * 255);
    }
    b[i * 4 + 3] = Math.round(oa * 255);
  }
  return out;
}

async function run(sb: ReturnType<typeof createClient>, clubId: number, crest: string, S: number, raw: boolean) {
  const r = await fetch(crest);
  if (!r.ok) return { clubId, error: "fetch " + r.status };
  const src = new Uint8Array(await r.arrayBuffer());
  const bytes = raw ? src : await edged((await decode(src)) as Image, S).encode(9);
  const path = `club-${clubId}-e.png`;
  const up = await sb.storage.from("crests").upload(path, bytes, {
    contentType: "image/png", cacheControl: "31536000", upsert: true,
  });
  if (up.error) return { clubId, error: "upload: " + up.error.message };
  const publicUrl = sb.storage.from("crests").getPublicUrl(path).data.publicUrl;
  const upd = await sb.from("clubs").update({ crest: publicUrl }).eq("club_id", clubId);
  if (upd.error) return { clubId, error: "update: " + upd.error.message };
  return { clubId, publicUrl, from: crest, bytes: bytes.length };
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const only = Number(url.searchParams.get("club_id") || 0);
  const from = url.searchParams.get("from") || "";
  const raw = url.searchParams.get("raw") === "1";
  const size = Number(url.searchParams.get("size") || 512);
  if ((from || raw) && !only) return new Response("from/raw need club_id", { status: 400 });
  if (raw && !from) return new Response("raw needs from", { status: 400 });
  if (from && !/^https:\/\/coachsmart\.app\/crests\/[\w.-]+\.png$/.test(from) && !(from.startsWith(BUCKET_URL) && /^[\w.-]+\.png$/.test(from.slice(BUCKET_URL.length)))) {
    return new Response("from must be a coachsmart.app/crests or crests bucket png", { status: 400 });
  }
  if (!(size >= 256 && size <= 1024)) return new Response("size 256-1024", { status: 400 });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let q = sb.from("clubs").select("club_id, crest").not("crest", "is", null).order("club_id");
  if (only) q = q.eq("club_id", only);
  const { data, error } = await q;
  if (error) return new Response(error.message, { status: 500 });
  const out = [];
  for (const c of data ?? []) {
    if (!only && /-e\.png$/.test(c.crest)) { out.push({ clubId: c.club_id, skipped: "already edged" }); continue; }
    try { out.push(await run(sb, c.club_id, from || c.crest, size, raw)); }
    catch (e) { out.push({ clubId: c.club_id, error: String(e) }); }
  }
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
});
