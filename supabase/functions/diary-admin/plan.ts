// Builds the plan players see (diary_plan.plan) from a team's blocks, as stored by
// the diary admin webpage. The shape is the one the diary page and the dashboard
// already draw (see clontarf-gaa/diary/diary.js), plus by_block: true so the diary
// heads each block with its own name.
// No imports, so it can be tested outside Deno: node --experimental-strip-types plan.test.ts

export type Item = { section: string | null; section_note: string | null; exercise: string; rest: string | null; doses: string[]; log?: string | null };
export type Session = { id: number; block_id: number; name: string; kind: string; minutes: number | null; note: string | null; ready: boolean; items: Item[] };
export type Slot = { day: number; time?: string | null; session_id?: number | null; note?: string | null };
export type Block = { id: number; name: string; start_on: string; weeks: number; aim: string | null; plan_by: string | null; ready: boolean; pattern: Slot[] };
export type Change = { id: number; block_id: number; day: string; time: string | null; session_id: number | null; note: string | null; group_id?: number | null };
export type Group = { id: number; block_id: number; name: string; colour: string; aim: string | null; pattern: Slot[]; pos: number };
export type Note = { id: number; type: "note" | "event"; from_day: string; to_day: string; message: string; start: string | null; location: string | null; ready: boolean };
export type Exercise = { name: string; video: string | null; cue: string | null };
export type Input = { blocks: Block[]; sessions: Session[]; changes: Change[]; notes: Note[]; exercises: Exercise[]; groups?: Group[] };
export type Built = { errors: string[]; warnings: string[]; plan?: Record<string, unknown>; summary?: string };

export const addDay = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const dowOf = (d: string) => (new Date(Date.parse(d + "T00:00:00Z")).getUTCDay() + 6) % 7 + 1; // 1 = Mon
export const endOf = (b: { start_on: string; weeks: number }) => addDay(b.start_on, b.weeks * 7 - 1);
const short = (d: string) => `${+d.slice(8)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+d.slice(5, 7) - 1]}`;

/** Week n's dose (1-based): a blank week carries on the week before it. */
export function doseFor(doses: string[], wk: number) {
  let last = "";
  for (let i = 0; i < Math.min(wk, doses.length); i++) last = (doses[i] || "").trim() || last;
  return last;
}

/** Blocks (ready only, unless drafts are asked for) overlapping each other: the first clash found. */
export function overlap(blocks: { id: number; name: string; start_on: string; weeks: number }[]) {
  const s = blocks.slice().sort((a, b) => a.start_on.localeCompare(b.start_on));
  for (let i = 1; i < s.length; i++) if (s[i].start_on <= endOf(s[i - 1])) return [s[i - 1], s[i]];
  return null;
}

