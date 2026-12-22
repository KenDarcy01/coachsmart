// deno-lint-ignore-file no-explicit-any
// Nightly health check (Ken 2026-11-26).
//
// Woken by the database at 4am Dublin time (health_report_wake). It runs the
// in-database checks (health_collect), adds checks that need GitHub (did the
// deploy workflows on main pass, is every migration on main applied), saves
// the night in health_reports and emails Ken a phone-friendly report:
// Critical, Warning, Planned / known, then KPIs with a 7-day average.
//
// POST { run_date?: "YYYY-MM-DD", test?: boolean }   (service role only)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";
import { otherProjectChecks, siteChecks } from "./other-projects.ts";

const REPO = "KenDarcy01/coachsmart";
const TO = (Deno.env.get("HEALTH_REPORT_TO") || "ken.darcy@gmail.com").split(",").map((s) => s.trim()).filter(Boolean);

type Finding = {
  level: "critical" | "warning" | "planned" | "info"; area: string; title: string; detail?: string; link?: string;
  impact?: string; // who or what it affected
  action?: string; // what Ken should do; absent = no action needed
};

function roleOf(req: Request): string {
  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const part = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part + "===".slice((part.length + 3) % 4))).role || "";
  } catch {
    return "";
  }
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

async function gh(path: string): Promise<any> {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    headers: { "User-Agent": "coachsmart-health-check", Accept: "application/vnd.github+json" },
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
}

async function githubChecks(migrationsInDb: string[]): Promise<{ findings: Finding[]; kpis: Record<string, unknown> }> {
  const findings: Finding[] = [];
  const kpis: Record<string, unknown> = {};
  // Deploy workflows on main: latest finished run of each, and failures in 24h.
  try {
    const j = await gh("actions/runs?branch=main&per_page=60");
    const runs: any[] = j.workflow_runs || [];
    const since = Date.now() - 24 * 3600 * 1000;
    const latest = new Map<string, any>();
    let deploys24 = 0;
    for (const r of runs) {
      if (r.status !== "completed") continue;
      if (Date.parse(r.created_at) > since) deploys24++;
      if (!latest.has(r.name)) latest.set(r.name, r);
    }
    kpis.deploys_24h = deploys24;
    for (const [name, r] of latest) {
      if (r.conclusion === "failure" || r.conclusion === "timed_out") {
        findings.push({
          level: "warning",
          area: "Code and deploys",
          title: `Last "${name}" run failed`,
          detail: `${r.display_title || ""} (${new Date(r.created_at).toLocaleString("en-IE", { timeZone: "Europe/Dublin" })})`,
          link: r.html_url,
        });
      }
    }
  } catch (e) {
    findings.push({ level: "info", area: "Code and deploys", title: "Couldn't read GitHub deploy runs", detail: String(e) });
  }
  // Migrations on main that the database hasn't applied.
  try {
    const files: any[] = await gh("contents/supabase/migrations?ref=main");
    const inDb = new Set(migrationsInDb);
    const missing = files
      .map((f) => String(f.name))
      .filter((n) => /^\d{14}_.*\.sql$/.test(n) && n.slice(0, 14) >= "20261001" && !inDb.has(n.slice(0, 14)));
    kpis.migrations_on_main = files.length;
    if (missing.length) {
      findings.push({
        level: "critical",
        area: "Code and deploys",
        title: `${missing.length} migration(s) on main not applied`,
        detail: missing.slice(0, 5).join(", ") + ". The Supabase deploy workflow probably failed.",
      });
    }
  } catch (e) {
    findings.push({ level: "info", area: "Code and deploys", title: "Couldn't read migrations from GitHub", detail: String(e) });
  }
  return { findings, kpis };
}


// Supabase account checks (Ken 2026-11-26, cost watch). Need a personal access
// token in the edge function secret MGMT_API_TOKEN; without it this is a note.
const REF = "gyfporsbdftvtakdvukt";
const KNOWN_PROJECTS = new Set(["gyfporsbdftvtakdvukt", "fpgrghfzlpfxoshlamjo"]); // CoachSmart, Family Quiz
const MGMT = "https://api.supabase.com/v1";

