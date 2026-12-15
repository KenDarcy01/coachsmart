// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: import the club diary Google Sheet into the diary admin webpage.
//
// Since 15 Dec 2026 the admin webpage (<club>/diary/admin/, edge function diary-admin)
// is the one place to edit the plan, and the sheet is import only (Ken's decision).
// Importing changes nothing players see: each team's block lands on the webpage as a
// draft to preview and publish there.
//
// Caller: the club sheet's Apps Script (tools/club-diary-sheet/Code.gs)
//   headers: Authorization: Bearer <anon key>, x-diary-secret: <DIARY_SHEET_SECRET>
//   body:    { by: "editor@email", team?: "Senior Football", dryRun?: true, tabs: { Teams, Exercises, Sessions, <team tabs> } }
// team = just that team's tab; otherwise every Live team on the Teams tab.
//
// What an import does (checked first by parse.ts build(); nothing is saved if anything has an error):
//   * exercises: added, or updated where the sheet fills a column in. Never deleted.
//   * tests and test batteries (Kind "Test"): added or updated. Never deleted. Testing
//     status and test days are set on the webpage's Testing page.
//   * each team: the block starting on the team's Start date is created, or replaced if
//     the team already has a block starting that day (its sessions, weekly pattern and
//     changes; Ready to publish is kept as it was). The sessions it uses are copied into
//     the block ("Gym 1 · Block 2" becomes "Gym 1").
//   * notes and events: added unless the team already has the same one.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { build, sameSecret, tidy, type Built, type Library } from "./parse.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-diary-secret",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const must = (r: { data: any; error: any }): any => { if (r.error) throw r.error; return r.data; };
const ADMIN_PAGE = "the diary admin webpage (Programmes)";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    if (!req.headers.has("x-diary-secret")) {
      return json({ ok: false, error: "The set-up wizards moved to the diary admin webpage.", errors: ["The set-up wizards moved to the diary admin webpage. Reload the page."] }, 410);
    }
    return await fromSheet(req, sb);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "Something went wrong", errors: ["Something went wrong: " + String((e as any)?.message || e)] }, 500);
  }
});

async function fromSheet(req: Request, sb: any) {
  if (!sameSecret(req.headers.get("x-diary-secret") ?? "", Deno.env.get("DIARY_SHEET_SECRET") ?? "")) {
    return json({ error: "This sheet is not allowed to send to the diary. Check the DIARY_SECRET script property." }, 403);
  }
  let body: { by?: string; team?: string; dryRun?: boolean; tabs?: Record<string, unknown> };
  try { body = await req.json(); } catch { return json({ error: "Not JSON" }, 400); }

  const built = build(body.tabs ?? {}, tidy(body.team));
  if (built.errors.length) return json({ ok: false, errors: built.errors, warnings: built.warnings }, 422);

  const diaryTeams = must(await sb.from("teams").select("team_id, team_name, team_unique_code, club_id, team_juvenile").eq("diary", true)) || [];
  const errors: string[] = [], warnings = [...built.warnings];
  const found: any[] = [];
  for (const t of built.teams || []) {
    const hits = diaryTeams.filter((x: any) => tidy(x.team_unique_code).toUpperCase() === t.coachsmart);
    if (!hits.length) errors.push(`Teams: ${t.tab}: team code ${t.coachsmart} isn't a CoachSmart team with the diary switched on. Check the code, or ask Ken to switch the diary on for it.`);
    else if (hits.length > 1) errors.push(`Teams: ${t.tab}: more than one CoachSmart team has the code ${t.coachsmart}`);
    else found.push(hits[0]);
  }
  const clubs = [...new Set(found.map((t) => t.club_id))];
  if (clubs.length > 1) errors.push("Teams: these teams are in different clubs. One sheet is for one club.");
  if (!errors.length && !found.length) errors.push("No Live team to import. Set a team's Status to Live on the Teams tab.");
  if (errors.length) return json({ ok: false, errors, warnings }, 422);
  const club = clubs[0];

  // Each team's block must not overlap another of its blocks (other than the one it replaces).
  for (let i = 0; i < found.length; i++) {
    const t = built.teams![i], team = found[i];
    const blocks = must(await sb.from("diary_blocks").select("id, name, start_on, weeks").eq("team_id", team.team_id)) || [];
    const end = addDay(t.programme.start, t.programme.weeks * 7 - 1);
    const clash = blocks.find((b: any) => b.start_on !== t.programme.start && b.start_on <= end && addDay(b.start_on, b.weeks * 7 - 1) >= t.programme.start);
    if (clash) errors.push(`${t.tab}: ${t.programme.start} to ${end} overlaps the block "${clash.name}" (from ${clash.start_on}) on ${ADMIN_PAGE}. Change the dates there or here.`);
    if (t.testing.live || t.testing.days.length) warnings.push(`${t.tab}: Testing and test days are set on the webpage's Testing page now, so they weren't imported.`);
  }
  if (errors.length) return json({ ok: false, errors, warnings }, 422);

  const summary = `${built.library!.exercises.length} exercise(s) and ${(built.tests || []).length} test(s) checked; ` +
    (built.teams || []).map((t) => `${t.tab}: ${t.programme.name}, ${t.programme.weeks} weeks from ${t.programme.start}`).join("; ");
  if (body.dryRun) return json({ ok: true, dryRun: true, summary, warnings });

  const by = tidy(body.by) || "Google Sheet";
  await importLibrary(sb, club, built, by);
  for (let i = 0; i < found.length; i++) await importTeam(sb, club, found[i], built.teams![i], built.library!, by);

  // dryRun: true as well, so copies of the sheet script from before 15 Dec (which say
  // "Players see this..." unless dryRun) say "Nothing was published" instead.
  return json({
    ok: true, imported: true, dryRun: true,
    summary: "IMPORTED AS A DRAFT. Players see nothing new yet. Open the diary admin webpage, preview each team, then press Publish there.\n\n" + summary,
    warnings,
  });
}

