// Pitch planner "Email me this list" (Ken 2026-12-18): emails the problems
// found before publishing a week to the signed-in club pitch admin, as a
// tidy list in the club's colours, so they can work through it. The email
// only ever goes to the caller's own address.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function dayLabel(iso: string): string {
  const d = new Date(iso + "T12:00:00Z");
  if (isNaN(d.getTime())) return "";
  return `${DAYS[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
const hex = (s: unknown, f: string) => (/^#[0-9a-f]{6}$/i.test(String(s ?? "")) ? String(s) : f);

type Issue = { must: boolean; text: string; day?: string | null };

function section(title: string, dot: string, list: Issue[]): string {
  if (!list.length) return "";
  // Group by day, in order; items with no day last.
  const groups = new Map<string, Issue[]>();
  for (const i of list) {
    const k = i.day ?? "";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(i);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
  let rows = "";
  for (const k of keys) {
    rows += `<tr><td style="padding:14px 0 6px;font:700 13px Arial,sans-serif;color:#6b7280;text-transform:uppercase;letter-spacing:.04em">${esc(k ? dayLabel(k) : "This week")}</td></tr>`;
    for (const i of groups.get(k)!) {
      rows += `<tr><td style="padding:0 0 6px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5e7eb;border-left:4px solid ${dot};border-radius:8px"><tr>
<td style="padding:10px 12px;font:15px/1.45 Arial,sans-serif;color:#111827">&#9744;&nbsp; ${esc(i.text)}</td></tr></table></td></tr>`;
    }
  }
  return `<tr><td style="padding:22px 0 2px;font:700 17px Arial,sans-serif;color:#111827">
<span style="display:inline-block;width:10px;height:10px;border-radius:5px;background:${dot};margin-right:8px"></span>${esc(title)} (${list.length})</td></tr>${rows}`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const auth = req.headers.get("Authorization") || "";
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: u } = await admin.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  const user = u?.user;
  if (!user?.email) return json({ error: "Please sign in again." }, 401);

  let body: any = {};
  try { body = await req.json(); } catch (_) { /* empty */ }
  const clubId = Number(body.club_id);
  if (!Number.isInteger(clubId) || clubId <= 0) return json({ error: "Missing club." }, 400);
  const week = /^\d{4}-\d{2}-\d{2}$/.test(String(body.week ?? "")) ? String(body.week) : "";
  const issues: Issue[] = (Array.isArray(body.issues) ? body.issues : [])
    .slice(0, 300)
    .map((x: any) => ({
      must: x?.must === true,
      text: String(x?.text ?? "").slice(0, 400),
      day: /^\d{4}-\d{2}-\d{2}$/.test(String(x?.day ?? "")) ? String(x.day) : null,
    }))
    .filter((x: Issue) => x.text.trim());
  if (!issues.length) return json({ error: "Nothing to send." }, 400);

  // Only the club's pitch admins, checked as the caller.
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: auth } },
  });
  const { data: ok } = await asUser.rpc("is_club_pitch_admin", { p_club: clubId });
  if (ok !== true) return json({ error: "Only the club's pitch admins can do this." }, 403);

  const { data: brand } = await admin.rpc("club_brand", { p_club: clubId });
  const clubName = String(brand?.club_name ?? "Your club");
  const accent = hex(brand?.primary_colour, "#87c232");
  const crest = String(brand?.crest ?? "");
  const weekLabel = week ? dayLabel(week).replace(/^\w+ /, "") : "this week";
  const must = issues.filter((i) => i.must);
  const worth = issues.filter((i) => !i.must);
  const planner = `https://coachsmart-v3.web.app/pitches?club=${clubId}&look=club`;

  const html = `<!doctype html><html><body style="margin:0;background:#f3f4f6">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="padding:18px 24px;border-bottom:4px solid ${accent}">
<table role="presentation" cellspacing="0" cellpadding="0"><tr>
${crest ? `<td style="padding-right:12px"><img src="${esc(crest)}" width="44" height="44" alt="" style="display:block;border:0"></td>` : ""}
<td style="font:700 18px Arial,sans-serif;color:#111827">${esc(clubName)}<div style="font:14px Arial,sans-serif;color:#6b7280">Pitch planner</div></td>
</tr></table></td></tr>
<tr><td style="padding:22px 24px 4px">
<div style="font:700 22px Arial,sans-serif;color:#111827">Pitch check, week of ${esc(weekLabel)}</div>
<div style="font:15px/1.5 Arial,sans-serif;color:#4b5563;padding-top:6px">${issues.length} thing${issues.length === 1 ? "" : "s"} to look at before publishing. Tick them off as you go.</div>
</td></tr>
<tr><td style="padding:0 24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">
${section("Must look at", "#dc2626", must)}
${section("Worth a look", "#d97706", worth)}
</table></td></tr>
<tr><td style="padding:24px"><a href="${planner}" style="display:inline-block;background:${accent};color:#ffffff;font:700 15px Arial,sans-serif;text-decoration:none;padding:12px 20px;border-radius:10px">Open the pitch planner</a></td></tr>
</table>
<div style="font:12px Arial,sans-serif;color:#9ca3af;padding-top:12px">Sent because you asked for this list in the pitch planner.</div>
</td></tr></table></body></html>`;

  const text = [
    `Pitch check for ${clubName}, week of ${weekLabel}`, "",
    ...(must.length ? ["MUST LOOK AT", ...must.map((i) => `[ ] ${i.text}`), ""] : []),
    ...(worth.length ? ["WORTH A LOOK", ...worth.map((i) => `[ ] ${i.text}`), ""] : []),
    `Open the pitch planner: ${planner}`,
  ].join("\n");

  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "Email is not set up." }, 500);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `${clubName} Pitches <no-reply@coachsmart.app>`,
      to: [user.email],
      subject: `Pitch check, week of ${weekLabel}`,
      html,
      text,
    }),
  });
  if (!res.ok) {
    console.error("pitch-check-email: resend", res.status, await res.text());
    return json({ error: "The email didn't send. Try again." }, 502);
  }
  return json({ ok: true, to: user.email });
});
