// Turns the Féile diary sheet into the plan the Féile diary draws.
// Copied from diary-sheet-publish/parse.ts (the club diary) and changed for
// Féile; the two are kept separate on purpose, so a fix to one is not applied
// to the other. No imports, so it can be tested outside Deno:
//   node --experimental-strip-types <test file>
//
// The sheet (one team: Clontarf Girls 2012):
//   Teams      Team | Team code | Programme | Start (Monday) | Weeks | Ends (auto) | Status | Plan by
//   Phases     Phase | From | To | Aim                          (shown at the top of each day)
//   Exercises  Exercise | Type | Video | Coaching cue           (the library)
//   Sessions   Session | Kind | Subtitle | Group work | Minutes | Session note | Section | Section minutes |
//              Section note | Exercise | Rest | Wk 1 … Wk 24
//   <team tab> named as in Teams' Team column, three sections:
//     1 Weekly pattern   Day | Time | Session | Note
//     2 Changes          Date | Time | Session | Note          (one date; replaces that day's pattern)
//     3 Notes and events Type | From | To | Message or event | Time | Where | Status
// Headings sit on row 4 with a grey hint row under them. Rows with a cell
// starting "Example:" are skipped.
//
// What the sheet does not carry (fixed rules in the diary page, plan.js and
// diary.js): CoachSmart team events, the two Féile weekends and the rest days
// around them, no home session on a team day, Match prep the day before a
// match and Mobility the day after (sessions with those names), group drills,
// habits, the 12 Days of Touches and the food tips.
type Row = { n: number; get: (col: string) => string };
export const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const isTime = (s: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(s);
const addDay = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const dowOf = (d: string) => (new Date(Date.parse(d + "T00:00:00Z")).getUTCDay() + 6) % 7; // 0 = Mon
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const KINDS = ["home", "run"];
const GROUPS = ["football", "camogie"];
const OFF = ["off", "rest"];
const pad = (t: string) => (t.length === 4 ? "0" + t : t);

export function sameSecret(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

const cellText = (c: unknown) => String(c ?? "").replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n+/g, "\n").trim();
const grid = (cells: unknown): string[][] => (Array.isArray(cells) ? cells : []).map((r) => (Array.isArray(r) ? r : []).map(cellText));
const isExample = (vals: string[]) => vals.some((v) => /^example:/i.test(v));

function rowsAt(all: string[][], h: number, stop?: (vals: string[]) => boolean): { rows: Row[]; examples: number } {
  const head = all[h].map(slug);
  const rows: Row[] = [];
  let examples = 0;
  for (let i = h + 2; i < all.length; i++) {
    const vals = all[i];
    if (stop && stop(vals)) break;
    if (!vals.some(Boolean)) continue;
    if (isExample(vals)) { examples++; continue; }
    rows.push({ n: i + 1, get: (col) => vals[head.indexOf(slug(col))] ?? "" });
  }
  return { rows, examples };
}
const headingRow = (all: string[][], cols: string[], from = 0, upTo = 10) => {
  for (let i = from; i < Math.min(all.length, from + upTo); i++) if (cols.every((c) => all[i].some((v) => slug(v) === slug(c)))) return i;
  return -1;
};

type Item = { n: string; d: string; v?: string };
type Block = { title: string; mins?: number; note?: string; items: Item[] };
export type Session = { kind: string; name: string; sub: string; group: string; mins: number; blocks: Block[] };
export type Slot = { t: string; code?: string; kind?: string; title?: string; detail?: string; note?: string; change?: true };
export type Plan = {
  programme: string; plan_by: string; start: string; end: string; weeks: number;
  phases: { name: string; from: string; to: string; aim: string }[];
  sessions: Record<string, Session>;
  byWeek: Record<string, string[]>;       // session name (lower case) → its key in each week
  days: Record<string, Slot[]>;           // every day of the programme
  notes: Record<string, string[]>;        // "From your coaches" messages by day
  extras: Record<string, { kind: "event"; t: string; title: string; where: string }[]>;
};
export type Built = { errors: string[]; warnings: string[]; code?: string; summary?: string; plan?: Plan };

export function build(tabs: Record<string, unknown>): Built {
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (tab: string, r: Row | null, msg: string) => errors.push(`${tab}${r ? ` row ${r.n}` : ""}: ${msg}`);
  const tab = (name: string) => {
    const key = Object.keys(tabs).find((k) => slug(k) === slug(name));
    return key ? grid(tabs[key]) : null;
  };
  let skipped = 0;

  // ---- Exercises ----
  const ex = new Map<string, { name: string; type: string; video: string; cue: string }>();
  const exTab = tab("Exercises");
  if (!exTab) errors.push("The Exercises tab is missing");
  else {
    const h = headingRow(exTab, ["Exercise"]);
    if (h < 0) errors.push("Exercises: no Exercise heading in the top rows");
    else {
      const { rows, examples } = rowsAt(exTab, h); skipped += examples;
      rows.forEach((r) => {
        const name = r.get("Exercise");
        if (!name) return;
        if (ex.has(slug(name))) return err("Exercises", r, `${name} is in the library twice`);
        const video = r.get("Video");
        if (video && !/^https?:\/\//i.test(video)) err("Exercises", r, `Video "${video}" should be a link starting https://`);
        ex.set(slug(name), { name, type: r.get("Type"), video, cue: r.get("Coaching cue") || r.get("Cue") });
      });
    }
  }

  // ---- Sessions: one row per exercise; a blank Session carries on the one above ----
  type Src = { n: number; name: string; kind: string; sub: string; group: string; minutes: number; note: string;
    items: { section: string; section_mins: string; section_note: string; exercise: string; rest: string; doses: string[] }[] };
  const sessions = new Map<string, Src>();
  const sTab = tab("Sessions");
  let wkCols: string[] = [];
  if (!sTab) errors.push("The Sessions tab is missing");
  else {
    const h = headingRow(sTab, ["Session", "Exercise"]);
    if (h < 0) errors.push("Sessions: no Session and Exercise headings in the top rows");
    else {
      wkCols = sTab[h].filter((c) => /^(wk|week)\s*\d+$/i.test(c)).sort((a, b) => +a.replace(/\D/g, "") - +b.replace(/\D/g, ""));
      if (!wkCols.length) errors.push("Sessions: no week columns (Wk 1, Wk 2 …)");
      const { rows, examples } = rowsAt(sTab, h); skipped += examples;
      let cur: Src | null = null;
      let section = "", sectionMins = "", sectionNote = "";
      rows.forEach((r) => {
        const name = r.get("Session");
        if (name) {
          if (sessions.has(slug(name))) { cur = null; return err("Sessions", r, `${name} is used twice; give each session its own name, or leave Session blank on its later rows`); }
          const kind = r.get("Kind").toLowerCase();
          if (!KINDS.includes(kind)) err("Sessions", r, `Kind "${r.get("Kind")}" should be Home or Run`);
          const group = r.get("Group work").toLowerCase();
          if (group && !GROUPS.includes(group)) err("Sessions", r, `Group work "${r.get("Group work")}" should be Football, Camogie or blank`);
          const mins = r.get("Minutes");
          if (mins && !/^\d+$/.test(mins)) err("Sessions", r, `Minutes "${mins}" should be a number, or blank`);
          cur = { n: r.n, name, kind, sub: r.get("Subtitle"), group, minutes: +mins || 0, note: r.get("Session note"), items: [] };
          sessions.set(slug(name), cur);
          section = ""; sectionMins = ""; sectionNote = "";
        }
        if (!cur) return err("Sessions", r, "no Session on this row or a row above it");
        if (r.get("Section")) { section = r.get("Section"); sectionMins = r.get("Section minutes"); sectionNote = r.get("Section note"); }
        else if (r.get("Section note")) sectionNote = r.get("Section note");
        if (sectionMins && !/^\d+$/.test(sectionMins)) { err("Sessions", r, `Section minutes "${sectionMins}" should be a number`); sectionMins = ""; }
        const e = r.get("Exercise");
        const doses: string[] = [];
        let last = "";
        wkCols.forEach((c) => { last = r.get(c) || last; doses.push(last); });
        if (!e) { if (doses.some(Boolean)) err("Sessions", r, "a dose is filled in but Exercise is blank"); return; }
        if (!ex.has(slug(e))) return err("Sessions", r, `${e} isn't on the Exercises tab`);
        if (!doses[0]) err("Sessions", r, `${e} has no dose in ${wkCols[0]}`);
        cur.items.push({ section, section_mins: sectionMins, section_note: sectionNote, exercise: ex.get(slug(e))!.name, rest: r.get("Rest"), doses });
      });
    }
  }

  // ---- Teams (one row: this sheet is for one team) ----
  const tTab = tab("Teams");
  let team: { name: string; code: string; prog: string; start: string; weeks: number; by: string } | null = null;
  if (!tTab) errors.push("The Teams tab is missing");
  else {
    const h = headingRow(tTab, ["Team", "Start (Monday)"]);
    if (h < 0) errors.push("Teams: no Team and Start (Monday) headings in the top rows");
    else {
      const live = rowsAt(tTab, h).rows.filter((r) => r.get("Team") && r.get("Status").toLowerCase() === "live");
      if (live.length !== 1) errors.push(`Teams: exactly one team should be Live (found ${live.length})`);
      else {
        const r = live[0], name = r.get("Team"), start = r.get("Start (Monday)"), weeks = r.get("Weeks");
        const code = r.get("Team code").toUpperCase();
        const bad = (m: string) => err("Teams", r, `${name}: ${m}`);
        if (!/^[A-Z0-9]{4,12}$/.test(code)) bad(`Team code "${code}" should be the team's unique code from CoachSmart (TMA47A5)`);
        else if (!r.get("Programme")) bad("Programme is blank");
        else if (!isDay(start)) bad(`Start "${start}" is not a date`);
        else if (dowOf(start) !== 0) bad(`Start ${start} is not a Monday`);
        else if (!/^\d+$/.test(weeks) || +weeks < 1 || +weeks > 52) bad(`Weeks "${weeks}" should be a number from 1 to 52`);
        else team = { name, code, prog: r.get("Programme"), start, weeks: +weeks, by: r.get("Plan by") };
      }
    }
  }
  if (team && wkCols.length && wkCols.length < team.weeks) warnings.push(`Sessions has ${wkCols.length} week columns for a ${team.weeks}-week programme: later weeks repeat the last column`);

  // ---- Phases ----
  const phases: Plan["phases"] = [];
  const phTab = tab("Phases");
  if (!phTab) errors.push("The Phases tab is missing");
  else {
    const h = headingRow(phTab, ["Phase", "From", "To"]);
    if (h < 0) errors.push("Phases: no Phase, From and To headings in the top rows");
    else {
      const { rows, examples } = rowsAt(phTab, h); skipped += examples;
      rows.forEach((r) => {
        const name = r.get("Phase"), from = r.get("From"), to = r.get("To");
        if (!name) return err("Phases", r, "Phase is blank");
        if (!isDay(from)) return err("Phases", r, `From "${from}" is not a date`);
        if (!isDay(to) || to < from) return err("Phases", r, `To "${to}" should be a date on or after From`);
        const clash = phases.find((p) => from <= p.to && to >= p.from);
        if (clash) return err("Phases", r, `${name} overlaps ${clash.name}`);
        phases.push({ name, from, to, aim: r.get("Aim") });
      });
      phases.sort((a, b) => (a.from < b.from ? -1 : 1));
      if (!phases.length) errors.push("Phases: add at least one phase");
    }
  }

  // ---- the team's tab ----
  const pattern: { day: number; time: string; session: string; note: string }[] = [];
  const changes: { date: string; time: string; session: string; note: string }[] = [];
  const notes: { type: string; from: string; to: string; message: string; start: string; where: string }[] = [];
  const used = new Set<string>();
  if (team) {
    const T = team.name;
    const all = tab(T);
    const end = addDay(team.start, team.weeks * 7 - 1);
    if (!all) errors.push(`${T}: there's no tab called "${T}" (it must match the Team column)`);
    else {
      const sectionTitle = (vals: string[]) => /^\d\s*·/.test(vals[0] ?? "");
      const findHead = (cols: string[]) => headingRow(all, cols, 0, all.length);
      const sessionOk = (r: Row, v: string) => {
        if (!sessions.has(slug(v))) { err(T, r, `session ${v} isn't on the Sessions tab`); return false; }
        used.add(slug(v)); return true;
      };
      const timeOf = (r: Row) => {
        const x = r.get("Time");
        if (x && !isTime(x)) err(T, r, `Time "${x}" should be like 18:30, or blank`);
        return x ? pad(x) : "Any time";
      };

      const ph = findHead(["Day", "Session"]);
      if (ph < 0) errors.push(`${T}: the Weekly pattern headings (Day, Time, Session, Note) are missing`);
      else {
        const { rows, examples } = rowsAt(all, ph, sectionTitle); skipped += examples;
        rows.forEach((r) => {
          const day = DAYS.findIndex((d) => d.startsWith(r.get("Day").toLowerCase().slice(0, 3)) && r.get("Day").length >= 3);
          if (day < 0) return err(T, r, `Day "${r.get("Day")}" should be Monday to Sunday`);
          const v = r.get("Session");
          if (v && !OFF.includes(v.toLowerCase()) && !sessionOk(r, v)) return;
          pattern.push({ day: day + 1, time: timeOf(r), session: OFF.includes(v.toLowerCase()) ? "" : v, note: r.get("Note") });
        });
      }

      const chh = findHead(["Date", "Session"]);
      if (chh >= 0) {
        const { rows, examples } = rowsAt(all, chh, sectionTitle); skipped += examples;
        rows.forEach((r) => {
          const d = r.get("Date"), v = r.get("Session");
          if (!isDay(d)) return err(T, r, `Date "${d}" is not a date`);
          if (!v) return err(T, r, "Session is blank (pick a session, or Off)");
          if (!OFF.includes(v.toLowerCase()) && !sessionOk(r, v)) return;
          if (d < team!.start || d > end) warnings.push(`${T} row ${r.n}: ${d} is outside the programme (${team!.start} to ${end}), so the girls won't see it`);
          changes.push({ date: d, time: timeOf(r), session: OFF.includes(v.toLowerCase()) ? "Off" : v, note: r.get("Note") });
        });
      }

      const nh = findHead(["Type", "From", "Status"]);
      if (nh >= 0) {
        const { rows, examples } = rowsAt(all, nh, sectionTitle); skipped += examples;
        rows.forEach((r) => {
          if (r.get("Status").toLowerCase() !== "live") return;
          const type = r.get("Type").toLowerCase();
          if (!["note", "event"].includes(type)) return err(T, r, `Type "${r.get("Type")}" should be Note or Event`);
          const from = r.get("From"), to = r.get("To") || from;
          if (!isDay(from)) return err(T, r, `From "${from}" is not a date`);
          if (!isDay(to) || to < from) return err(T, r, `To "${to}" should be a date on or after From`);
          const message = r.get("Message or event") || r.get("Message");
          if (!message) return err(T, r, "Message or event is blank");
          const start = r.get("Time");
          if (start && !isTime(start)) return err(T, r, `Time "${start}" should be like 19:30`);
          notes.push({ type, from, to, message, start: start ? pad(start) : "", where: r.get("Where") });
        });
      }
    }
  }
  if (skipped) warnings.push(`${skipped} example row(s) were skipped`);
  ["Match prep", "Mobility"].forEach((n) => { if (sessions.size && !sessions.has(slug(n))) warnings.push(`There's no session called ${n}: the diary uses it the day ${n === "Match prep" ? "before" : "after"} a match`); });
  const unused = [...sessions.values()].filter((s) => !used.has(slug(s.name)) && !["matchprep", "mobility"].includes(slug(s.name))).map((s) => s.name);
  if (unused.length) warnings.push(`Not used on any day yet: ${unused.join(", ")}`);
  if (errors.length || !team) return { errors: errors.slice(0, 50), warnings };

  // ---- the plan the diary draws ----
  // A session's doses can change each week, so each week of a session gets its
  // own entry (weeks with the same doses share one).
  const end = addDay(team.start, team.weeks * 7 - 1);
  const planSessions: Record<string, Session> = {};
  const keyOf: Record<string, string> = {};
  const sessionKey = (name: string, wk: number) => {
    const s = sessions.get(slug(name))!;
    const i = Math.min(wk, Math.max(wkCols.length, 1)) - 1;
    const sig = s.name + "|" + s.items.map((x) => x.doses[i] ?? "").join("|");
    if (keyOf[sig]) return keyOf[sig];
    const key = `${s.name} · wk${wk}`;
    const blocks: Block[] = [];
    if (s.note) blocks.push({ title: "Before you start", note: s.note, items: [] });
    let sec: Block | null = null;
    s.items.forEach((x) => {
      if (!sec || (x.section && x.section !== sec.title)) {
        sec = { title: x.section || "Session", items: [] };
        if (x.section_mins) sec.mins = +x.section_mins;
        if (x.section_note) sec.note = x.section_note;
        blocks.push(sec);
      }
      const e = ex.get(slug(x.exercise))!;
      sec.items.push({ n: e.name, d: [x.doses[i], x.rest && `rest ${x.rest}`, e.cue].filter(Boolean).join(" · "), ...(e.video ? { v: e.video } : {}) });
    });
    planSessions[key] = { kind: s.kind, name: s.name, sub: s.sub, group: s.group, mins: s.minutes, blocks };
    return (keyOf[sig] = key);
  };
  const byWeek: Record<string, string[]> = {};
  sessions.forEach((s) => { byWeek[s.name.toLowerCase()] = Array.from({ length: team!.weeks }, (_, w) => sessionKey(s.name, w + 1)); });
  const days: Record<string, Slot[]> = {};
  for (let d = team.start; d <= end; d = addDay(d, 1)) {
    const wk = Math.floor((Date.parse(d) - Date.parse(team.start)) / 864e5 / 7) + 1;
    const swaps = changes.filter((c) => c.date === d);
    const src = swaps.length ? swaps : pattern.filter((p) => p.day === dowOf(d) + 1);
    const flag = swaps.length ? { change: true as const } : {};
    const slots = src.filter((p) => p.session && p.session !== "Off")
      .map((p) => ({ t: p.time, code: sessionKey(p.session, wk), ...(p.note ? { note: p.note } : {}), ...flag } as Slot));
    days[d] = slots.length ? slots : [{ t: "Any time", kind: "rest", title: "Off", detail: src.map((p) => p.note).filter(Boolean).join(" · "), ...flag }];
  }
  const teamNotes: Plan["notes"] = {}, extras: Plan["extras"] = {};
  notes.forEach((n) => {
    for (let d = n.from; d <= n.to; d = addDay(d, 1)) {
      if (n.type === "note") (teamNotes[d] ??= []).push(n.message);
      else (extras[d] ??= []).push({ kind: "event", t: n.start || "Any time", title: n.message, where: n.where });
    }
  });

  const summary = `${ex.size} exercise(s), ${sessions.size} session(s), ${phases.length} phase(s); ${team.prog}, ${team.weeks} weeks from ${team.start}; ${changes.length} change(s), ${notes.length} note(s) and event(s)`;
  return {
    errors, warnings, code: team.code, summary,
    plan: { programme: team.prog, plan_by: team.by, start: team.start, end, weeks: team.weeks, phases, sessions: planSessions, byWeek, days, notes: teamNotes, extras },
  };
}
