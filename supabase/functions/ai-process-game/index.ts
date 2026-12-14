// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { aiFetch } from "../_shared/ai-usage.ts";

// Requires GEMINI_API_KEY set as a Supabase secret:
//   supabase secrets set GEMINI_API_KEY=AIza...

// Model is read from a Supabase secret so it can be updated without a code deploy.
// To change: supabase secrets set GEMINI_MODEL=gemini-x.y-flash && supabase functions deploy ai-process-game
const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";
const GEMINI_URL   = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Can delete any game (Ken, 2026-11-02).
const GAME_ADMINS = ["ken.darcy@gmail.com"];


// ── Multi-sport (Ken, 2026-11-14) ────────────────────────────────────────────
// A game tagged Soccer or Rugby (only the v3 app sends these codes) gets the
// prompts in that sport's words. Any other request (v2, GAA) is unchanged.
type DrillSport = "Soccer" | "Rugby";
const SPORT_SKILLS: Record<DrillSport, string[]> = {
  Soccer: ["Passing", "First Touch", "Dribbling", "Shooting", "Heading", "Tackling", "Defending", "Goalkeeping"],
  Rugby: ["Passing", "Catching", "Tackling", "Rucking", "Evasion", "Running Lines", "Kicking", "Contact"],
};
function drillSport(codes: unknown): DrillSport | null {
  const list = (Array.isArray(codes) ? codes : codes ? [codes] : []).map((c) => String(c).toLowerCase());
  if (list.includes("soccer")) return "Soccer";
  if (list.includes("rugby")) return "Rugby";
  return null;
}
function forSport(prompt: string, sport: DrillSport | null): string {
  if (!sport) return prompt;
  const name = sport === "Soccer" ? "soccer" : "rugby union";
  return prompt
    .replace(/GAA \(Gaelic Athletic Association\)/g, name)
    .replace(/\bGAA\b/g, name)
    .replace(/exactly one of "Football", "Hurling", or "Camogie"\. Infer from context if not stated\./, `exactly "${sport}".`)
    .replace(/\["Handpass","Kick Pass","Catching","Solo","Shooting","Tackling","Blocking","Fielding"\]/, JSON.stringify(SPORT_SKILLS[sport]))
    .replace(/hand-passes/g, "passes")
    + `\n\nThis is a ${name} drill: use ${name} terms only, never GAA words (no hand pass, solo, puck-out, sliotar, 45 or 65).`;
}

// ── Call 1: interpret the drill, clean the text, produce a precise spatial description ──
const TEXT_PROMPT = `You are a GAA (Gaelic Athletic Association) coaching assistant.
Process the coaching drill and return a JSON object with exactly these fields:

- game_name: Short clear drill name, 3-6 words, 25 characters or fewer where possible
- game_setup: Setup instructions. Each point on its own line. Include number of players, equipment (cones, balls), and pitch area dimensions.
- game_how_to_play: Numbered step-by-step instructions. Each step on its own line. Clear, concise, coach-friendly.
- game_variations: 2-3 progressions to increase or decrease difficulty. Each on its own line.
- game_teaching_points: 3-5 key coaching cues — what to watch for and emphasise. Each on its own line.
- spatial_description: A precise overhead-view description of the drill layout for diagram purposes.
  Write it as a clear, unambiguous spatial narrative:
  - Describe each player's starting position using compass-style language: top-centre, middle-left, bottom-right etc.
  - Describe each cone's position the same way.
  - Then describe every movement: who passes to whom, who runs where, in sequence.
  - Be explicit: "Player 1 starts at the top-centre holding the ball. Player 2 is at the middle-left.
    Player 3 is at the middle-right. Two cones are placed at the bottom-left and bottom-right.
    Player 1 hand-passes to Player 2. Player 2 runs towards the bottom-left cone."
  - Do not describe tactics or teaching points here — only positions and movements.`;

