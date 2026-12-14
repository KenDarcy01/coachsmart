// The club testing sheet → the club's tests and each team's testing setup.
// No imports, so it can be tested outside Deno: node --experimental-strip-types test.ts
//
// The sheet (one per club; tools/testing-sheet/Code.gs builds and publishes it):
//   Tests      Test | Unit | Better is | Decimals | How to | Target |
//              IC men avg | IC men SD | IC women avg | IC women SD | IC source
//   <team tab> one per team, any name. At the top:  Team code | TMAAN74
//                                                  Status    | Live / Off
//                                                  Players see | Own results / Rank / Leaderboard
//              then a heading row: Test | In TSA? | (gap) | Test day | Name
//              with the team's tests under Test and its test days under Test day.
// Rows with a cell starting "Example:" are skipped. Tabs named "Read me" are ignored.
type Cells = unknown[][];
export const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const grid = (cells: unknown): string[][] => (Array.isArray(cells) ? cells : []).map((r) => (Array.isArray(r) ? r : []).map(tidy));
const isExample = (vals: string[]) => vals.some((v) => /^example:/i.test(v));

export const UNITS = ["kg", "cm", "s", "reps", "points", "m:ss"];
const BETTER: Record<string, string> = { higher: "higher", lower: "lower", "not scored": "none", none: "none", "": "" };
const SEE: Record<string, string> = { "own results": "own", own: "own", rank: "rank", "rank only": "rank", leaderboard: "leaderboard" };

export type Test = {
  name: string; unit: string; better: string; decimals: number; how: string; target: string;
  ic_men_avg: number | null; ic_men_sd: number | null; ic_women_avg: number | null; ic_women_sd: number | null; ic_source: string;
};
export type TeamSetup = {
  tab: string; code: string; live: boolean; players_see: string;
  tests: { name: string; scored: boolean }[];
  days: { day: string; name: string }[];
};