const addDay = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const cleanName = (n: string) => n.replace(/\s*·\s*Block\s*\d+\s*$/i, "").trim() || n;

async function importLibrary(sb: any, club: number, built: Built, by: string) {
  const now = new Date().toISOString();
  const have = must(await sb.from("diary_exercises").select("id, name").eq("club_id", club)) || [];
  for (const e of built.library!.exercises) {
    const prev = have.find((h: any) => h.name.toLowerCase() === e.name.toLowerCase());
    const filled: any = { updated_at: now, updated_by: by };
    if (e.type) filled.type = e.type;
    if (e.video) filled.video = e.video;
    if (e.cue) filled.cue = e.cue;
    if (prev) must(await sb.from("diary_exercises").update(filled).eq("id", prev.id));
    else must(await sb.from("diary_exercises").insert({ club_id: club, name: e.name, type: e.type || null, video: e.video || null, cue: e.cue || null, updated_at: now, updated_by: by }));
  }
  const tests = built.tests || [];
  if (tests.length) {
    const top = (must(await sb.from("testing_tests").select("pos").eq("club_id", club).order("pos", { ascending: false }).limit(1)) || [])[0]?.pos || 0;
    const haveT = must(await sb.from("testing_tests").select("id, name").eq("club_id", club)) || [];
    let pos = top;
    for (const t of tests) {
      const row = { club_id: club, name: t.name, unit: t.unit, better: t.better, decimals: t.decimals, how: t.how || null, target: t.target || null,
        ic_men_avg: t.ic_men_avg, ic_men_sd: t.ic_men_sd, ic_women_avg: t.ic_women_avg, ic_women_sd: t.ic_women_sd, ic_source: t.ic_source || null };
      const prev = haveT.find((h: any) => h.name === t.name);
      if (prev) must(await sb.from("testing_tests").update(row).eq("id", prev.id));
      else must(await sb.from("testing_tests").insert({ ...row, pos: ++pos }));
    }
  }
  for (const s of built.library!.sessions.filter((x) => x.kind === "test")) {
    const prev = must(await sb.from("diary_sessions").select("id").eq("club_id", club).is("block_id", null).eq("name", s.name).maybeSingle());
    const row = { club_id: club, block_id: null, name: s.name, kind: "test", minutes: s.minutes, note: s.note || null, ready: true, updated_at: now, updated_by: by };
    const id = prev ? (must(await sb.from("diary_sessions").update(row).eq("id", prev.id).select("id").single())).id
      : (must(await sb.from("diary_sessions").insert(row).select("id").single())).id;
    must(await sb.from("diary_session_items").delete().eq("session_id", id));
    if (s.items.length) must(await sb.from("diary_session_items").insert(s.items.map((i, n) => ({ session_id: id, pos: n + 1, exercise: i.exercise, doses: [] }))));
  }
}

