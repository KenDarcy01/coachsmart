// Scoring for one test day, as in the Clontarf ladies' 2026 sheet (with its two
// faults fixed: only the team's own tests count, and a missing result is left out).
//   z = (value - squad mean) / squad SD (population), × -1 where lower is better
//   T = 50 + 10z          TSA = sum of a player's T        avg T = mean of their T
// "Squad" = everyone with a result for that test that day, absent/injured left out.
// No imports, so it can be tested outside Deno.

export type ScoreTest = { id: number; better: string; scored: boolean; ic_avg: number | null; ic_sd: number | null };
export type Values = Record<string, Record<string, number>>;   // member -> test -> value

export type Stat = { n: number; mean: number; sd: number };
export type PlayerScore = { t: Record<string, number>; ic: Record<string, number>; tsa: number | null; avg: number | null; count: number };

const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

export function stats(values: number[]): Stat | null {
  if (!values.length) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
  return { n: values.length, mean, sd };
}

const tOf = (v: number, mean: number, sd: number, better: string) => {
  if (!(sd > 0)) return 50;
  const z = (v - mean) / sd;
  return 50 + 10 * (better === "lower" ? -z : z);
};

export function scoreDay(tests: ScoreTest[], values: Values, away: Set<string>) {
  const members = Object.keys(values).filter((m) => !away.has(m));
  const squad: Record<string, Stat | null> = {};
  for (const t of tests) {
    squad[t.id] = stats(members.map((m) => values[m][t.id]).filter((v) => typeof v === "number"));
  }
  const players: Record<string, PlayerScore> = {};
  for (const m of members) {
    const t: Record<string, number> = {}, ic: Record<string, number> = {};
    for (const x of tests) {
      const v = values[m][x.id], s = squad[x.id];
      if (typeof v !== "number" || x.better === "none") continue;
      if (s) t[x.id] = round(tOf(v, s.mean, s.sd, x.better));
      if (x.ic_avg !== null && x.ic_sd) ic[x.id] = round(tOf(v, x.ic_avg, x.ic_sd, x.better));
    }
    const counted = tests.filter((x) => x.scored && x.id in t).map((x) => t[x.id]);
    const sum = counted.reduce((a, b) => a + b, 0);
    players[m] = {
      t, ic, count: counted.length,
      tsa: counted.length ? Math.round(sum * 2) / 2 : null,
      avg: counted.length ? round(sum / counted.length) : null,
    };
  }
  // Rank by average T (fair when someone missed a test), then TSA.
  const order = members.filter((m) => players[m].avg !== null)
    .sort((a, b) => (players[b].avg! - players[a].avg!) || (players[b].tsa! - players[a].tsa!));
  const rank: Record<string, number> = {};
  order.forEach((m, i) => { rank[m] = i > 0 && players[order[i - 1]].avg === players[m].avg ? rank[order[i - 1]] : i + 1; });
  return { squad, players, rank, ranked: order.length };
}

// ---------------------------------------------------------------- shape of the squad
// Spread of each test (quartiles) and "strength for size": each lift tested in kg,
// higher is better, set against bodyweight (the team's kg test that isn't scored).
//   ratio = lift ÷ bodyweight, with the squad's spread
//   fit   = straight line lift = m × bodyweight + c across the squad, so a player can
//           be compared with what the squad trend predicts for their weight
// "tot" does the same for all those lifts added together.
// Only from 5 players up, so a small group can't be worked back to one person.
export type ShapeTest = { id: number; unit: string; better: string; scored: boolean };
export type Spread = { n: number; lo: number; q1: number; q3: number; hi: number };
export type Fit = { m: number; c: number; r: number };
export type Size = { ratio: Stat & Spread; fit: Fit | null };

const MIN_SQUAD = 5;
const quant = (xs: number[], f: number) => { const i = (xs.length - 1) * f, a = Math.floor(i); return xs[a] + (xs[Math.min(a + 1, xs.length - 1)] - xs[a]) * (i - a); };
export function spread(values: number[]): Spread | null {
  if (values.length < MIN_SQUAD) return null;
  const xs = [...values].sort((a, b) => a - b);
  return { n: xs.length, lo: xs[0], q1: quant(xs, 0.25), q3: quant(xs, 0.75), hi: xs[xs.length - 1] };
}
export function fit(pts: [number, number][]): Fit | null {
  if (pts.length < MIN_SQUAD) return null;
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  if (!(sxx > 0)) return null;
  const m = sxy / sxx;
  return { m, c: my - m * mx, r: syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0 };
}
export const bodyweightTest = (tests: ShapeTest[]) => tests.find((t) => t.unit === "kg" && t.better === "none") || null;
export const sizeTests = (tests: ShapeTest[]) => tests.filter((t) => t.unit === "kg" && t.better === "higher" && t.scored);

export function shape(tests: ShapeTest[], values: Values, away: Set<string>) {
  const members = Object.keys(values).filter((m) => !away.has(m));
  const col = (id: number) => members.map((m) => values[m][id]).filter((v) => typeof v === "number");
  const out: { spread: Record<string, Spread>; size: Record<string, Size>; bw: number | null; tot: (Size & { ids: number[] }) | null } = { spread: {}, size: {}, bw: null, tot: null };
  for (const t of tests) { const s = spread(col(t.id)); if (s) out.spread[t.id] = s; }
  const bw = bodyweightTest(tests), lifts = sizeTests(tests);
  if (!bw || !lifts.length) return out;
  out.bw = bw.id;
  const one = (get: (m: string) => number | null): Size | null => {
    const pts: [number, number][] = [];
    for (const m of members) { const w = values[m][bw.id], y = get(m); if (typeof w === "number" && w > 0 && typeof y === "number") pts.push([w, y]); }
    const r = pts.map(([w, y]) => y / w), st = stats(r), sp = spread(r);
    return st && sp ? { ratio: { ...st, ...sp }, fit: fit(pts) } : null;
  };
  for (const t of lifts) { const s = one((m) => values[m][t.id] ?? null); if (s) out.size[t.id] = s; }
  if (lifts.length > 1) {
    const ids = lifts.map((t) => t.id);
    const s = one((m) => ids.every((id) => typeof values[m][id] === "number") ? ids.reduce((a, id) => a + values[m][id], 0) : null);
    if (s) out.tot = { ...s, ids };
  }
  return out;
}
