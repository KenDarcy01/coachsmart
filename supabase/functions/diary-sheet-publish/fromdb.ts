// The dashboard wizard has no sheet, so it makes one: the club library from the
// database plus one team's answers, laid out exactly as the club sheet's tabs.
// build() in parse.ts then checks and turns it into a plan, the same as a sheet publish.
// No imports, so it can be tested outside Deno: node --experimental-strip-types test.ts

export type Setup = {
  programme: string; start: string; weeks: number; plan_by?: string; status: "live" | "draft";
  testing?: "live" | "off" | ""; players_see?: "own" | "rank" | "leaderboard";
  pattern: { day: number; time?: string; session?: string; note?: string }[];
  changes: { date: string; time?: string; session: string; note?: string }[];
  notes: { type: "note" | "event"; from: string; to?: string; message: string; time?: string; where?: string; status: "live" | "draft" }[];
  test_days: { date: string; session: string; name?: string }[];
};
export type DbLibrary = {
  exercises: { name: string; type: string | null; video: string | null; cue: string | null }[];
  sessions: { id: number; name: string; kind: string; minutes: number | null; note: string | null }[];
  items: { session_id: number; pos: number; section: string | null; section_note: string | null; exercise: string; rest: string | null; doses: string[] }[];
  tests: { name: string; unit: string; better: string; decimals: number; how: string | null; target: string | null;
    ic_men_avg: number | null; ic_men_sd: number | null; ic_women_avg: number | null; ic_women_sd: number | null; ic_source: string | null }[];
};

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const BETTER: Record<string, string> = { higher: "Higher", lower: "Lower", none: "Not scored" };
const SEE: Record<string, string> = { own: "Own results", rank: "Rank", leaderboard: "Leaderboard" };

export function libraryTabs(lib: DbLibrary) {
  const exercises: string[][] = [
    ["Exercises"], [""], [""],
    ["Exercise", "Type", "Video", "Coaching cue", "Unit", "Better is", "Decimals", "Target", "IC men avg", "IC men SD", "IC women avg", "IC women SD", "IC source"],
    [""],
    ...lib.exercises.map((e) => [e.name, s(e.type), s(e.video), s(e.cue)]),
    ...lib.tests.map((t) => [t.name, "Test", "", s(t.how), t.unit, BETTER[t.better] || "Higher", s(t.decimals), s(t.target),
      s(t.ic_men_avg), s(t.ic_men_sd), s(t.ic_women_avg), s(t.ic_women_sd), s(t.ic_source)]),
  ];
  const weeks = Math.max(1, ...lib.items.map((i) => (i.doses || []).length));
  const wk = Array.from({ length: weeks }, (_, i) => `Wk ${i + 1}`);
  const sessions: string[][] = [["Sessions"], [""], [""], ["Session", "Kind", "Minutes", "Session note", "Section", "Section note", "Exercise", "Rest", ...wk], [""]];
  for (const se of lib.sessions) {
    const items = lib.items.filter((i) => i.session_id === se.id).sort((a, b) => a.pos - b.pos);
    const kind = se.kind.charAt(0).toUpperCase() + se.kind.slice(1);
    if (!items.length) sessions.push([se.name, kind, s(se.minutes), s(se.note)]);
    items.forEach((i, n) => {
      sessions.push([n ? "" : se.name, n ? "" : kind, n ? "" : s(se.minutes), n ? "" : s(se.note),
        s(i.section), s(i.section_note), i.exercise, s(i.rest), ...wk.map((_, w) => s((i.doses || [])[w]))]);
    });
  }
  return { Exercises: exercises, Sessions: sessions };
}

