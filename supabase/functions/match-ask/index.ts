// match-ask (Ken 2026-12-23): "Ask about this game" on the v3 coach stats.
//
// A coach asks a question about the match in their own words ("How many
// wides in the last 10 minutes?"). This function only works out WHAT is
// being asked and answers with a small query. The app then does the counting
// from the score keeper's rows, so the numbers are always right and no match
// data or stats are ever made up here.
//
// Gemini Flash, thinking off: well under €0.001 a question. Logged in
// ai_usage (feature "match-ask") for the nightly cost email.
//
// Body: { question, us, opp, players[], half_minutes, now_minute, finished,
//         miss_word, kickout_word,
//         history?: [{ question, query, answer }] oldest first }
// history is the chat so far, so "And them?" carries on from the question
// before it.
// Answer: { query: { ok, stat, side, player, half, last_minutes,
//                    from_minute, to_minute, by_player, split, quarter,
//                    conceded, pick } } or { query: { ok: false, missing } }
//         or { error }.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { aiFetch } from "../_shared/ai-usage.ts";

const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

const STATS = ["scores", "goals", "points", "wides", "shots", "accuracy", "frees", "45s", "kickouts", "turnovers"];

function prompt(b: {
  us: string; opp: string; players: string[]; halfMinutes: number; nowMinute: number;
  finished: boolean; missWord: string; kickoutWord: string;
}): string {
  return [
    "You turn a coach's question about a match into a small JSON query. You never answer the question and never give numbers: an app runs the query on the recorded stats.",
    `Our team is "${b.us}" (also: us, we, our, ours). The opposition is "${b.opp}" (also: them, they, their).`,
    `Each half is ${b.halfMinutes} minutes. Match minutes run on through the 2nd half, so the 2nd half starts at minute ${b.halfMinutes}. ${b.finished ? "The match is over." : `It is minute ${b.nowMinute} now.`}`,
    b.players.length ? `Our players: ${b.players.join(", ")}.` : "No players are named.",
    "Return ONLY this JSON:",
    `{"asks": "<what the coach wants to know, every part of it, in under 15 words>", "ok": true, "stat": "<one of ${STATS.join(" | ")}>", "side": "us" | "opp" | "both", "player": "<one of our players, spelt as listed>" | null, "half": 1 | 2 | null, "last_minutes": <number> | null, "from_minute": <number> | null, "to_minute": <number> | null, "by_player": true | false, "split": "half" | "quarter" | null, "quarter": 1 | 2 | 3 | 4 | null, "conceded": true | false, "pick": "first" | "last" | null}`,
    "Rules:",
    `- stat: "scores" for the score, scoring or who scored; "goals"; "points"; "wides" for ${b.missWord}, misses or shots missed; "shots" for shots or attempts (scores and ${b.missWord} together); "accuracy" for conversion, shooting percentage or how many shots went over; "frees"; "45s" (also 65s); "kickouts" for ${b.kickoutWord}s, kick-outs, puck-outs or restarts; "turnovers".`,
    '- side: "us" or "opp" only when the question is clearly about one team; otherwise "both". A question naming one of our players is "us".',
    '- player: only when one of our players is named. Use the full name from the list. Fix a mis-heard name to the closest one on the list.',
    '- by_player: true for "who" questions and anything asking for a list or the top player ("who scored", "who has the most wides", "top scorer"). Then side is "us" unless they ask about the opposition.',
    '- Time: "last 10 minutes" -> last_minutes 10. "this half" -> the half being played now. "first half" -> half 1, "second half" -> half 2. "since the 20th minute" -> from_minute 20. "between 10 and 20 minutes" -> from_minute 10, to_minute 20. "since half time" -> half 2. Leave all of them null for the whole match.',
    '- split: "half" when the question compares the halves or wants a number for each ("first half versus second half", "more in the first half or the second?", "which half", "each half"); "quarter" the same way for quarters. Then half, quarter and all the minute fields are null. Never answer a comparison of halves with the whole match.',
    '- quarter: for one quarter only. 1 and 2 are in the first half, 3 and 4 in the second. "last quarter" or "final quarter" -> 4.',
    '- conceded: true when they ask what a team gave away: "frees we conceded", "frees we gave away", "scores we let in". side stays the team that gave them away, so "how many frees did we concede" -> stat frees, side "us", conceded true. "Frees we won" or plain "our frees" -> conceded false.',
    '- pick: "last" for "when did we last score", "first" for "who got the first goal". Otherwise null.',
    '- Example: "How many frees did we concede in the first half versus the second half?" -> stat "frees", side "us", conceded true, split "half". Example: "Were there more wides in the first or second half?" -> stat "wides", side "both", split "half".',
    '- Follow-ups: when earlier questions are given, a short or incomplete question carries on from the latest one. Start from its query, keep everything the coach did not change, and change only what they said. "And them?" -> same query, side "opp". "What about the 2nd half?" -> same query, half 2 and the other time fields null. "Just the last 10?" -> same query, last_minutes 10. "And Jack?" -> same query, player Jack, side "us", by_player false. "Who got them?" -> same query, by_player true. "He", "him" or "that player" is the player in the latest question or answer (the top one if it is a list). A complete new question stands alone: do not carry over old times, players or sides.',
    '- If the question is not about these stats (tactics, opinions, other matches, anything else), return {"ok": false}. If it is about them but any part of it cannot be said with these fields, do not drop that part: return {"ok": false, "missing": "<one short plain sentence to the coach saying which part is not possible>"}. A wrong answer is much worse than saying so.',
  ].join("\n");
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
    const question = String(body.question ?? "").trim().slice(0, 400);
    if (!question) return json({ error: "question required" }, 400);
    const players: string[] = Array.isArray(body.players)
      ? body.players.map((n: unknown) => String(n).trim().slice(0, 60)).filter(Boolean).slice(0, 60)
      : [];
    const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : d);
    const halfMinutes = Math.min(Math.max(num(body.half_minutes, 30), 5), 60);

    // The chat so far, as earlier turns of the same conversation.
    const contents: any[] = [];
    for (const h of (Array.isArray(body.history) ? body.history : []).slice(-6)) {
      const asked = String(h?.question ?? "").trim().slice(0, 400);
      if (!asked || !h?.query || typeof h.query !== "object") continue;
      contents.push({ role: "user", parts: [{ text: `Coach asked: "${asked}"` }] });
      contents.push({ role: "model", parts: [{ text: JSON.stringify({ ok: true, ...h.query }).slice(0, 400) }] });
    }
    const lastAnswer = contents.length ? String(body.history[body.history.length - 1]?.answer ?? "").slice(0, 300) : "";
    contents.push({ role: "user", parts: [{ text:
      `${lastAnswer ? `(The app answered the last question: ${lastAnswer})\n` : ""}Coach asked: "${question}"` }] });

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) return json({ error: "GEMINI_API_KEY not configured" }, 500);

    const sys = prompt({
      us: String(body.us ?? "Us").slice(0, 60),
      opp: String(body.opp ?? "Opposition").slice(0, 60),
      players,
      halfMinutes,
      nowMinute: Math.max(num(body.now_minute, 0), 0),
      finished: body.finished === true,
      missWord: String(body.miss_word ?? "wides").slice(0, 20),
      kickoutWord: String(body.kickout_word ?? "kickout").slice(0, 20),
    });
    const res = await aiFetch("match-ask", `${GEMINI_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: sys }] },
        contents,
        generationConfig: {
          maxOutputTokens: 300, temperature: 0, responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 }, // reading a question: fast and cheap
        },
      }),
    });
    if (!res.ok) {
      console.warn("match-ask gemini", res.status, (await res.text()).slice(0, 200));
      return json({ error: "Ask failed" }, 502);
    }
    const j = await res.json();
    const raw: string = j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
    let q: any = null;
    try {
      q = JSON.parse(raw.replace(/^```json\s*/i, "").replace(/\s*```$/i, "").trim());
    } catch {
      q = null;
    }
    if (q && typeof q === "object" && q.ok === false && typeof q.missing === "string") {
      return json({ query: { ok: false, missing: q.missing.trim().slice(0, 160) } });
    }
    if (!q || typeof q !== "object" || q.ok === false || !STATS.includes(String(q.stat))) {
      return json({ query: { ok: false } });
    }
    return json({ query: q });
  } catch (e) {
    console.error("match-ask", e);
    return json({ error: "Ask failed" }, 500);
  }
});