async function importTeam(sb: any, club: number, team: any, t: NonNullable<Built["teams"]>[number], lib: Library, by: string) {
  const now = new Date().toISOString();
  const p = t.programme as any;
  const prev = must(await sb.from("diary_blocks").select("id, ready").eq("team_id", team.team_id).eq("start_on", p.start).maybeSingle());
  const head = { team_id: team.team_id, name: p.name, start_on: p.start, weeks: p.weeks, plan_by: p.plan_by || null, updated_at: now, updated_by: by };
  let blockId: number;
  if (prev) {
    blockId = prev.id;
    must(await sb.from("diary_blocks").update({ ...head, pattern: [] }).eq("id", blockId));
    must(await sb.from("diary_sessions").delete().eq("block_id", blockId));   // their changes go with them
    must(await sb.from("diary_changes").delete().eq("block_id", blockId));
  } else {
    blockId = (must(await sb.from("diary_blocks").insert({ ...head, ready: false }).select("id").single())).id;
  }

  // The sessions this team uses, copied into the block.
  const usedNames = [...new Set([...p.pattern, ...p.changes].map((x: any) => x.session).filter((n: string) => n && n !== "Off"))];
  const map: Record<string, number> = {};
  const taken = new Set<string>();
  let pos = 0;
  for (const s of lib.sessions.filter((x) => x.kind !== "test" && usedNames.includes(x.name))) {
    let name = cleanName(s.name);
    if (taken.has(name.toLowerCase())) name = s.name;
    taken.add(name.toLowerCase());
    const row = { club_id: club, block_id: blockId, name, kind: s.kind, minutes: s.minutes, note: s.note || null, ready: s.items.length > 0, pos: ++pos, updated_at: now, updated_by: by };
    const id = (must(await sb.from("diary_sessions").insert(row).select("id").single())).id;
    map[s.name] = id;
    if (s.items.length) {
      must(await sb.from("diary_session_items").insert(s.items.map((i, n) => ({
        session_id: id, pos: n + 1, section: i.section || null, section_note: i.section_note || null, exercise: i.exercise, rest: i.rest || null, doses: i.doses,
      }))));
    }
  }
  const time = (x: string) => (x && x !== "Any time" ? x : "");
  const pattern = p.pattern.map((x: any) => ({ day: x.day, time: time(x.time), session_id: x.session ? map[x.session] || null : null, note: x.note || "" }))
    .filter((x: any) => x.session_id || x.note);
  must(await sb.from("diary_blocks").update({ pattern }).eq("id", blockId));
  const changes = p.changes.map((c: any) => ({ block_id: blockId, day: c.date, time: time(c.time) || null, session_id: c.session === "Off" ? null : map[c.session] || null, note: c.note || null, updated_by: by }));
  if (changes.length) must(await sb.from("diary_changes").insert(changes));

  // Notes and events: add the ones the team doesn't have yet.
  const have = must(await sb.from("diary_team_notes").select("type, from_day, to_day, message").eq("team_id", team.team_id)) || [];
  const fresh = t.notes.filter((n) => !have.some((h: any) => h.type === n.type && h.from_day === n.from && h.to_day === (n.to || n.from) && h.message === n.message));
  if (fresh.length) {
    must(await sb.from("diary_team_notes").insert(fresh.map((n) => ({
      team_id: team.team_id, type: n.type, from_day: n.from, to_day: n.to || n.from, message: n.message, start: n.start || null, location: n.where || null, ready: true, updated_by: by,
    }))));
  }
  must(await sb.from("diary_team_edits").upsert({ team_id: team.team_id, edited_at: now, edited_by: by }));
}
