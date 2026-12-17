// deno-lint-ignore-file no-explicit-any
// sponsors (2026-11-25, thread "Explore advertising in CoachSmart").
// Club officers (and SuperUsers) add their club's sponsor and read the reach
// report on coachsmart.app/club/sponsors.html?club=ID. v3 shows the card and
// counts views/taps through the get_my_sponsors / sponsor_seen RPCs.
// Totals only: no person's name or activity is stored or returned.
//
// POST { action, ... } with the user's JWT:
//   club    { club_id, sponsor_id?, month? }  -> club, sponsors, report
//   save    { club_id, sponsor: {...} }       -> saved sponsor
//   logo    { club_id, sponsor_id, image (base64), mime, kind? }  kind 'banner'
//           stores the full banner image (card_style 'banner', 2026-12-17)
//   settings { club_id, slide_secs }           -> seconds per sponsor on the card
//   delete  { club_id, sponsor_id }            -> removes the sponsor, its counts
//           (cascade) and its logo/banner files (Ken 2026-12-17)
// Several sponsors can be live in one slot (whole club, or one team); v3
// slides between them (carousel, Ken 2026-12-16).
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { decode as b64 } from "https://deno.land/std@0.168.0/encoding/base64.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const ok = (data: unknown) => json({ success: true, data });
const fail = (error: string, status = 400) => json({ success: false, error }, status);

const PUBLIC = "https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/";
const STATUSES = ["draft", "live", "ended"];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return fail("Method not allowed", 405);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const auth = req.headers.get("Authorization") || "";
  const { data: u } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  const user = u?.user;
  if (!user) return fail("Please sign in again.", 401);

  let body: any = {};
  try { body = await req.json(); } catch (_) { /* empty */ }
  const a = String(body.action || "");
  const clubId = Number(body.club_id) || 0;
  if (!clubId) return fail("Open this page from your club's link.");

  const { data: can, error: canErr } = await sb.rpc("sponsor_can_manage", { p_uid: user.id, p_club: clubId });
  if (canErr) return fail("Couldn't check your access. Please try again.", 500);
  if (!can) return fail("This page is for club officers.", 403);

  try {
    if (a === "club") return ok(await clubData(sb, clubId, Number(body.sponsor_id) || null, String(body.month || "")));
    if (a === "save") return ok(await save(sb, clubId, body.sponsor || {}, user.id));
    if (a === "logo") return ok(await logo(sb, clubId, body));
    if (a === "settings") return ok(await settings(sb, clubId, body));
    if (a === "delete") return ok(await remove(sb, clubId, body));
    return fail("Unknown action.");
  } catch (e) {
    return fail((e as Error).message || "Something went wrong.", 400);
  }
});

function dublinMonth(d = new Date()) {
  const s = d.toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" }); // YYYY-MM-DD
  return s.slice(0, 7) + "-01";
}
function addMonths(m: string, n: number) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}

