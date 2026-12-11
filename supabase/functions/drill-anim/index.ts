// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: animated drills for any game (Ken 2026-12-11, "Build it now").
//
//   GET  /functions/v1/drill-anim?id=N            the game's saved choreography script
//                                                 (website/drills/anim.js plays it).
//                                                 Public games: anyone. Club games: only a
//                                                 signed-in coach/admin of that club (Bearer JWT).
//   GET  /functions/v1/drill-anim?id=N&status=1   { status, error, updated_at } (no script)
//   POST /functions/v1/drill-anim  { id }         make (or remake) the animation in the background.
//                                                 AI users only (users.ai_features), like the
//                                                 drawing tool: Fable reads the game's pictures,
//                                                 setup and How to Play and writes the script.
//
// The script is checked in code (ball holders, overlapping players) and sent back to Fable once
// with the problems found. Rows live in public.game_animations (RLS on, no policies).
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { aiFetch } from "../_shared/ai-usage.ts";
import { ANIM_PROMPT, ANIM_SCHEMA, checkScript, normalise } from "./script.ts";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const MODEL = Deno.env.get("DRILL_ANIM_MODEL") ?? "claude-fable-5-2";
const EFFORT = Deno.env.get("DRILL_ANIM_EFFORT") ?? "high";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200, cache = false) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": cache && status === 200 ? "public, max-age=120" : "no-store" },
  });

const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

async function userFrom(req: Request) {
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt || jwt.split(".").length !== 3) return null;
  const { data } = await db().auth.getUser(jwt);
  return data?.user ? { id: data.user.id, jwt } : null;
}

// A service-role token (signed in the database, as the cron jobs do) may start a job too: the
// token is checked by reading a table only the service role can read.
async function isService(req: Request): Promise<boolean> {
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  try {
    const p = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (p.role !== "service_role") return false;
  } catch { return false; }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false },
  });
  const { error } = await sb.from("game_animations").select("game_id").limit(1);
  return !error;
}

async function coachClubs(jwt: string): Promise<number[]> {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false },
  });
  const { data } = await sb.rpc("my_coach_clubs");
  return (data ?? []).map((r: any) => Number(r.club_id));
}

async function imageB64(url: string): Promise<{ data: string; media_type: string } | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const ct = (r.headers.get("content-type") || "image/png").split(";")[0];
    const media_type = ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(ct) ? ct : "image/png";
    const buf = new Uint8Array(await r.arrayBuffer());
    let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { data: btoa(s), media_type };
  } catch { return null; }
}

function pngSize(b64: string): [number, number] {
  try {
    const bin = atob(b64.slice(0, 200000)); const b = (i: number) => bin.charCodeAt(i);
    if (b(0) === 0x89) return [(b(16) << 24) | (b(17) << 16) | (b(18) << 8) | b(19), (b(20) << 24) | (b(21) << 16) | (b(22) << 8) | b(23)];
    if (b(0) === 0xff) {
      let i = 2;
      while (i + 9 < bin.length) {
        if (b(i) !== 0xff) { i++; continue; }
        const m = b(i + 1);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [(b(i + 7) << 8) | b(i + 8), (b(i + 5) << 8) | b(i + 6)];
        i += 2 + ((b(i + 2) << 8) | b(i + 3));
      }
    }
  } catch { /* */ }
  return [1000, 1000];
}