// ── split_voice: parse a spoken description (+ optional diagram) into structured drill fields ─────
const SPLIT_VOICE_PROMPT = `You are a GAA (Gaelic Athletic Association) coaching assistant.

A coach has described a game or drill by speaking aloud. A diagram or sketch image may also be provided — if so, use it to understand the spatial layout and player positions.

Extract and structure the content into exactly these fields:

- game_name: A short, descriptive name for the drill (3–6 words, 25 characters or fewer).
- game_setup: Setup instructions — number of players, equipment (cones, balls), pitch area, starting positions.
- game_how_to_play: Numbered step-by-step instructions for how the drill or game works.
- game_variations: Progressions to make the drill easier or harder. If none mentioned, suggest 2 sensible ones.
- game_teaching_points: Key coaching cues and points to watch for. If none mentioned, suggest 3 relevant ones.
- suggested_ages: JSON array of age groups this drill suits. Choose from: ["U6","U8","U10","U12","U14","U16","U18","Adult"].
- suggested_sport: The most likely sport — exactly one of "Football", "Hurling", or "Camogie". Infer from context if not stated.
- suggested_skills: JSON array of skills this drill develops. Choose from: ["Handpass","Kick Pass","Catching","Solo","Shooting","Tackling","Blocking","Fielding"].
- suggested_type: The single best category for this activity — exactly one of "Game", "Drill", "Skill", "Warmup", "Video". Use "Game" for competitive small-sided games or tag games; "Drill" for repetitive technique practice with movement patterns; "Skill" for isolated individual technique work (e.g. kicking at a target, soloing relay); "Warmup" for low-intensity openers; "Video" only if the content is purely a video resource.

Return ONLY a JSON object with exactly these nine fields. Use line breaks (\\n) between numbered steps and bullet points.
If any field is not clearly covered, use your GAA coaching knowledge to generate sensible content.`;

// ── Polish action: fix spelling/grammar/formatting only ──────────────────────
const POLISH_PROMPT = `You are a GAA coaching content editor.

You will receive fields from a coaching drill that a coach has typed out. Your job is to:
- Fix spelling mistakes, grammar, and punctuation
- Format each field with bullet points or numbered lists where appropriate for readability
- Do NOT change the meaning, add new content, or rewrite the substance
- Keep the coach's own words and style — just clean them up
- If game_name is over 25 characters, shorten it while preserving the meaning

Return ONLY a JSON object with exactly these fields (all strings):
{
  "game_name": "...",
  "game_setup": "...",
  "game_how_to_play": "...",
  "game_variations": "...",
  "game_teaching_points": "..."
}

If a field is null or empty, return an empty string for it.
Use line breaks (\\n) between bullet points and numbered steps.`;

// ── Revise-with-feedback action ───────────────────────────────────────────────
const REVISE_FEEDBACK_PROMPT = `You are an expert GAA coaching content writer helping a coach revise a drill or game description.

You will receive the current draft fields and a piece of feedback from the coach. Your job is to apply the feedback to improve the draft:
- Make only the changes the feedback asks for — do not rewrite everything from scratch
- Keep the coach's own style and language where it is already good
- If the feedback is vague (e.g. "make it shorter"), apply that to the whole draft proportionally
- Maintain clear, coach-friendly language suitable for GAA coaches at all levels
- Keep game_name concise (3–6 words, 25 characters or fewer)

Return ONLY a JSON object with exactly these five fields (all strings):
{
  "game_name": "...",
  "game_setup": "...",
  "game_how_to_play": "...",
  "game_variations": "...",
  "game_teaching_points": "..."
}

Use line breaks (\\n) between bullet points and numbered steps. If a field is empty, return an empty string.`;

// ── Rewrite action: fuller AI rewrite in coaching language ───────────────────
const REWRITE_PROMPT = `You are an expert GAA coaching content writer.

You will receive fields from a coaching drill. Your job is to rewrite them as a polished, professional coaching resource:
- Rewrite in clear, coach-friendly language suitable for GAA coaches at all levels
- Format game_setup as a bulleted list covering players, equipment, and area
- Format game_how_to_play as a numbered step-by-step sequence
- Format game_variations as a short bulleted list of progressions (easier and harder options)
- Format game_teaching_points as a bulleted list of coaching cues — what to look for and emphasise
- Improve clarity and structure while keeping all the key content and intent from the original
- Generate a concise, descriptive game_name (3-6 words, 25 characters or fewer) if the original is vague or missing; shorten any existing name that exceeds 25 characters

Return ONLY a JSON object with exactly these fields (all strings):
{
  "game_name": "...",
  "game_setup": "...",
  "game_how_to_play": "...",
  "game_variations": "...",
  "game_teaching_points": "..."
}

Use line breaks (\\n) between bullet points and numbered steps.`;

