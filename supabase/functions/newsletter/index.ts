// deno-lint-ignore-file no-explicit-any
// newsletter (2026-11-25, thread "Build The Tarbh Times club newsletter").
// Weekly newspaper-style club newsletter. Club officers with the newsletter
// tick (and super users) use coachsmart.app/club/newsletter.html?club=ID:
// this function suggests the week's stories, saves their edits and order,
// stores photos and the built PDF, and approves the issue. Approved issues
// are read without signing in at coachsmart.app/club/news.html?i=<token>.
//
// Ken's rules for every story (also given to the AI writer):
// - The audience is club members: positive language only.
// - Wins are told with their score. Losses are left out, except semi-finals
//   and finals: 3 points or less shows the score and says it was close; a
//   bigger loss shows no score ("runners-up", "reached the semi-final").
//   Never "hammered" or anything like it.
// - Competitions are named exactly as in the results data; never add labels
//   such as "county final" yourself.
// - Hurling and camogie never say "kick".
// - Never mention the lotto, payments or car pooling.
// Results come from gaa_games only (never Sportlomo).
//
// POST { action, ... }:
//   public    { token }                       (no sign-in) approved issue
//   club      { club_id }                     club, settings, issues
//   open      { club_id, week_start? }        issue for a week (suggests on first open)
//   get       { club_id, issue_id }
//   resuggest { club_id, issue_id }           redo suggestions, keeps edited stories
//   save      { club_id, story }              headline/deck/body/kicker/placement/included
//   order     { club_id, issue_id, items:[{story_id, included}] }
//   add       { club_id, issue_id }           blank story of your own
//   remove    { club_id, story_id }           only stories of your own
//   photo     { club_id, story_id, image (base64), mime } / { ..., clear: true }
//   rewrite   { club_id, story_id }           AI writes it again
//   build     { club_id, issue_id, pdf (base64) }
//   approve   { club_id, issue_id }
//   reopen    { club_id, issue_id }
//   settings  { club_id, settings: { title, strap, website_url, standing? } }
//   delete_issue { club_id, issue_id }  draft or built issues only
//   standing_photo { club_id, image (base64), mime }   photo for an "every issue" item
//   ask       { club_id, issue_id, messages:[{role:'me'|'ed', text}] }  "Ask the editor":
//             answers questions about the edition, finds stories that aren't in
//             it, and keeps lasting feedback as editor's notes (settings.notes)
//   add_find  { club_id, issue_id, find:{type:'story'|'game'|'post', id} }  adds a find
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const ok = (data: unknown) => json({ success: true, data });
const fail = (error: string, status = 400) => json({ success: false, error }, status);

