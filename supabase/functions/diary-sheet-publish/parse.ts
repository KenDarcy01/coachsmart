// Turns the club diary sheet into each team's plan. No imports, so it can be
// tested outside Deno: node --experimental-strip-types test.ts
//
// The sheet (one per club, edited by the Director of Sport and S&C director):
//   Teams      Team | Team code | Programme | Start (Monday) | Weeks | Ends (auto) | Status | Plan by
//              … | Testing (Live/Off/blank) | Players see (Own results/Rank/Leaderboard)
//   Exercises  Exercise | Type | Video | Coaching cue                      (the club library)
//              Type "Test" makes a fitness test, which also uses: Unit | Better is | Decimals | Target |
//              IC men avg | IC men SD | IC women avg | IC women SD | IC source  (Coaching cue = how to test)
//              (the tab may be called "Library" instead)
//   Sessions   Session | Kind | Minutes | Session note | Section | Section note | Exercise | Rest | Wk 1 … Wk 8
//              Kind "Test" = a test session: its rows list tests, no doses needed
//   <team tab> named as in Teams' Team column, four sections:
//     1 Weekly pattern   Day | Time | Session | Note
//     2 Changes          Date | Time | Session | Note          (one date; replaces that day's pattern)
//     3 Notes and events Type | From | To | Message or event | Time | Where | Status
//     4 Test days        Date | Test session | Name           (used only when the team's Testing is Live)
// Tests go to the testing tables (testing_publish), never into a team's plan, so a
// team that isn't testing never sees them. Test sessions are kept in the club
// library (Kind "test", the tests as items) so the dashboard wizard can read them back.
// On the styled tabs the headings are on row 4 with a grey hint row under them.
// Rows with a cell starting "Example:" are skipped.
type Cells = unknown[][];
type Row = { n: number; get: (col: string) => string };
export const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const isTime = (s: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(s);
const addDay = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const dowOf = (d: string) => (new Date(Date.parse(d + "T00:00:00Z")).getUTCDay() + 6) % 7; // 0 = Mon
const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const KINDS = ["gym", "speed", "run"];
const OFF = ["off", "rest"];
export const UNITS = ["kg", "cm", "s", "reps", "points", "m:ss"];
const BETTER: Record<string, string> = { higher: "higher", lower: "lower", "not scored": "none", none: "none" };
const SEE: Record<string, string> = { "": "own", "own results": "own", own: "own", rank: "rank", "rank only": "rank", leaderboard: "leaderboard" };
const num = (s: string) => (s === "" ? null : /^-?\d+(\.\d+)?$/.test(s.replace(",", ".")) ? +s.replace(",", ".") : NaN);

export function sameSecret(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

const cellText = (c: unknown) => String(c ?? "").replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n+/g, "\n").trim();
const grid = (cells: unknown): string[][] => (Array.isArray(cells) ? cells : []).map((r) => (Array.isArray(r) ? r : []).map(cellText));
const isExample = (vals: string[]) => vals.some((v) => /^example:/i.test(v));

// Rows under the heading row at index h (skipping the hint row under it),
// until `stop` says a row ends the section. Row numbers match the sheet.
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
// The first of the top rows holding every one of `cols`.
const headingRow = (all: string[][], cols: string[], from = 0, upTo = 10) => {
  for (let i = from; i < Math.min(all.length, from + upTo); i++) if (cols.every((c) => all[i].some((v) => slug(v) === slug(c)))) return i;
  return -1;
};

export type Library = {
  exercises: { name: string; type: string; video: string; cue: string }[];
  sessions: { name: string; kind: string; minutes: number | null; note: string; items: { section: string; section_note: string; exercise: string; rest: string; doses: string[] }[] }[];
};
export type TeamOut = {
  tab: string;                 // the Team column / tab name
  coachsmart: string;          // CoachSmart team code (teams.team_unique_code), matched by the edge function
  status: string;              // live | draft
  programme: { name: string; start: string; weeks: number; plan_by: string; pattern: unknown[]; changes: unknown[] };
  notes: { type: string; from: string; to: string; message: string; start: string; where: string }[];
  plan: Plan;
};
export type Plan = {
  programme: string; plan_by: string; bodyweight?: boolean; form: string; weights: string;
  blocks: { n: number; name: string; from: string; to: string; aim: string; bodyweight?: boolean }[];
  sessions: Record<string, unknown>; days: Record<string, unknown[]>; notes: Record<string, string[]>; extras: Record<string, unknown[]>;
};
export type Test = {
  name: string; unit: string; better: string; decimals: number; how: string; target: string;
  ic_men_avg: number | null; ic_men_sd: number | null; ic_women_avg: number | null; ic_women_sd: number | null; ic_source: string;
};
export type Testing = {
  set: boolean;                // Testing column filled in (Live or Off)
  live: boolean; players_see: string;
  tests: { name: string; scored: boolean }[];             // every test in the team's test sessions, in order
  days: { day: string; name: string; session: string; tests: string[] }[];  // tests = that day's test session
};
export type Built = { errors: string[]; warnings: string[]; library?: Library; tests?: Test[]; teams?: (TeamOut & { testing: Testing })[] };

// only: publish just this team (by its Team / tab name); others must still be valid.
// libraryOnly: check just the Exercises and Sessions tabs (the library wizard).
export function build(tabs: Record<string, unknown>, only = "", libraryOnly = false): Built {
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (tab: string, r: Row | null, msg: string) => errors.push(`${tab}${r ? ` row ${r.n}` : ""}: ${msg}`);
  const tab = (name: string) => {
    const key = Object.keys(tabs).find((k) => slug(k) === slug(name));
    return key ? grid(tabs[key]) : null;
  };
  let skipped = 0;

  // ---- Exercises ----
  const ex = new Map<string, Library["exercises"][number]>();
  const tests = new Map<string, Test>();
  const exTab = tab("Exercises") || tab("Library");
  if (!exTab) errors.push("The Exercises tab is missing");
  else {
    const h = headingRow(exTab, ["Exercise"]);
    if (h < 0) errors.push("Exercises: no Exercise heading in the top rows");
    else {
      const { rows, examples } = rowsAt(exTab, h); skipped += examples;
      rows.forEach((r) => {
        const name = r.get("Exercise");
        if (!name) return;
        if (ex.has(slug(name)) || tests.has(slug(name))) return err("Exercises", r, `${name} is in the library twice`);
        if (r.get("Type").toLowerCase() === "test") {
          const bad = (m: string) => err("Exercises", r, `${name}: ${m}`);
          const unit = r.get("Unit").toLowerCase();
          const better = BETTER[r.get("Better is").toLowerCase()];
          const dec = num(r.get("Decimals"));
          const ic = ["IC men avg", "IC men SD", "IC women avg", "IC women SD"].map((c) => num(r.get(c)));
          if (!UNITS.includes(unit)) return bad(`Unit should be one of ${UNITS.join(", ")}`);
          if (!better) return bad("Better is should be Higher, Lower or Not scored");
          if (dec !== null && (isNaN(dec) || dec < 0 || dec > 3)) return bad("Decimals should be 0 to 3");
          if (ic.some((x) => x !== null && isNaN(x))) return bad("the IC columns should be numbers (seconds for m:ss)");
          if ((ic[1] !== null && ic[1] <= 0) || (ic[3] !== null && ic[3] <= 0)) return bad("an IC SD should be above 0");
          tests.set(slug(name), {
            name, unit, better, decimals: dec === null ? 1 : dec, how: r.get("Coaching cue") || r.get("Cue"), target: r.get("Target"),
            ic_men_avg: ic[0], ic_men_sd: ic[1], ic_women_avg: ic[2], ic_women_sd: ic[3], ic_source: r.get("IC source"),
          });
          return;
        }
        const video = r.get("Video");
        if (video && !/^https?:\/\//i.test(video)) err("Exercises", r, `Video "${video}" should be a link starting https://`);
        ex.set(slug(name), { name, type: r.get("Type"), video, cue: r.get("Coaching cue") || r.get("Cue") });
      });
    }
  }

  // ---- Sessions: one row per exercise; a blank Session carries on the one above ----
  const sessions = new Map<string, Library["sessions"][number] & { n: number }>();
  const testSessions = new Map<string, { name: string; minutes: number | null; note: string; tests: string[] }>();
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
      let cur: (Library["sessions"][number] & { n: number }) | null = null;
      let curTest: { name: string; minutes: number | null; note: string; tests: string[] } | null = null;
      let section = "", sectionNote = "";
      rows.forEach((r) => {
        const name = r.get("Session");
        if (name) {
          cur = null; curTest = null;
          if (sessions.has(slug(name)) || testSessions.has(slug(name))) return err("Sessions", r, `${name} is used twice; give each session its own name, or leave Session blank on its later rows`);
          const kind = r.get("Kind").toLowerCase();
          if (kind === "test") {
            const m = r.get("Minutes");
            curTest = { name, minutes: /^\d+$/.test(m) ? +m : null, note: r.get("Session note"), tests: [] };
            testSessions.set(slug(name), curTest);
          }
        }
        if (curTest) {
          const e = r.get("Exercise");
          if (!e) return;
          const t = tests.get(slug(e));
          if (!t) return err("Sessions", r, ex.has(slug(e)) ? `${e} is an exercise, not a test (a Test session lists tests: Type "Test" on the Exercises tab)` : `${e} isn't on the Exercises tab`);
          if (curTest.tests.includes(t.name)) return err("Sessions", r, `${e} is in ${curTest.name} twice`);
          curTest.tests.push(t.name);
          return;
        }
        if (name) {
          const kind = r.get("Kind").toLowerCase();
          if (!KINDS.includes(kind)) err("Sessions", r, `Kind "${r.get("Kind")}" should be Gym, Speed, Run or Test`);
          const mins = r.get("Minutes");
          if (mins && !/^\d+$/.test(mins)) err("Sessions", r, `Minutes "${mins}" should be a number`);
          cur = { n: r.n, name, kind, minutes: mins ? +mins : null, note: r.get("Session note"), items: [] };
          sessions.set(slug(name), cur);
          section = ""; sectionNote = "";
        }
        if (!cur) return err("Sessions", r, "no Session on this row or a row above it");
        if (r.get("Section")) { section = r.get("Section"); sectionNote = r.get("Section note"); }
        else if (r.get("Section note")) sectionNote = r.get("Section note");
        const e = r.get("Exercise");
        const doses: string[] = [];
        let last = "";
        wkCols.forEach((c) => { last = r.get(c) || last; doses.push(last); });
        if (!e) { if (doses.some(Boolean)) err("Sessions", r, "a dose is filled in but Exercise is blank"); return; }
        if (tests.has(slug(e))) return err("Sessions", r, `${e} is a test: put it in a session with Kind "Test"`);
        if (!ex.has(slug(e))) return err("Sessions", r, `${e} isn't on the Exercises tab`);
        if (!doses[0]) err("Sessions", r, `${e} has no dose in ${wkCols[0]}`);
        cur.items.push({ section, section_note: sectionNote, exercise: ex.get(slug(e))!.name, rest: r.get("Rest"), doses });
      });
    }
  }

  const finish = (teams: (TeamOut & { testing: Testing })[]): Built => {
    if (skipped) warnings.push(`${skipped} example row(s) were skipped`);
    if (errors.length) return { errors: errors.slice(0, 50), warnings };
    const library: Library = {
      exercises: [...ex.values()],
      sessions: [
        ...[...sessions.values()].map(({ n: _n, ...s }) => s),
        ...[...testSessions.values()].map((t) => ({ name: t.name, kind: "test", minutes: t.minutes, note: t.note,
          items: t.tests.map((e) => ({ section: "", section_note: "", exercise: e, rest: "", doses: [] as string[] })) })),
      ],
    };
    return { errors, warnings, library, tests: [...tests.values()], teams };
  };
  if (libraryOnly) return finish([]);

  // ---- Teams ----
  const tTab = tab("Teams");
  const teamRows: { r: Row; name: string; cs: string; prog: string; start: string; weeks: number; status: string; by: string; testing: string; see: string }[] = [];
  if (!tTab) errors.push("The Teams tab is missing");
  else {
    const h = headingRow(tTab, ["Team", "Start (Monday)"]) >= 0 ? headingRow(tTab, ["Team", "Start (Monday)"]) : headingRow(tTab, ["Team", "Start"]);
    if (h < 0) errors.push("Teams: no Team and Start headings in the top rows");
    else {
      const { rows } = rowsAt(tTab, h);
      rows.forEach((r) => {
        const name = r.get("Team");
        if (!name) return;
        const start = r.get("Start (Monday)") || r.get("Start");
        const weeks = r.get("Weeks");
        const status = r.get("Status").toLowerCase() || "draft";
        const bad = (m: string) => err("Teams", r, `${name}: ${m}`);
        if (teamRows.some((t) => slug(t.name) === slug(name))) return bad("is on the Teams tab twice");
        const code = (r.get("Team code") || r.get("CoachSmart team code")).toUpperCase();
        if (!code) return bad("Team code is blank (the team's unique code in CoachSmart, e.g. TMAAN74)");
        if (!/^[A-Z0-9]{4,12}$/.test(code)) return bad(`Team code "${code}" should be the team's unique code from CoachSmart, e.g. TMAAN74`);
        if (teamRows.some((t) => t.cs === code)) return bad(`team code ${code} is on the Teams tab twice`);
        if (!r.get("Programme")) return bad("Programme is blank");
        if (!isDay(start)) return bad(`Start "${start}" is not a date`);
        if (dowOf(start) !== 0) return bad(`Start ${start} is not a Monday`);
        if (!/^\d+$/.test(weeks) || +weeks < 1 || +weeks > 52) return bad(`Weeks "${weeks}" should be a number from 1 to 52`);
        if (!["live", "draft"].includes(status)) return bad(`Status "${r.get("Status")}" should be Draft or Live`);
        const testing = r.get("Testing").toLowerCase();
        if (testing && !["live", "off"].includes(testing)) return bad(`Testing "${r.get("Testing")}" should be Live, Off or blank`);
        const see = SEE[r.get("Players see").toLowerCase()];
        if (!see) return bad(`Players see "${r.get("Players see")}" should be Own results, Rank or Leaderboard`);
        teamRows.push({ r, name, cs: code, prog: r.get("Programme"), start, weeks: +weeks, status, by: r.get("Plan by"), testing, see });
      });
      if (!teamRows.length) errors.push("Teams: add a row for at least one team");
    }
  }
  if (only && !teamRows.some((t) => slug(t.name) === slug(only))) errors.push(`${only} isn't on the Teams tab. Add it there first.`);

  // ---- each team's tab ----
  const teams: (TeamOut & { testing: Testing })[] = [];
  teamRows.forEach((t) => {
    if (only && slug(t.name) !== slug(only)) return;
    if (only && t.status !== "live") return errors.push(`${t.name} is Draft on the Teams tab. Set Status to Live to publish it.`);
    if (!only && t.status !== "live") return;
    const all = tab(t.name);
    if (!all) return errors.push(`${t.name}: there's no tab called "${t.name}" (it must match the Team column)`);
    const T = t.name;
    const end = addDay(t.start, t.weeks * 7 - 1);
    const sectionTitle = (vals: string[]) => /^\d\s*·/.test(vals[0] ?? "");
    const findHead = (cols: string[]) => headingRow(all, cols, 0, all.length);

    type Slot = { t: string; code?: string; kind?: string; title?: string; detail?: string; note?: string };
    const used = new Set<string>();
    const sessionOf = (tab: string, r: Row, v: string) => {
      const s = sessions.get(slug(v));
      if (!s) { err(tab, r, testSessions.has(slug(v)) ? `${v} is a test session: put it under 4 · Test days` : `session ${v} isn't on the Sessions tab`); return null; }
      used.add(slug(v));
      return s;
    };
    const timeOf = (tab: string, r: Row) => {
      const x = r.get("Time");
      if (x && !isTime(x)) err(tab, r, `Time "${x}" should be like 19:30, or blank`);
      return x || "Any time";
    };

    // 1 · Weekly pattern
    const pattern: { day: number; time: string; session: string; note: string }[] = [];
    const ph = findHead(["Day", "Session"]);
    if (ph < 0) errors.push(`${T}: the Weekly pattern headings (Day, Time, Session, Note) are missing`);
    else {
      const { rows, examples } = rowsAt(all, ph, sectionTitle); skipped += examples;
      rows.forEach((r) => {
        const day = DAYS.findIndex((d) => d.startsWith(r.get("Day").toLowerCase().slice(0, 3)) && r.get("Day").length >= 3);
        if (day < 0) return err(T, r, `Day "${r.get("Day")}" should be Monday to Sunday`);
        const v = r.get("Session");
        if (v && !OFF.includes(v.toLowerCase()) && !sessionOf(T, r, v)) return;
        pattern.push({ day: day + 1, time: timeOf(T, r), session: OFF.includes(v.toLowerCase()) ? "" : v, note: r.get("Note") });
      });
    }

    // 2 · Changes
    const changes: { date: string; time: string; session: string; note: string }[] = [];
    const chh = findHead(["Date", "Session"]);
    if (chh >= 0) {
      const { rows, examples } = rowsAt(all, chh, sectionTitle); skipped += examples;
      rows.forEach((r) => {
        const d = r.get("Date"), v = r.get("Session");
        if (!isDay(d)) return err(T, r, `Date "${d}" is not a date`);
        if (!v) return err(T, r, "Session is blank (pick a session, or Off)");
        if (!OFF.includes(v.toLowerCase()) && !sessionOf(T, r, v)) return;
        if (d < t.start || d > end) warnings.push(`${T} row ${r.n}: ${d} is outside the programme (${t.start} to ${end}), so players won't see it`);
        changes.push({ date: d, time: timeOf(T, r), session: OFF.includes(v.toLowerCase()) ? "Off" : v, note: r.get("Note") });
      });
    }

    // 3 · Notes and events (Live rows only)
    const notes: TeamOut["notes"] = [];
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
        notes.push({ type, from, to, message, start, where: r.get("Where") });
      });
    }

    // 4 · Test days (only matter when Testing is Live)
    const testing: Testing = { set: !!t.testing, live: t.testing === "live", players_see: t.see, tests: [], days: [] };
    const tdh = findHead(["Date", "Test session"]);
    if (tdh >= 0) {
      const { rows, examples } = rowsAt(all, tdh, sectionTitle); skipped += examples;
      rows.forEach((r) => {
        const d = r.get("Date"), v = r.get("Test session");
        if (!isDay(d)) return err(T, r, `Test day "${d}" is not a date`);
        const s = testSessions.get(slug(v));
        if (!s) return err(T, r, v ? `${v} isn't a session with Kind "Test" on the Sessions tab` : "Test session is blank");
        if (!s.tests.length) return err(T, r, `${s.name} has no tests listed on the Sessions tab`);
        if (testing.days.some((x) => x.day === d)) return err(T, r, `${d} is a test day twice`);
        testing.days.push({ day: d, name: r.get("Name") || s.name, session: s.name, tests: s.tests });
        s.tests.forEach((n) => {
          if (!testing.tests.some((x) => x.name === n)) testing.tests.push({ name: n, scored: tests.get(slug(n))!.better !== "none" });
        });
      });
    }
    testing.days.sort((a, b) => a.day.localeCompare(b.day));
    if (testing.live && !testing.days.length) warnings.push(`${T}: Testing is Live but there are no test days under 4 · Test days`);
    if (!testing.live && testing.days.length && !t.testing) warnings.push(`${T}: test days are listed, but Testing is blank on the Teams tab, so they aren't used`);

    // ---- the plan the diary draws ----
    // A session can change dose each week, so each week of a session gets its
    // own entry (weeks with the same doses share one).
    const planSessions: Record<string, unknown> = {};
    const keyOf: Record<string, string> = {};
    const sessionKey = (name: string, wk: number) => {
      const s = sessions.get(slug(name))!;
      const i = Math.min(wk, Math.max(wkCols.length, 1)) - 1;
      const sig = s.name + "|" + s.items.map((x) => x.doses[i] ?? "").join("|");
      if (keyOf[sig]) return keyOf[sig];
      const key = `${s.name} · wk${wk}`;
      const blocks: { title: string; note?: string; items: { n: string; d: string; v: string | null }[] }[] = [];
      if (s.note) blocks.push({ title: "Before you start", note: s.note, items: [] });
      let sec: (typeof blocks)[number] | null = null;
      s.items.forEach((x) => {
        if (!sec || (x.section && x.section !== sec.title)) {
          sec = { title: x.section || "Session", items: [] };
          if (x.section_note) sec.note = x.section_note;
          blocks.push(sec);
        }
        const e = ex.get(slug(x.exercise))!;
        sec.items.push({ n: e.name, d: [x.doses[i], x.rest && `rest ${x.rest}`, e.cue].filter(Boolean).join(" · "), v: e.video || null });
      });
      planSessions[key] = { kind: s.kind, name: s.name, sub: "", mins: s.minutes ?? 0, track: null, blocks };
      return (keyOf[sig] = key);
    };
    const days: Record<string, Slot[]> = {};
    for (let d = t.start; d <= end; d = addDay(d, 1)) {
      const wk = Math.floor((Date.parse(d) - Date.parse(t.start)) / 864e5 / 7) + 1;
      const swaps = changes.filter((c) => c.date === d);
      const src = swaps.length ? swaps : pattern.filter((p) => p.day === dowOf(d) + 1);
      const slots = src.filter((p) => p.session && p.session !== "Off")
        .map((p) => ({ t: p.time, code: sessionKey(p.session, wk), ...(p.note ? { note: p.note } : {}) } as Slot));
      days[d] = slots.length ? slots : [{ t: "Any time", kind: "rest", title: "Off", detail: src.map((p) => p.note).filter(Boolean).join(" · ") }];
    }
    const teamNotes: Record<string, string[]> = {}, extras: Record<string, unknown[]> = {};
    notes.forEach((n, i) => {
      if (n.type === "note") for (let d = n.from; d <= n.to; d = addDay(d, 1)) (teamNotes[d] ??= []).push(n.message);
      else for (let d = n.from; d <= n.to; d = addDay(d, 1)) {
        (extras[d] ??= []).push({ kind: "event", id: `ev${i + 1}`, t: n.start || "Any time", type: "", title: n.message, where: n.where, detail: "" });
      }
    });

    teams.push({
      tab: t.name, coachsmart: t.cs, status: t.status, testing,
      programme: { name: t.prog, start: t.start, weeks: t.weeks, plan_by: t.by, pattern, changes },
      notes,
      plan: {
        programme: t.prog, plan_by: t.by, form: "", weights: "",
        blocks: [{ n: 1, name: t.prog, from: t.start, to: end, aim: "" }],
        sessions: planSessions, days, notes: teamNotes, extras,
      },
    });
  });
  if (!only && !teamRows.some((t) => t.status === "live")) errors.push("No team is Live on the Teams tab, so there is nothing to publish");
  return finish(teams);
}