// ── Call 0: suitability check for uploaded documents ─────────────────────
const SUITABILITY_PROMPT = `You are a GAA coaching content moderator. A coach has uploaded a document to convert into a structured game or drill record.

Review the content and decide: does this document contain a GAA or sports coaching game, drill, or session plan?

Return ONLY this JSON:
{
  "suitable": true,
  "reason": "one sentence explaining your decision",
  "title_hint": "name of the main game or drill if identifiable, otherwise null"
}

A document IS suitable if it contains:
- A specific game or drill with setup instructions or rules
- A training session plan with coaching activities
- An exercise with objectives or teaching points
- Session notes that describe how to run games or drills

A document is NOT suitable if it is:
- An invoice, receipt, contract or financial document
- A personal letter, email or chat log unrelated to coaching
- A fixture list, results sheet, or squad list with no drill content
- A general presentation unrelated to sports or coaching
- Entirely off-topic

Set "suitable": false and explain in "reason" if not suitable.`;

// ── Call 2: translate the precise spatial description into a zone layout ──
const LAYOUT_PROMPT = `You are converting a GAA drill spatial description into a structured zone layout JSON.

Zone grid — use ONLY these exact zone keys (3 columns × 5 rows on a portrait pitch):
  tl  tc  tr    ← top row
  ul  uc  ur    ← upper-middle row
  ml  mc  mr    ← middle row
  ll  lc  lr    ← lower-middle row
  bl  bc  br    ← bottom row

Return ONLY this JSON structure (nothing else):
{
  "players": [ { "id": 1, "zone": "tc", "label": "1" }, ... ],
  "cones":   [ { "id": 1, "zone": "bl" }, ... ],
  "moves":   [ { "from": "p1", "to": "p2", "type": "pass" }, ... ]
}

Rules:
- Player ids are integers starting at 1. Cone ids are integers starting at 1.
- moves.from and moves.to use prefix "p" for players (p1, p2...) and "c" for cones (c1, c2...)
- move type must be exactly one of: "pass", "kick", "run"
- Spread players across the full pitch — avoid clustering in the centre zones
- Every player and cone mentioned in the description must appear in the output`;

// ── Shared Gemini caller with retry ──────────────────────────────────────────