async function clubData(sb: any, clubId: number, sponsorId: number | null, monthIn: string) {
  const { data: club } = await sb.from("clubs")
    .select("club_id, club_name, crest, primary_colour, secondary_colour, sponsor_slide_secs").eq("club_id", clubId).maybeSingle();
  if (!club) throw new Error("Club not found.");
  const { data: rows } = await sb.from("club_sponsors").select("*").eq("club_id", clubId).order("sponsor_id", { ascending: false });
  const { data: teamRows } = await sb.from("teams").select("team_id, team_name").eq("club_id", clubId).order("team_name");
  const clubTeams = (teamRows || []).filter((t: any) => !/\btest\b/i.test(t.team_name || ""));
  const teamName = new Map((teamRows || []).map((t: any) => [t.team_id, t.team_name]));
  const sponsors = (rows || []).map((s: any) => ({ ...s, logo_url: s.logo_path ? PUBLIC + s.logo_path : "",
    banner_url: s.banner_path ? PUBLIC + s.banner_path : "",
    team_name: s.team_id ? teamName.get(s.team_id) || "A team" : null }));

  const current = dublinMonth();
  const month = /^\d{4}-\d{2}-01$/.test(monthIn) ? monthIn : current;
  const pick = sponsors.find((s: any) => s.sponsor_id === sponsorId)
    || sponsors.find((s: any) => s.status === "live") || sponsors[0] || null;
  if (!pick) return { club, teams: clubTeams, sponsors, report: null, month, current };

  const from6 = addMonths(month, -5), next = addMonths(month, 1);
  const { data: counts } = await sb.from("sponsor_counts").select("day, team_id, placement, views, taps")
    .eq("sponsor_id", pick.sponsor_id).gte("day", from6).lt("day", next);
  const inMonth = (counts || []).filter((c: any) => c.day >= month);

  const byPlacement: Record<string, { views: number; taps: number }> = {
    home: { views: 0, taps: 0 }, event: { views: 0, taps: 0 }, live: { views: 0, taps: 0 }, sponsors: { views: 0, taps: 0 } };
  const byTeam = new Map<number, { views: number; taps: number }>();
  let views = 0, taps = 0;
  for (const c of inMonth) {
    views += c.views; taps += c.taps;
    const p = byPlacement[c.placement]; if (p) { p.views += c.views; p.taps += c.taps; }
    const t = byTeam.get(c.team_id) || { views: 0, taps: 0 };
    t.views += c.views; t.taps += c.taps; byTeam.set(c.team_id, t);
  }
  const teamIds = [...byTeam.keys()].filter((t) => t > 0);
  const names = new Map<number, string>();
  if (teamIds.length) {
    const { data: ts } = await sb.from("teams").select("team_id, team_name").in("team_id", teamIds);
    for (const t of ts || []) names.set(t.team_id, t.team_name);
  }
  const teams = [...byTeam.entries()]
    .map(([id, v]) => ({ team_id: id, team_name: id > 0 ? (names.get(id) || "A team") : "Home, all teams", ...v }))
    .sort((x, y) => y.views - x.views);

  // People reached: closed months from the kept totals, the current month
  // from this month's hashed viewer list.
  const { data: kept } = await sb.from("sponsor_reach_month").select("month, people")
    .eq("sponsor_id", pick.sponsor_id).gte("month", from6).lte("month", month);
  const people = new Map<string, number>((kept || []).map((r: any) => [String(r.month).slice(0, 10), r.people]));
  if (month >= current || !people.has(month)) {
    const { count } = await sb.from("sponsor_viewers").select("viewer", { count: "exact", head: true })
      .eq("sponsor_id", pick.sponsor_id).eq("month", month);
    if (count) people.set(month, (people.get(month) || 0) + count);
  }

  const history = [];
  for (let i = 5; i >= 0; i--) {
    const m = addMonths(month, -i), n = addMonths(m, 1);
    const cs = (counts || []).filter((c: any) => c.day >= m && c.day < n);
    history.push({ month: m, views: cs.reduce((s: number, c: any) => s + c.views, 0),
      taps: cs.reduce((s: number, c: any) => s + c.taps, 0), people: people.get(m) || 0 });
  }

  return { club, teams: clubTeams, sponsors, month, current,
    report: { sponsor_id: pick.sponsor_id, views, taps, people: people.get(month) || 0, by_placement: byPlacement, teams, history } };
}

const clip = (v: any, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "") || null;
const date = (v: any) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