export function teamTabs(tab: string, code: string, x: Setup, forceLive = false) {
  const teams: string[][] = [
    ["Teams"], [""], [""],
    ["Team", "Team code", "Programme", "Start (Monday)", "Weeks", "Ends", "Status", "Plan by", "Testing", "Players see"],
    [""],
    [tab, code, x.programme, x.start, s(x.weeks), "", forceLive || x.status === "live" ? "Live" : "Draft", s(x.plan_by),
      x.testing === "live" ? "Live" : x.testing === "off" ? "Off" : "", SEE[x.players_see || "own"]],
  ];
  const t: string[][] = [[tab], [""], [""],
    ["1 · Weekly pattern"], [""], ["Day", "Time", "Session", "Note"], [""],
    ...DAYS.map((d, i) => { const p = x.pattern.find((q) => +q.day === i + 1) || { day: i + 1 }; return [d, s(p.time), s(p.session), s(p.note)]; }),
    ["2 · Changes to the pattern"], [""], ["Date", "Time", "Session", "Note"], [""],
    ...x.changes.map((c) => [c.date, s(c.time), c.session, s(c.note)]),
    ["3 · Notes and events"], [""], ["Type", "From", "To", "Message or event", "Time", "Where", "Status"], [""],
    ...x.notes.map((n) => [n.type === "event" ? "Event" : "Note", n.from, s(n.to), n.message, n.type === "event" ? s(n.time) : "", n.type === "event" ? s(n.where) : "", n.status === "live" ? "Live" : "Draft"]),
    ["4 · Test days"], [""], ["Date", "Test session", "Name"], [""],
    ...(x.testing === "live" ? x.test_days : []).map((d) => [d.date, d.session, s(d.name)]),
  ];
  return { Teams: teams, [tab]: t };
}

// The library wizard's shape (clontarf-gaa/diary/wizard/library.js) to and from the database rows.
export type Lib = {
  weeks?: number;
  exercises: DbLibrary["exercises"];
  tests: DbLibrary["tests"];
  sessions: { name: string; kind: string; minutes: number | string | null; note: string | null; items: { section: string | null; section_note: string | null; exercise: string; rest: string | null; doses: string[] }[] }[];
};
export function dbToLib(db: DbLibrary): Lib {
  const sessions = db.sessions.map((se) => ({
    name: se.name, kind: se.kind, minutes: se.minutes, note: se.note,
    items: db.items.filter((i) => i.session_id === se.id).sort((a, b) => a.pos - b.pos)
      .map((i) => ({ section: i.section, section_note: i.section_note, exercise: i.exercise, rest: i.rest, doses: i.doses || [] })),
  }));
  const weeks = Math.max(1, ...sessions.flatMap((s) => s.items.map((i) => i.doses.length)));
  return { weeks, exercises: db.exercises, tests: db.tests, sessions };
}
export function libToDb(lib: Lib): DbLibrary {
  const str = (v: unknown, n = 500) => (v === null || v === undefined ? "" : String(v)).replace(/\s+/g, " ").trim().slice(0, n);
  const nn = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
  const sessions: DbLibrary["sessions"] = [], items: DbLibrary["items"] = [];
  (lib.sessions || []).slice(0, 500).forEach((s, n) => {
    sessions.push({ id: n + 1, name: str(s.name, 120), kind: str(s.kind, 10).toLowerCase(), minutes: nn(s.minutes), note: str(s.note) || null });
    (s.items || []).slice(0, 100).forEach((i, p) => items.push({
      session_id: n + 1, pos: p + 1, section: str(i.section, 120) || null, section_note: str(i.section_note) || null,
      exercise: str(i.exercise, 120), rest: str(i.rest, 60) || null, doses: (i.doses || []).slice(0, 52).map((d) => str(d, 120)),
    }));
  });
  return {
    exercises: (lib.exercises || []).slice(0, 2000).map((e) => ({ name: str(e.name, 120), type: str(e.type, 60) || null, video: str(e.video, 500) || null, cue: str(e.cue) || null })),
    tests: (lib.tests || []).slice(0, 200).map((t) => ({
      name: str(t.name, 120), unit: str(t.unit, 10), better: str(t.better, 10), decimals: Math.max(0, Math.min(3, Math.floor(Number(t.decimals) || 0))),
      how: str(t.how) || null, target: str(t.target, 120) || null, ic_men_avg: nn(t.ic_men_avg), ic_men_sd: nn(t.ic_men_sd),
      ic_women_avg: nn(t.ic_women_avg), ic_women_sd: nn(t.ic_women_sd), ic_source: str(t.ic_source) || null,
    })),
    sessions, items,
  };
}