async function callGemini(
  apiKey: string,
  systemPrompt: string,
  parts: any[],
  jsonMode = true,
): Promise<string> {
  const body = JSON.stringify({
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [{ parts }],
    generationConfig: {
      maxOutputTokens: 8192,
      temperature: 0.3,
      ...(jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  });

  let res: Response | null = null;
  let errText = "";

  for (let attempt = 1; attempt <= 3; attempt++) {
    res = await aiFetch("ai-process-game", `${GEMINI_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (res.ok) break;
    errText = await res.text();
    const retryable = res.status === 503 || res.status === 429;
    console.warn(`Gemini attempt ${attempt} failed (${res.status}):`, errText.slice(0, 200));
    if (!retryable || attempt === 3) break;
    await new Promise(r => setTimeout(r, attempt * 1500));
  }

  if (!res!.ok) {
    console.error("Gemini API error:", errText);
    throw new Error(`Gemini API error ${res!.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res!.json();
  const text = (data.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();

  if (!text) {
    const reason = data.candidates?.[0]?.finishReason || "unknown";
    throw new Error(`Gemini returned empty response (finishReason: ${reason})`);
  }

  return text;
}

function parseJson(raw: string): any {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

// ── Handler ───────────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // ── save_game: upload image + insert into games table ─────────────────────
    if (action === "save_game") {
      const SUPABASE_URL      = Deno.env.get("SUPABASE_URL")!;
      const SERVICE_ROLE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const sb = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

      // Verify the caller's JWT
      const authHeader = req.headers.get("Authorization") || "";
      const jwt = authHeader.replace(/^Bearer\s+/i, "");
      const { data: { user }, error: userErr } = await sb.auth.getUser(jwt);
      if (userErr || !user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Look up user's default_club server-side
      const { data: userData } = await sb.from("users").select("default_club").eq("user_id", user.id).maybeSingle();
      const defaultClub = userData?.default_club ?? null;

      const {
        game_name, game_age, game_code, game_skill, game_type,
        game_setup, game_how_to_play, game_variations, game_teaching_points,
        image_base64, image_mime_type, game_video,
        details_image_base64, details_image_mime_type, phase_images,
      } = body;

      if (!game_name?.trim()) {
        return new Response(JSON.stringify({ error: "game_name is required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Upload image to Storage if provided
      let imageUrl: string | null = null;
      if (image_base64 && image_mime_type) {
        const ext  = image_mime_type === "image/png" ? "png" : "jpg";
        const path = `games/${user.id}-${Date.now()}.${ext}`;
        const bytes = Uint8Array.from(atob(image_base64), (c) => c.charCodeAt(0));
        const { error: uploadErr } = await sb.storage
          .from("coachsmartimages")
          .upload(path, bytes, { contentType: image_mime_type });
        if (uploadErr) {
          console.error("Image upload failed:", uploadErr);
        } else {
          const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
          const { data: signed } = await sb.storage
            .from("coachsmartimages")
            .createSignedUrl(path, TEN_YEARS);
          imageUrl = signed?.signedUrl ?? null;
        }
      }

      // The original picture from an imported document, kept beside our redrawn diagram.
      let detailsUrl: string | null = null;
      if (details_image_base64 && /^image\/(png|jpeg|gif|webp)$/.test(details_image_mime_type || "")) {
        const ext = details_image_mime_type === "image/png" ? "png" : details_image_mime_type === "image/gif" ? "gif" : details_image_mime_type === "image/webp" ? "webp" : "jpg";
        const path = `games/${user.id}-${Date.now()}-orig.${ext}`;
        const bytes = Uint8Array.from(atob(details_image_base64), (c) => c.charCodeAt(0));
        const { error: upErr } = await sb.storage.from("coachsmartimages").upload(path, bytes, { contentType: details_image_mime_type });
        if (!upErr) {
          const { data: signed } = await sb.storage.from("coachsmartimages").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
          detailsUrl = signed?.signedUrl ?? null;
        } else console.error("Original picture upload failed:", upErr);
      }

      // A drill with phases (Ken 2026-12-10): one picture per phase, in order, each with
      // its label ("Phase 2: Add defenders"), into games.game_images. game_image stays the cover.
      const gameImages: Array<Record<string, unknown>> = [];
      if (Array.isArray(phase_images)) {
        const stamp = Date.now();
        for (const [i, p] of phase_images.slice(0, 4).entries()) {
          const mime = String(p?.mimeType || p?.mime_type || "");
          if (!p?.base64 || !/^image\/(png|jpeg)$/.test(mime)) continue;
          const bytes = Uint8Array.from(atob(p.base64), (c) => c.charCodeAt(0));
          const path = `games/${user.id}-${stamp}-p${i + 1}.${mime === "image/png" ? "png" : "jpg"}`;
          const { error: upErr } = await sb.storage.from("coachsmartimages").upload(path, bytes, { contentType: mime });
          if (upErr) { console.error("Phase picture upload failed:", upErr); continue; }
          const { data: signed } = await sb.storage.from("coachsmartimages").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
          if (!signed?.signedUrl) continue;
          const entry: Record<string, unknown> = { url: signed.signedUrl };
          const label = String(p?.label ?? "").trim().slice(0, 80);
          if (label) entry.label = label;
          if (mime === "image/png" && bytes.length > 24) {
            const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
            entry.w = dv.getUint32(16); entry.h = dv.getUint32(20);
          }
          gameImages.push(entry);
        }
      }

      const toArr = (v: any) => Array.isArray(v) ? v : (v ? [v] : null);

      const { data: game, error: insertErr } = await sb
        .from("games")
        .insert({
          game_name:            game_name.trim(),
          game_age:             toArr(game_age),
          game_code:            toArr(game_code),
          game_skill:           toArr(game_skill),
          game_type:            toArr(game_type),
          game_setup:           game_setup?.trim()           || null,
          game_how_to_play:     game_how_to_play?.trim()     || null,
          game_variations:      game_variations?.trim()      || null,
          game_teaching_points: game_teaching_points?.trim() || null,
          game_image:           imageUrl,
          game_video:           game_video?.trim() || null,
          game_details_image:   detailsUrl,
          ...(gameImages.length >= 2 ? { game_images: gameImages } : {}),
          club_id:              defaultClub,
          created_by:           user.id,
        })
        .select("game_id")
        .single();

      if (insertErr) {
        console.error("Game insert failed:", insertErr);
        return new Response(JSON.stringify({ error: "Failed to save game: " + insertErr.message }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true, game_id: game.game_id }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── update_game: update text fields of a club-owned game ─────────────────
    // ── delete_game: the game, everyone's favourite links, coach notes, picture ──
    // Allowed for the coach who added it, or an admin (Ken) for any game.
    if (action === "delete_game") {
      const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
      const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: { user } } = await sb.auth.getUser(jwt);
      if (!user) return json({ error: "Unauthorized" }, 401);

      const gameId = Number(body.game_id);
      if (!gameId) return json({ error: "game_id is required" }, 400);
      const { data: game } = await sb.from("games").select("game_id, created_by, game_image, game_details_image, game_images").eq("game_id", gameId).maybeSingle();
      if (!game) return json({ error: "Game not found" }, 404);
      const isAdmin = GAME_ADMINS.includes((user.email || "").toLowerCase());
      if (!isAdmin && game.created_by !== user.id) return json({ error: "Only the coach who added this game can delete it" }, 403);

      const { error: linkErr } = await sb.from("user_game_link").delete().eq("game_id", gameId);
      if (linkErr) return json({ error: "Could not remove favourites: " + linkErr.message }, 500);
      const { error: noteErr } = await sb.from("game_coach_notes").delete().eq("game_id", gameId);
      if (noteErr) return json({ error: "Could not remove notes: " + noteErr.message }, 500);
      const { error: delErr } = await sb.from("games").delete().eq("game_id", gameId);
      if (delErr) return json({ error: "Could not delete game: " + delErr.message }, 500);

      // The picture, if it is one of ours (signed or public URL into coachsmartimages).
      const phaseUrls = Array.isArray(game.game_images) ? game.game_images.map((p: any) => String(p?.url || "")) : [];
      const paths = [game.game_image, game.game_details_image, ...phaseUrls]
        .map((u) => /\/object\/(?:sign|public)\/coachsmartimages\/([^?]+)/.exec(u || ""))
        .filter(Boolean).map((m) => decodeURIComponent(m![1]));
      if (paths.length) {
        const { error: rmErr } = await sb.storage.from("coachsmartimages").remove(paths);
        if (rmErr) console.warn("delete_game: picture not removed", rmErr.message);
      }
      console.log("delete_game", gameId, "by", user.id, isAdmin ? "(admin)" : "(creator)");
      return json({ success: true });
    }

    if (action === "update_game") {
      const SUPABASE_URL      = Deno.env.get("SUPABASE_URL")!;
      const SERVICE_ROLE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const sb = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

      const authHeader = req.headers.get("Authorization") || "";
      const jwt = authHeader.replace(/^Bearer\s+/i, "");
      const { data: { user }, error: userErr } = await sb.auth.getUser(jwt);
      if (userErr || !user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const {
        game_id, game_name, game_age, game_code, game_skill, game_type,
        game_setup, game_how_to_play, game_variations, game_teaching_points, game_video,
        image_base64, image_mime_type, game_image_remove,
      } = body;

      if (!game_id) {
        return new Response(JSON.stringify({ error: "game_id is required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Game admins edit every game, public or shared (Ken 2026-12-14).
      const isGameAdmin = GAME_ADMINS.includes((user.email || "").toLowerCase());
      // Otherwise the game must belong to a club and the user be a member of that club
      const { data: gameRow } = await sb.from("games").select("club_id").eq("game_id", game_id).maybeSingle();
      if (!gameRow) {
        return new Response(JSON.stringify({ error: "Game not found" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!isGameAdmin) {
      if (!gameRow.club_id) {
        return new Response(JSON.stringify({ error: "Forbidden: only club-owned games can be edited" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: userMembers } = await sb.from("user_member_link").select("member_id").eq("user_id", user.id);
      const memberIds = (userMembers || []).map((m: any) => m.member_id);
      if (!memberIds.length) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: teamLinks } = await sb.from("member_team_link").select("team_id").in("member_id", memberIds);
      const teamIds = (teamLinks || []).map((t: any) => t.team_id);
      const { count: clubCount } = await sb.from("teams").select("*", { count: "exact", head: true })
        .in("team_id", teamIds).eq("club_id", gameRow.club_id);

      if (!clubCount) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      }

      const toArr = (v: any) => Array.isArray(v) ? v : (v ? [v] : null);
      const updatePayload: Record<string, any> = {
        game_name:            game_name?.trim() || null,
        game_age:             toArr(game_age),
        game_code:            toArr(game_code),
        game_skill:           toArr(game_skill),
        game_type:            toArr(game_type),
        game_setup:           game_setup?.trim()           || null,
        game_how_to_play:     game_how_to_play?.trim()     || null,
        game_variations:      game_variations?.trim()      || null,
        game_teaching_points: game_teaching_points?.trim() || null,
      };
      if (game_video !== undefined) updatePayload.game_video = game_video?.trim() || null;

      // Optional image upload or removal
      let newImageUrl: string | null | undefined = undefined;
      if (image_base64 && image_mime_type) {
        const ext  = image_mime_type === "image/png" ? "png" : "jpg";
        const path = `games/${user.id}-${Date.now()}.${ext}`;
        const bytes = Uint8Array.from(atob(image_base64), (c) => c.charCodeAt(0));
        const { error: uploadErr } = await sb.storage
          .from("coachsmartimages")
          .upload(path, bytes, { contentType: image_mime_type });
        if (!uploadErr) {
          const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
          const { data: signed } = await sb.storage.from("coachsmartimages").createSignedUrl(path, TEN_YEARS);
          newImageUrl = signed?.signedUrl ?? null;
          updatePayload.game_image = newImageUrl;
        }
      } else if (game_image_remove) {
        newImageUrl = null;
        updatePayload.game_image = null;
      }

      const { error: updateErr } = await sb.from("games").update(updatePayload).eq("game_id", game_id);
      if (updateErr) {
        return new Response(JSON.stringify({ error: "Update failed: " + updateErr.message }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const resp: Record<string, any> = { success: true };
      if (newImageUrl !== undefined) resp.game_image = newImageUrl;
      return new Response(JSON.stringify(resp), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── split_voice: voice transcript (+ optional images) → structured drill fields ──
    if (action === "split_voice") {
      const { voice_transcript, game_code, image_base64, image_mime_type, images } = body;
      // The images are the phases of one drill, in order (2 to 4), when set.
      const phases = Number.isInteger(body.phases) && body.phases >= 2 && body.phases <= 4 ? body.phases as number : 0;

      // Accept either new `images` array or legacy single image fields
      const imageList: Array<{base64: string; mimeType: string}> = [];
      if (Array.isArray(images) && images.length > 0) {
        for (const img of images) {
          if (img.base64 && img.mimeType) imageList.push({ base64: img.base64, mimeType: img.mimeType });
        }
      } else if (image_base64 && image_mime_type) {
        imageList.push({ base64: image_base64, mimeType: image_mime_type });
      }

      // Require at least one image or a non-empty voice transcript
      const hasContent = imageList.length > 0 || voice_transcript?.trim();
      if (!hasContent) {
        return new Response(JSON.stringify({ error: "Provide at least one image or a voice transcript" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const codes = (Array.isArray(game_code) ? game_code : game_code ? [game_code] : []) as string[];
      const sport = drillSport(codes);
      const hasFootball = codes.some(c => c.toLowerCase() === "football");
      const hasHurling  = codes.some(c => c.toLowerCase() === "hurling" || c.toLowerCase() === "camogie");
      let sportLine = "";
      if (sport) {
        sportLine = `Sport: ${sport}.`;
      } else if (hasFootball && hasHurling) {
        sportLine = "Sport: Multiple codes.";
      } else if (hasFootball) {
        sportLine = "Sport: Football. Use 'football' when referring to the ball.";
      } else if (hasHurling) {
        const label = codes.filter(c => c.toLowerCase() === "hurling" || c.toLowerCase() === "camogie").join("/");
        sportLine = `Sport: ${label}. Use 'sliotar' when referring to the ball.`;
      }

      const descLine = voice_transcript?.trim()
        ? `Coach's spoken description:\n${voice_transcript.trim()}`
        : "Analyse the image(s) to determine the drill structure and coaching content.";

      const phaseLine = phases && imageList.length === phases
        ? `The ${phases} images are the phases of ONE drill, in order: image 1 is Phase 1, image 2 is Phase 2, and so on. ` +
          `Write one drill. In game_how_to_play number the steps straight through, and begin the first step of each phase with "Phase N: " ` +
          `(for example "4. Phase 2: add a defender in each area"). Also return phase_titles: a JSON array of exactly ${phases} short titles, ` +
          `one per phase in order, 2 to 4 words each and without the word "Phase" (for example ["The pattern", "Add defenders", "2 v 1 game"]).`
        : null;

      const inputText = [sportLine || null, descLine, phaseLine].filter(Boolean).join("\n\n");

      // Build multimodal parts: all images first, then the text prompt
      const parts: any[] = [];
      for (const img of imageList) {
        parts.push({ inlineData: { mimeType: img.mimeType, data: img.base64 } });
      }
      parts.push({ text: inputText });

      let result: any;
      try {
        const raw = await callGemini(apiKey, forSport(SPLIT_VOICE_PROMPT, sport), parts);
        result = parseJson(raw);
      } catch (err) {
        console.error("split_voice failed:", err);
        return new Response(JSON.stringify({ error: "AI processing failed", detail: String(err).slice(0, 200) }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({
        success: true,
        data: {
          game_name:            result.game_name            || "",
          game_setup:           result.game_setup           || "",
          game_how_to_play:     result.game_how_to_play     || "",
          game_variations:      result.game_variations      || "",
          game_teaching_points: result.game_teaching_points || "",
          suggested_ages:       Array.isArray(result.suggested_ages)   ? result.suggested_ages   : [],
          suggested_sport:      typeof result.suggested_sport === "string" ? result.suggested_sport : null,
          suggested_skills:     Array.isArray(result.suggested_skills) ? result.suggested_skills : [],
          suggested_type:       typeof result.suggested_type  === "string" ? result.suggested_type  : null,
          ...(phaseLine ? {
            phase_titles: Array.from({ length: phases }, (_, i) =>
              Array.isArray(result.phase_titles) && typeof result.phase_titles[i] === "string"
                ? result.phase_titles[i].replace(/^\s*phase\s*\d+\s*[:\-–]?\s*/i, "").trim().slice(0, 40) : ""),
          } : {}),
        },
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ── Revise with feedback ──────────────────────────────────────────────────
    if (action === "revise_with_feedback") {
      const { game_name, game_setup, game_how_to_play, game_variations, game_teaching_points, feedback, game_code } = body;
      const sport = drillSport(game_code);

      if (!feedback?.trim()) {
        return new Response(JSON.stringify({ error: "feedback is required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const inputText = [
        game_name?.trim()            ? `Game name: ${game_name.trim()}` : null,
        game_setup?.trim()           ? `Setup:\n${game_setup.trim()}` : null,
        game_how_to_play?.trim()     ? `How to play:\n${game_how_to_play.trim()}` : null,
        game_variations?.trim()      ? `Variations:\n${game_variations.trim()}` : null,
        game_teaching_points?.trim() ? `Teaching points:\n${game_teaching_points.trim()}` : null,
        `\nCoach feedback: ${feedback.trim()}`,
      ].filter(Boolean).join("\n\n");

      let result: any;
      try {
        const raw = await callGemini(apiKey, forSport(REVISE_FEEDBACK_PROMPT, sport), [{ text: inputText }]);
        result = parseJson(raw);
      } catch (err) {
        console.error("revise_with_feedback failed:", err);
        return new Response(JSON.stringify({ error: "AI processing failed", detail: String(err).slice(0, 200) }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({
        success: true,
        data: {
          game_name:            result.game_name            || "",
          game_setup:           result.game_setup           || "",
          game_how_to_play:     result.game_how_to_play     || "",
          game_variations:      result.game_variations      || "",
          game_teaching_points: result.game_teaching_points || "",
        },
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ── Polish / Rewrite actions ──────────────────────────────────────────────
    if (action === "polish" || action === "rewrite") {
      const {
        game_name, game_setup, game_how_to_play, game_variations, game_teaching_points, game_code,
      } = body;

      if (!game_setup?.trim() && !game_how_to_play?.trim()) {
        return new Response(JSON.stringify({ error: "Provide at least game_setup or game_how_to_play" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const codes = (Array.isArray(game_code) ? game_code : game_code ? [game_code] : []) as string[];
      const hasFootball = codes.some(c => c.toLowerCase() === "football");
      const hasHurling  = codes.some(c => c.toLowerCase() === "hurling" || c.toLowerCase() === "camogie");
      let sportLine = "";
      if (hasFootball && hasHurling) {
        sportLine = "Sport: Multiple codes. Use 'football' or 'sliotar' as appropriate when referring to the ball.";
      } else if (hasFootball) {
        sportLine = "Sport: Football. Use 'football' when referring to the ball.";
      } else if (hasHurling) {
        const label = codes.filter(c => c.toLowerCase() === "hurling" || c.toLowerCase() === "camogie").join("/");
        sportLine = `Sport: ${label}. Use 'sliotar' when referring to the ball.`;
      }

      const inputText = [
        sportLine                    ? sportLine : null,
        game_name?.trim()            ? `Game name: ${game_name.trim()}` : null,
        game_setup?.trim()           ? `Setup:\n${game_setup.trim()}` : null,
        game_how_to_play?.trim()     ? `How to play:\n${game_how_to_play.trim()}` : null,
        game_variations?.trim()      ? `Variations:\n${game_variations.trim()}` : null,
        game_teaching_points?.trim() ? `Teaching points:\n${game_teaching_points.trim()}` : null,
      ].filter(Boolean).join("\n\n");

      const prompt = action === "polish" ? POLISH_PROMPT : REWRITE_PROMPT;

      let result: any;
      try {
        const raw = await callGemini(apiKey, prompt, [{ text: inputText }]);
        result = parseJson(raw);
      } catch (err) {
        console.error(`${action} action failed:`, err);
        return new Response(JSON.stringify({ error: "AI processing failed", detail: String(err).slice(0, 200) }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({
        success: true,
        data: {
          game_name:            result.game_name            || "",
          game_setup:           result.game_setup           || "",
          game_how_to_play:     result.game_how_to_play     || "",
          game_variations:      result.game_variations      || "",
          game_teaching_points: result.game_teaching_points || "",
        },
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ── Legacy image/document processing ─────────────────────────────────────
    const {
      image_base64, image_mime_type, description, game_type, game_age, game_name,
      document_text, document_base64, document_mime_type,
    } = body;

    const isDocMode = !!(document_text || document_base64);

    if (!isDocMode && !description?.trim() && !image_base64) {
      return new Response(JSON.stringify({ error: "Provide a description, image, or document" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Document mode: suitability check first ────────────────────────────────
    let docTitleHint: string | null = null;
    if (isDocMode) {
      const suitParts: any[] = [];
      if (document_base64 && document_mime_type) {
        suitParts.push({ inline_data: { mime_type: document_mime_type, data: document_base64 } });
        suitParts.push({ text: "Review this document for coaching suitability." });
      } else {
        suitParts.push({ text: `Document content:\n\n${document_text}` });
      }

      let suitResult: any = { suitable: true };
      try {
        const raw = await callGemini(apiKey, SUITABILITY_PROMPT, suitParts);
        suitResult = parseJson(raw);
      } catch (err) {
        console.warn("Suitability check failed — proceeding:", err);
      }

      if (!suitResult.suitable) {
        return new Response(
          JSON.stringify({
            success: false,
            suitable: false,
            reason: suitResult.reason || "This document does not appear to contain a coaching game or drill.",
          }),
          { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      docTitleHint = suitResult.title_hint || null;
    }

    // ── Build Call 1 parts ────────────────────────────────────────────────────
    const contextText = [
      (docTitleHint || game_name?.trim()) ? `Drill name (suggestion): ${docTitleHint || game_name!.trim()}` : null,
      game_type?.trim()   ? `Game type: ${game_type.trim()}` : null,
      game_age?.length    ? `Age group: ${(Array.isArray(game_age) ? game_age : [game_age]).join(", ")}` : null,
      !isDocMode && description?.trim() ? `Coach's notes:\n${description.trim()}` : null,
      isDocMode && document_text ? `Document content:\n${document_text}` : null,
    ].filter(Boolean).join("\n");

    const call1Parts: any[] = [];
    if (!isDocMode && image_base64 && image_mime_type) {
      call1Parts.push({ inline_data: { mime_type: image_mime_type, data: image_base64 } });
    }
    if (isDocMode && document_base64 && document_mime_type) {
      call1Parts.push({ inline_data: { mime_type: document_mime_type, data: document_base64 } });
    }
    call1Parts.push({ text: contextText || "Process this coaching drill." });

    // ── Call 1: clean text + spatial description ──────────────────────────────
    let call1Result: any;
    try {
      const raw = await callGemini(apiKey, TEXT_PROMPT, call1Parts);
      call1Result = parseJson(raw);
    } catch (err) {
      console.error("Call 1 failed:", err);
      return new Response(JSON.stringify({ error: "AI processing failed", detail: String(err).slice(0, 200) }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Call 2: spatial description → zone layout (skipped for doc mode) ────────
    let diagramLayout: any = null;
    const spatialDesc = call1Result.spatial_description?.trim();

    if (!isDocMode && spatialDesc) {
      try {
        const raw = await callGemini(apiKey, LAYOUT_PROMPT, [{ text: spatialDesc }]);
        diagramLayout = parseJson(raw);
      } catch (err) {
        // Non-fatal — return the text fields without a diagram rather than failing
        console.warn("Call 2 (layout) failed:", err);
      }
    }

    const result = {
      game_name:            call1Result.game_name            || "",
      game_setup:           call1Result.game_setup           || "",
      game_how_to_play:     call1Result.game_how_to_play     || "",
      game_variations:      call1Result.game_variations       || "",
      game_teaching_points: call1Result.game_teaching_points  || "",
      diagram_layout:       diagramLayout,
    };

    return new Response(JSON.stringify({ success: true, data: result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("ai-process-game error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