async function save(sb: any, clubId: number, s: any, uid: string) {
  const name = clip(s.name, 80);
  if (!name) throw new Error("Add the sponsor's name.");
  let link = clip(s.link_url, 300);
  if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;
  const colour = typeof s.card_colour === "string" && /^#[0-9a-f]{6}$/i.test(s.card_colour) ? s.card_colour : null;
  // A sponsor for the whole club (team_id null) or for one team of the club;
  // a team sponsor shows on that team's events and live scores, never Home.
  let teamId: number | null = Number(s.team_id) || null;
  if (teamId) {
    const { data: t } = await sb.from("teams").select("team_id").eq("team_id", teamId).eq("club_id", clubId).maybeSingle();
    if (!t) throw new Error("That team isn't in this club.");
  }
  const row: any = {
    team_id: teamId,
    name, tagline: clip(s.tagline, 60), link_url: link, card_colour: colour,
    // 'banner' = one finished wide image is the whole card (Ken 2026-12-17).
    card_style: s.card_style === "banner" ? "banner" : "logo",
    status: STATUSES.includes(s.status) ? s.status : "draft",
    // Size of the card on v3 club Home (Ken 2026-11-29); null = Large.
    home_size: ["small", "medium", "large"].includes(s.home_size) ? s.home_size : null,
    on_home: !teamId && s.on_home !== false, on_events: s.on_events !== false, on_live: s.on_live !== false,
    starts_on: date(s.starts_on), ends_on: date(s.ends_on), updated_at: new Date().toISOString(),
  };
  if (s.sponsor_id) {
    const { data, error } = await sb.from("club_sponsors").update(row)
      .eq("sponsor_id", Number(s.sponsor_id)).eq("club_id", clubId).select().maybeSingle();
    if (error || !data) throw new Error("Couldn't save the sponsor.");
    return data;
  }
  const { data, error } = await sb.from("club_sponsors").insert({ ...row, club_id: clubId, created_by: uid }).select().single();
  if (error) throw new Error("Couldn't add the sponsor.");
  return data;
}

// Seconds each sponsor stays on the card before the next one slides in.
async function settings(sb: any, clubId: number, body: any) {
  const secs = Math.round(Number(body.slide_secs));
  if (!(secs >= 2 && secs <= 60)) throw new Error("Pick between 2 and 60 seconds.");
  const { error } = await sb.from("clubs").update({ sponsor_slide_secs: secs }).eq("club_id", clubId);
  if (error) throw new Error("Couldn't save the setting.");
  return { slide_secs: secs };
}

// Delete a sponsor for good (Ken 2026-12-17). Its counts, viewer list and
// monthly reach go with it (ON DELETE CASCADE). Its logo and banner files are
// tidied up as well; a failed tidy-up never blocks the delete.
async function remove(sb: any, clubId: number, body: any) {
  const id = Number(body.sponsor_id);
  if (!id) throw new Error("Pick a sponsor to delete.");
  const { data: s } = await sb.from("club_sponsors").select("sponsor_id").eq("sponsor_id", id).eq("club_id", clubId).maybeSingle();
  if (!s) throw new Error("That sponsor has already been deleted.");
  const { error } = await sb.from("club_sponsors").delete().eq("sponsor_id", id).eq("club_id", clubId);
  if (error) throw new Error("Couldn't delete the sponsor.");
  try {
    const { data: files } = await sb.storage.from("sponsors").list(String(clubId), { search: `${id}-`, limit: 1000 });
    const paths = (files || []).filter((f: any) => String(f.name).startsWith(`${id}-`)).map((f: any) => `${clubId}/${f.name}`);
    if (paths.length) await sb.storage.from("sponsors").remove(paths);
  } catch (_) { /* images are only tidy-up */ }
  return { deleted: id };
}

async function logo(sb: any, clubId: number, body: any) {
  const id = Number(body.sponsor_id);
  const { data: s } = await sb.from("club_sponsors").select("sponsor_id").eq("sponsor_id", id).eq("club_id", clubId).maybeSingle();
  if (!s) throw new Error("Save the sponsor first.");
  const mime = String(body.mime || "");
  const ext = mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "";
  if (!ext) throw new Error("Use a PNG, JPG or WebP logo.");
  const bytes = b64(String(body.image || ""));
  if (!bytes.length || bytes.length > 2_000_000) throw new Error("The logo must be under 2 MB.");
  const banner = body.kind === "banner";
  const path = `${clubId}/${id}-${banner ? "banner-" : ""}${Date.now()}.${ext}`;
  const { error } = await sb.storage.from("sponsors").upload(path, bytes, { contentType: mime, upsert: false, cacheControl: "31536000" });
  if (error) throw new Error(banner ? "Couldn't upload the banner." : "Couldn't upload the logo.");
  const col = banner ? { banner_path: path } : { logo_path: path };
  await sb.from("club_sponsors").update({ ...col, updated_at: new Date().toISOString() }).eq("sponsor_id", id);
  return banner ? { banner_url: PUBLIC + path } : { logo_url: PUBLIC + path };
}