async function mgmt(token: string, path: string): Promise<any> {
  const r = await fetch(`${MGMT}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!r.ok) throw new Error(`${path.split("?")[0]} ${r.status}`);
  return r.json();
}

async function logsSql(token: string, sql: string): Promise<any[]> {
  const end = new Date();
  const start = new Date(end.getTime() - 24 * 3600 * 1000);
  const q = new URLSearchParams({ sql, iso_timestamp_start: start.toISOString(), iso_timestamp_end: end.toISOString() });
  const j = await mgmt(token, `/projects/${REF}/analytics/endpoints/logs?${q}`);
  if (j?.error) throw new Error(typeof j.error === "string" ? j.error : JSON.stringify(j.error).slice(0, 160));
  return j?.result || [];
}

async function supabaseAccountChecks(history: Record<string, any>[]): Promise<{ findings: Finding[]; kpis: Record<string, unknown> }> {
  const findings: Finding[] = [];
  const kpis: Record<string, unknown> = {};
  const token = Deno.env.get("MGMT_API_TOKEN") || "";
  const A = "Costs and growth";
  if (!token) {
    findings.push({ level: "info", area: A, title: "Supabase usage not checked yet", detail: "Add the MGMT_API_TOKEN secret to see branches, projects, add-ons and function call counts." });
    return { findings, kpis };
  }
  // Extra projects and branches: each one is billed by the hour.
  try {
    const projects: any[] = await mgmt(token, "/projects");
    kpis.supabase_projects = projects.length;
    const extra = projects.filter((p) => !KNOWN_PROJECTS.has(p.id || p.ref) && !/INACTIVE|PAUSED|REMOVED/i.test(p.status || ""));
    if (extra.length) {
      findings.push({ level: "critical", area: A, title: `${extra.length} unexpected Supabase project(s) running`,
        detail: extra.map((p) => `${p.name} (${p.status})`).join(", ") + ". Each running project costs about $10 a month or more." });
    }
  } catch (e) {
    if (/ 401$/.test(String(e))) {
      findings.push({ level: "warning", area: A, title: "Supabase token expired or revoked",
        detail: "Make a new read-only token and replace the MGMT_API_TOKEN secret. Until then branches, projects and function calls aren't checked." });
      return { findings, kpis };
    }
    findings.push({ level: "info", area: A, title: "Couldn't list Supabase projects", detail: String(e) });
  }
  try {
    const branches: any[] = await mgmt(token, `/projects/${REF}/branches`);
    const extra = (branches || []).filter((b) => !b.is_default);
    kpis.supabase_branches = extra.length;
    if (extra.length) {
      findings.push({ level: "critical", area: A, title: `${extra.length} Supabase preview branch(es) exist`,
        detail: extra.map((b) => b.name || b.git_branch || b.id).join(", ") + ". Each one is billed by the hour (about $0.32 a day). Delete when done." });
    }
  } catch (e) {
    // A 4xx here usually means branching is off, which is what we want.
    if (!/ 40[034]$/.test(String(e))) findings.push({ level: "info", area: A, title: "Couldn't list Supabase branches", detail: String(e) });
    kpis.supabase_branches = 0;
  }
  try {
    const add = await mgmt(token, `/projects/${REF}/billing/addons`);
    const sel: any[] = add?.selected_addons || [];
    kpis.supabase_addons = sel.map((a) => `${a.type}:${a.variant?.id || a.variant?.name || ""}`).join(", ") || "none";
    for (const a of sel) {
      const vid = String(a.variant?.id || "");
      if (a.type === "compute_instance" && vid === "ci_micro") continue;
      findings.push({ level: "warning", area: A, title: `Paid add-on on CoachSmart: ${a.type} ${a.variant?.name || vid}`,
        detail: a.variant?.price?.amount != null ? `About $${a.variant.price.amount} ${a.variant.price.interval || ""}.` : "Check it was meant to be on." });
    }
  } catch (e) {
    findings.push({ level: "info", area: A, title: "Couldn't read Supabase add-ons", detail: String(e) });
  }
  // Edge function calls and errors from the logs (includes calls the app makes). Unified log stream, ClickHouse SQL.
  try {
    const fns: any[] = await mgmt(token, `/projects/${REF}/functions`);
    const nameOf = new Map(fns.map((f) => [f.id, f.slug || f.name]));
    const rows = await logsSql(token,
      "select log_attributes['function_id'] as fid, count() as n, " +
      "countIf(toInt32OrZero(log_attributes['response.status_code']) >= 500) as e5 " +
      "from logs where source = 'function_edge_logs' group by fid order by n desc limit 100");
    let total = 0;
    let errTotal = 0;
    const errs: string[] = [];
    for (const r of rows) {
      total += Number(r.n || 0);
      const e5 = Number(r.e5 || 0);
      errTotal += e5;
      if (e5 >= 5) errs.push(`${nameOf.get(r.fid) || r.fid}: ${e5} of ${r.n}`);
    }
    kpis.function_calls = total;
    kpis.function_errors = errTotal;
    if (errs.length) {
      findings.push({ level: errTotal >= 50 ? "critical" : "warning", area: "Edge functions",
        title: `Edge functions returning errors (${errTotal} in 24h)`, detail: errs.slice(0, 6).join("\n") });
    }
    const avgs = history.map((h) => Number(h?.function_calls)).filter(Number.isFinite);
    const avg = avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null;
    if (avg !== null && avgs.length >= 3 && total > 20000 && total > 3 * Math.max(avg, 1)) {
      findings.push({ level: "warning", area: A, title: `Edge function calls unusually high: ${total}`,
        detail: `7-night average ${Math.round(avg)}. Top: ${rows.slice(0, 3).map((r) => `${nameOf.get(r.fid) || r.fid} ${r.n}`).join(", ")}.` });
    }
    if (total * 30 > 1_500_000) {
      findings.push({ level: total * 30 > 2_000_000 ? "critical" : "warning", area: A,
        title: `On course for ${Math.round(total * 30 / 1000)}k function calls this month`, detail: "The plan includes 2 million; after that Supabase charges per million." });
    }
  } catch (e) {
    findings.push({ level: "info", area: "Edge functions", title: "Couldn't read edge function logs", detail: String(e) });
  }
  try {
    const rows = await logsSql(token, "select count() as n from logs where source = 'edge_logs'");
    kpis.api_requests = Number(rows?.[0]?.n || 0);
  } catch (_) { /* KPI only */ }
  return { findings, kpis };
}

// ── Background call failures, in plain words (Ken 2026-12-02) ────────────────
// pg_net records that a cron call failed but not which function it was. Match
// each failure to the edge function log line nearest in time, then look for a
// later successful call of the same function.
const FN_LABELS: Record<string, string> = {
  "cron_batch_notification_send": "Push and email sender",
  "gaa-sync": "GAA results sync",
  "newsletter": "Newsletter crawl",
  "live-match-alerts": "Live match alerts",
  "app-message-push": "Important message push",
  "health-check": "Nightly health report",
};
const fnLabel = (fn: string) => FN_LABELS[fn] || fn || "Unknown function";
const dublin = (iso: string) =>
  new Date(iso).toLocaleString("en-IE", { timeZone: "Europe/Dublin", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });
const asIso = (t: string) => (/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t.replace(" ", "T") + "Z");

async function explainBackgroundCalls(sb: any): Promise<Finding[] | null> {
  const token = Deno.env.get("MGMT_API_TOKEN") || "";
  if (!token) return null;
  try {
    const { data: errs } = await sb.from("health_http_errors").select("created, status_code, timed_out, error_msg")
      .gt("created", new Date(Date.now() - 24 * 3600 * 1000).toISOString()).order("created");
    if (!errs || !errs.length) return [];
    const logs = await logsSql(token,
      "select timestamp as t, regexp_extract(log_attributes['request.url'], '/functions/v1/([^/?]+)') as fn, " +
      "toInt32OrZero(log_attributes['response.status_code']) as s, toInt32OrZero(log_attributes['execution_time_ms']) as ms " +
      "from logs where source = 'function_edge_logs' and (toInt32OrZero(log_attributes['execution_time_ms']) > 4500 " +
      "or toInt32OrZero(log_attributes['response.status_code']) >= 500) order by t limit 500");
    const used = new Set<number>();
    const lines: string[] = [];
    let real = 0, slow = 0, stillFailing = 0, unknown = 0;
    for (const e of errs.slice(0, 20)) {
      const at = Date.parse(asIso(String(e.created)));
      let best = -1, gap = Infinity;
      logs.forEach((l: any, i: number) => {
        if (used.has(i)) return;
        const d = Date.parse(asIso(String(l.t))) - at;
        if (d < -10_000 || d > 120_000) return;
        if (!e.timed_out && Number(l.s) < 500) return; // a real error should match an error line
        if (Math.abs(d) < gap) { gap = Math.abs(d); best = i; }
      });
      const when = dublin(asIso(String(e.created)));
      if (best < 0) {
        real++;
        unknown++;
        lines.push(`${when}: a call ${e.timed_out ? "timed out" : `failed (HTTP ${e.status_code ?? "error"})`}; couldn't tell which function from the logs.`);
        continue;
      }
      used.add(best);
      const l = logs[best];
      const name = fnLabel(String(l.fn));
      if (Number(l.s) < 400) {
        // Slow but finished: nothing was missed, so it isn't listed (Ken 2026-12-03).
        slow++;
        continue;
      }
      real++;
      const why = Number(l.s) === 503 || /connect|reset|upstream/i.test(String(e.error_msg || "")) ? "didn't start (brief connection drop at Supabase)" : `failed (HTTP ${l.s})`;
      let after = "";
      let recovered = true;
      // A failed health-check call is recovered by definition: this run is the retry (2026-12-22).
      if (String(l.fn) === "health-check") after = " It was retried and this report is the result.";
      if (!after) try {
        const fn = String(l.fn).replace(/[^A-Za-z0-9_-]/g, "");
        const okRows = await logsSql(token,
          "select min(timestamp) as t from logs where source = 'function_edge_logs' " +
          `and log_attributes['request.url'] like '%/functions/v1/${fn}%' ` +
          "and toInt32OrZero(log_attributes['response.status_code']) between 200 and 399 " +
          `and timestamp > parseDateTime64BestEffort('${asIso(String(l.t))}')`);
        const t = okRows?.[0]?.t;
        if (t && Date.parse(asIso(String(t))) > Date.parse(asIso(String(l.t)))) after = ` Next run worked at ${dublin(asIso(String(t)))}.`;
      } catch (_) { /* fall through */ }
      if (!after) { stillFailing++; recovered = false; after = " No successful run since. It may still be failing."; }
      let impact = "";
      if (String(l.fn) === "cron_batch_notification_send" && recovered) {
        // Which notifications were waiting when the run failed, and did they go out?
        const from = new Date(Date.parse(asIso(String(l.t))) - 120_000).toISOString().replace("Z", "");
        const to = new Date(Date.parse(asIso(String(l.t))) + 30_000).toISOString().replace("Z", "");
        const { count: waiting } = await sb.from("notifications").select("id", { count: "exact", head: true })
          .gte("created_at", from).lte("created_at", to);
        const { count: sent } = await sb.from("notifications").select("id", { count: "exact", head: true })
          .gte("created_at", from).lte("created_at", to).eq("is_delivered", true);
        impact = waiting ? ` Impact: ${waiting} notification${waiting === 1 ? "" : "s"} went out about a minute late${sent === waiting ? "; all sent" : `; ${sent} of ${waiting} sent so far`}.`
                         : " Impact: none, nothing was waiting to send.";
      } else if (String(l.fn) === "health-check") {
        impact = " Impact: the email came later than 4am.";
      } else if (recovered) {
        impact = " Impact: that one run was skipped; the next run caught up.";
      }
      lines.push(`${name}, ${when}: ${why}.${after}${impact}`);
    }
    if (errs.length > 20) lines.push(`…and ${errs.length - 20} more.`);
    if (real === 0) return [];
    const level: Finding["level"] = stillFailing > 0|| real >= 10 ? "critical" : real > 0 ? "warning" : "info";
    const title = real === 0
      ? `${slow} slow background run${slow === 1 ? "" : "s"}, all finished OK`
      : stillFailing > 0
      ? `${real} failed background call${real === 1 ? "" : "s"}, not recovered`
      : unknown > 0
      ? `${real} failed background call${real === 1 ? "" : "s"}`
      : `${real} failed background call${real === 1 ? "" : "s"}, recovered on the next run` + (slow ? ` (+${slow} slow but OK)` : "");
    return [{
      level, area: "Background calls", title, detail: lines.join("\n"),
      impact: stillFailing ? "See below: something may still not be working." : real ? "Small and temporary; details per call below." : "None.",
      action: stillFailing ? `${ASK}fix the background call that's still failing (below).` : undefined,
    }];
  } catch (_) {
    return null; // keep the database's own summary
  }
}

