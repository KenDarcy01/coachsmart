// drill-voice-sample (Ken 2027-01-02, thread "Add AI voiceover to game animations"):
// ONE-OFF samples only. Reads fixed, hard-coded scripts (735 Weave and Shoot; 722c Out of
// Corner Shooting as camogie, Ken 2027-01-02) in a chosen Gemini TTS voice so Ken can listen
// and pick a voice. No free text is accepted, and the function stops for good once this
// feature has spent $0.20 or made 80 calls, counted in ai_usage (feature "drill-voice-sample").
// Retire it once a voice is picked.
//
// POST { action: "voices", accent?, language_code? }  -> Gemini voice library list (free)
// POST { action: "say", voice, line, script? }       -> { wav_b64, cost_usd }  (script "735" default)
const MODEL = "gemini-3.8-flash-tts";
const URL_TTS = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const OUT_PER_M = 18; // USD per 1M audio output tokens (from 1 Jan 2027)
const IN_PER_M = 1;   // text input, tiny; generous estimate
const CAP_USD = 0.20, CAP_CALLS = 80,
      LIB_CAP_USD = 4.0, LIB_FEATURE = "drill-voice", LIB_VOICE = "en-ie-tutor-2", FEATURE = "drill-voice-sample"; // library voice: Ken 2027-01-02 option 2 (tutor-2), soft neutral accent; lite model pauses too short to split, so flash