// Keep what the team already had before the new programme starts, so players
// can still scroll back through earlier blocks and their ticks. Anything from
// the new start date on comes from the new plan only.
export function keepEarlier(prev: Plan | null | undefined, next: Plan): Plan {
  if (!prev || !Array.isArray(prev.blocks) || !prev.blocks.length) return next;
  const start = next.blocks[0].from;
  const before = (d: string) => d < start;
  const blocks = prev.blocks.filter((b) => before(b.from))
    .map((b) => ({ ...b, to: b.to < start ? b.to : addDay(start, -1), ...(prev.bodyweight ? { bodyweight: true } : {}) }));
  if (!blocks.length) return next;
  const pick = <T>(o: Record<string, T> | undefined) => Object.fromEntries(Object.entries(o ?? {}).filter(([d]) => before(d)));
  const days = pick(prev.days as Record<string, { code?: string }[]>);
  const sessions: Record<string, unknown> = { ...next.sessions };
  const rename: Record<string, string> = {};
  Object.values(days).flat().forEach((s) => {
    if (!s || !s.code || rename[s.code] || !(prev.sessions ?? {})[s.code]) return;
    let k = s.code;
    while (k in sessions) k = "earlier · " + k;
    rename[s.code] = k;
    sessions[k] = (prev.sessions as Record<string, unknown>)[s.code];
  });
  const keptDays = Object.fromEntries(Object.entries(days).map(([d, slots]) =>
    [d, (slots as { code?: string }[]).map((s) => (s.code && rename[s.code] ? { ...s, code: rename[s.code] } : s))]));
  return {
    ...next,
    form: next.form || prev.form || "",
    blocks: [...blocks, ...next.blocks].map((b, i) => ({ ...b, n: i + 1 })),
    sessions,
    days: { ...keptDays, ...next.days },
    notes: { ...pick(prev.notes), ...next.notes },
    extras: { ...pick(prev.extras), ...next.extras },
  };
}
