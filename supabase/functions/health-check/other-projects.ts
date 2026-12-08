// deno-lint-ignore-file no-explicit-any
// Other projects and sites in the nightly health report (Ken 2026-12-06:
// "run this health check against the other projects and envs").
//
// Family Quiz (fpgrghfzlpfxoshlamjo) holds the quiz, Turncloak (turncloak_*),
// Oma's Cookbook (oma_*) and the gifts app (gift_*). It is read through the
// Supabase Management API with the same read-only MGMT_API_TOKEN (needs the
// Family Quiz project and Database Read on the token). Nothing is installed
// in Family Quiz. Sites are checked with a plain GET.

export type Level = "critical" | "warning" | "planned" | "info";
export type PFinding = { level: Level; area: string; title: string; detail?: string; impact?: string; action?: string };
// One row per AI model an app in another project used in the last 24h (from its "oma_ai_usage" log lines).
export type AppAiRow = { app: string; model: string; calls: number; cost: number; unpriced: number };

const MGMT = "https://api.supabase.com/v1";
const ASK = "Ask Claude in the CoachSmart project to ";

export const OTHER_PROJECTS: { ref: string; name: string; kpiSql: string; kpis: [string, string][] }[] = [
  {
    ref: "fpgrghfzlpfxoshlamjo",
    name: "Family Quiz",
    kpiSql: `select
      (select count(*) from public.games where created_at > now() - interval '24 hours') as quiz_games,
      (select count(distinct profile_id) from public.game_players where joined_at > now() - interval '24 hours') as quiz_players,
      (select count(*) from public.turncloak_games where created_at > now() - interval '24 hours') as turncloak_games,
      (select count(distinct s.viewer_id) from public.turncloak_seat_views s join public.turncloak_games g on g.id = s.game_id
         where g.created_at > now() - interval '24 hours' and not coalesce(s.is_tv, false)) as turncloak_players,
      (select count(*) from public.oma_recipes where created_at > now() - interval '24 hours') as oma_recipes_added,
      (select count(*) from public.oma_ai_calls where created_at > now() - interval '24 hours') as oma_ai_calls,
      (select count(*) from public.gifts where created_at > now() - interval '24 hours') as gifts_added,
      (pg_database_size(current_database()) / 1048576)::int as db_mb,
      (select round(coalesce(sum((metadata->>'size')::bigint), 0) / 1048576.0)::int from storage.objects) as storage_mb,
      (select coalesce(string_agg(c.relname, ', '), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity) as rls_off`,
    kpis: [
      ["quiz_games", "Quiz: games"],
      ["quiz_players", "Quiz: players"],
      ["turncloak_games", "Turncloak: games"],
      ["turncloak_players", "Turncloak: players"],
      ["oma_recipes_added", "Oma's Cookbook: recipes added"],
      ["oma_ai_calls", "Oma's Cookbook: AI calls"],
      ["oma_ai_cost_usd", "Oma's Cookbook: AI spend $"],
      ["gifts_added", "Gift tracker: gifts added"],
      ["db_mb", "Database MB"],
      ["storage_mb", "File storage MB"],
      ["function_calls", "Edge function calls"],
      ["function_errors", "Edge function errors"],
    ],
  },
];

// Sites that should load. Add more with the HEALTH_SITES secret (comma list
// of "Name=https://url").
const DEFAULT_SITES: [string, string][] = [
  ["CoachSmart website", "https://coachsmart.app/"],
  ["CoachSmart PWA", "https://my.coachsmart.app/"],
  ["CoachSmart desktop web", "https://coachsmart.app/web/"],
  ["CoachSmart v3 preview", "https://coachsmart-v3.web.app/"],
  ["Oma's Cookbook", "https://www.omascookbook.app/"],
];