export function sameSecret(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

/** "3:12" → 192 for m:ss; plain numbers otherwise. null if it isn't a number. */
export function readValue(raw: unknown, unit: string): number | null {
  const s = tidy(raw).replace(",", ".");
  if (!s) return null;
  if (unit === "m:ss") {
    const m = s.match(/^(\d{1,3}):([0-5]?\d(?:\.\d+)?)$/);
    if (m) return +m[1] * 60 + +m[2];
    return /^\d+(\.\d+)?$/.test(s) ? +s : null;   // plain seconds also accepted
  }
  return /^-?\d+(\.\d+)?$/.test(s) ? +s : null;
}

const num = (s: string) => (s === "" ? null : /^-?\d+(\.\d+)?$/.test(s.replace(",", ".")) ? +s.replace(",", ".") : NaN);

function headingRow(all: string[][], cols: string[], upTo = 15) {
  for (let i = 0; i < Math.min(all.length, upTo); i++) if (cols.every((c) => all[i].some((v) => slug(v) === slug(c)))) return i;
  return -1;
}

export function build(tabs: Record<string, Cells>, only?: string) {
  const errors: string[] = [], warnings: string[] = [];
  const tests: Test[] = [];
  const t = grid(tabs["Tests"]);
  const h = headingRow(t, ["Test", "Unit", "Better is"]);
  if (h < 0) errors.push("Tests: can't find the heading row (Test | Unit | Better is …)");
  else {
    const head = t[h].map(slug);
    const col = (vals: string[], c: string) => vals[head.indexOf(slug(c))] ?? "";
    for (let i = h + 1; i < t.length; i++) {
      const v = t[i], n = i + 1;
      if (!v.some(Boolean) || isExample(v)) continue;
      const name = col(v, "Test");
      if (!name) { errors.push(`Tests row ${n}: the Test name is empty`); continue; }
      if (/^\(/.test(name)) continue;   // a grey hint row, e.g. "(name shown to players)"
      const unit = col(v, "Unit").toLowerCase();
      const better = BETTER[col(v, "Better is").toLowerCase()];
      const dec = num(col(v, "Decimals"));
      const ic = ["IC men avg", "IC men SD", "IC women avg", "IC women SD"].map((c) => num(col(v, c)));
      if (!UNITS.includes(unit)) errors.push(`Tests row ${n} (${name}): Unit must be one of ${UNITS.join(", ")}`);
      if (better === undefined || better === "") errors.push(`Tests row ${n} (${name}): Better is must be Higher, Lower or Not scored`);
      if (dec !== null && (isNaN(dec) || dec < 0 || dec > 3)) errors.push(`Tests row ${n} (${name}): Decimals must be 0 to 3`);
      if (ic.some((x) => x !== null && isNaN(x))) errors.push(`Tests row ${n} (${name}): the IC columns must be numbers (seconds for m:ss)`);
      if (ic[1] !== null && ic[1] <= 0 || ic[3] !== null && ic[3] <= 0) errors.push(`Tests row ${n} (${name}): an IC SD must be above 0`);
      if (tests.some((x) => x.name.toLowerCase() === name.toLowerCase())) errors.push(`Tests row ${n}: ${name} is listed twice`);
      tests.push({
        name, unit, better: better || "higher", decimals: dec === null || isNaN(dec) ? 1 : dec,
        how: col(v, "How to"), target: col(v, "Target"),
        ic_men_avg: ic[0], ic_men_sd: ic[1], ic_women_avg: ic[2], ic_women_sd: ic[3], ic_source: col(v, "IC source"),
      });
    }
    if (!tests.length) errors.push("Tests: no tests listed");
  }

  const teams: TeamSetup[] = [];
  for (const [tab, cells] of Object.entries(tabs)) {
    if (tab === "Tests" || /^read ?me$/i.test(tab)) continue;
    if (only && tab !== only) continue;
    const g = grid(cells);
    const key = (k: string) => { const r = g.find((row) => slug(row[0] || "") === slug(k)); return r ? r[1] || "" : null; };
    const code = key("Team code");
    if (code === null) { warnings.push(`${tab}: not a team tab (no "Team code" cell), skipped`); continue; }
    if (!code) { errors.push(`${tab}: Team code is empty`); continue; }
    const status = (key("Status") || "").toLowerCase();
    if (status !== "live" && status !== "off") errors.push(`${tab}: Status must be Live or Off`);
    const see = SEE[(key("Players see") || "own results").toLowerCase()];
    if (!see) errors.push(`${tab}: Players see must be Own results, Rank or Leaderboard`);
    const hr = headingRow(g, ["Test", "Test day"], 20);
    if (hr < 0) { errors.push(`${tab}: can't find the heading row (Test | In TSA? | … | Test day | Name)`); continue; }
    const head = g[hr].map(slug);
    const ci = (c: string) => head.indexOf(slug(c));
    const [cTest, cTsa, cDay, cName] = [ci("Test"), ci("In TSA?"), ci("Test day"), ci("Name")];
    const setup: TeamSetup = { tab, code: code.toUpperCase(), live: status === "live", players_see: see || "own", tests: [], days: [] };
    for (let i = hr + 1; i < g.length; i++) {
      const v = g[i], n = i + 1;
      if (!v.some(Boolean) || isExample(v)) continue;
      const name = v[cTest] || "";
      if (name && !/^\(/.test(name)) {
        const test = tests.find((x) => x.name.toLowerCase() === name.toLowerCase());
        if (!test) errors.push(`${tab} row ${n}: ${name} isn't on the Tests tab`);
        else if (setup.tests.some((x) => x.name === test.name)) errors.push(`${tab} row ${n}: ${name} is listed twice`);
        else {
          const tsa = (cTsa >= 0 ? v[cTsa] : "").toLowerCase();
          if (tsa && tsa !== "yes" && tsa !== "no") errors.push(`${tab} row ${n}: In TSA? must be Yes or No`);
          setup.tests.push({ name: test.name, scored: test.better !== "none" && tsa !== "no" });
        }
      }
      const day = cDay >= 0 ? v[cDay] || "" : "";
      if (day && !/^\(/.test(day)) {
        if (!isDay(day)) errors.push(`${tab} row ${n}: Test day ${day} isn't a date`);
        else if (setup.days.some((x) => x.day === day)) errors.push(`${tab} row ${n}: ${day} is listed twice`);
        else setup.days.push({ day, name: (cName >= 0 && v[cName]) || "Fitness testing" });
      }
    }
    if (setup.live && !setup.tests.length) errors.push(`${tab}: a Live team needs at least one test`);
    if (setup.live && !setup.days.length) warnings.push(`${tab}: no test days yet`);
    setup.days.sort((a, b) => a.day.localeCompare(b.day));
    teams.push(setup);
  }
  if (only && !teams.length) errors.push(`${only}: not found as a team tab`);
  const codes = teams.map((x) => x.code);
  codes.forEach((c, i) => { if (codes.indexOf(c) !== i) errors.push(`Team code ${c} is on two tabs`); });
  return { errors, warnings, tests, teams };
}