// ── Actions and impact (Ken 2026-12-02: "a list of actions. If no action
// required then just report on what happened and what was impacted") ──────
// Each finding gets: impact (who or what it affected) and, only when Ken has
// to do something, action. Findings built here may already carry them.
const JOB_IMPACT: Record<string, string> = {
  "send_push_notifications": "Push and email notifications (reminders, attendance alerts) aren't going out.",
  "live-match-alert-sweep": "Followers aren't getting live score alerts.",
  "app-message-push": "Important club messages aren't sending their push.",
  "pitch-fixture-scan": "The pitch planner isn't picking up new fixtures.",
  "newsletter-harvest": "The newsletter isn't collecting new club posts.",
  "gaa-club-clontarf": "Clontarf fixtures and results aren't updating.",
  "gaa-season-backfill": "Season results aren't filling in.",
  "clear-past-event-reminders": "Old reminders pile up (no effect on users).",
  "cron-history-cleanup": "Job history grows and uses database space.",
  "health-report": "This report may not arrive.",
  "health-http-errors": "This report can miss failed background calls.",
  "sponsor-close-months": "Monthly sponsor reach totals aren't closed off.",
};
const ASK = "Ask Claude in the CoachSmart project to ";

function advise(f: Finding): Finding {
  if (f.action !== undefined || f.impact !== undefined) return f;
  const t = f.title;
  const job = t.split(" ")[0];
  const urgent = f.level === "critical";
  let m: RegExpMatchArray | null;
  if (/ has stopped running$/.test(t)) {
    return { ...f, impact: JOB_IMPACT[job] || "Whatever this job does has stopped.", action: `${ASK}restart the ${job} job.` };
  }
  if ((m = t.match(/^(\S+) failed (\d+) of (\d+) runs$/))) {
    return { ...f, impact: JOB_IMPACT[m[1]] ? `When it fails: ${JOB_IMPACT[m[1]]}` : "Some runs of this job didn't complete.",
      action: urgent ? `${ASK}fix the ${m[1]} job (it failed at least half its runs).` : undefined,
      detail: (f.detail ? f.detail + "\n" : "") + (urgent ? "" : "Most runs worked, so it recovered on its own.") };
  }
  if (/ has not run yet$/.test(t)) return { ...f, impact: "None yet. It's a new job." };
  if (/unsent for over an hour/.test(t)) {
    return { ...f, impact: "People are waiting on push or email notifications that haven't arrived.", action: `${ASK}check the notification sender.` };
  }
  if (/^No notifications/.test(t)) {
    return { ...f, impact: "Nobody is getting reminders or alerts.", action: `${ASK}check the notification sender today.` };
  }
  if (/^GAA results not updated/.test(t)) return { ...f, impact: "Fixtures, results and scouting pages show older scores. Normal in the off-season." };
  if ((m = t.match(/^Newsletter crawl found nothing for (\d+) days/))) {
    // 2026-12-03: "nothing new" turned out to be the crawl missing posts (a
    // stale cached club home page), so keep it as an action, worded plainly.
    const days = Number(m[1]);
    return { ...f, title: `The newsletter hasn't picked up any new club posts for ${days} days`,
      impact: "If the club did post, the next newsletter will miss those stories.",
      detail: "The nightly crawl (11:40 PM) reads the club website and Instagram for new posts.",
      action: `Look at the club website. If there are posts from the last ${days} days, ask Claude in the CoachSmart project to fix the newsletter crawl.` };
  }
  if (/^Database is \d+ MB/.test(t)) return { ...f, impact: "Past 8 GB Supabase charges for extra disk.", action: `${ASK}find what's filling the database.` };
  if (/^Connections at/.test(t)) return { ...f, impact: "If connections run out, the app fails to load.", action: urgent ? `${ASK}check database connections now.` : undefined };
  if (/^Cache hit rate/.test(t)) return { ...f, impact: "The app may feel slower.", action: `${ASK}check database speed.` };
  if (/vacuum/.test(t)) return { ...f, impact: "None for users yet. Wasted space builds up." };
  if (/^Slow database calls/.test(t)) return { ...f, impact: "The pages that use these load slowly.", action: `${ASK}speed up these database calls.` };
  if (/^File storage/.test(t)) return { ...f, impact: "Past 100 GB Supabase charges for extra storage.", action: `${ASK}check what's uploading so much.` };
  if (/RLS switched off/.test(t)) return { ...f, impact: "Anyone with the app key can read or change these tables.", action: `${ASK}switch RLS back on for these tables today.` };
  if (/callable without signing in|search_path/.test(t)) return { ...f, impact: "A small new security gap. No user impact yet.", action: `${ASK}lock down the new function(s) named below.` };
  if (/payment\(s\) still pending/.test(t)) return { ...f, impact: "These payers may not show as paid.", action: "Check the Stripe dashboard, then ask Claude to check the payment webhook." };
  if (/grew .* MB overnight|will pass the included|Tables growing fast|% busy|unusually high/.test(t)) {
    return { ...f, impact: "Could push the Supabase bill up if it carries on.", action: `${ASK}find out why: "${t}".` };
  }
  if (f.area === "AI spend") {
    if (/monthly limit|this month/.test(t) && urgent) return { ...f, impact: "Drawings and document import stop working at the $20 limit.", action: "Raise the Anthropic monthly limit in the Claude Console, or wait for the 1st." };
    if (/no price set/.test(t)) return { ...f, impact: "Spend for that model isn't counted yet." };
    return { ...f, impact: "Higher AI bill.", action: "Check which feature is using it (listed below) and whether that's expected." };
  }
  if (/migration\(s\) on main not applied/.test(t)) return { ...f, impact: "A recent change to the database isn't live.", action: `${ASK}check the failed Supabase deploy.` };
  if (/^Last ".*" run failed/.test(t)) return { ...f, impact: "The latest change to that part may not be live.", action: `${ASK}check the failed deploy.` };
  if (/branch\(es\) exist/.test(t)) return { ...f, impact: "Billed by the hour (about $0.32 a day each).", action: "Delete the branch in Supabase (Branches page) unless you're using it." };
  if (/unexpected Supabase project/.test(t)) return { ...f, impact: "An extra project adds about $10 a month or more.", action: "Pause or delete it in Supabase unless you meant to create it." };
  if (/^Paid add-on/.test(t)) return { ...f, impact: "Adds to the Supabase bill.", action: "Check in Supabase that this add-on was meant to be on." };
  if (/token expired/.test(t)) return { ...f, impact: "Branches, projects and function calls aren't being checked.", action: "Make a new read-only Supabase token and replace the MGMT_API_TOKEN secret." };
  if (/function calls this month/.test(t)) return { ...f, impact: "Past 2 million calls a month Supabase charges extra.", action: `${ASK}find which function is being called so often.` };
  if (f.area === "Edge functions") {
    return { ...f, impact: "Some requests from the app or cron got an error.", action: urgent ? `${ASK}look at the edge function errors listed below.` : undefined,
      detail: f.detail };
  }
  if (f.level === "critical") return { ...f, action: `${ASK}look at: "${t}".` };
  return f;
}

