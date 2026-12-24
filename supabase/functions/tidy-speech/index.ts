// tidy-speech (Ken 2026-12-12): one shared AI clean-up for every v3 voice
// panel. The app sends each spoken chunk when the coach lets go of the mic;
// this fixes mis-heard words, drops filler and returns clear text. It never
// adds, drops or summarises anything the coach said.
//
// Gemini Flash, thinking off: about €0.0003 a call. Logged in ai_usage
// (feature "tidy-speech") for the nightly cost email.
//
// Body: { transcript, context?, code?, team_id?, sport?, names?[] }
//   context: plan_change | plan_focus | drill_describe | drill_revise |
//            drawing_fix | match_report | match_question | notes | general
//   code:    the event/game code if known ("Hurling", "Camogie", "Football",
//            "Ladies Football"); hurling/camogie never get football words.
//   names:   optional player names, so mis-heard names are spelt right.
// Answer: { interpreted } (the tidied text) or { error }.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { aiFetch } from "../_shared/ai-usage.ts";
import { sportId, sportPrompt, teamSport, type SportId } from "../_shared/sport.ts";

const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

// What the coach is doing, so words are fixed in context.
const CONTEXT: Record<string, string> = {
  plan_change: "asking for changes to their training session plan",
  plan_focus: "saying what they want a new training session to focus on",
  drill_describe: "describing a training drill or game: set-up, how to play, variations and coaching points",
  drill_revise: "asking for changes to the draft of a training drill or game",
  drawing_fix: "saying what is wrong with a drawing of a training drill",
  match_report: "talking through a match for a match report: scores, scorers, key moments and players",
  match_question: "asking a question about the stats of a match they are watching: scores, wides, shots, frees, kickouts and players. Keep it a question and do not answer it",
  notes: "dictating their own coaching notes",
  general: "speaking into a coaching app",
};

function codeRule(code: string): string {
  const c = code.toLowerCase();
  if (c.includes("camogie") || c.includes("hurling")) {
    const name = c.includes("camogie") ? "camogie" : "hurling";
    return `This is ${name}. Use ${name} words: hurl, sliotar, strike, puck-out, solo, hand-pass. Never write "kick", "kick-pass", "kick-out", "football" or "Gaelic football"; if the coach seems to say "kick" they mean strike.`;
  }
  if (c.includes("football")) {
    return `This is ${c.includes("ladies") ? "ladies football" : "Gaelic football"}. Use football words (kick-pass, hand-pass, solo, kick-out); never mention hurls or sliotars.`;
  }
  return "";
}

function prompt(context: string, code: string, names: string[], multi: boolean): string {
  const doing = CONTEXT[context] ?? CONTEXT.general;
  const lines = [
    `You tidy speech-to-text for a GAA coaching app. A coach is ${doing}. The text is what the phone heard, so it may have mis-heard words, missing punctuation and filler.`,
    "Rules:",
    "- Keep EVERYTHING the coach said: every request, number, time, distance, name and detail. Do not summarise, merge, shorten or drop anything.",
    "- Do not add anything the coach did not say. Do not answer or comment on it.",
    "- Remove only filler (um, uh, like, you know, sort of) and false starts or repeated words.",
    "- Fix obvious mis-hearings of GAA and coaching words (e.g. \"hodal\" is huddle, \"so low\" is solo, \"slitter\" is sliotar).",
    "- Add normal punctuation and capital letters. Keep the coach's own words and first-person voice; write numbers as digits.",
    "- Use Irish/British spelling.",
    multi
      ? "- If there are several separate requests, put each on its own line starting with \"- \"; one request stays as one sentence."
      : "- Write it as plain sentences, no bullet points.",
  ];
  const rule = codeRule(code);
  if (rule) lines.push(`- ${rule}`);
  if (names.length) {
    lines.push(`- Player names on this team (use these spellings when a heard word sounds like one): ${names.join(", ")}.`);
  }
  lines.push('Return ONLY JSON: {"interpreted": "<the tidied text>"}');
  return lines.join("\n");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false } });

    // Signed-in users only.
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(jwt);
    if (!user) return json({ error: "Please sign in" }, 401);

    const body = await req.json().catch(() => ({}));
    const transcript = String(body.transcript ?? "").trim().slice(0, 4000);
    if (!transcript) return json({ error: "transcript required" }, 400);
    const context = String(body.context ?? "general");
    const code = String(body.code ?? "").slice(0, 40);
    const names: string[] = Array.isArray(body.names)
      ? body.names.map((n: unknown) => String(n).trim()).filter(Boolean).slice(0, 80)
      : [];
    const sport: SportId = body.sport != null ? sportId(body.sport) : await teamSport(sb, body.team_id);

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) return json({ error: "GEMINI_API_KEY not configured" }, 500);

    const multi = context === "plan_change" || context === "drill_revise" || context === "drawing_fix";
    const sys = sportPrompt(prompt(context, sport === 1 ? code : "", names, multi), sport);
    const res = await aiFetch("tidy-speech", `${GEMINI_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: sys }] },
        contents: [{ parts: [{ text: `Coach said: "${transcript}"` }] }],
        generationConfig: {
          maxOutputTokens: 2048, temperature: 0.2, responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 }, // a quick word fix: fast and cheap
        },
      }),
    });
    if (!res.ok) {
      console.warn("tidy-speech gemini", res.status, (await res.text()).slice(0, 200));
      return json({ error: "Tidy failed" }, 502);
    }
    const j = await res.json();
    const raw: string = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
    let interpreted = "";
    try {
      interpreted = String(JSON.parse(raw.replace(/^```json\s*/i, "").replace(/\s*```$/i, "").trim()).interpreted ?? "");
    } catch {
      interpreted = raw.replace(/^["'`]|["'`]$/g, "").trim();
    }
    interpreted = interpreted.trim();
    // A runaway answer (much longer than what was said) is not a tidy.
    if (!interpreted || interpreted.length > transcript.length * 2 + 200) return json({ error: "Tidy failed" }, 502);
    return json({ interpreted });
  } catch (e) {
    console.error("tidy-speech", e);
    return json({ error: "Tidy failed" }, 500);
  }
});