const BUCKET = "newsletter";
const PUBLIC = "https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/" + BUCKET + "/";
const MODEL = Deno.env.get("NEWSLETTER_MODEL") || "claude-haiku-4-5-20251001";
const CLOSE = 3; // points: a semi-final or final lost by this or less is "close"

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  let body: any = {};
  try { body = await req.json(); } catch (_) { /* empty */ }
  const a = String(body.action || "");

  if (a === "public") {
    try { return ok(await publicIssue(sb, String(body.token || ""))); }
    catch (e) { return fail((e as Error).message, 404); }
  }

  const auth = req.headers.get("Authorization") || "";
  if (a === "harvest") {
    // Nightly from pg_cron (newsletter_harvest_wake) with a service-role
    // token; the gateway has already checked the token's signature.
    let role = "";
    try { role = JSON.parse(atob(auth.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role; } catch (_) { /* no */ }
    if (role !== "service_role") return fail("Not allowed.", 403);
    const { data: rows } = await sb.from("newsletter_settings").select("club_id, website_url").not("website_url", "is", null);
    let n = 0;
    for (const r of rows || []) n += (await livePosts(sb, r.club_id, r.website_url, 0, 9e15)).length;
    // Tidy-up: delete files nothing points to any more (Ken 2026-11-26).
    const { data: unused, error: uErr } = await sb.rpc("newsletter_unused_files");
    let removed = 0;
    if (uErr) console.error("unused files", uErr);
    const names = (unused || []).map((x: any) => typeof x === "string" ? x : x.newsletter_unused_files).filter(Boolean);
    for (let i = 0; i < names.length; i += 100) {
      const { error } = await sb.storage.from(BUCKET).remove(names.slice(i, i + 100));
      if (error) console.error("remove", error); else removed += Math.min(100, names.length - i);
    }
    return ok({ posts: n, removed });
  }
  if (a === "open_service") {
    // Server-side: make a week's draft (suggestions only, never publishes),
    // e.g. when Ken asks Claude to "run this week's newsletter". Service role only.
    let role = "";
    try { role = JSON.parse(atob(auth.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role; } catch (_) { /* no */ }
    if (role !== "service_role") return fail("Not allowed.", 403);
    try {
      if (body.resuggest) {
        const iss = await issueOf(sb, Number(body.club_id) || 0, body.issue_id);
        if (iss.status === "approved") throw new Error("Published editions aren't changed.");
        const d = await resuggest(sb, iss);
        return ok({ issue_id: d.issue.issue_id, stories: d.stories.length });
      }
      const d = await openWeek(sb, Number(body.club_id) || 0, String(body.week_start || ""));
      return ok({ issue_id: d.issue.issue_id, issue_no: d.issue.issue_no, stories: d.stories.length });
    } catch (e) { return fail((e as Error).message, 400); }
  }
  const { data: u } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  const user = u?.user;
  if (!user) return fail("Please sign in again.", 401);
  const clubId = Number(body.club_id) || 0;
  if (!clubId) return fail("Open this page from your club's link.");
  const { data: can, error: canErr } = await sb.rpc("newsletter_can_manage", { p_uid: user.id, p_club: clubId });
  if (canErr) return fail("Couldn't check your access. Please try again.", 500);
  if (!can) return fail("The newsletter is for club officers who have been given access.", 403);

  try {
    switch (a) {
      case "club": {
        // Opening the newsletter also stores the club's latest posts (in the background).
        const st = await settingsOf(sb, clubId, { club_name: "" });
        if (st.website_url) {
          const job = livePosts(sb, clubId, st.website_url, 0, 0).catch((e) => console.error("harvest", e));
          (globalThis as any).EdgeRuntime?.waitUntil?.(job);
        }
        return ok(await clubData(sb, clubId));
      }
      case "open": return ok(await openWeek(sb, clubId, String(body.week_start || "")));
      case "get": return ok(await issueData(sb, await issueOf(sb, clubId, body.issue_id)));
      case "resuggest": return ok(await resuggest(sb, await issueOf(sb, clubId, body.issue_id)));
      case "save": return ok(await saveStory(sb, clubId, body.story || {}));
      case "order": return ok(await order(sb, clubId, body));
      case "add": {
        const iss = await draft(sb, await issueOf(sb, clubId, body.issue_id));
        const { data: mx } = await sb.from("newsletter_stories").select("position").eq("issue_id", iss.issue_id).order("position", { ascending: false }).limit(1);
        const { data, error } = await sb.from("newsletter_stories").insert({
          issue_id: iss.issue_id, kind: "custom", source: "you", headline: "", body: "", placement: "story",
          included: true, position: (mx?.[0]?.position ?? 0) + 1, edited: true,
        }).select().single();
        if (error) throw error;
        return ok(withUrl(data));
      }
      case "remove": {
        const st = await storyOf(sb, clubId, body.story_id);
        if (st.kind !== "custom") throw new Error("Only stories you wrote can be deleted. Untick the others instead.");
        await draft(sb, { issue_id: st.issue_id });
        await sb.from("newsletter_stories").delete().eq("story_id", st.story_id);
        return ok(true);
      }
      case "photo": return ok(await photo(sb, clubId, body));
      case "rewrite": return ok(await rewrite(sb, clubId, body.story_id));
      case "build": return ok(await build(sb, clubId, body, user.id));
      case "approve": {
        // The paper is made when it is approved (Ken 2026-11-26): build, then approve.
        if (body.pdf) await build(sb, clubId, body, user.id);
        const iss = await issueOf(sb, clubId, body.issue_id);
        if (iss.status !== "built" || !iss.pdf_path) throw new Error("Couldn't make the paper. Please try again.");
        await sb.from("newsletter_issues").update({ status: "approved", approved_at: new Date().toISOString(), approved_by: user.id, updated_at: new Date().toISOString() }).eq("issue_id", iss.issue_id);
        return ok(await issueData(sb, await issueOf(sb, clubId, iss.issue_id)));
      }
      case "delete_issue": {
        const iss = await issueOf(sb, clubId, body.issue_id);
        if (iss.status === "approved") throw new Error("Published editions can't be deleted. Tap Make changes first.");
        await sb.from("newsletter_issues").delete().eq("issue_id", iss.issue_id);
        return ok(await clubData(sb, clubId));
      }
      case "reopen": return ok(await issueData(sb, await draft(sb, await issueOf(sb, clubId, body.issue_id))));
      case "settings": {
        const s = body.settings || {};
        const title = clip(s.title, 60);
        if (!title) throw new Error("Give the newsletter a name.");
        let site = clip(s.website_url, 200) || null;
        if (site && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(site)) throw new Error("The website should start with https://");
        if (site) site = site.replace(/\/+$/, "");
        const row: any = { club_id: clubId, title, strap: clip(s.strap, 120) || null, website_url: site, updated_at: new Date().toISOString() };
        if (Array.isArray(s.standing)) row.standing = cleanStanding(s.standing, clubId);
        if (Array.isArray(s.notes)) row.notes = cleanNotes(s.notes);
        await sb.from("newsletter_settings").upsert(row);
        if (row.standing) {
          // New "every issue" items also go into issues still in draft.
          const { data: drafts } = await sb.from("newsletter_issues").select("*").eq("club_id", clubId).eq("status", "draft");
          for (const iss of drafts || []) await addStanding(sb, iss, row.standing);
        }
        return ok(await clubData(sb, clubId));
      }
      case "ask": return ok(await ask(sb, clubId, body));
      case "add_find": return ok(await addFind(sb, clubId, body));
      case "standing_photo": {
        const path = await uploadImage(sb, `${clubId}/standing`, body);
        return ok({ photo_path: path, photo_url: PUBLIC + path });
      }
    }
    return fail("Unknown action.");
  } catch (e) {
    console.error(e);
    return fail((e as Error).message || "Something went wrong.", 400);
  }
});

// ── helpers ─────────────────────────────────────────────────────────────
function clip(v: any, n: number) { const s = String(v ?? "").trim(); return s ? s.slice(0, n) : ""; }
function dublinDate(d = new Date()) { return d.toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" }); }
function addDays(day: string, n: number) { const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function mondayOf(day: string) { const d = new Date(day + "T12:00:00Z"); const w = (d.getUTCDay() + 6) % 7; return addDays(day, -w); }
const lastWeekStart = () => addDays(mondayOf(dublinDate()), -7);
const withUrl = (s: any) => ({ ...s, photo_url: s.photo_path ? PUBLIC + s.photo_path : "" });
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function dublinParts(iso: string) {
  const d = new Date(iso);
  const day = dublinDate(d);
  const time = d.toLocaleTimeString("en-GB", { timeZone: "Europe/Dublin", hour: "2-digit", minute: "2-digit" });
  return { day, dow: DAY[new Date(day + "T12:00:00Z").getUTCDay()], time };
}
function niceTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const hh = h % 12 || 12;
  return hh + (m ? "." + String(m).padStart(2, "0") : "") + (h < 12 ? "am" : "pm");
}

async function settingsOf(sb: any, clubId: number, club: any) {
  const { data } = await sb.from("newsletter_settings").select("*").eq("club_id", clubId).maybeSingle();
  const short = String(club.club_name || "Club").replace(/\s+(GAA|CLG|GFC|HC|LGFC)$/i, "");
  return data || { club_id: clubId, title: `The ${short} Times`, strap: `The week at ${club.club_name}`, website_url: null, first_issue_no: 1 };
}

async function clubRow(sb: any, clubId: number) {
  const { data: club } = await sb.from("clubs")
    .select("club_id, club_name, club_name_translated, crest, primary_colour, secondary_colour, third_colour, gaa_club_id").eq("club_id", clubId).maybeSingle();
  if (!club) throw new Error("Club not found.");
  return club;
}

async function clubData(sb: any, clubId: number) {
  const club = await clubRow(sb, clubId);
  const settings = await settingsOf(sb, clubId, club);
  const { data: issues } = await sb.from("newsletter_issues")
    .select("issue_id, week_start, week_end, issue_no, status, title, pdf_path, share_token, built_at, approved_at")
    .eq("club_id", clubId).order("week_start", { ascending: false }).limit(60);
  const ids = (issues || []).map((i: any) => i.issue_id);
  const leads: Record<number, string> = {}, pics: Record<number, string> = {}, ins: Record<number, number> = {}, outs: Record<number, number> = {};
  if (ids.length) {
    const { data: ls } = await sb.from("newsletter_stories").select("issue_id, headline, placement, included, photo_path, position, data").in("issue_id", ids).order("position");
    for (const l of ls || []) {
      if (l.included) ins[l.issue_id] = (ins[l.issue_id] || 0) + 1; else outs[l.issue_id] = (outs[l.issue_id] || 0) + 1;
      if (l.included && l.placement === "lead") leads[l.issue_id] = l.headline;
      if (l.included && l.photo_path && !l.data?.hide_photo && (!pics[l.issue_id] || l.placement === "lead")) pics[l.issue_id] = PUBLIC + l.photo_path;
    }
  }
  return {
    club, settings, last_week: lastWeekStart(),
    issues: (issues || []).map((i: any) => ({ ...i, lead: leads[i.issue_id] || "", photo_url: pics[i.issue_id] || "", stories_in: ins[i.issue_id] || 0, stories_out: outs[i.issue_id] || 0, pdf_url: i.pdf_path ? PUBLIC + i.pdf_path : "" })),
  };
}

async function resuggest(sb: any, iss: any) {
  // Remember photos first: the club site's feed only shows recent posts,
  // so a photo found last time may not be found again.
  const { data: old } = await sb.from("newsletter_stories").select("data, photo_path").eq("issue_id", iss.issue_id).eq("edited", false).neq("kind", "custom");
  const prior: Record<string, any> = {};
  for (const o of old || []) if (o.data?.home && o.photo_path) prior[gameKey(o.data)] = { image: o.data.image, photo_path: o.photo_path };
  await sb.from("newsletter_stories").delete().eq("issue_id", iss.issue_id).eq("edited", false).neq("kind", "custom");
  await suggest(sb, iss, prior);
  return issueData(sb, await draft(sb, iss));
}

async function issueOf(sb: any, clubId: number, id: any) {
  const { data } = await sb.from("newsletter_issues").select("*").eq("issue_id", Number(id) || 0).eq("club_id", clubId).maybeSingle();
  if (!data) throw new Error("Newsletter not found.");
  return data;
}
async function storyOf(sb: any, clubId: number, id: any) {
  const { data } = await sb.from("newsletter_stories").select("*, newsletter_issues!inner(club_id)").eq("story_id", Number(id) || 0).maybeSingle();
  if (!data || data.newsletter_issues.club_id !== clubId) throw new Error("Story not found.");
  delete data.newsletter_issues;
  return data;
}
// Game ids can change when the results are re-synced, so match a game by
// its teams and day.
const gameKey = (d: any) => `${d.home}|${d.away}|${d.day}`;

async function uploadImage(sb: any, folder: string, body: any) {
  const b64 = String(body.image || "").replace(/^data:[^,]+,/, "");
  if (!b64 || b64.length > 6_000_000) throw new Error("That photo is too big. Try a smaller one.");
  const mime = ["image/jpeg", "image/png", "image/webp"].includes(body.mime) ? body.mime : "image/jpeg";
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const path = `${folder}/${crypto.randomUUID()}.${mime.split("/")[1].replace("jpeg", "jpg")}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: mime });
  if (error) throw error;
  return path;
}

// Backgrounds for boxed items, and the optional button link.
const BGS = ["club", "club2", "paper", "dark", "none"];
function cleanUrl(u: any) {
  let v = String(u || "").trim().slice(0, 300);
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) v = "https://" + v;
  if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v)) throw new Error("That link doesn't look right. Try something like clontarfgaa.com/lotto");
  return v;
}

// "In every issue" items (settings.standing).
function cleanStanding(list: any[], clubId: number) {
  return list.slice(0, 12).map((x: any) => ({
    id: /^[a-z0-9-]{6,40}$/i.test(String(x.id || "")) ? String(x.id) : crypto.randomUUID(),
    kicker: clip(x.kicker, 120) || "",
    headline: clip(x.headline, 120) || "",
    body: clip(x.body, 4000) || "",
    placement: x.placement === "story" ? "story" : "short",
    photo_path: typeof x.photo_path === "string" && x.photo_path.startsWith(`${clubId}/standing/`) ? x.photo_path : null,
    active: x.active !== false,
    bg: BGS.includes(x.bg) ? x.bg : (x.placement === "story" ? "none" : "club2"),
    link_label: clip(x.link_label, 40) || "",
    link_url: cleanUrl(x.link_url),
  })).filter((x: any) => x.headline || x.body);
}
// Editor's notes (settings.notes): lasting feedback for every edition.
function cleanNotes(list: any[]) {
  return list.slice(0, 30).map((x: any) => ({
    id: /^[a-z0-9-]{6,40}$/i.test(String(x?.id || "")) ? String(x.id) : crypto.randomUUID(),
    text: clip(typeof x === "string" ? x : x?.text, 200),
    at: typeof x?.at === "string" ? x.at.slice(0, 30) : new Date().toISOString(),
  })).filter((x: any) => x.text);
}
const notesOf = (settings: any) => (Array.isArray(settings?.notes) ? settings.notes : []).map((n: any) => String(n.text || "")).filter(Boolean);
const notesLine = (settings: any) => {
  const n = notesOf(settings);
  return n.length ? `\nEditor's notes from the club (follow them unless they break a rule): ${JSON.stringify(n)}` : "";
};

async function addStanding(sb: any, iss: any, standing?: any[]) {
  if (!standing) {
    const { data } = await sb.from("newsletter_settings").select("standing").eq("club_id", iss.club_id).maybeSingle();
    standing = data?.standing || [];
  }
  const items = (standing || []).filter((x: any) => x.active);
  if (!items.length) return;
  const { data: have } = await sb.from("newsletter_stories").select("kind, data, position").eq("issue_id", iss.issue_id);
  const got = new Set((have || []).filter((h: any) => h.kind === "standing").map((h: any) => h.data?.standing_id));
  const rows = items.filter((x: any) => !got.has(x.id));
  if (!rows.length) return;
  // Just before the fixtures box (fixtures stay last).
  const fx = (have || []).filter((h: any) => h.kind === "fixtures").map((h: any) => h.position);
  const nonFx = (have || []).filter((h: any) => h.kind !== "fixtures").map((h: any) => h.position || 0);
  let pos = Math.max(0, ...nonFx);
  if (fx.length) {
    for (const f of fx) await sb.from("newsletter_stories").update({ position: f + rows.length }).eq("issue_id", iss.issue_id).eq("kind", "fixtures").eq("position", f);
  }
  const { error } = await sb.from("newsletter_stories").insert(rows.map((x: any) => ({
    issue_id: iss.issue_id, kind: "standing", source: "standing", kicker: x.kicker || null, headline: x.headline, body: x.body,
    placement: x.placement, included: true, position: ++pos, photo_path: x.photo_path,
    data: { standing_id: x.id, bg: x.bg || (x.placement === "story" ? "none" : "club2"), link_label: x.link_label || "", link_url: x.link_url || "" },
  })));
  if (error) throw error;
}

// Any change after a build sends the issue back to draft (its PDF is stale).
async function draft(sb: any, iss: any) {
  if (iss.status && iss.status === "draft") return iss;
  const { data } = await sb.from("newsletter_issues").update({ status: "draft", approved_at: null, approved_by: null, updated_at: new Date().toISOString() })
    .eq("issue_id", iss.issue_id).neq("status", "draft").select().maybeSingle();
  return data || iss;
}

async function issueData(sb: any, iss: any) {
  const club = await clubRow(sb, iss.club_id);
  const settings = await settingsOf(sb, iss.club_id, club);
  const { data: stories } = await sb.from("newsletter_stories").select("*").eq("issue_id", iss.issue_id).order("position");
  return { club, settings, issue: { ...iss, pdf_url: iss.pdf_path ? PUBLIC + iss.pdf_path : "" }, stories: (stories || []).map(withUrl) };
}

async function publicIssue(sb: any, token: string) {
  if (!/^[0-9a-f-]{36}$/i.test(token)) throw new Error("Newsletter not found.");
  const { data: iss } = await sb.from("newsletter_issues").select("*").eq("share_token", token).eq("status", "approved").maybeSingle();
  if (!iss) throw new Error("Newsletter not found.");
  const d = await issueData(sb, iss);
  const { club } = d;
  return {
    club: { club_name: club.club_name, crest: club.crest, primary_colour: club.primary_colour, secondary_colour: club.secondary_colour, third_colour: club.third_colour },
    settings: { title: d.settings.title, strap: d.settings.strap },
    issue: { issue_no: iss.issue_no, week_start: iss.week_start, week_end: iss.week_end, title: iss.title, pdf_url: d.issue.pdf_url },
    stories: d.stories.filter((s: any) => s.included).map((s: any) => ({
      kind: s.kind, kicker: s.kicker, headline: s.headline, deck: s.deck, body: s.body, placement: s.placement, photo_url: s.photo_url, data: s.data,
    })),
  };
}

async function openWeek(sb: any, clubId: number, weekIn: string) {
  const ws = /^\d{4}-\d{2}-\d{2}$/.test(weekIn) ? mondayOf(weekIn) : lastWeekStart();
  const { data: found } = await sb.from("newsletter_issues").select("*").eq("club_id", clubId).eq("week_start", ws).maybeSingle();
  if (found) return issueData(sb, found);
  const club = await clubRow(sb, clubId);
  const settings = await settingsOf(sb, clubId, club);
  const { count } = await sb.from("newsletter_issues").select("issue_id", { count: "exact", head: true }).eq("club_id", clubId).lt("week_start", ws);
  const { data: iss, error } = await sb.from("newsletter_issues").insert({
    club_id: clubId, week_start: ws, week_end: addDays(ws, 6), issue_no: (settings.first_issue_no || 1) + (count || 0), title: settings.title,
  }).select().single();
  if (error) {
    const { data: again } = await sb.from("newsletter_issues").select("*").eq("club_id", clubId).eq("week_start", ws).maybeSingle();
    if (again) return issueData(sb, again);
    throw error;
  }
  await suggest(sb, iss);
  return issueData(sb, iss);
}

// ── suggestions ─────────────────────────────────────────────────────────
const CODE: Record<string, string> = { "Football": "Football", "Hurling": "Hurling", "Camogie": "Camogie", "Ladies Football": "Ladies Football" };
function roundOf(note: string, grade: string) {
  const s = `${note || ""} ${grade || ""}`;
  if (/\b(s\/f|semi[\s-]?final)/i.test(s)) return "Semi-Final";
  if (/\b(q\/f|quarter[\s-]?final)/i.test(s)) return "Quarter-Final";
  if (/\bfinal\b/i.test(s)) {
    const m = /\b(shield|cup|plate|bowl|trophy|champ\w*|league)\s+final\b/i.exec(note || "");
    return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase().replace(/^champ$/, "Championship") + " Final" : "Final";
  }
  return "";
}
function compLabel(c: any) {
  const age = c?.age ? String(c.age) : "";
  const code = CODE[c?.code] || c?.code || "";
  return [age, code].filter(Boolean).join(" ");
}

async function gamesFor(sb: any, gid: number, from: string, to: string) {
  const { data: games } = await sb.from("gaa_games").select("*")
    .gte("start_at", from + "T00:00:00Z").lt("start_at", addDays(to, 1) + "T03:00:00Z")
    .or(`home_club_id.eq.${gid},away_club_id.eq.${gid}`).order("start_at");
  const compIds = [...new Set((games || []).map((g: any) => String(g.comp_id)))];
  const comps: Record<string, any> = {};
  if (compIds.length) {
    const { data: cs } = await sb.from("gaa_competitions").select("comp_id, name, code, age, grade, level").in("comp_id", compIds);
    for (const c of cs || []) comps[String(c.comp_id)] = c;
  }
  return (games || []).filter((g: any) => {
    const p = dublinParts(g.start_at).day;
    return p >= from && p <= to;
  }).map((g: any) => {
    const c = comps[String(g.comp_id)] || { code: g.code };
    const home = g.home_club_id === gid;
    const p = dublinParts(g.start_at);
    return {
      g, c, home, p,
      us: home ? g.home_pts : g.away_pts, them: home ? g.away_pts : g.home_pts,
      opp: home ? g.away_team : g.home_team,
      label: compLabel(c), grade: c.grade || c.name || "", round: roundOf(g.note, c.grade || ""),
      ccc1: c.level === "ccc1",
    };
  });
}

function scoreData(x: any, show: boolean) {
  const g = x.g;
  return {
    home: g.home_team, away: g.away_team, home_score: g.home_score, away_score: g.away_score,
    us: x.home ? "home" : "away", show_score: show, code: x.c.code || g.code, age: x.c.age || "",
    competition: x.grade, round: x.round, day: x.p.day, dow: x.p.dow, time: niceTime(x.p.time), venue: g.venue || "",
    margin: Math.abs((x.us ?? 0) - (x.them ?? 0)),
  };
}

// The club site's Instagram strip only shows the latest few posts, so every
// post we see is kept in newsletter_posts (twice-daily harvest + each
// suggestion run) and a week's suggestions read from there.
async function siteNews(sb: any, clubId: number, site: string, from: string, to: string) {
  if (!site) return [];
  const lo = new Date(addDays(from, -1) + "T00:00:00Z").getTime();
  const hi = new Date(addDays(to, 1) + "T12:00:00Z").getTime();
  const out = await livePosts(sb, clubId, site, lo, hi);
  const { data: cached } = await sb.from("newsletter_posts").select("*").eq("club_id", clubId).gte("at", lo).lte("at", hi).order("at");
  const have = new Set(out.map((x) => x.image || x.text));
  for (const c of cached || []) {
    const key = c.image || c.text;
    if (have.has(key)) continue;
    have.add(key);
    out.push({ source: c.source, title: c.title || "", text: c.text, url: c.url || site, image: c.image || "", at: Number(c.at) });
  }
  return out;
}

async function livePosts(sb: any, clubId: number, site: string, lo: number, hi: number) {
  const out: any[] = [];
  const all: any[] = [];
  try {
    const r = await fetch(site + "/news?format=json", { headers: { "User-Agent": "CoachSmart newsletter" }, signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const j = await r.json();
      for (const it of j.items || []) {
        const text = String(it.body || it.excerpt || "").replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&rsquo;|&#39;/g, "'").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();
        const post = { source: "website", title: it.title, text: text.slice(0, 2500), url: site + (it.fullUrl || ""), image: it.assetUrl || "", at: it.publishOn };
        if (it.publishOn > Date.now() - 31 * 864e5) all.push(post);
        if (it.publishOn >= lo && it.publishOn <= hi) out.push(post);
      }
    }
  } catch (e) { console.error("news", e); }
  try {
    // Cache-busting: the edge function was being served an older copy of the
    // home page (2026-12-03: a post from the night before was missing).
    const r = await fetch(site + "/?nc=" + Date.now(), { headers: { "User-Agent": "CoachSmart newsletter", "Cache-Control": "no-cache", "Pragma": "no-cache" }, signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const h = await r.text();
      const i = h.indexOf("instagram-block");
      const part = i >= 0 ? h.slice(i, i + 200000) : "";
      const re = /data-description="([^"]*)"[\s\S]*?(https:\/\/images\.squarespace-cdn\.com\/content\/v1\/[^/"]+\/(\d{13})-[^"\s]+)/g;
      const seen = new Set<string>();
      let m: RegExpExecArray | null;
      while ((m = re.exec(part))) {
        const at = Number(m[3]);
        const text = m[1].replace(/&amp;/g, "&").replace(/&rsquo;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z]+;/g, " ").trim();
        if (!text || seen.has(text)) continue;
        seen.add(text);
        if (/\blott(o|ery)\b|jackpot|car ?pool|payment/i.test(text)) continue; // Ken: never publicly
        const post = { source: "instagram", title: "", text: text.slice(0, 1500), url: site, image: m[2].split("?")[0], at };
        if (at > Date.now() - 31 * 864e5) all.push(post);
        if (at >= lo && at <= hi) out.push(post);
      }
      console.log("strip", i >= 0 ? "found" : "missing", "newest", all.filter((x) => x.source === "instagram").map((x) => new Date(x.at).toISOString()).sort().pop() || "none");
    }
  } catch (e) { console.error("instagram", e); }
  const keep = all.filter((x) => x.image || x.text).map((x) => ({ club_id: clubId, key: x.image || x.text.slice(0, 300), ...x }));
  if (keep.length) {
    const { error } = await sb.from("newsletter_posts").upsert(keep, { onConflict: "club_id,key", ignoreDuplicates: true });
    if (error) console.error("posts cache", error);
  }
  return out;
}

async function copyPhoto(sb: any, url: string, clubId: number, issueId: number) {
  try {
    const r = await fetch(url + "?format=1000w", { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const type = r.headers.get("content-type") || "image/jpeg";
    if (!/^image\//.test(type)) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > 4_000_000) return null;
    const path = `${clubId}/${issueId}/${crypto.randomUUID()}.${type.includes("png") ? "png" : "jpg"}`;
    const { error } = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: type });
    return error ? null : path;
  } catch (_) { return null; }
}

async function suggest(sb: any, iss: any, prior: Record<string, any> = {}) {
  const club = await clubRow(sb, iss.club_id);
  const settings = await settingsOf(sb, iss.club_id, club);
  const gid = Number(club.gaa_club_id) || 0;
  const from = iss.week_start, to = iss.week_end;
  const week = gid ? await gamesFor(sb, gid, from, to) : [];
  const next = gid ? await gamesFor(sb, gid, addDays(to, 1), addDays(to, 7)) : [];
  const news = await siteNews(sb, iss.club_id, settings.website_url || "", from, to);

  const { data: kept } = await sb.from("newsletter_stories").select("kind, data, placement, position").eq("issue_id", iss.issue_id);
  const keptGames = new Set((kept || []).filter((k: any) => k.data?.home).map((k: any) => gameKey(k.data)));
  const keptImages = new Set((kept || []).map((k: any) => k.data?.image).filter(Boolean));
  const hasLead = (kept || []).some((k: any) => k.placement === "lead");

  const played = week.filter((x) => x.g.status === "result" && !x.ccc1 && x.us != null && x.them != null);
  const wins = played.filter((x) => x.us > x.them);
  const rank = (x: any) => (x.round.includes("Final") && x.round !== "Semi-Final" && x.round !== "Quarter-Final" ? 300 : x.round === "Semi-Final" ? 200 : x.round ? 150 : 100)
    + (x.us - x.them <= 2 ? 20 : Math.min(x.us - x.them, 15));
  wins.sort((a, b) => rank(b) - rank(a));
  const ko = played.filter((x) => x.us < x.them && (x.round === "Semi-Final" || /Final$/.test(x.round) && x.round !== "Quarter-Final"));

  const items: any[] = [];
  wins.forEach((x, i) => {
    if (keptGames.has(gameKey(scoreData(x, true)))) return;
    items.push({
      kind: "win", source: "results", placement: i === 0 && !hasLead ? "lead" : "story", included: i < 3,
      kicker: `${x.label} · ${x.grade}${x.round ? " · " + x.round : ""}`,
      data: { ...scoreData(x, true), game_id: x.g.game_id, result: "win" }, _at: Date.parse(x.g.start_at),
    });
  });
  if (wins.length >= 2) {
    items.push({
      kind: "wins_box", source: "results", placement: "story", included: true, headline: "Big Wins This Week",
      data: { rows: wins.map((x) => ({ label: `${x.label} · ${x.grade}${x.round ? " " + x.round : ""}`, ...scoreData(x, true) })) },
    });
  }
  for (const x of ko) {
    if (keptGames.has(gameKey(scoreData(x, true)))) continue;
    const close = x.them - x.us <= CLOSE;
    items.push({
      kind: "final", source: "results", placement: "story", included: true,
      kicker: `${x.label} · ${x.grade} · ${x.round}`,
      data: { ...scoreData(x, close), game_id: x.g.game_id, result: close ? "close" : "runners_up" }, _at: Date.parse(x.g.start_at),
    });
  }
  const go = week.filter((x) => x.ccc1);
  if (go.length) {
    const by: Record<string, number> = {};
    for (const x of go) { const k = `${x.c.age || ""} ${CODE[x.c.code] || x.c.code || ""}`.trim(); by[k] = (by[k] || 0) + 1; }
    items.push({ kind: "go_games", source: "results", placement: "short", included: false, kicker: "Go Games", data: { count: go.length, groups: by } });
  }
  // A club post about a game we already have (both scores in its text) gives
  // that story its photo instead of becoming a second story.
  // Ken 2026-12-08: scores match by their numbers (the club writes 1-08 where
  // the results say 1-8), or a post naming the opponent within 2 days after
  // the game. Build-up posts (fixture, team sheet) for a game whose result is
  // in are left out (unticked).
  const results = items.filter((it) => (it.kind === "win" || it.kind === "final") && it.data.home);
  for (const n of news) {
    const twin = results.find((it) => postIsAbout(n, it.data, it._at));
    if (!twin) {
      const before = results.find((it) => postIsBefore(n, it.data, it._at));
      if (before) { n.buildup = true; }
    }
    if (twin) {
      // Ken 2026-11-26: the club's own post leads the story (and gives its photo).
      if (n.image && !twin.data.image) twin.data.image = n.image;
      if (!twin.data.post_text) { twin.data.post_text = n.text.slice(0, 1500); twin.data.post_url = n.url; }
      n.used = true;
    }
    else if ((kept || []).some((k: any) => k.data?.home && postIsAbout(n, k.data, NaN))) n.used = true;
  }
  // Ken 2026-11-26: socials first. Among the top wins, the lead goes to the
  // first one the club posted about (it has a photo and the club's words).
  if (!hasLead) {
    const top = items.filter((it) => it.kind === "win").slice(0, 3);
    const pick = top.find((it) => it.data.post_text || it.data.image);
    if (pick) for (const it of items) if (it.kind === "win") it.placement = it === pick ? "lead" : "story";
  }
  // Ken 2026-12-08: never repeat a post from a published edition, and the
  // website and Instagram copies of one post count as one.
  const used = await usedPosts(sb, iss.club_id, iss.issue_id);
  const seenText = new Set<string>();
  for (const it of items) if (it.data?.post_text) seenText.add(textKey(it.data.post_text));
  for (const k of kept || []) { const t = k.data?.text || k.data?.post_text; if (t) seenText.add(textKey(t)); }
  for (const n of news) {
    if (n.used || (n.image && keptImages.has(n.image))) continue;
    const tk = textKey(n.text);
    if ((n.image && used.images.has(n.image)) || used.texts.has(tk) || seenText.has(tk)) continue;
    seenText.add(tk);
    items.push({
      kind: "club_news", source: n.source, placement: "story", included: !n.buildup,
      kicker: n.source === "website" ? "Club news" : "From the club",
      data: { title: n.title, text: n.text, url: n.url, image: n.image, at: n.at },
    });
  }
  const fx = next.filter((x) => x.g.status !== "result" && !x.ccc1);
  if (fx.length) {
    items.push({
      kind: "fixtures", source: "results", placement: "story", included: true, headline: "Coming Up This Week",
      data: { rows: fx.map((x) => ({ label: x.label, ...scoreData(x, false), final: /Final$/.test(x.round) && !["Quarter-Final", "Semi-Final"].includes(x.round), semi: x.round === "Semi-Final" })) },
    });
  }

  // Editor's notes can add games we'd normally leave out, or take stories out.
  await applyNotes(settings, items, played.filter((x) => x.us <= x.them && !ko.includes(x) && !keptGames.has(gameKey(scoreData(x, false)))));

  // The writer fills headline/deck/body for each story.
  const written = await writeAll(settings, club, items);
  const rows: any[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const w = written[i] || fallback(it);
    let photo_path: string | null = null;
    const was = it.data.home ? prior[gameKey(it.data)] : null;
    if (was && (!it.data.image || it.data.image === was.image)) { photo_path = was.photo_path; if (was.image) it.data.image = was.image; }
    else if (it.data.image) photo_path = await copyPhoto(sb, it.data.image, iss.club_id, iss.issue_id);
    rows.push({
      issue_id: iss.issue_id, kind: it.kind, source: it.source, kicker: it.kicker || w.kicker || null,
      headline: it.headline || w.headline || "", deck: it.placement === "lead" ? (w.deck || null) : null, body: w.body || "",
      placement: it.placement, included: it.included, position: 0, data: it.data, photo_path,
    });
  }
  // Order: lead, wins box, other wins, finals, club news, go games, fixtures (fixtures last).
  const ordr: Record<string, number> = { lead: 0, wins_box: 1, win: 2, final: 3, game: 3, club_news: 4, go_games: 5, fixtures: 9 };
  rows.sort((a, b) => (a.placement === "lead" ? 0 : ordr[a.kind] ?? 6) - (b.placement === "lead" ? 0 : ordr[b.kind] ?? 6));
  const base = Math.max(0, ...(kept || []).map((k: any) => k.position || 0));
  rows.forEach((r, i) => r.position = base + i + 1);
  if (rows.length) {
    const { error } = await sb.from("newsletter_stories").insert(rows);
    if (error) throw error;
  }
  await addStanding(sb, iss);
  await sb.from("newsletter_issues").update({ suggested_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("issue_id", iss.issue_id);
}

// ── writing ─────────────────────────────────────────────────────────────
const RULES = `You write stories for a GAA club's weekly members' newsletter, styled like a local newspaper, in Irish English.
Rules (never break them):
- The readers are club members, parents and players. Positive, warm, proud language only.
- Use only the facts given. Never invent scorers, players' names, weather, crowd sizes, quotes, minutes or moments of play.
- Never name children or under-18 players, even if a name appears in the facts; talk about the team ("our U14 girls").
- Name competitions exactly as given in the facts. Never call a game a "county final" unless the competition name says so.
- Hurling and camogie: never use the word "kick" or football terms. Ladies football and football: fine.
- Wins: give the score as given (e.g. 2-16 to 1-18, our score first).
- result "close" (a semi-final or final lost narrowly): give the score and say how close it was, praise the effort, never dwell on losing.
- result "runners_up" (a bigger semi-final or final loss): NEVER give the score or margin. Celebrate reaching the semi-final or final and the season; you may say the other team "took the honours on the day".
- result "played" (a game we didn't win, put in because the club asked for it): NEVER give the score or margin and never say we lost, even if a club post does; talk about the effort, the team and the next game.
- Never use words like hammered, thrashed, beaten heavily, defeat, disappointing.
- Never mention the lotto, payments, money, fees or car pooling.
- When a result has club_post (the club's own social media post about that game), write the story mainly from the post: use its details and spirit, keep the score and competition from the result facts. Every rule above still applies (no names of under-18s; for runners_up never give the score even if the post does).
- Club news / social posts: rewrite them as a short newspaper item; keep any dates, times and places exactly. Do not include hashtags or emoji.
- A short Irish phrase now and then is welcome (Comhghairdeas, Maith sibh, Ar aghaidh linn), not in every story.
Lengths: lead story headline 2-6 words with a deck (one sentence) and a body of two short paragraphs (70-110 words). Other stories: headline 3-8 words, body 40-70 words, one paragraph. Go Games: headline and 25-45 words. Fixtures and wins box need no body.
Separate paragraphs in a body with a blank line.`;

function factsFor(it: any) {
  const d = it.data || {};
  if (it.kind === "win" || it.kind === "final" || it.kind === "game") {
    const ours = d.us === "home" ? d.home_score : d.away_score, theirs = d.us === "home" ? d.away_score : d.home_score;
    const opp = d.us === "home" ? d.away : d.home;
    return { type: it.kind === "win" ? "win" : it.kind === "game" ? "played" : d.result, placement: it.placement, competition: `${d.age} ${d.code} · ${d.competition}${d.round ? " · " + d.round : ""}`,
      opponent: opp, our_score: d.show_score ? ours : undefined, their_score: d.show_score ? theirs : undefined,
      margin_points: d.show_score ? d.margin : undefined, home_or_away: d.us === "home" ? "home" : "away", day: `${d.dow} ${d.day}`, venue: d.venue,
      club_post: d.post_text || undefined };
  }
  if (it.kind === "go_games") return { type: "go_games", blitzes: d.count, groups: d.groups };
  if (it.kind === "club_news") return { type: "club_news", source: it.source, title: d.title || undefined, text: d.text };
  return null;
}

async function writeAll(settings: any, club: any, items: any[]) {
  const list = items.map((it, i) => ({ id: i, facts: factsFor(it) })).filter((x) => x.facts);
  if (!list.length || !Deno.env.get("ANTHROPIC_API_KEY")) return [];
  try {
    const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY")! });
    const msg = await anthropic.messages.create({
      model: MODEL, max_tokens: 4000, system: RULES,
      messages: [{ role: "user", content:
        `Club: ${club.club_name}. Newsletter: ${settings.title}.${notesLine(settings)}
Write each story below. Reply with JSON only: an array of {"id": number, "headline": string, "deck": string or null, "body": string}.
${JSON.stringify(list)}` }],
    });
    const text = msg.content.map((c: any) => c.type === "text" ? c.text : "").join("");
    const m = /\[[\s\S]*\]/.exec(text);
    const arr = m ? JSON.parse(m[0]) : [];
    const out: any[] = [];
    for (const w of arr) if (Number.isInteger(w.id) && items[w.id]) out[w.id] = { headline: clip(w.headline, 120), deck: clip(w.deck, 240), body: clip(w.body, 2000) };
    return out;
  } catch (e) { console.error("writer", e); return []; }
}

function fallback(it: any) {
  const d = it.data || {};
  const opp = d.us === "home" ? d.away : d.home;
  const ours = d.us === "home" ? d.home_score : d.away_score, theirs = d.us === "home" ? d.away_score : d.home_score;
  if (it.kind === "win") return { headline: `Win over ${opp}`, deck: `A great result for our ${d.age} ${d.code} side.`, body: `Well done to our ${d.age} ${d.code} team on a ${ours} to ${theirs} win over ${opp} in the ${d.competition} on ${d.dow}.` };
  if (it.kind === "final" && d.result === "close") return { headline: `So close for our ${d.age}s`, body: `Our ${d.age} ${d.code} side were edged out ${ours} to ${theirs} by ${opp} in the ${d.competition} ${d.round}. A brilliant effort and a season to be proud of.` };
  if (it.kind === "final") return { headline: `${d.age}s reach the ${d.round}`, body: `Our ${d.age} ${d.code} side reached the ${d.competition} ${d.round}, where ${opp} took the honours on the day. A fine achievement and a season to be proud of.` };
  if (it.kind === "game") return { headline: `Our ${d.age}s take on ${opp}`, body: `Our ${d.age} ${d.code} side played ${opp} in the ${d.competition} on ${d.dow}. Well done to the players and mentors on their effort.` };
  if (it.kind === "go_games") return { headline: "Go Games for our youngest", body: `Our youngest players took part in ${d.count} Go Games blitzes this week. Well done to all the players and volunteers.` };
  if (it.kind === "club_news") return { headline: d.title || "Club news", body: String(d.text || "").slice(0, 400) };
  return { headline: "", body: "" };
}

async function rewrite(sb: any, clubId: number, id: any) {
  const st = await storyOf(sb, clubId, id);
  const f = factsFor(st);
  if (!f) throw new Error("This story has nothing for the writer to work from. Edit it by hand.");
  const club = await clubRow(sb, clubId);
  const settings = await settingsOf(sb, clubId, club);
  const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY")! });
  const msg = await anthropic.messages.create({
    model: MODEL, max_tokens: 1200, system: RULES,
    messages: [{ role: "user", content:
      `Club: ${club.club_name}. Newsletter: ${settings.title}. This story is placed as: ${st.placement}.${notesLine(settings)}
Write a fresh version, different from this one: ${JSON.stringify({ headline: st.headline, body: st.body })}
Facts: ${JSON.stringify(f)}
Reply with JSON only: {"headline": string, "deck": string or null, "body": string}` }],
  });
  const text = msg.content.map((c: any) => c.type === "text" ? c.text : "").join("");
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) throw new Error("The writer didn't answer. Try again.");
  const w = JSON.parse(m[0]);
  await draft(sb, { issue_id: st.issue_id });
  const { data } = await sb.from("newsletter_stories").update({
    headline: clip(w.headline, 120), deck: st.placement === "lead" ? clip(w.deck, 240) || null : null, body: clip(w.body, 2000),
    edited: true, updated_at: new Date().toISOString(),
  }).eq("story_id", st.story_id).select().single();
  return withUrl(data);
}

// ── edits ───────────────────────────────────────────────────────────────
async function saveStory(sb: any, clubId: number, s: any) {
  const st = await storyOf(sb, clubId, s.story_id);
  const placement = ["lead", "story", "short"].includes(s.placement) ? s.placement : st.placement;
  await draft(sb, { issue_id: st.issue_id });
  if (placement === "lead" && st.placement !== "lead") {
    await sb.from("newsletter_stories").update({ placement: "story" }).eq("issue_id", st.issue_id).eq("placement", "lead");
  }
  const { data, error } = await sb.from("newsletter_stories").update({
    headline: s.headline !== undefined ? clip(s.headline, 120) : st.headline,
    deck: s.deck !== undefined ? clip(s.deck, 240) || null : st.deck,
    body: s.body !== undefined ? clip(s.body, 4000) : st.body,
    kicker: s.kicker !== undefined ? clip(s.kicker, 120) || null : st.kicker,
    included: s.included !== undefined ? !!s.included : st.included,
    data: {
      ...(st.data || {}),
      ...(s.show_photo !== undefined ? { hide_photo: !s.show_photo } : {}),
      ...(s.link_url !== undefined ? { link_url: cleanUrl(s.link_url), link_label: clip(s.link_label, 40) || "" } : {}),
      ...(s.bg !== undefined && BGS.includes(s.bg) ? { bg: s.bg } : {}),
    },
    placement, edited: true, updated_at: new Date().toISOString(),
  }).eq("story_id", st.story_id).select().single();
  if (error) throw error;
  return withUrl(data);
}

async function order(sb: any, clubId: number, body: any) {
  const iss = await draft(sb, await issueOf(sb, clubId, body.issue_id));
  const items = Array.isArray(body.items) ? body.items.slice(0, 200) : [];
  const { data: mine } = await sb.from("newsletter_stories").select("story_id").eq("issue_id", iss.issue_id);
  const ids = new Set((mine || []).map((r: any) => r.story_id));
  let i = 1;
  for (const it of items) {
    const id = Number(it.story_id);
    if (!ids.has(id)) continue;
    await sb.from("newsletter_stories").update({ position: i++, included: !!it.included }).eq("story_id", id);
  }
  return true;
}

async function photo(sb: any, clubId: number, body: any) {
  const st = await storyOf(sb, clubId, body.story_id);
  await draft(sb, { issue_id: st.issue_id });
  const path = body.clear ? null : await uploadImage(sb, `${clubId}/${st.issue_id}`, body);
  const { data } = await sb.from("newsletter_stories").update({ photo_path: path, data: { ...(st.data || {}), hide_photo: false }, edited: true, updated_at: new Date().toISOString() }).eq("story_id", st.story_id).select().single();
  return withUrl(data);
}

async function build(sb: any, clubId: number, body: any, uid: string) {
  const iss = await issueOf(sb, clubId, body.issue_id);
  const b64 = String(body.pdf || "").replace(/^data:[^,]+,/, "");
  if (!b64 || b64.length > 14_000_000) throw new Error("The PDF didn't come through. Please try again.");
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const slug = String(iss.title || "newsletter").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const path = `${clubId}/${iss.issue_id}/${slug}-${iss.issue_no}-${Date.now()}.pdf`;
  const { error } = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: "application/pdf" });
  if (error) throw error;
  if (iss.pdf_path) await sb.storage.from(BUCKET).remove([iss.pdf_path]);
  await sb.from("newsletter_issues").update({
    status: "built", pdf_path: path, built_at: new Date().toISOString(), built_by: uid, approved_at: null, approved_by: null, updated_at: new Date().toISOString(),
  }).eq("issue_id", iss.issue_id);
  return issueData(sb, await issueOf(sb, clubId, iss.issue_id));
}

// ── Ask the editor (Ken 2026-11-30) ─────────────────────────────────────
function gameItem(x: any) {
  const base = { kicker: `${x.label} · ${x.grade}${x.round ? " · " + x.round : ""}`, source: "results", placement: "story", included: true };
  if (x.us > x.them) return { ...base, kind: "win", data: { ...scoreData(x, true), game_id: x.g.game_id, result: "win" } };
  const finalish = x.round === "Semi-Final" || (/Final$/.test(x.round) && x.round !== "Quarter-Final");
  if (finalish && x.us < x.them) {
    const close = x.them - x.us <= CLOSE;
    return { ...base, kind: "final", data: { ...scoreData(x, close), game_id: x.g.game_id, result: close ? "close" : "runners_up" } };
  }
  return { ...base, kind: "game", data: { ...scoreData(x, false), game_id: x.g.game_id, result: "played" } };
}
function twinPost(it: any, posts: any[]) {
  const d = it.data;
  if (!d.home) return null;
  return posts.find((n) => postIsAbout(n, d, NaN)) || null;
}
// Scores as numbers: "1-08", "1 - 8" and "1-8" are the same.
function scoresIn(text: string) {
  const out = new Set<string>();
  for (const m of String(text || "").matchAll(/\b(\d{1,2})\s*-\s*(\d{1,2})\b/g)) out.add(`${Number(m[1])}-${Number(m[2])}`);
  return out;
}
const normScore = (s: string) => { const m = /^(\d+)-(\d+)$/.exec(String(s || "").trim()); return m ? `${Number(m[1])}-${Number(m[2])}` : ""; };
function oppWords(d: any) {
  const opp = String(d.us === "home" ? d.away : d.home || "").replace(/\(.*?\)/g, " ").toLowerCase();
  return opp.split(/[^a-z']+/).filter((w) => w.length >= 4 && !["naomh", "saint", "gaels", "club"].includes(w));
}
const mentionsOpp = (text: string, d: any) => { const t = String(text || "").toLowerCase(); const w = oppWords(d); return w.length > 0 && w.every((x) => t.includes(x)); };
// Names the team, e.g. "U21" and "Hurling" (also "U21B Hurling").
const mentionsTeam = (text: string, d: any) => {
  const t = String(text || "").toLowerCase(), age = String(d.age || "").toLowerCase(), code = String(d.code || "").toLowerCase();
  return !!age && !!code && new RegExp("\\b" + age.replace(/[^a-z0-9]/g, "")).test(t) && t.includes(code.split(" ")[0]);
};
// A post about a played game: both scores in it, or it names the opponent and
// was posted within 2 days after the game started.
function postIsAbout(n: any, d: any, at: number) {
  if (!n?.text) return false;
  const hs = normScore(d.home_score), as = normScore(d.away_score);
  if (hs && as) { const sc = scoresIn(n.text); if (sc.has(hs) && sc.has(as)) return true; }
  const pAt = Number(n.at);
  return Number.isFinite(at) && pAt >= at && pAt <= at + 2 * 864e5 && (mentionsOpp(n.text, d) || mentionsTeam(n.text, d));
}
// A build-up post (fixture, team sheet): names the opponent, posted in the 7 days before the game.
function postIsBefore(n: any, d: any, at: number) {
  const pAt = Number(n?.at);
  return Number.isFinite(at) && pAt < at && pAt >= at - 7 * 864e5 && (mentionsOpp(n.text, d) || mentionsTeam(n.text, d));
}
const textKey = (t: string) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 120);
async function usedPosts(sb: any, clubId: number, issueId: number) {
  const { data: pub } = await sb.from("newsletter_issues").select("issue_id").eq("club_id", clubId).eq("status", "approved").neq("issue_id", issueId);
  const ids = (pub || []).map((p: any) => p.issue_id);
  const images = new Set<string>(), texts = new Set<string>();
  if (ids.length) {
    const { data: st } = await sb.from("newsletter_stories").select("data").in("issue_id", ids).eq("included", true);
    for (const s of st || []) {
      if (s.data?.image) images.add(s.data.image);
      for (const t of [s.data?.text, s.data?.post_text]) if (t) texts.add(textKey(t));
    }
  }
  return { images, texts };
}
function describe(it: any) {
  const d = it.data || {};
  if (d.home) return `${it.kind} · ${it.kicker || ""} · ${d.home} v ${d.away}`;
  if (it.kind === "club_news") return `club news (${it.source}) · ${(d.title || "")} ${String(d.text || "").slice(0, 160)}`;
  return `${it.kind} · ${it.headline || it.kicker || ""}`;
}

// When suggesting, editor's notes may add games we'd leave out (as stories
// with no score) or take suggested stories out.
async function applyNotes(settings: any, items: any[], extra: any[]) {
  const notes = notesOf(settings);
  if (!notes.length || !Deno.env.get("ANTHROPIC_API_KEY")) return;
  const list = [
    ...items.map((it, i) => ({ id: "I" + i, ticked: !!it.included, what: describe(it) })),
    ...extra.map((x, j) => ({ id: "L" + j, ticked: false, what: `game we didn't win · ${x.label} · ${x.grade} · v ${x.opp}` })),
  ];
  try {
    const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY")! });
    const msg = await anthropic.messages.create({
      model: MODEL, max_tokens: 600,
      system: "You pick stories for a GAA club newsletter. Apply only what the editor's notes clearly ask for; when a note doesn't mention something, leave it alone. Never include anything about the lotto, payments or car pooling.",
      messages: [{ role: "user", content: `Editor's notes: ${JSON.stringify(notes)}
Candidate stories (ticked = in the edition): ${JSON.stringify(list)}
Reply with JSON only: {"include": [ids the notes say to put in], "exclude": [ids the notes say to take out]}` }],
    });
    const text = msg.content.map((c: any) => c.type === "text" ? c.text : "").join("");
    const m = /\{[\s\S]*\}/.exec(text);
    const r = m ? JSON.parse(m[0]) : {};
    const inc = new Set((r.include || []).map(String)), exc = new Set((r.exclude || []).map(String));
    items.forEach((it, i) => { if (inc.has("I" + i)) it.included = true; if (exc.has("I" + i) && it.placement !== "lead") it.included = false; });
    const added = extra.filter((_, j) => inc.has("L" + j)).map(gameItem);
    for (const it of added) {
      // A club post about that game gives it its photo and words.
      const k = items.findIndex((n) => n.kind === "club_news" && twinPost(it, [n.data]));
      if (k >= 0) {
        const n = items[k].data;
        if (n.image) it.data.image = n.image;
        it.data.post_text = String(n.text || "").slice(0, 1500); it.data.post_url = n.url;
        items.splice(k, 1);
      }
      items.push(it);
    }
  } catch (e) { console.error("notes", e); }
}

const ASK_RULES = `You are the editor of a GAA club's weekly members' newsletter. You're chatting with a club officer (an adult) who edits it. Answer in plain, friendly Irish English, short: 1 to 4 sentences. Use only the facts given; if you don't know, say so. Don't use Markdown.
How stories are suggested: wins go in with their score (the top 3 ticked, the rest suggested but not ticked; a Big Wins box when there are 2 or more); semi-final and final losses go in kindly (3 points or less shows the score and says it was close, a bigger loss shows no score); other losses are left out; Go Games (U8 to U12 blitzes) are a short box, not ticked; posts from the club website and Instagram become club news; next week's fixtures go in a Coming Up box; "In every edition" items come from Settings; editor's notes change what is picked and how it is written. The lotto, payments and car pooling are never suggested.
Finds: when the officer asks what's missing, what was left out, or to find stories, offer things from the facts that are not in the edition: stories with in false, or games or posts with in_edition false. At most 6, best first. Only offer games with a result. Never offer posts about the lotto, payments or car pooling. For a game we didn't win (not a semi-final or final), say the story would leave the score out. Don't offer finds when the question doesn't call for them.
Notes: if the message is lasting feedback about future editions (what to include more or less of, tone, length, wording), set note to one short rule (at most 25 words), e.g. "Always include adult hurling and football games, even losses", and say you'll remember it for every edition. If the feedback would break a newsletter rule (scores of big losses, naming children, the lotto, payments or car pooling, harsh words), don't save it and explain kindly why. Questions and one-off requests are not notes.
You may tell the officer any score privately in your answer; stories in the newsletter still follow the rules.
Reply with JSON only: {"answer": string, "finds": [{"ref": string, "why": string (a few words)}], "note": string or null}`;

async function askFacts(sb: any, clubId: number, iss: any) {
  const club = await clubRow(sb, clubId);
  const settings = await settingsOf(sb, clubId, club);
  const gid = Number(club.gaa_club_id) || 0;
  const games = gid ? await gamesFor(sb, gid, iss.week_start, iss.week_end) : [];
  const posts = await siteNews(sb, clubId, settings.website_url || "", iss.week_start, iss.week_end);
  const { data: stories } = await sb.from("newsletter_stories").select("*").eq("issue_id", iss.issue_id).order("position");
  return { club, settings, games, posts: posts.filter((p) => !/\blott(o|ery)\b|jackpot|car ?pool|payment/i.test(p.text || "")), stories: stories || [] };
}
const postKey = (p: any) => p.image || String(p.text || "").slice(0, 300);
function postInEdition(p: any, stories: any[]) {
  return stories.some((s: any) => s.included && s.data && ((p.image && s.data.image === p.image) || (s.data.text && s.data.text === p.text)
    || (s.data.post_text && p.text && s.data.post_text === p.text.slice(0, 1500))));
}

async function ask(sb: any, clubId: number, body: any) {
  const iss = await issueOf(sb, clubId, body.issue_id);
  const f = await askFacts(sb, clubId, iss);
  const byGame: Record<string, any> = {};
  for (const s of f.stories) if (s.data?.home) byGame[gameKey(s.data)] = s;
  const facts = {
    edition: { number: iss.issue_no, week: `${iss.week_start} to ${iss.week_end}` },
    stories: f.stories.map((s: any) => ({ ref: "S" + s.story_id, in: s.included, kind: s.kind, placement: s.placement, headline: s.headline, kicker: s.kicker || undefined,
      about: s.data?.home ? `${s.data.home} v ${s.data.away}` : s.kind === "club_news" ? String(s.data?.text || "").slice(0, 200) : String(s.body || "").slice(0, 160) })),
    games: f.games.map((x: any) => {
      const st = byGame[gameKey(scoreData(x, true))];
      const done = x.g.status === "result" && x.us != null && x.them != null;
      return { ref: "G" + x.g.game_id, team: x.label, competition: x.grade, round: x.round || undefined, opponent: x.opp, home_or_away: x.home ? "home" : "away",
        day: `${x.p.dow} ${x.p.day}`, go_games: x.ccc1 || undefined,
        result: !done ? "no result" : x.us > x.them ? "won" : x.us < x.them ? "lost" : "draw",
        score: done ? `${x.home ? x.g.home_score : x.g.away_score} to ${x.home ? x.g.away_score : x.g.home_score}` : undefined,
        in_edition: st ? (st.included ? "yes, S" + st.story_id : "suggested but not ticked, S" + st.story_id) : false };
    }),
    posts: f.posts.map((p: any, i: number) => ({ ref: "P" + i, source: p.source, date: p.at ? dublinDate(new Date(Number(p.at))) : "", title: p.title || undefined,
      text: String(p.text || "").slice(0, 400), photo: !!p.image, in_edition: postInEdition(p, f.stories) })),
    editors_notes: notesOf(f.settings),
  };
  const hist = (Array.isArray(body.messages) ? body.messages : []).slice(-12)
    .map((m: any) => ({ role: m.role === "ed" ? "assistant" : "user", content: clip(m.text, 1500) })).filter((m: any) => m.content);
  const msgs: any[] = [];
  for (const m of hist) { if (msgs.length && msgs[msgs.length - 1].role === m.role) msgs[msgs.length - 1].content += "\n" + m.content; else msgs.push(m); }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") throw new Error("Type a question first.");
  msgs[0] = { role: "user", content: `Club: ${f.club.club_name}. Newsletter: ${f.settings.title}.\nFacts: ${JSON.stringify(facts)}\n\nOfficer: ${msgs[0].content}` };
  const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY")! });
  const msg = await anthropic.messages.create({ model: MODEL, max_tokens: 1200, system: ASK_RULES, messages: msgs });
  const text = msg.content.map((c: any) => c.type === "text" ? c.text : "").join("");
  const m = /\{[\s\S]*\}/.exec(text);
  let r: any = {};
  try { r = m ? JSON.parse(m[0]) : {}; } catch (_) { r = {}; }
  const answer = clip(r.answer, 2000) || (m ? "" : clip(text, 2000)) || "Sorry, I couldn't answer that. Try asking another way.";

  const finds: any[] = [];
  for (const x of (Array.isArray(r.finds) ? r.finds : []).slice(0, 6)) {
    const ref = String(x?.ref || ""), why = clip(x?.why, 120);
    if (ref[0] === "S") {
      const s = f.stories.find((s: any) => "S" + s.story_id === ref);
      if (s && !s.included) finds.push({ type: "story", id: String(s.story_id), title: s.headline || s.kicker || "Story", meta: why || "Suggested, not ticked" });
    } else if (ref[0] === "G") {
      const g = f.games.find((x: any) => "G" + x.g.game_id === ref);
      if (!g || g.g.status !== "result" || g.ccc1) continue;
      const st = byGame[gameKey(scoreData(g, true))];
      if (st?.included) continue;
      if (st) { finds.push({ type: "story", id: String(st.story_id), title: st.headline || `${g.label} v ${g.opp}`, meta: why || "Suggested, not ticked" }); continue; }
      const it = gameItem(g);
      finds.push({ type: "game", id: String(g.g.game_id), title: `${g.label} v ${g.opp}`,
        meta: [g.grade, it.data.show_score ? `${g.home ? g.g.home_score : g.g.away_score} to ${g.home ? g.g.away_score : g.g.home_score}` : "no score shown", why].filter(Boolean).join(" · ") });
    } else if (ref[0] === "P") {
      const p = f.posts[Number(ref.slice(1))];
      if (!p || postInEdition(p, f.stories)) continue;
      const day = p.at ? new Date(Number(p.at)).toLocaleDateString("en-IE", { timeZone: "Europe/Dublin", day: "numeric", month: "short" }) : "";
      finds.push({ type: "post", id: postKey(p), title: p.title || String(p.text || "").slice(0, 70) + (String(p.text || "").length > 70 ? "…" : ""),
        meta: [p.source === "website" ? "Club website" : "Instagram", day, why].filter(Boolean).join(" · "), photo: p.image ? p.image + "?format=300w" : "" });
    }
  }
  const seen = new Set<string>();
  const uniq = finds.filter((x) => { const k = x.type + x.id; if (seen.has(k)) return false; seen.add(k); return true; });

  let note: string | null = clip(r.note, 200) || null;
  let notes = Array.isArray(f.settings.notes) ? f.settings.notes : [];
  if (note) {
    if (!notes.some((n: any) => String(n.text).toLowerCase() === note!.toLowerCase())) {
      notes = cleanNotes([...notes, { text: note }]);
      const { error } = await sb.from("newsletter_settings").upsert({ club_id: clubId, title: f.settings.title, strap: f.settings.strap ?? null, website_url: f.settings.website_url ?? null, notes, updated_at: new Date().toISOString() });
      if (error) { console.error("notes save", error); note = null; }
    }
  }
  return { answer, finds: uniq, note, notes };
}

// Puts a story in just before the fixtures box (fixtures stay last).
async function insertStory(sb: any, iss: any, row: any) {
  const { data: have } = await sb.from("newsletter_stories").select("story_id, kind, position").eq("issue_id", iss.issue_id);
  const pos = Math.max(0, ...(have || []).filter((h: any) => h.kind !== "fixtures").map((h: any) => h.position || 0)) + 1;
  for (const h of (have || []).filter((h: any) => h.kind === "fixtures" && h.position >= pos)) {
    await sb.from("newsletter_stories").update({ position: h.position + 1 }).eq("story_id", h.story_id);
  }
  const { error } = await sb.from("newsletter_stories").insert({ ...row, issue_id: iss.issue_id, position: pos, included: true, edited: true });
  if (error) throw error;
}
async function tickStory(sb: any, iss: any, st: any) {
  const { data: have } = await sb.from("newsletter_stories").select("story_id, kind, position, included").eq("issue_id", iss.issue_id);
  const pos = Math.max(0, ...(have || []).filter((h: any) => h.included && h.kind !== "fixtures").map((h: any) => h.position || 0)) + 1;
  // Make room after the last ticked story.
  for (const h of (have || []).filter((h: any) => h.story_id !== st.story_id && h.position >= pos)) {
    await sb.from("newsletter_stories").update({ position: h.position + 1 }).eq("story_id", h.story_id);
  }
  await sb.from("newsletter_stories").update({ included: true, position: st.kind === "fixtures" ? st.position : pos, updated_at: new Date().toISOString() }).eq("story_id", st.story_id);
}

async function addFind(sb: any, clubId: number, body: any) {
  const iss = await draft(sb, await issueOf(sb, clubId, body.issue_id));
  const find = body.find || {};
  const id = String(find.id || "");
  if (find.type === "story") {
    const st = await storyOf(sb, clubId, id);
    if (st.issue_id !== iss.issue_id) throw new Error("Story not found.");
    await tickStory(sb, iss, st);
    return issueData(sb, iss);
  }
  const club = await clubRow(sb, clubId);
  const settings = await settingsOf(sb, clubId, club);
  let it: any = null;
  if (find.type === "game") {
    const gid = Number(club.gaa_club_id) || 0;
    const games = gid ? await gamesFor(sb, gid, iss.week_start, iss.week_end) : [];
    const x = games.find((g: any) => String(g.g.game_id) === id);
    if (!x || x.g.status !== "result") throw new Error("That game isn't in this week's results any more.");
    const { data: have } = await sb.from("newsletter_stories").select("*").eq("issue_id", iss.issue_id);
    const st = (have || []).find((s: any) => s.data?.home && gameKey(s.data) === gameKey(scoreData(x, true)));
    if (st) { if (!st.included) await tickStory(sb, iss, st); return issueData(sb, iss); }
    it = gameItem(x);
    const posts = await siteNews(sb, clubId, settings.website_url || "", iss.week_start, iss.week_end);
    const tw = twinPost(it, posts);
    if (tw) { if (tw.image) it.data.image = tw.image; it.data.post_text = String(tw.text).slice(0, 1500); it.data.post_url = tw.url; }
  } else if (find.type === "post") {
    const { data: p } = await sb.from("newsletter_posts").select("*").eq("club_id", clubId).eq("key", id).maybeSingle();
    if (!p) throw new Error("That post can't be found any more.");
    if (/\blott(o|ery)\b|jackpot|car ?pool|payment/i.test(p.text || "")) throw new Error("Posts about the lotto, payments or car pooling aren't added.");
    it = { kind: "club_news", source: p.source, placement: "story", included: true, kicker: p.source === "website" ? "Club news" : "From the club",
      data: { title: p.title || "", text: p.text, url: p.url, image: p.image || "", at: Number(p.at) } };
  } else throw new Error("Nothing to add.");
  const w = (await writeAll(settings, club, [it]))[0] || fallback(it);
  const photo_path = it.data.image ? await copyPhoto(sb, it.data.image, clubId, iss.issue_id) : null;
  await insertStory(sb, iss, { kind: it.kind, source: it.source, kicker: it.kicker || null, headline: w.headline || "", deck: null, body: w.body || "",
    placement: "story", data: it.data, photo_path });
  return issueData(sb, iss);
}
