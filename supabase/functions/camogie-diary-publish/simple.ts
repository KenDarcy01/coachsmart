// The simple camogie diary sheet (Ken, 2026-12-10: "just a list of events that will
// update the diary"). Since 10 Dec the sheet is the diary's only source: the diary is an
// open page with no sign-in and no ticks, and CoachSmart is no longer read. A CoachSmart
// ID column, if anyone adds one back, is still understood but nothing uses it.
// One tab, Events, one row per event:
//
//   Date | Time | Type | Title | Where | Details | Link | CoachSmart ID | Coach notes
//
// - A row with no CoachSmart ID is a diary event of its own. Type Training, Gym, Runs
//   or Game gets a tick box; Meeting, Social and Other are things to know (no tick).
// - A row with a CoachSmart ID adds its Where, Details and Link to that CoachSmart
//   event in the diary. The event still shows once, with its date, time and venue
//   live from CoachSmart.
// - Coach notes is never sent to players.
// No imports, so it can be tested with node --experimental-strip-types.
type Row = { n: number; get: (col: string) => string };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const isTime = (s: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(s);

// Type in the sheet -> kind in the diary. Kinds with a tick box carry a session (s).
const TYPES: Record<string, string> = {
  training: "pitch", pitch: "pitch", gym: "gym", "s&c": "gym", runs: "run", run: "run",
  game: "match", match: "match", meeting: "event", social: "event", other: "event", notice: "event",
};
export const SIMPLE_TYPES = ["Training", "Gym", "Runs", "Game", "Meeting", "Social", "Other"];

function rowsOf(cells: unknown, key: string): Row[] {
  if (!Array.isArray(cells) || !cells.length) return [];
  const cell = (c: unknown) => String(c ?? "").replace(/\s+/g, " ").trim();
  const all = cells.map((r) => (Array.isArray(r) ? r : []).map(cell));
  let h = all.slice(0, 10).findIndex((r) => r.some((c) => slug(c) === slug(key)));
  if (h < 0) h = 0;
  const head = all[h].map(slug);
  const first = h > 0 ? h + 2 : h + 1; // styled sheet: a grey hint row under the headings
  const out: Row[] = [];
  all.slice(first).forEach((vals, i) => {
    if (!vals.some(Boolean)) return;
    out.push({ n: first + i + 1, get: (col) => vals[head.indexOf(slug(col))] ?? "" });
  });
  return out;
}

export type SimpleBuilt = { errors: string[]; warnings: string[]; extras: Record<string, unknown[]>; cslinks: Record<string, unknown>; summary: string };

export function buildSimple(cells: unknown): SimpleBuilt {
  const errors: string[] = [], warnings: string[] = [];
  const extras: Record<string, unknown[]> = {};
  const cslinks: Record<string, { where?: string; detail?: string; link?: string }> = {};
  const err = (r: Row, m: string) => errors.push(`Events row ${r.n}: ${m}`);
  const seen = new Map<string, number>();
  let own = 0;
  rowsOf(cells, "Title").forEach((r) => {
    const d = r.get("Date"), time = r.get("Time"), type = r.get("Type"), title = r.get("Title");
    const where = r.get("Where"), detail = r.get("Details"), link = r.get("Link"), id = r.get("CoachSmart ID");
    if (time && !isTime(time)) return err(r, `Time "${time}" should be like 19:30`);
    if (link && !/^https?:\/\//i.test(link)) return err(r, `Link "${link}" should start with https://`);
    if (id) {
      if (!/^\d+$/.test(id)) return err(r, `CoachSmart ID "${id}" should be a number`);
      if (cslinks[id]) return err(r, `CoachSmart ID ${id} is on two rows`);
      if (!where && !detail && !link) warnings.push(`Events row ${r.n}: CoachSmart ID ${id} has no Where, Details or Link, so it adds nothing`);
      cslinks[id] = { ...(where ? { where } : {}), ...(detail ? { detail } : {}), ...(link ? { link } : {}) };
      return;
    }
    if (!isDay(d)) return err(r, `Date "${d}" is not a date`);
    if (!title) return err(r, "Title is blank");
    const kind = TYPES[type.toLowerCase()] ?? (type ? null : "event");
    if (!kind) return err(r, `Type "${type}" should be one of ${SIMPLE_TYPES.join(", ")}`);
    // Tick id from the date and title, so ticks survive rows being added or moved.
    const base = `sh:${d}:${slug(title).slice(0, 40)}`;
    const k = (seen.get(base) ?? 0) + 1; seen.set(base, k);
    const item: Record<string, unknown> = { kind, id: k > 1 ? `${base}:${k}` : base, t: time || "Any time", type, title, link };
    // The diary shows where + detail together for events; sessions show detail only.
    if (kind === "event") Object.assign(item, { where, detail });
    else {
      item.detail = [where, detail].filter(Boolean).join(" · ");
      item.s = { kind, name: title, sub: item.detail, mins: 0, track: null, blocks: [] };
    }
    (extras[d] ??= []).push(item);
    own++;
  });
  const nLinks = Object.keys(cslinks).length;
  return { errors: errors.slice(0, 50), warnings, extras, cslinks,
    summary: `${own} event(s) from the sheet` + (nLinks ? `, ${nLinks} CoachSmart event(s) with extra details` : "") };
}
