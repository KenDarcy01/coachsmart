// deno-lint-ignore-file no-explicit-any
// Supabase Edge Function: player reviews and practice groups (Clontarf Girls 2012).
//
//   POST /functions/v1/player-reviews   body: { action: "...", ... }
//
// Used by coachsmart.app/clontarf-gaa/feile27/reviews/. Ken only for now: the
// caller's JWT must belong to an email in ALLOWED (Ken 2026-12-31).
//
// Actions:
//   load                                  → players, squads per code, reviews, groups (with signed file links)
//   save_review { member_id, code, strengths[], strengths_note, workons[], workons_note, private_note }
//                 (a trigger keeps one dated copy per day in pr_review_history)
//   set_player_groups { member_id, code, group_ids[] }   → her groups for that code
//   group_save { id?, code, name, aim, colour, tags[], plan[], activities[], media[] }
//   group_members { group_id, member_ids[] }
//   group_delete { id }                   → deletes a group, its members and its files
//   tag_add { code, kind, tag } / tag_remove { id }   → the tap-to-add tag lists
//   upload_url { group_id, filename }     → signed upload link into the private bucket
//   games { q, code }                     → games library search for activities
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";

const ALLOWED = ["ken.darcy@gmail.com"];
const TEAM_CODE = "TMA47A5"; // Clontarf Girls 2012
const CODES: Record<string, { codeId: number; games: string[] }> = {
  football: { codeId: 2, games: ["Football"] },
  camogie: { codeId: 3, games: ["Camogie", "Hurling"] }, // camogie squads are stored on the Hurling code
};
const BUCKET = "player-review-files";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const tidy = (s: unknown, max = 200) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const text = (s: unknown, max = 4000) => String(s ?? "").replace(/\r/g, "").trim().slice(0, max);
const tags = (a: unknown) =>
  [...new Set((Array.isArray(a) ? a : []).map((t) => tidy(t, 60)).filter(Boolean))].slice(0, 30);