async function mgmt(token: string, path: string, init?: RequestInit): Promise<any> {
  const r = await fetch(`${MGMT}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
  });
  if (!r.ok) throw new Error(`${path.split("?")[0]} ${r.status}`);
  return r.json();
}

async function readOnlySql(token: string, ref: string, query: string): Promise<any[]> {
  const j = await mgmt(token, `/projects/${ref}/database/query/read-only`, { method: "POST", body: JSON.stringify({ query }) });
  return Array.isArray(j) ? j : (j?.result || []);
}

async function logs(token: string, ref: string, sql: string): Promise<any[]> {
  const end = new Date();
  const start = new Date(end.getTime() - 24 * 3600 * 1000);
  const q = new URLSearchParams({ sql, iso_timestamp_start: start.toISOString(), iso_timestamp_end: end.toISOString() });
  const j = await mgmt(token, `/projects/${ref}/analytics/endpoints/logs?${q}`);
  if (j?.error) throw new Error(typeof j.error === "string" ? j.error : JSON.stringify(j.error).slice(0, 160));
  return j?.result || [];
}

export async function otherProjectChecks(
  history: Record<string, any>[],
): Promise<{ findings: PFinding[]; projects: Record<string, { name: string; kpis: Record<string, any>; labels: [string, string][]; ai?: AppAiRow[] }> }> {
  const token = Deno.env.get("MGMT_API_TOKEN") || "";
  const findings: PFinding[] = [];
  const projects: Record<string, { name: string; kpis: Record<string, any>; labels: [string, string][]; ai?: AppAiRow[] }> = {};
  if (!token) return { findings, projects };

  let all: any[] = [];
  try { all = await mgmt(token, "/projects"); } catch (_) { /* handled per project */ }

  for (const p of OTHER_PROJECTS) {
    const A = p.name;
    const k: Record<string, any> = {};
    projects[p.ref] = { name: p.name, kpis: k, labels: p.kpis };
    const prev = history.map((h) => h?.projects?.[p.ref]?.kpis).find(Boolean) || null;

    // Up and running?
    const info = all.find((x) => (x.id || x.ref) === p.ref);
    if (!info) {
      findings.push({ level: "info", area: A, title: `${A} not checked`,
        impact: "Its database, jobs and errors aren't in this report.",
        action: `Add the ${A} project (with Database Read) to the read-only Supabase token, then tell Claude.` });
      continue;
    }
    if (!/ACTIVE_HEALTHY/.test(info.status || "")) {
      findings.push({ level: "critical", area: A, title: `${A} is ${String(info.status).toLowerCase().replace(/_/g, " ")}`,
        impact: "The quiz, Turncloak, Oma's Cookbook and gifts may not load.",
        action: `Open the ${A} project in Supabase and restore it, or ask Claude to look.` });
    }

    // Database checks and KPIs (read-only SQL).
    try {
      const row = (await readOnlySql(token, p.ref, p.kpiSql))[0] || {};
      for (const [key] of p.kpis) if (key in row) k[key] = Number(row[key]);
      if (row.rls_off) {
        findings.push({ level: "critical", area: A, title: `${A}: table(s) with RLS switched off`,
          detail: String(row.rls_off), impact: "Anyone with that app's key can read or change these tables.",
          action: `${ASK}switch RLS back on in ${A} for: ${row.rls_off}.` });
      }
      if (prev && Number.isFinite(prev.db_mb) && k.db_mb - prev.db_mb > 50) {
        findings.push({ level: "warning", area: A, title: `${A}: database grew ${k.db_mb - prev.db_mb} MB overnight`,
          impact: "Could add to the Supabase bill if it carries on.", action: `${ASK}find out why the ${A} database is growing.` });
      }
      if (prev && Number.isFinite(prev.storage_mb) && k.storage_mb - prev.storage_mb > 500) {
        findings.push({ level: "warning", area: A, title: `${A}: file storage grew ${k.storage_mb - prev.storage_mb} MB overnight`,
          impact: "Could add to the Supabase bill if it carries on.", action: `${ASK}check what's uploading so much to ${A}.` });
      }
      if (k.oma_ai_calls > 100) {
        findings.push({ level: "warning", area: A, title: `Oma's Cookbook made ${k.oma_ai_calls} AI calls in a day`,
          impact: "Higher Claude and Gemini bills.", action: "Check that's expected (lots of recipes added?)." });
      }
    } catch (e) {
      const s = String(e);
      findings.push({ level: "info", area: A, title: `Couldn't read the ${A} database`,
        detail: / 40[13]$/.test(s) ? "The token doesn't have Database Read on this project." : s,
        action: / 40[13]$/.test(s) ? `Give the read-only Supabase token Database Read on ${A}.` : undefined });
    }

    // Edge function calls and errors.
    try {
      const fns: any[] = await mgmt(token, `/projects/${p.ref}/functions`);
      const nameOf = new Map(fns.map((f) => [f.id, f.slug || f.name]));
      const rows = await logs(token, p.ref,
        "select log_attributes['function_id'] as fid, count() as n, " +
        "countIf(toInt32OrZero(log_attributes['response.status_code']) >= 500) as e5 " +
        "from logs where source = 'function_edge_logs' group by fid order by n desc limit 100");
      let total = 0, errs = 0;
      const lines: string[] = [];
      for (const r of rows) {
        total += Number(r.n || 0);
        errs += Number(r.e5 || 0);
        if (Number(r.e5) >= 3) lines.push(`${nameOf.get(r.fid) || r.fid}: ${r.e5} of ${r.n} calls failed`);
      }
      k.function_calls = total;
      k.function_errors = errs;
      if (lines.length) {
        findings.push({ level: errs >= 50 ? "critical" : "warning", area: A, title: `${A}: edge functions returning errors (${errs} in 24h)`,
          detail: lines.slice(0, 6).join("\n"), impact: "Some actions in those apps failed for the people using them.",
          action: `${ASK}look at the ${A} edge function errors.` });
      }
    } catch (_) { /* logs/functions permission missing: KPIs just blank */ }

    // AI spend: oma-tidy / oma-picture log one {"oma_ai_usage": {...}} JSON line per model call
    // (tokens + estimated cost, added 2026-12-08). Logs only cover 24h, so the month total is
    // built from the nightly reports (see index.ts).
    try {
      const rows = await logs(token, p.ref,
        "select event_message as m from logs where source = 'function_logs' " +
        "and position(event_message, 'oma_ai_usage') > 0 limit 2000");
      const by = new Map<string, AppAiRow>();
      for (const r of rows) {
        let u: any = null;
        const m = String(r.m || "");
        try { u = JSON.parse(m.slice(m.indexOf("{")))?.oma_ai_usage; } catch (_) { continue; }
        if (!u?.model) continue;
        const row = by.get(u.model) || { app: "Oma's Cookbook", model: String(u.model), calls: 0, cost: 0, unpriced: 0 };
        row.calls++;
        if (typeof u.cost_usd === "number") row.cost += u.cost_usd; else row.unpriced++;
        by.set(u.model, row);
      }
      const ai = [...by.values()].map((x) => ({ ...x, cost: Math.round(x.cost * 10000) / 10000 })).sort((a, b) => b.cost - a.cost);
      projects[p.ref].ai = ai;
      if (p.kpis.some(([key]) => key === "oma_ai_cost_usd")) {
        k.oma_ai_cost_usd = Math.round(ai.reduce((a, x) => a + x.cost, 0) * 100) / 100;
      }
      if (k.oma_ai_cost_usd > 3) {
        findings.push({ level: "warning", area: "AI spend", title: `Oma's Cookbook AI spend was $${k.oma_ai_cost_usd.toFixed(2)} in 24h`,
          impact: "Adds to the Anthropic and Google bills.", action: "Check that's expected (lots of recipes or photos added?)." });
      }
    } catch (_) { /* logs permission missing: no Oma AI rows */ }

    // Branches and paid add-ons.
    try {
      const br: any[] = await mgmt(token, `/projects/${p.ref}/branches`);
      const extra = (br || []).filter((b) => !b.is_default);
      if (extra.length) {
        findings.push({ level: "critical", area: A, title: `${A}: ${extra.length} preview branch(es) exist`,
          detail: extra.map((b) => b.name || b.git_branch || b.id).join(", "),
          impact: "Billed by the hour (about $0.32 a day each).", action: `Delete the branch in ${A} on Supabase unless you're using it.` });
      }
    } catch (_) { /* branching off */ }
    try {
      const add = await mgmt(token, `/projects/${p.ref}/billing/addons`);
      for (const a of (add?.selected_addons || [])) {
        if (a.type === "compute_instance" && /ci_(micro|nano)/.test(String(a.variant?.id || ""))) continue;
        findings.push({ level: "warning", area: A, title: `${A}: paid add-on ${a.type} ${a.variant?.name || a.variant?.id || ""}`,
          impact: "Adds to the Supabase bill.", action: `Check in Supabase that this add-on on ${A} was meant to be on.` });
      }
    } catch (_) { /* add-ons permission missing */ }
  }

  return { findings, projects };
}