export function buildPlan(x: Input, opts: { drafts?: boolean } = {}): Built {
  const errors: string[] = [], warnings: string[] = [];
  const blocks = x.blocks.filter((b) => b.ready || opts.drafts).sort((a, b) => a.start_on.localeCompare(b.start_on));
  if (!blocks.length) return { errors: [opts.drafts ? "This team has no blocks yet." : "No block is marked Ready to publish. Open the block on Programmes and tick Ready to publish."], warnings };
  const clash = overlap(blocks);
  if (clash) errors.push(`${clash[0].name} and ${clash[1].name} overlap. Change a start date or the number of weeks.`);

  const ex = new Map(x.exercises.map((e) => [e.name.toLowerCase(), e]));
  const sessions = new Map(x.sessions.map((s) => [s.id, s]));
  const planSessions: Record<string, unknown> = {};
  const keyOf: Record<string, string> = {};
  const notReady = new Set<string>();

  // Each week of a session gets its own entry; weeks with the same doses share one.
  const sessionKey = (s: Session, b: Block, wk: number) => {
    const sig = `${b.id}|${s.id}|` + (s.ready ? s.items.map((i) => doseFor(i.doses, wk) + "~" + (i.log || "")).join("|") : "not ready");
    if (keyOf[sig]) return keyOf[sig];
    const key = `b${b.id} · ${s.name} · wk${wk}`;
    const parts: { title: string; note?: string; items: { n: string; d: string; v: string | null; lg?: string }[] }[] = [];
    if (s.note) parts.push({ title: "Before you start", note: s.note, items: [] });
    if (s.ready) {
      let sec: (typeof parts)[number] | null = null;
      for (const i of s.items) {
        const title = (i.section || "").trim() || "Session";
        if (!sec || title !== sec.title) {
          sec = { title, items: [] };
          const note = s.items.find((j) => ((j.section || "").trim() || "Session") === title && (j.section_note || "").trim());
          if (note) sec.note = note.section_note!.trim();
          parts.push(sec);
        }
        const e = ex.get(i.exercise.toLowerCase());
        const dose = doseFor(i.doses, wk);
        sec.items.push({ n: e ? e.name : i.exercise, d: [dose, i.rest && `rest ${i.rest}`, e?.cue].filter(Boolean).join(" · "), v: e?.video || null, ...(i.log ? { lg: i.log } : {}) });
      }
    } else notReady.add(`${s.name} (${b.name})`);
    planSessions[key] = { kind: s.kind, name: s.name, sub: s.ready ? "" : "Details to come", mins: s.minutes ?? 0, track: null, blocks: parts };
    return (keyOf[sig] = key);
  };

  const days: Record<string, unknown[]> = {};
  const groupsOut: Record<string, { name: string; colour: string; aim: string; block: number; days: Record<string, unknown[]> }> = {};
  const blockGroups: Record<number, { ids: number[]; main: number }> = {};
  const unknownExercises = new Set<string>();
  // One day's slots for a pattern; changes for that day (for everyone, or for this group) replace it.
  const daySlots = (b: Block, d: string, wk: number, pattern: Slot[], changes: Change[]) => {
    const swaps = changes.filter((c) => c.day === d);
    const src: Slot[] = swaps.length ? swaps.map((c) => ({ day: dowOf(d), time: c.time, session_id: c.session_id, note: c.note })) : pattern.filter((p) => +p.day === dowOf(d));
    const slots = src
      .map((p) => {
        const s = p.session_id ? sessions.get(p.session_id) : null;
        if (!s || s.block_id !== b.id) return null;
        return { t: (p.time || "").trim() || "Any time", code: sessionKey(s, b, wk), ...(p.note ? { note: p.note } : {}) };
      })
      .filter(Boolean)
      .sort((a, c) => (a!.t === "Any time" ? "99" : a!.t).localeCompare(c!.t === "Any time" ? "99" : c!.t));
    return slots.length ? slots : [{ t: "Any time", kind: "rest", title: "Off", detail: src.map((p) => p.note).filter(Boolean).join(" · ") }];
  };
  for (const b of blocks) {
    const end = endOf(b);
    const own = x.sessions.filter((s) => s.block_id === b.id);
    for (const s of own) if (s.ready) for (const i of s.items) if (!ex.has(i.exercise.toLowerCase())) unknownExercises.add(i.exercise);
    const changes = x.changes.filter((c) => c.block_id === b.id);
    // Groups: each has its own week. The first group is also what anyone not placed in a group gets.
    const groups = (x.groups || []).filter((g) => g.block_id === b.id).sort((a, c) => a.pos - c.pos || a.id - c.id);
    if (groups.length) {
      blockGroups[b.id] = { ids: groups.map((g) => g.id), main: groups[0].id };
      for (const g of groups) {
        if (!(g.pattern || []).some((p) => p.session_id)) warnings.push(`${b.name}: the ${g.name} group has no sessions in its week, so every day shows as Off for them.`);
        const gch = changes.filter((c) => !c.group_id || c.group_id === g.id);
        const gd: Record<string, unknown[]> = {};
        for (let d = b.start_on; d <= end; d = addDay(d, 1)) {
          const wk = Math.floor((Date.parse(d) - Date.parse(b.start_on)) / 864e5 / 7) + 1;
          gd[d] = daySlots(b, d, wk, g.pattern || [], gch);
        }
        groupsOut[String(g.id)] = { name: g.name, colour: g.colour, aim: g.aim || "", block: b.id, days: gd };
      }
      const main = groupsOut[String(groups[0].id)].days;
      for (const d of Object.keys(main)) days[d] = main[d];
    } else {
      if (!b.pattern.some((p) => p.session_id)) warnings.push(`${b.name} has no sessions in its weekly pattern, so every day shows as Off.`);
      const ch = changes.filter((c) => !c.group_id);
      for (let d = b.start_on; d <= end; d = addDay(d, 1)) {
        const wk = Math.floor((Date.parse(d) - Date.parse(b.start_on)) / 864e5 / 7) + 1;
        days[d] = daySlots(b, d, wk, b.pattern, ch);
      }
    }
    for (const c of changes) if (c.day < b.start_on || c.day > end) warnings.push(`A change on ${short(c.day)} is outside ${b.name}, so players won't see it.`);
  }
  if (unknownExercises.size) errors.push(`These exercises aren't on the Exercises page any more: ${[...unknownExercises].join(", ")}. Add them back or take them out of the session.`);
  if (notReady.size) warnings.push(`Not ready yet, so players see only the session note: ${[...notReady].join(", ")}.`);

  const notes: Record<string, string[]> = {}, extras: Record<string, unknown[]> = {};
  x.notes.filter((n) => n.ready).forEach((n) => {
    const to = n.to_day && n.to_day >= n.from_day ? n.to_day : n.from_day;
    for (let d = n.from_day; d <= to; d = addDay(d, 1)) {
      if (n.type === "note") (notes[d] ??= []).push(n.message);
      else (extras[d] ??= []).push({ kind: "event", id: `ev${n.id}`, t: n.start || "Any time", type: "", title: n.message, where: n.location || "", detail: "" });
    }
  });

  if (errors.length) return { errors, warnings };
  const latest = blocks[blocks.length - 1];
  const plan = {
    by_block: true,
    programme: latest.name,
    plan_by: latest.plan_by || blocks.map((b) => b.plan_by).filter(Boolean).pop() || "",
    form: "", weights: "",
    blocks: blocks.map((b, i) => ({ n: i + 1, id: b.id, name: b.name, from: b.start_on, to: endOf(b), aim: b.aim || "", plan_by: b.plan_by || "", ...(blockGroups[b.id] ? { groups: blockGroups[b.id].ids, main_group: blockGroups[b.id].main } : {}) })),
    sessions: planSessions, days, notes, extras,
    ...(Object.keys(groupsOut).length ? { groups: groupsOut } : {}),
  };
  const summary = blocks.map((b) => `${b.name}: ${b.weeks} week${b.weeks === 1 ? "" : "s"} from ${short(b.start_on)}`).join("; ");
  return { errors, warnings, plan, summary };
}