// KPI rows shown in the email: [key, label, format]
const KPI_ROWS: [string, string, ((v: any) => string)?][] = [
  ["active_users_24h", "Active users (24h)"],
  ["active_users_7d", "Active users (7 days)"],
  ["new_users_24h", "New sign-ups"],
  ["users_total", "Users total"],
  ["events_created", "Events created"],
  ["events_today", "Events today"],
  ["attendance_responses", "Attendance responses"],
  ["live_matches", "Live matches scored"],
  ["notifications_sent", "Notifications sent"],
  ["message_pushes", "Message pushes"],
  ["event_payments", "Event payments"],
  ["event_payments_cents", "Event payments €", (v) => (Number(v || 0) / 100).toFixed(2)],
  ["lotto_payments", "Lotto payments"],
  ["lotto_payments_cents", "Lotto €", (v) => (Number(v || 0) / 100).toFixed(2)],
  ["background_call_errors", "Failed cron calls"],
  ["notifications_stuck", "Stuck notifications"],
  ["db_mb", "Database MB"],
  ["db_growth_mb", "Database growth MB"],
  ["db_mb_days_to_cap", "Days until DB passes 8 GB"],
  ["db_busy_pct", "Database busy %"],
  ["background_calls", "Background function calls"],
  ["db_connections_pct", "DB connections %"],
  ["ai_cost_usd", "AI spend $", (v) => Number(v || 0).toFixed(2)],
  ["ai_calls", "AI calls"],
  ["storage_mb", "File storage MB"],
  ["storage_growth_mb", "Storage growth MB"],
  ["storage_mb_days_to_cap", "Days until storage passes 100 GB"],
  ["function_calls", "Edge function calls"],
  ["function_errors", "Edge function errors"],
  ["api_requests", "API requests"],
  ["supabase_branches", "Supabase branches"],
  ["supabase_projects", "Supabase projects"],
  ["cron_jobs", "Cron jobs"],
  ["deploys_24h", "Deploys (24h)"],
];