async function callFable(messages: any[], effort = EFFORT) {
  const res = await aiFetch("drill-anim", ANTHROPIC_URL, {
    method: "POST",
    headers: { "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL, max_tokens: 48000, thinking: { type: "adaptive" },
      output_config: { effort, format: { type: "json_schema", schema: ANIM_SCHEMA } },
      messages,
    }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  console.log("drill-anim", MODEL, effort, "stop:", j?.stop_reason, "usage:", JSON.stringify(j?.usage));
  const text = (j?.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
  return { text, raw: JSON.parse(text) };
}

async function generate(id: number, effort = EFFORT) {
  const sb = db();
  const { data: g } = await sb.from("games")
    .select("game_id, game_name, game_setup, game_how_to_play, game_teaching_points, game_variations, game_image, game_images, game_code, sport_id")
    .eq("game_id", id).maybeSingle();
  if (!g) throw new Error("No such game");
  // Pictures: the phase pictures when there are several, else the cover drawing.
  const phasePics: any[] = Array.isArray(g.game_images) && g.game_images.length > 1 ? g.game_images : [];
  const pics = phasePics.length ? phasePics.map((p: any, i: number) => ({ url: p.url, label: p.label || `Phase ${i + 1}` }))
    : g.game_image ? [{ url: g.game_image, label: "" }] : [];
  const imgs = (await Promise.all(pics.map((p) => imageB64(p.url)))).map((im, i) => im ? { ...im, label: pics[i].label } : null).filter(Boolean) as any[];
  if (!imgs.length) throw new Error("This game has no drawing to animate");
  const sizes = imgs.map((im) => pngSize(im.data));
  const codes = (g.game_code ?? []).map((c: any) => String(c).toLowerCase());
  const hurling = codes.some((c: string) => c.includes("hurl") || c.includes("camog"));
  const sport = g.sport_id === 2 ? "soccer" : g.sport_id === 3 ? "rugby" : hurling && !codes.some((c: string) => c.includes("foot")) ? "hurling/camogie" : "gaelic football";
  const text = [
    `Game: ${g.game_name}`, `Sport: ${sport}`,
    imgs.length > 1 ? `There are ${imgs.length} pictures, one per phase, in order: ${imgs.map((im, i) => `${i + 1}. ${im.label}`).join("; ")}.` : "",
    `Picture sizes (width x height): ${sizes.map((s) => `${s[0]}x${s[1]}`).join(", ")}`,
    `Setup:\n${g.game_setup || "-"}`, `How to play:\n${g.game_how_to_play || "-"}`,
    `Teaching points:\n${g.game_teaching_points || "-"}`, g.game_variations ? `Variations:\n${g.game_variations}` : "",
  ].filter(Boolean).join("\n\n");
  const first = [{
    role: "user",
    content: [
      ...imgs.map((im) => ({ type: "image", source: { type: "base64", media_type: im.media_type, data: im.data } })),
      { type: "text", text: ANIM_PROMPT(sport) + "\n\nTHE GAME\n" + text },
    ],
  }];
  let out = await callFable(first, effort);
  let script = normalise(out.raw, g, sizes[0]);
  let issues = checkScript(script);
  console.log("drill-anim check 1:", issues.length, JSON.stringify(issues.slice(0, 12)));
  if (issues.length) {
    // One fix round with the problems the check found.
    out = await callFable([...first, { role: "assistant", content: [{ type: "text", text: out.text }] },
      { role: "user", content: [{ type: "text", text: `A check of your script found these problems. Give the whole script again with them fixed, changing nothing else:\n- ${issues.slice(0, 25).join("\n- ")}` }] }], effort);
    script = normalise(out.raw, g, sizes[0]);
    issues = checkScript(script);
    console.log("drill-anim check 2:", issues.length, JSON.stringify(issues.slice(0, 12)));
  }
  return { script, issues };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = db();
    if (req.method === "GET") {
      const url = new URL(req.url);
      const id = Number(url.searchParams.get("id"));
      if (!Number.isInteger(id) || id <= 0) return json({ error: "No game" }, 400);
      const { data: g } = await sb.from("games").select("club_id, is_active").eq("game_id", id).maybeSingle();
      if (!g) return json({ error: "No game" }, 404);
      if (g.club_id != null) {
        const u = await userFrom(req);
        if (!u) return json({ error: "Sign in to see this club's drill" }, 401);
        const clubs = await coachClubs(u.jwt);
        if (!clubs.includes(Number(g.club_id))) return json({ error: "This drill is for the club's coaches" }, 403);
      }
      const { data: a } = await sb.from("game_animations").select("status, error, script, updated_at").eq("game_id", id).maybeSingle();
      if (url.searchParams.get("status")) return json({ status: a?.status ?? "none", error: a?.error ?? null, updated_at: a?.updated_at ?? null });
      if (!a?.script) return json({ error: "No animation yet", status: a?.status ?? "none" }, 404);
      return json({ script: a.script }, 200, g.club_id == null);
    }

    if (req.method === "POST") {
      const service = await isService(req);
      const u = service ? { id: null as any, jwt: "" } : await userFrom(req);
      if (!u) return json({ error: "Sign in" }, 401);
      if (!service) {
        const { data: me } = await sb.from("users").select("ai_features").eq("user_id", u.id).maybeSingle();
        if (!me?.ai_features) return json({ error: "Animation making is not switched on for your account" }, 403);
      }
      const { id, effort: wantEffort, test } = await req.json();
      // Cost tests (service only): another thinking effort, result kept apart in game_animation_tests.
      const effort = service && ["low", "medium", "high"].includes(wantEffort) ? wantEffort : EFFORT;
      if (service && test) {
        const job = (async () => {
          try { const { script, issues } = await generate(Number(id), effort); await sb.from("game_animation_tests").insert({ game_id: Number(id), effort, script, issues }); }
          catch (e) { await sb.from("game_animation_tests").insert({ game_id: Number(id), effort, issues: [String(e).slice(0, 500)] }); }
        })();
        // @ts-ignore EdgeRuntime is provided by Supabase
        if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(job); else await job;
        return json({ status: "testing", effort }, 202);
      }
      if (!Number.isInteger(Number(id))) return json({ error: "No game" }, 400);
      const gid = Number(id);
      const { data: cur } = await sb.from("game_animations").select("status, updated_at").eq("game_id", gid).maybeSingle();
      if (cur?.status === "working" && Date.now() - Date.parse(cur.updated_at) < 6 * 60_000) return json({ status: "working" });
      await sb.from("game_animations").upsert({ game_id: gid, status: "working", error: null, updated_at: new Date().toISOString(), made_by: u.id });
      const job = (async () => {
        try {
          const { script, issues } = await generate(gid, effort);
          await sb.from("game_animations").upsert({ game_id: gid, status: "ready", error: issues.length ? `check: ${issues.slice(0, 5).join("; ")}` : null, script, updated_at: new Date().toISOString(), made_by: u.id });
          // The game page shows "Watch animation" for a play.html link; set it when the game has no video yet.
          const { data: g } = await sb.from("games").select("game_video").eq("game_id", gid).maybeSingle();
          if (!g?.game_video) await sb.from("games").update({ game_video: `https://coachsmart.app/drills/play.html?game=${gid}` }).eq("game_id", gid);
        } catch (e) {
          console.error("drill-anim failed", gid, String(e));
          await sb.from("game_animations").upsert({ game_id: gid, status: "failed", error: String(e).slice(0, 500), updated_at: new Date().toISOString(), made_by: u.id });
        }
      })();
      // @ts-ignore EdgeRuntime is provided by Supabase
      if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(job); else await job;
      return json({ status: "working" }, 202);
    }
    return json({ error: "Method not allowed" }, 405);
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