const okCode = (c: unknown) => (typeof c === "string" && c in CODES ? c : null);
const okUrl = (u: unknown) => { const s = tidy(u, 1000); return /^https:\/\//i.test(s) ? s : ""; };

async function team(sb: SupabaseClient) {
  const { data } = await sb.from("teams").select("team_id, team_name").eq("team_unique_code", TEAM_CODE).maybeSingle();
  if (!data) throw new Error("Team not found");
  return data as { team_id: number; team_name: string };
}

// The team's players (role Player), with names.
async function players(sb: SupabaseClient, teamId: number) {
  const { data: links, error } = await sb.from("member_team_link")
    .select("member_team_id, member_id, status, members(first_name, last_name)")
    .eq("team_id", teamId);
  if (error) throw error;
  const live = (links || []).filter((l: any) => l.status !== "deleted");
  const { data: rl } = await sb.from("member_team_role_link")
    .select("member_team_id, roles(role_name)")
    .in("member_team_id", live.map((l: any) => l.member_team_id));
  const playerLinks = new Set((rl || []).filter((r: any) => r.roles?.role_name === "Player").map((r: any) => r.member_team_id));
  const out = new Map<number, string>();
  live.forEach((l: any) => {
    if (!playerLinks.has(l.member_team_id)) return;
    out.set(l.member_id, tidy(`${l.members?.first_name ?? ""} ${l.members?.last_name ?? ""}`));
  });
  return [...out].map(([member_id, name]) => ({ member_id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

async function squads(sb: SupabaseClient, teamId: number, ids: Set<number>) {
  const [{ data: sq }, { data: msl }] = await Promise.all([
    sb.from("squads").select("squad_id, squad_name, squad_colour, squad_list_seq, disabled_at").eq("team_id", teamId),
    sb.from("member_squad_link").select("member_id, squad_id, code_id").eq("team_id", teamId),
  ]);
  const out: Record<string, any[]> = {};
  for (const [code, c] of Object.entries(CODES)) {
    const placed = new Map<number, number>();
    (msl || []).forEach((m: any) => { if (m.code_id === c.codeId && ids.has(m.member_id)) placed.set(m.member_id, m.squad_id); });
    const list = (sq || [])
      .filter((s: any) => !s.disabled_at && !/^no team$/i.test(s.squad_name || ""))
      .sort((a: any, b: any) => (a.squad_list_seq ?? 99) - (b.squad_list_seq ?? 99) || String(a.squad_name).localeCompare(b.squad_name))
      .map((s: any) => ({ id: s.squad_id, name: s.squad_name, colour: s.squad_colour || "", members: [] as number[] }));
    const byId = new Map(list.map((s) => [s.id, s]));
    const unassigned = { id: 0, name: "Unassigned", colour: "", members: [] as number[] };
    ids.forEach((id) => {
      const s = byId.get(placed.get(id) ?? -1);
      (s ? s.members : unassigned.members).push(id);
    });
    out[code] = [...list.filter((s) => s.members.length), ...(unassigned.members.length ? [unassigned] : [])];
  }
  return out;
}

async function signMedia(sb: SupabaseClient, media: any[]) {
  return await Promise.all((media || []).map(async (m: any) => {
    if (!m?.path) return m;
    const { data } = await sb.storage.from(BUCKET).createSignedUrl(m.path, 60 * 60 * 6);
    return { ...m, url: data?.signedUrl || "" };
  }));
}

async function load(sb: SupabaseClient, teamId: number) {
  const people = await players(sb, teamId);
  const ids = new Set(people.map((p) => p.member_id));
  const [sq, { data: reviews }, { data: groups }, { data: tagRows }] = await Promise.all([
    squads(sb, teamId, ids),
    sb.from("pr_reviews").select("member_id, code, strengths, strengths_note, workons, workons_note, private_note, updated_at").eq("team_id", teamId),
    sb.from("pr_groups").select("*").eq("team_id", teamId).eq("active", true).order("sort").order("id"),
    sb.from("pr_tags").select("id, code, kind, tag, sort").eq("team_id", teamId).order("sort").order("id"),
  ]);
  const gIds = (groups || []).map((g: any) => g.id);
  const { data: gm } = gIds.length
    ? await sb.from("pr_group_members").select("group_id, member_id").in("group_id", gIds)
    : { data: [] as any[] };
  const membersOf = new Map<number, number[]>();
  (gm || []).forEach((r: any) => { const a = membersOf.get(r.group_id) || []; a.push(r.member_id); membersOf.set(r.group_id, a); });
  const outGroups = await Promise.all((groups || []).map(async (g: any) => ({
    ...g, media: await signMedia(sb, g.media), member_ids: membersOf.get(g.id) || [],
  })));
  return { players: people, squads: sq, reviews: reviews || [], groups: outGroups, tags: tagRows || [] };
}

async function groupOf(sb: SupabaseClient, teamId: number, id: number) {
  const { data } = await sb.from("pr_groups").select("id, code, media").eq("id", id).eq("team_id", teamId).maybeSingle();
  if (!data) throw new Error("Group not found");
  return data;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await sb.auth.getUser(jwt);
    if (!user) return json({ error: "Please sign in" }, 401);
    const email = String(user.email || "").toLowerCase();
    if (!ALLOWED.includes(email)) return json({ error: "This page is not available for your account." }, 403);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    const t = await team(sb);

    if (action === "load") return json({ team: t, ...(await load(sb, t.team_id)) });

    if (action === "save_review") {
      const code = okCode(body.code);
      const memberId = Number(body.member_id);
      if (!code || !memberId) return json({ error: "Missing player or code" }, 400);
      const row = {
        team_id: t.team_id, member_id: memberId, code,
        strengths: tags(body.strengths), strengths_note: text(body.strengths_note),
        workons: tags(body.workons), workons_note: text(body.workons_note),
        private_note: text(body.private_note),
        updated_by: email, updated_at: new Date().toISOString(),
      };
      const { data, error } = await sb.from("pr_reviews").upsert(row, { onConflict: "team_id,member_id,code" })
        .select("member_id, code, strengths, strengths_note, workons, workons_note, private_note, updated_at").single();
      if (error) throw error;
      return json({ review: data });
    }

    if (action === "set_player_groups") {
      const code = okCode(body.code);
      const memberId = Number(body.member_id);
      if (!code || !memberId) return json({ error: "Missing player or code" }, 400);
      const { data: all } = await sb.from("pr_groups").select("id").eq("team_id", t.team_id).eq("code", code).eq("active", true);
      const allIds = (all || []).map((g: any) => g.id);
      const want = (Array.isArray(body.group_ids) ? body.group_ids : []).map(Number).filter((id: number) => allIds.includes(id));
      if (allIds.length) {
        const { error } = await sb.from("pr_group_members").delete().eq("member_id", memberId).in("group_id", allIds);
        if (error) throw error;
      }
      if (want.length) {
        const { error } = await sb.from("pr_group_members").insert(want.map((g: number) => ({ group_id: g, member_id: memberId })));
        if (error) throw error;
      }
      return json({ ok: true, group_ids: want });
    }

    if (action === "group_save") {
      const id = Number(body.id) || 0;
      const code = okCode(body.code);
      const name = tidy(body.name, 80);
      if (!code || !name) return json({ error: "A group needs a name" }, 400);
      const plan = (Array.isArray(body.plan) ? body.plan : []).slice(0, 30)
        .map((p: any) => ({ when: tidy(p?.when, 40), text: text(p?.text, 1000) })).filter((p: any) => p.when || p.text);
      const activities = (Array.isArray(body.activities) ? body.activities : []).slice(0, 30)
        .map((a: any) => ({ game_id: Number(a?.game_id) || null, name: tidy(a?.name, 120), mins: Number(a?.mins) || null, note: text(a?.note, 500) }))
        .filter((a: any) => a.name);
      const media = (Array.isArray(body.media) ? body.media : []).slice(0, 40)
        .map((m: any) => ({
          kind: ["video", "doc", "link"].includes(m?.kind) ? m.kind : "link",
          title: tidy(m?.title, 120),
          ...(m?.path ? { path: String(m.path).slice(0, 300) } : { url: okUrl(m?.url) }),
        }))
        .filter((m: any) => m.path || m.url);
      // A stored file path must belong to this group's folder.
      if (id) media.forEach((m: any) => { if (m.path && !m.path.startsWith(`g${id}/`)) throw new Error("Bad file"); });
      const row: any = {
        team_id: t.team_id, code, name, aim: text(body.aim, 1000),
        colour: /^#[0-9a-f]{6}$/i.test(String(body.colour || "")) ? body.colour : "#1B3A6B",
        tags: tags(body.tags), plan, activities, media, updated_at: new Date().toISOString(),
      };
      let saved;
      if (id) {
        await groupOf(sb, t.team_id, id);
        const { data, error } = await sb.from("pr_groups").update(row).eq("id", id).select("*").single();
        if (error) throw error;
        saved = data;
      } else {
        const { data: last } = await sb.from("pr_groups").select("sort").eq("team_id", t.team_id).eq("code", code)
          .order("sort", { ascending: false }).limit(1).maybeSingle();
        row.sort = (last?.sort ?? 0) + 1;
        row.media = media.filter((m: any) => !m.path);
        const { data, error } = await sb.from("pr_groups").insert(row).select("*").single();
        if (error) throw error;
        saved = data;
      }
      const { data: gm } = await sb.from("pr_group_members").select("member_id").eq("group_id", saved.id);
      return json({ group: { ...saved, media: await signMedia(sb, saved.media), member_ids: (gm || []).map((r: any) => r.member_id) } });
    }

    if (action === "group_members") {
      const g = await groupOf(sb, t.team_id, Number(body.group_id));
      const ids = [...new Set((Array.isArray(body.member_ids) ? body.member_ids : []).map(Number).filter(Boolean))];
      const { error } = await sb.from("pr_group_members").delete().eq("group_id", g.id);
      if (error) throw error;
      if (ids.length) {
        const { error: e2 } = await sb.from("pr_group_members").insert(ids.map((m) => ({ group_id: g.id, member_id: m })));
        if (e2) throw e2;
      }
      return json({ ok: true, member_ids: ids });
    }

    if (action === "group_delete") {
      const g = await groupOf(sb, t.team_id, Number(body.id));
      const paths = (g.media || []).map((m: any) => m?.path).filter(Boolean);
      if (paths.length) await sb.storage.from(BUCKET).remove(paths);
      const { error } = await sb.from("pr_groups").delete().eq("id", g.id);
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === "file_remove") {
      // A file taken off a group: drop it from storage too.
      const g = await groupOf(sb, t.team_id, Number(body.group_id));
      const path = String(body.path || "");
      if (!path.startsWith(`g${g.id}/`)) return json({ error: "Bad file" }, 400);
      await sb.storage.from(BUCKET).remove([path]);
      return json({ ok: true });
    }

    if (action === "tag_add") {
      const code = okCode(body.code);
      const kind = ["strength", "workon"].includes(body.kind) ? body.kind : null;
      const tag = tidy(body.tag, 60);
      if (!code || !kind || !tag) return json({ error: "Missing tag" }, 400);
      const { data: last } = await sb.from("pr_tags").select("sort").eq("team_id", t.team_id).eq("code", code).eq("kind", kind)
        .order("sort", { ascending: false }).limit(1).maybeSingle();
      const { data, error } = await sb.from("pr_tags")
        .upsert({ team_id: t.team_id, code, kind, tag, sort: (last?.sort ?? 0) + 1 }, { onConflict: "team_id,code,kind,tag" })
        .select("id, code, kind, tag, sort").single();
      if (error) throw error;
      return json({ tag: data });
    }

    if (action === "tag_remove") {
      const { error } = await sb.from("pr_tags").delete().eq("id", Number(body.id)).eq("team_id", t.team_id);
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === "upload_url") {
      const g = await groupOf(sb, t.team_id, Number(body.group_id));
      const safe = tidy(body.filename, 120).replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "-") || "file";
      const path = `g${g.id}/${Date.now()}-${safe}`;
      const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) throw error;
      return json({ path, signedUrl: data.signedUrl, token: data.token });
    }

    if (action === "games") {
      const code = okCode(body.code) || "football";
      const q = tidy(body.q, 60).replace(/[,()%*\\:"']/g, " ").trim();
      let query = sb.from("games").select("game_id, game_name, game_code, game_skill")
        .eq("is_active", true).overlaps("game_code", CODES[code].games).order("game_name").limit(40);
      if (q) query = query.ilike("game_name", `%${q}%`);
      const { data, error } = await query;
      if (error) throw error;
      return json({ games: (data || []).map((g: any) => ({ game_id: g.game_id, name: g.game_name, skills: g.game_skill || [] })) });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message || "Something went wrong" }, 500);
  }
});