const STYLE_735 = "A friendly, relaxed GAA coach talking a drill through to a girls' under-14 football team at training. Warm, clear, unhurried, natural.";
const LINES_735 = [
  "Three lines on the forty-five, coaches just outside the twenty-one, and a keeper in goal. The first three go together, and the middle player has the ball.",
  "The middle player passes right, out in front of the runner, then loops round behind.",
  "The ball goes on to the left-hand runner. Always pass it in front, so they take it on the run.",
  "As the left runner crosses in front of the middle coach, pop it to the coach without breaking stride.",
  "The middle player keeps running, takes the return, and goes for goal past the keeper.",
  "The two outside runners take a ball from their coach on the run, and kick a point. One off the left, one off the right.",
  "Then the next three go straight away, and the first three jog back round the outside to the back of a different line.",
];
// "sliotar" is respelt "shlitter" where marked, to test the pronunciation list idea.
const STYLE_722C = "A friendly, relaxed camogie coach talking a drill through to a girls' under-14 camogie team at training. Warm, clear, unhurried, natural.";
const LINES_722C = [
  "The feeder strikes the shlitter long into the corner, and the inside forward runs hard onto it. Think differently about a ball into the corner.",
  "At the same time, two runners come from the middle, on angled runs round the cones, offering early options.",
  "The inside forward hand passes to the first runner, who strikes a point on the run.",
  "The inside forward keeps going, takes a shlitter from the coach, and shoots.",
  "The deep runner adjusts her run, takes a shlitter from the other coach, and shoots. All three get a shot. Then rotate sides.",
  "Strike the sliotar into the corner.",
  "Strike the shlitter into the corner.",
];
// Ken 2027-01-02: "sliotar" as written sounds right, so 722d is 722c without the respelling.
const LINES_722D = LINES_722C.slice(0, 5).map((l) => l.replaceAll("shlitter", "sliotar"));
const STYLE_CORK = STYLE_722C.replace("A friendly, relaxed camogie coach", "A friendly camogie coach from Cork city, speaking with a strong, sing-song Cork accent,");
const SCRIPTS: Record<string, { style: string; lines: string[] }> = {
  "722d": { style: STYLE_722C, lines: LINES_722D },
  "722cork": { style: STYLE_CORK, lines: LINES_722D },
  "735": { style: STYLE_735, lines: LINES_735 },
  "722c": { style: STYLE_722C, lines: LINES_722C },
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SB = Deno.env.get("SUPABASE_URL")!, SK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const sbh = { apikey: SK, Authorization: `Bearer ${SK}`, "Content-Type": "application/json" };

async function spent(feature = FEATURE): Promise<{ usd: number; calls: number }> {
  const r = await fetch(`${SB}/rest/v1/ai_usage?feature=eq.${feature}&select=cost_usd`, { headers: sbh });
  if (!r.ok) throw new Error("usage check failed");
  const rows: { cost_usd: number | null }[] = await r.json();
  return { usd: rows.reduce((a, b) => a + Number(b.cost_usd || 0), 0), calls: rows.length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return json({ error: "no key" }, 500);
  let b: any = {};
  try { b = await req.json(); } catch { /* */ }

  if (b.action === "voices") {
    const p = new URLSearchParams({ page_size: "200" });
    if (b.accent) p.set("accent", String(b.accent));
    if (b.language_code) p.set("language_code", String(b.language_code));
    if (b.search) p.set("search", String(b.search));
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/voices?${p}`, { headers: { "x-goog-api-key": key } });
    return json({ status: r.status, body: await r.json().catch(() => null) });
  }

  // Library voiceover (Ken 2027-01-02 "build it", ~$3 approved): speaks only rows of
  // public.drill_voice_lines, always in the older Dublin voice, hard cap $4 (feature "drill-voice").
  // Also returns a Gemini Flash transcript of the audio so every clip can be checked against its script.
  // action "line" speaks one step; action "phase" speaks every step of a phase in one call with a
  // long pause between lines (the caller splits the audio at the pauses), to stay inside Google's
  // 10 requests a minute.
  // action "phases" speaks up to 4 phases [[game, phase], ...] in one call, in that order (Google allows
  // only 100 TTS requests a day).
  if (b.action === "line" || b.action === "phase" || b.action === "phases") {
    const whole = b.action !== "line";
    const list: [string, number][] = b.action === "phases" ? (Array.isArray(b.list) ? b.list.slice(0, 4) : []).map((x: any) => [String(x?.[0] ?? ""), Number(x?.[1])])
      : [[String(b.game || ""), Number(b.phase)]];
    const step = Number(b.step);
    if (!list.length || list.some(([g, ph]) => !/^\d+$/.test(g) || !(ph >= 1)) || (!whole && !(step >= 0))) return json({ error: "bad request" }, 400);
    const s = await spent(LIB_FEATURE);
    if (s.usd >= LIB_CAP_USD) return json({ error: "limit reached", ...s }, 429);
    const rows: any[] = [];
    for (const [game, phase] of list) {
      const lr = await fetch(`${SB}/rest/v1/drill_voice_lines?game=eq.${game}&phase=eq.${phase}${whole ? "" : `&step=eq.${step}`}&select=line,code,step&order=step`, { headers: sbh });
      const rs = await lr.json();
      if (!rs?.length) return json({ error: "no such line", game, phase }, 404);
      rows.push(...rs);
    }
    const row = { code: rows[0].code, line: rows.map((x: any) => x.line).join(" <long pause> <long pause> <long pause> ") };
    const sport = /camogie/i.test(row.code) ? "camogie" : /hurling/i.test(row.code) ? "hurling" : /soccer/i.test(row.code) ? "soccer" : /rugby/i.test(row.code) ? "rugby" : "Gaelic football";
    const style = `A friendly, relaxed ${sport} coach talking a drill through to a young team at training. Warm, clear, unhurried, natural. Soft, gentle, light and neutral Irish accent.`;
    // lite: true on action "line" = the lite model (own daily quota), one step per call so no split is needed.
    const r = await fetch(b.lite && !whole ? URL_TTS.replace(MODEL, "gemini-3.8-flash-lite-tts") : URL_TTS, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: row.line, speech_metadata: { style } }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { voice: LIB_VOICE } } },
      }),
    });
    const j: any = await r.json().catch(() => null);
    if (!r.ok) return json({ error: "tts failed", status: r.status, body: j }, 502);
    const u = j?.usageMetadata || {};
    const out = Number(u.candidatesTokenCount || 0), inp = Number(u.promptTokenCount || 0);
    const cost = Math.round(((out * OUT_PER_M + inp * IN_PER_M) / 1e6) * 1e6) / 1e6;
    const part = (j?.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData || p.inline_data);
    const data = part?.inlineData?.data || part?.inline_data?.data;
    let transcript = "", tcost = 0;
    if (data) {
      const tr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${Deno.env.get("GEMINI_MODEL") ?? "gemini-3.6-flash"}:generateContent`, {
        method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ inline_data: { mime_type: "audio/wav", data } }, { text: "Transcribe this speech exactly, word for word. Reply with the words only." }] }],
          generationConfig: { temperature: 0 },
        }),
      });
      const tj: any = await tr.json().catch(() => null);
      if (!tr.ok) transcript = `[transcribe failed ${tr.status}: ${JSON.stringify(tj)?.slice(0, 200)}]`;
      else transcript = (tj?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("").trim();
      const tu = tj?.usageMetadata || {};
      tcost = (Number(tu.promptTokenCount || 0) * 1.0 + (Number(tu.candidatesTokenCount || 0) + Number(tu.thoughtsTokenCount || 0)) * 3.75) / 1e6;
    }
    const total = Math.round((cost + tcost) * 1e6) / 1e6;
    await fetch(`${SB}/rest/v1/ai_usage`, {
      method: "POST", headers: { ...sbh, Prefer: "return=minimal" },
      body: JSON.stringify({ feature: LIB_FEATURE, provider: "google", model: String(j?.modelVersion || MODEL), input_tokens: inp, output_tokens: out, cost_usd: total }),
    }).catch(() => {});
    return json({ wav_b64: data || null, line: row.line, lines: rows.length, transcript, out_tokens: out, cost_usd: total, spent_before: s });
  }

  if (b.action === "say") {
    const sc = SCRIPTS[String(b.script || "735")];
    const line = Number(b.line), voice = String(b.voice || "");
    if (!sc || !(line >= 0 && line < sc.lines.length) || !/^[A-Za-z0-9_\-]{2,80}$/.test(voice)) return json({ error: "bad request" }, 400);
    const s = await spent();
    if (s.usd >= CAP_USD || s.calls >= CAP_CALLS) return json({ error: "sample limit reached", ...s }, 429);
    // Optional: the lite TTS model (its own daily quota) and a softer-accent style, for voice comparisons.
    const url = b.lite ? URL_TTS.replace(MODEL, "gemini-3.8-flash-lite-tts") : URL_TTS;
    const style = b.soft ? sc.style + " Soft, gentle, light and neutral Irish accent." : sc.style;
    const r = await fetch(url, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: sc.lines[line], speech_metadata: { style } }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { voice } } },
      }),
    });
    const j: any = await r.json().catch(() => null);
    if (!r.ok) return json({ error: "tts failed", status: r.status, body: j }, 502);
    const u = j?.usageMetadata || {};
    const out = Number(u.candidatesTokenCount || 0), inp = Number(u.promptTokenCount || 0);
    const cost = Math.round(((out * OUT_PER_M + inp * IN_PER_M) / 1e6) * 1e6) / 1e6;
    await fetch(`${SB}/rest/v1/ai_usage`, {
      method: "POST", headers: { ...sbh, Prefer: "return=minimal" },
      body: JSON.stringify({ feature: FEATURE, provider: "google", model: String(j?.modelVersion || MODEL), input_tokens: inp, output_tokens: out, cost_usd: cost }),
    }).catch(() => {});
    const part = (j?.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData || p.inline_data);
    const data = part?.inlineData?.data || part?.inline_data?.data;
    const mime = part?.inlineData?.mimeType || part?.inline_data?.mime_type;
    return json({ wav_b64: data || null, mime, out_tokens: out, cost_usd: cost, spent_before: s });
  }
  return json({ error: "unknown action" }, 400);
});