const LEVELS: { key: Finding["level"]; label: string; colour: string; bg: string }[] = [
  { key: "critical", label: "🔴 Critical", colour: "#b42318", bg: "#fef3f2" },
  { key: "warning", label: "🟠 Warning", colour: "#b54708", bg: "#fffaeb" },
  { key: "planned", label: "🔵 Planned / known", colour: "#175cd3", bg: "#eff8ff" },
  { key: "info", label: "ℹ️ Notes", colour: "#475467", bg: "#f9fafb" },
];

function buildEmail(runDate: string, findings: Finding[], kpis: Record<string, any>, history: Record<string, any>[], test: boolean) {
  const all = findings.map(advise);
  const order: Record<string, number> = { critical: 0, warning: 1, info: 2, planned: 3 };
  all.sort((a, b) => order[a.level] - order[b.level]);
  const actions = all.filter((f) => f.action);
  const happened = all.filter((f) => !f.action && f.level !== "planned");
  const planned = all.filter((f) => !f.action && f.level === "planned");
  const crit = all.filter((f) => f.level === "critical").length;
  const headline = actions.length
    ? `${crit ? "🔴" : "🟠"} ${actions.length} action${actions.length > 1 ? "s" : ""} for you`
    : happened.some((f) => f.level !== "info") ? "✅ No action needed" : "✅ All good";
  const subject = `${test ? "[Test] " : ""}CoachSmart health ${runDate}: ${headline}`;

  const dot = (f: Finding) => (f.level === "critical" ? "🔴" : f.level === "warning" ? "🟠" : f.level === "planned" ? "🔵" : "⚪");
  const para = (label: string, text?: string) =>
    text ? `<div style="font-size:13px;color:#344054;margin-top:4px;white-space:pre-line"><b>${label}</b> ${esc(text)}</div>` : "";
  const card = (f: Finding, i?: number) => `<div style="background:#f9fafb;border-radius:10px;padding:10px 12px;margin:0 0 8px">
      ${f.action ? `<div style="font-size:15px;font-weight:700;color:#101828">${i !== undefined ? `${i + 1}. ` : ""}${esc(f.action)}</div>` : ""}
      <div style="font-size:${f.action ? 13 : 15}px;${f.action ? "color:#344054;margin-top:4px" : "font-weight:600;color:#101828"}">${dot(f)} ${f.action ? "<b>Why:</b> " : ""}${esc(f.title)}</div>
      ${para("Impact:", f.impact)}
      ${para("Details:", f.detail)}
      ${f.link ? `<div style="margin-top:4px"><a href="${esc(f.link)}" style="font-size:13px;color:#175cd3">Open</a></div>` : ""}
    </div>`;
  let sections = "";
  sections += `<h2 style="font-size:16px;margin:18px 0 8px;color:#101828">Actions for you</h2>`;
  sections += actions.length ? actions.map((f, i) => card(f, i)).join("") : `<p style="font-size:14px;color:#344054;margin:0 0 8px">None. Nothing needs you today.</p>`;
  if (happened.length) {
    sections += `<h2 style="font-size:16px;margin:22px 0 8px;color:#101828">What happened (no action needed)</h2>`;
    sections += happened.map((f) => card(f)).join("");
  }
  if (planned.length) {
    sections += `<h2 style="font-size:16px;margin:22px 0 8px;color:#175cd3">Planned / known</h2>`;
    sections += planned.map((f) => card(f)).join("");
  }

  const avg = (key: string) => {
    const vals = history.map((h) => Number(h?.[key])).filter((v) => Number.isFinite(v));
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  let rows = "";
  for (const [key, label, fmt] of KPI_ROWS) {
    if (!(key in kpis)) continue;
    const show = fmt || ((v: any) => String(v ?? "–"));
    const a = avg(key);
    rows += `<tr>
      <td style="padding:6px 4px;border-bottom:1px solid #eaecf0;font-size:14px;color:#344054">${esc(label)}</td>
      <td style="padding:6px 4px;border-bottom:1px solid #eaecf0;font-size:14px;font-weight:600;text-align:right;color:#101828">${esc(show(kpis[key]))}</td>
      <td style="padding:6px 4px;border-bottom:1px solid #eaecf0;font-size:13px;text-align:right;color:#667085">${a === null ? "–" : esc(fmt ? fmt(a) : (Math.round(a * 10) / 10).toString())}</td>
    </tr>`;
  }

  // AI spend per model (estimates from token counts): CoachSmart's own ai_usage rows, then other
  // apps' models (Oma's Cookbook, from its function logs) labelled with the app name.
  const appAi: any[] = Array.isArray(kpis.app_ai) ? kpis.app_ai : [];
  const models: any[] = [
    ...(Array.isArray(kpis.ai_models) ? kpis.ai_models : []),
    ...appAi.map((r) => ({ model: r.model, features: r.calls ? `${r.app}` : `${r.app}, no calls today`,
      calls_24h: r.calls, cost_24h: r.cost, cost_mtd: r.cost_mtd })),
  ];
  const sum = (k: string) => appAi.reduce((a, r) => a + Number(r[k] || 0), 0);
  const totCalls = Number(kpis.ai_calls || 0) + sum("calls");
  const tot24 = Number(kpis.ai_cost_usd || 0) + sum("cost");
  const totMtd = Number(kpis.ai_cost_mtd_usd || 0) + sum("cost_mtd");
  const td = "padding:6px 4px;border-bottom:1px solid #eaecf0;font-size:14px";
  const usd = (v: any) => `$${Number(v || 0).toFixed(2)}`;
  const aiRows = models.map((m) => `<tr>
      <td style="${td};color:#344054">${esc(m.model)}<div style="font-size:12px;color:#98a2b3">${esc(m.features || "no calls today")}</div></td>
      <td style="${td};text-align:right;color:#667085">${esc(m.calls_24h)}</td>
      <td style="${td};text-align:right;font-weight:600;color:#101828">${esc(usd(m.cost_24h))}</td>
      <td style="${td};text-align:right;color:#667085">${esc(usd(m.cost_mtd))}</td>
    </tr>`).join("");
  const th = "font-size:12px;color:#667085;padding:4px";
  const aiBox = `<div style="background:#fff;border-radius:12px;padding:12px 16px 16px;margin-top:12px">
      <h2 style="font-size:16px;margin:4px 0 8px;color:#101828">AI spend by model</h2>
      ${models.length ? `<table style="width:100%;border-collapse:collapse">
        <tr><th style="text-align:left;${th}">Model</th><th style="text-align:right;${th}">Calls</th><th style="text-align:right;${th}">24h</th><th style="text-align:right;${th}">Month</th></tr>
        ${aiRows}
        <tr><td style="${td};font-weight:600">Total</td><td style="${td};text-align:right">${esc(totCalls)}</td><td style="${td};text-align:right;font-weight:700">${esc(usd(tot24))}</td><td style="${td};text-align:right;font-weight:600">${esc(usd(totMtd))}</td></tr>
      </table>` : `<p style="font-size:14px;color:#344054;margin:0">No AI calls logged yet.</p>`}
      <div style="font-size:11px;color:#98a2b3;margin-top:6px">US dollars, estimated from token counts at list prices.</div>
    </div>`;

  // Other projects (Family Quiz: quiz, Turncloak, Oma's Cookbook, gifts) and sites.
  const box = (title: string, inner: string) => `<div style="background:#fff;border-radius:12px;padding:12px 16px 16px;margin-top:12px">
      <h2 style="font-size:16px;margin:4px 0 8px;color:#101828">${title}</h2>${inner}</div>`;
  let otherBoxes = "";
  for (const [ref, p] of Object.entries((kpis.projects || {}) as Record<string, any>)) {
    const prevAvg = (key: string) => {
      const vals = history.map((h) => Number(h?.projects?.[ref]?.kpis?.[key])).filter(Number.isFinite);
      return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
    };
    const prow = (p.labels || []).filter(([key]: [string, string]) => key in (p.kpis || {})).map(([key, label]: [string, string]) => {
      const a = prevAvg(key);
      return `<tr><td style="${td};color:#344054">${esc(label)}</td><td style="${td};text-align:right;font-weight:600;color:#101828">${esc(p.kpis[key])}</td><td style="${td};text-align:right;color:#667085">${a === null ? "–" : esc(a)}</td></tr>`;
    }).join("");
    otherBoxes += box(esc(p.name) + ` project <span style="font-size:12px;color:#98a2b3;font-weight:400">Quiz, Turncloak, Oma's Cookbook, Gift tracker</span>`,
      prow ? `<table style="width:100%;border-collapse:collapse"><tr><th style="text-align:left;${th}">Measure</th><th style="text-align:right;${th}">Last 24h</th><th style="text-align:right;${th}">7-day avg</th></tr>${prow}</table>`
           : `<p style="font-size:14px;color:#344054;margin:0">Not readable yet (see actions).</p>`);
  }
  const up = kpis.uploads;
  if (up) {
    const urow = (label: string, v: unknown) => `<tr><td style="${td};color:#344054">${esc(label)}</td><td style="${td};text-align:right;font-weight:600;color:#101828">${esc(v)}</td></tr>`;
    const refs = (up.refusals || []) as any[];
    otherBoxes += box("Uploaded plans and games", `<table style="width:100%;border-collapse:collapse">
      ${urow("Uploads sent", up.uploads)}${urow("Plans built", up.plans_built)}${urow("Game documents / games built", up.docs_built)}
      ${urow("New games created", up.games_created)}${urow("Refused", up.refused)}${urow("Refused as inappropriate", up.inappropriate)}
      ${urow("In the queue now", up.queued)}${urow("Being built now", up.building)}</table>` +
      (refs.length ? `<div style="font-size:13px;color:#344054;margin-top:8px">${refs.map((r) =>
        `<div style="padding:3px 0">${r.fail_kind === "inappropriate" ? "⚠️" : "•"} ${esc(r.coach || "A coach")}, ${esc(r.team || "")}: ${esc(r.why || "")}</div>`).join("")}</div>` : ""));
  }
  const sites: any[] = Array.isArray(kpis.sites) ? kpis.sites : [];
  if (sites.length) {
    otherBoxes += box("Websites", sites.map((s) =>
      `<div style="font-size:14px;color:#344054;padding:4px 0;border-bottom:1px solid #eaecf0">${s.ok ? "✅" : "🔴"} ${esc(s.name)}<span style="float:right;color:#667085">${s.ok ? `${(s.ms / 1000).toFixed(1)} s` : "down"}</span></div>`).join(""));
  }

  const html = `<!DOCTYPE html><html><body style="margin:0;background:#f2f4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:16px">
    <div style="background:#14181b;border-radius:12px;padding:16px 18px;color:#f1f4f8">
      <div style="font-size:12px;color:#a1a1a2">CoachSmart nightly health · ${esc(runDate)}${test ? " · test" : ""}</div>
      <div style="font-size:22px;font-weight:700;margin-top:4px">${headline}</div>
    </div>
    <div style="background:#fff;border-radius:12px;padding:4px 16px 16px;margin-top:12px">
      ${sections}
    </div>
    <div style="background:#fff;border-radius:12px;padding:12px 16px 16px;margin-top:12px">
      <h2 style="font-size:16px;margin:4px 0 8px;color:#101828">KPIs (last 24 hours)</h2>
      <table style="width:100%;border-collapse:collapse">
        <tr><th style="text-align:left;font-size:12px;color:#667085;padding:4px">Measure</th><th style="text-align:right;font-size:12px;color:#667085;padding:4px">Last night</th><th style="text-align:right;font-size:12px;color:#667085;padding:4px">7-day avg</th></tr>
        ${rows}
      </table>
    </div>
    ${otherBoxes}
    ${aiBox}
    <p style="font-size:11px;color:#98a2b3;text-align:center;margin-top:12px">Sent by the health-check function at 4am Irish time.</p>
  </div></body></html>`;
  return { subject, html };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  if (roleOf(req) !== "service_role") return new Response("Forbidden", { status: 403 });
  const body = await req.json().catch(() => ({}));
  const test = !!body.test;
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const runDate: string = body.run_date || new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" });
  const { data: collected, error } = await sb.rpc("health_collect", { p_run_date: runDate });

  let findings: Finding[] = [];
  let kpis: Record<string, any> = {};
  let snapshot: Record<string, any> = {};
  if (error || !collected) {
    findings.push({ level: "critical", area: "Health check", title: "The database checks failed to run", detail: error?.message || "No result" });
  } else {
    findings = collected.findings || [];
    kpis = collected.kpis || {};
    snapshot = collected.snapshot || {};
  }

  const g = await githubChecks((snapshot.migrations || []) as string[]);
  findings.push(...g.findings);
  Object.assign(kpis, g.kpis);

  const { data: hist } = await sb.from("health_reports").select("kpis").lt("run_date", runDate)
    .order("run_date", { ascending: false }).limit(7);
  const history = (hist || []).map((h: any) => h.kpis || {});

  const sa = await supabaseAccountChecks(history);
  findings.push(...sa.findings);
  Object.assign(kpis, sa.kpis);

  // Say which background call failed, when, and whether it recovered.
  const explained = await explainBackgroundCalls(sb);
  if (explained) findings = findings.filter((f) => f.area !== "Background calls").concat(explained);

  // Other projects and websites (Ken 2026-12-06).
  const [op, st] = await Promise.all([
    otherProjectChecks(history).catch(() => ({ findings: [], projects: {} })),
    siteChecks().catch(() => ({ findings: [], sites: [] })),
  ]);
  findings.push(...(op.findings as Finding[]), ...(st.findings as Finding[]));
  kpis.projects = op.projects;
  kpis.sites = st.sites;

  // Uploaded plans and games (Ken 2026-12-13): what came in, what was built, refusals, the queue.
  try {
    const { data: up } = await sb.rpc("health_plan_uploads");
    if (up) {
      kpis.uploads = up;
      for (const r of (up.refusals || []) as any[]) {
        if (r.fail_kind !== "inappropriate") continue;
        findings.push({ level: "warning", area: "Uploads", title: `Inappropriate upload refused: ${r.coach || "a coach"}, ${r.team || "team"}`,
          detail: r.why || "", impact: "The files were deleted and the coach told why.",
          action: "Check whether this coach should keep upload access." });
      }
      if (Number(up.oldest_queued_hours || 0) > 6) {
        findings.push({ level: "warning", area: "Uploads", title: `An upload has waited ${up.oldest_queued_hours} hours`,
          impact: "A coach is waiting for a plan or game.", action: "Check the hourly build thread is running." });
      }
    }
  } catch (e) { console.warn("uploads", String(e)); }

  // Other apps' AI spend (Oma's Cookbook, 2026-12-08). Logs give the last 24h; the month total adds the
  // earlier nightly reports of this month. Anthropic limit check counts CoachSmart and Oma together.
  try {
    const { data: monthRows } = await sb.from("health_reports").select("kpis")
      .gte("run_date", runDate.slice(0, 8) + "01").lt("run_date", runDate);
    const app: Record<string, any> = {};
    const add = (ref: string, r: any, today: boolean) => {
      const key = `${ref}|${r.model}`;
      const a = app[key] ||= { app: r.app, model: r.model, calls: 0, cost: 0, cost_mtd: 0 };
      if (today) { a.calls += Number(r.calls || 0); a.cost += Number(r.cost || 0); }
      a.cost_mtd += Number(r.cost || 0);
    };
    for (const h of monthRows || []) {
      for (const [ref, p] of Object.entries((h.kpis?.projects || {}) as Record<string, any>)) for (const r of (p?.ai || [])) add(ref, r, false);
    }
    for (const [ref, p] of Object.entries(op.projects as Record<string, any>)) for (const r of (p?.ai || [])) add(ref, r, true);
    kpis.app_ai = Object.values(app).sort((a: any, b: any) => b.cost_mtd - a.cost_mtd);
    const claude = (rows: any[], f: (r: any) => number) => rows.filter((r) => /^claude/.test(String(r.model))).reduce((a, r) => a + f(r), 0);
    const csMtd = claude(Array.isArray(kpis.ai_models) ? kpis.ai_models : [], (r) => Number(r.cost_mtd || 0));
    const omaMtd = claude(kpis.app_ai, (r) => Number(r.cost_mtd || 0));
    const both = csMtd + omaMtd;
    if (omaMtd > 0 && csMtd < 16 && both >= 16) {
      findings.push({ level: both >= 20 ? "critical" : "warning", area: "AI spend",
        title: `Anthropic spend this month is $${both.toFixed(2)} (CoachSmart $${csMtd.toFixed(2)} + Oma's Cookbook $${omaMtd.toFixed(2)})`,
        impact: "At the $20 monthly limit Claude calls stop: drawings in CoachSmart, recipe tidying and photos in Oma's Cookbook.",
        action: "Raise the Anthropic monthly limit in the Claude Console, or wait for the 1st." });
    }
  } catch (e) { console.error("app ai", e); }

  // preview: build the email and return it, without saving or sending.
  if (body.preview) {
    const p = buildEmail(runDate, findings, kpis, history, true);
    return new Response(JSON.stringify(p), { headers: { "Content-Type": "application/json" } });
  }

  await sb.from("health_reports").upsert({ run_date: runDate, kpis, findings: findings.map(advise), snapshot });

  const { subject, html } = buildEmail(runDate, findings, kpis, history, test);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "CoachSmart Health <noreply@coachsmart.app>", to: TO, subject, html }),
  });
  const sent = r.ok;
  if (sent) await sb.from("health_reports").update({ sent_at: new Date().toISOString(), sent_to: TO.join(",") }).eq("run_date", runDate);
  else console.error("health-check: Resend failed", r.status, await r.text());

  return new Response(JSON.stringify({ ok: sent, subject, findings: findings.length }), {
    status: sent ? 200 : 502,
    headers: { "Content-Type": "application/json" },
  });
});