export async function siteChecks(): Promise<{ findings: PFinding[]; sites: { name: string; url: string; ok: boolean; ms: number; status: number }[] }> {
  const extra = (Deno.env.get("HEALTH_SITES") || "").split(",").map((s) => s.trim()).filter(Boolean)
    .map((s) => { const i = s.indexOf("="); return [s.slice(0, i).trim(), s.slice(i + 1).trim()] as [string, string]; })
    .filter(([n, u]) => n && /^https:\/\//.test(u));
  const list = [...DEFAULT_SITES, ...extra];
  const sites = await Promise.all(list.map(async ([name, url]) => {
    const t0 = Date.now();
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "User-Agent": "coachsmart-health-check" } });
        await r.body?.cancel();
        if (r.ok || attempt === 1) return { name, url, ok: r.ok, ms: Date.now() - t0, status: r.status };
      } catch (_) {
        if (attempt === 1) return { name, url, ok: false, ms: Date.now() - t0, status: 0 };
      }
    }
    return { name, url, ok: false, ms: Date.now() - t0, status: 0 };
  }));
  const findings: PFinding[] = sites.filter((s) => !s.ok).map((s) => ({
    level: "critical" as Level, area: "Websites", title: `${s.name} didn't load at 4am`,
    detail: `${s.url} ${s.status ? `answered HTTP ${s.status}` : "didn't answer"} (tried twice).`,
    impact: "People opening it may see an error page.",
    action: `Open ${s.url} on your phone. If it's still down, ask Claude in the CoachSmart project to look.`,
  }));
  return { findings, sites };
}
