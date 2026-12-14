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
