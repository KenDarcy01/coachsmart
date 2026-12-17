// Builds the Féile diary sheet's starting content from today's plan.js, checks
// that publishing it gives the girls the same days as today's diary, and writes
// the content into Code.gs (between the PREFILL markers).
//   node --experimental-strip-types tools/feile-diary-sheet/prefill.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { build } from '../../supabase/functions/feile-diary-publish/parse.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../..');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'clontarf-gaa/feile27/plan.js'), 'utf8'), ctx);
const F = ctx.window.FEILE;
vm.runInContext(fs.readFileSync(path.join(root, 'clontarf-gaa/feile27/sheet-rules.js'), 'utf8'), ctx);
const { dayPlan } = ctx.window.FEILE_RULES;

const DAY = 864e5;
const parse = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const iso = t => new Date(t).toISOString().slice(0, 10);
const add = (d, n) => iso(parse(d) + n * DAY);
const dow = d => (new Date(parse(d)).getUTCDay() + 6) % 7 + 1;
const within = (d, a, b) => d >= a && d <= b;
const monday = d => add(d, 1 - dow(d));

const START = '2026-11-23', WEEKS = 24, END = add(START, WEEKS * 7 - 1);
const weekStart = w => add(START, (w - 1) * 7);
const phaseOf = d => F.PHASES.find(p => within(d, p.from, p.to)) || F.PHASES[0];
const keyOfWeek = w => { const k = phaseOf(weekStart(w)).key; return k === 'feile' ? 'taper' : k; };

// ---------------------------------------------------------------- sessions
// Each session: [name, kind, subtitle, group, minutes, sections]; a section is
// { title, mins, note, items: w => [{n, d}] } so doses can follow the phase.
const blk = (f, opt = {}) => ({ title: opt.title, mins: opt.mins, note: opt.note, items: w => f(w).items, base: f });
const fixed = b => ({ title: b.title, mins: b.mins, note: b.note, items: () => b.items });
const byPhase = (fn, note) => { const b = fn('foundation'); return { title: b.title, mins: b.mins, note: note ?? b.note, items: w => fn(keyOfWeek(w)).items }; };
const speedNoTaper = p => F.session('B', p === 'taper' ? 'sharp' : p).blocks[1];
const S = n => F.session(n, 'foundation');
const runSection = day => ({
  title: 'Run', note: 'Grass or a park path where you can, in proper runners. Sore shins, knees or heels: stop and tell a coach.',
  items: w => {
    const d = add(weekStart(w), day === 'thu' ? 3 : 5);
    const ph = phaseOf(d), key = ph.key === 'feile' ? 'taper' : ph.key;
    const from = monday(ph.from > F.PLAN_START ? ph.from : F.PLAN_START);
    const r = F.run(day, key, Math.floor((parse(d) - parse(from)) / DAY / 7)).blocks[0].items;
    return [r[0], { n: 'Run', d: r[1].n + ': ' + r[1].d }, r[2], r[3]];
  }
});
const SESSIONS = [
  ['Home session A', 'Home', 'Strength + football', 'Football', 39, [fixed(S('A').blocks[0]), byPhase(p => F.session('A', p).blocks[1], '3 rounds (4 rounds from January), 40 s work and 20 s rest'), byPhase(p => F.session('A', p).blocks[2]), fixed(S('A').blocks[3])]],
  ['Home session B', 'Home', 'Speed + camogie', 'Camogie', 37, [fixed(S('B').blocks[0]), byPhase(p => speedNoTaper(p)), byPhase(p => F.session('B', p).blocks[2]), fixed(S('B').blocks[3])]],
  ['Home session C', 'Home', 'Dual skills after the run', 'Camogie', 15, [fixed(S('C').blocks[0]), fixed(S('C').blocks[1])]],
  ['Skills night', 'Home', 'Football wall ball + mobility', 'Football', 23, [byPhase(p => F.session('A', p).blocks[2]), fixed(S('M').blocks[0])]],
  ['Mobility', 'Home', '10 minutes, easy', '', 10, [fixed(S('M').blocks[0])]],
  ['Match prep', 'Home', 'Light touches', '', 15, [fixed(S('P').blocks[0])]],
  ['Taper sharpener', 'Home', 'Short, fast, fresh', '', 30, [fixed(S('T').blocks[0]), fixed(S('T').blocks[1]), fixed(S('T').blocks[2])]],
  ['Benchmark test', 'Home', 'Write down your scores, then beat them next time', '', 32, [fixed(S('test').blocks[0]), fixed(S('test').blocks[1])]],
  ['Hand-eye ladder', 'Home', 'A sliotar and a wall', 'Football', 15, [{ ...fixed(F.handEye(1)), items: w => F.handEye(w - 3).items }]],
  ['Quick feet', 'Home', 'Reaction and agility in a small space', 'Camogie', 12, [fixed(F.QUICKFEET)]],
  ['Club astro hurling wall', 'Home', 'With friends. Suggested day, or any day that suits your group', '', 30, [fixed(F.WALL_FOOTBALL), fixed(F.WALL_CAMOGIE)]],
  ['Group skills on grass', 'Home', 'With friends. Suggested day, or any day that suits your group', 'Football', 35, [fixed(F.GRASS_SKILLS)]],
  ['Jog at talking pace', 'Run', '20 minutes', '', 26, [fixed(F.jog(20))]],
  ['Jog with friends', 'Run', '20 minutes at talking pace', '', 26, [fixed(F.jog(20, true))]],
  ['Team parkrun', 'Run', "St Anne's Park, 5 km", '', 45, [fixed(F.PARKRUN)]],
  ['Midweek run', 'Run', 'At chat pace', '', '', [runSection('thu')]],
  ['Long run', 'Run', 'At chat pace', '', '', [runSection('sat')]]
];

// ---------------------------------------------------------------- the tabs
// A tab is a list of rows; each row is [style, cells]. Styles: t title, s sub,
// sec section title, n note, h headings, i hints, '' data.
const ex = new Map();
SESSIONS.forEach(s => s[5].forEach(sec => { for (let w = 1; w <= WEEKS; w++) sec.items(w).forEach(x => { if (!ex.has(x.n)) ex.set(x.n, x); }); }));
const video = n => { const w = F.watch(n === 'Run' ? 'Easy run' : n); return w ? w.url : ''; };

const wk = Array.from({ length: WEEKS }, (_, i) => `Wk ${i + 1}`);
const sessionRows = [];
SESSIONS.forEach(([name, kind, sub, group, mins, secs]) => {
  let first = true;
  secs.forEach(sec => {
    const per = Array.from({ length: WEEKS }, (_, i) => sec.items(i + 1));
    per[0].forEach((x, xi) => {
      let last = null;
      const doses = per.map(list => { const d = list[xi].d; if (d === last) return ''; last = d; return d; });
      sessionRows.push(['', [first ? name : '', first ? kind : '', first ? sub : '', first ? group : '', first ? String(mins) : '', '',
        xi === 0 ? sec.title : '', xi === 0 && sec.mins ? String(sec.mins) : '', xi === 0 ? (sec.note || '') : '', x.n, '', ...doses]]);
      first = false;
    });
  });
  sessionRows.push(['', []]);
});

const pattern = [['Monday', 'Home session B'], ['Tuesday', 'Home session A'], ['Wednesday', 'Mobility'], ['Thursday', 'Midweek run'], ['Thursday', 'Skills night'],
  ['Friday', 'Home session B'], ['Saturday', 'Long run'], ['Saturday', 'Home session C'], ['Sunday', 'Off']];

function tabs(changes) {
  const team = [
    ['t', ['Girls 2012']],
    ['s', ['The girls’ home plan. Team sessions and matches come from CoachSmart, so they are not in this sheet.']],
    ['', []],
    ['sec', ['1 · Weekly pattern']],
    ['n', ['Repeats every week. On a day with a team session or match in CoachSmart, the home sessions are left out. Blank Time = after school (18:30) or mid-morning at weekends.']],
    ['h', ['Day', 'Time', 'Session', 'Note']],
    ['i', ['', 'Optional', 'Pick, or Off', 'Shown with the session']],
    ...pattern.map(([d, s]) => ['', [d, '', s, '']]),
    ['', []],
    ['sec', ['2 · Changes to the pattern']],
    ['n', ['One-off days. Every row for a date replaces that day’s pattern (and the automatic match rules). Session "Off" with a note gives a day off with that message.']],
    ['h', ['Date', 'Time', 'Session', 'Note']],
    ['i', ['yyyy-mm-dd', 'Optional', 'Pick, or Off', 'Shown with it']],
    ['', ['Example: 2027-02-20', '', 'Benchmark test', 'Example rows are never published']],
    ...changes.map(c => ['', [c.date, c.time || '', c.session, c.note || '']]),
    ...Array.from({ length: 30 }, () => ['', []]),
    ['sec', ['3 · Notes and events']],
    ['n', ['Note = a message in "From your coaches" on those days. Event = something to know about on a date (no tick box). Only Live rows are published. No girls’ names.']],
    ['h', ['Type', 'From', 'To', 'Message or event', 'Time', 'Where', 'Status']],
    ['i', ['Note or Event', 'yyyy-mm-dd', 'Blank = one day', '', 'Events only', 'Events only', 'Draft or Live']],
    ['', ['Note', 'Example: 2027-01-05', '', 'Welcome back! Easy does it this week.', '', '', 'Draft']],
    ...Array.from({ length: 30 }, () => ['', []])
  ];
  return {
    'Read me': [
      ['t', ['Féile 2027 diary plan · Girls 2012']],
      ['s', ['This sheet is the girls’ home plan in the diary at coachsmart.app/clontarf-gaa/feile27']],
      ['', []],
      ['sec', ['How it works']],
      ['', ['1. Exercises is the library: one row per exercise, with a Watch link.']],
      ['', ['2. Sessions builds each session from the library, one row per exercise. Wk 1 to Wk 24 are the doses; a blank week means the same as the week before.']],
      ['', ['3. Girls 2012 has the weekly pattern, one-off changes, and notes and events.']],
      ['', ['4. Phases are the blocks shown at the top of each day.']],
      ['', ['5. Diary > Publish. Nothing changes for the girls until you publish, and nothing is saved if there’s a mistake: the problems are listed by tab and row.']],
      ['', ['Diary > Check for problems tries it without publishing.']],
      ['', []],
      ['sec', ['Done automatically (not in this sheet)']],
      ['', ['Team training, S&C and matches from CoachSmart. No home session on a team day.']],
      ['', ['The day before a match gets "Match prep" and the day after gets "Mobility" (keep sessions with those names).']],
      ['', ['If Sunday has a match or Saturday a team session, Friday takes Saturday’s sessions.']],
      ['', ['Both Féile weekends, with rest the two days before and after. Development group drills, the Challenge of the day, habits (they take turns, nothing every day) and food tips.']],
      ['', []],
      ['sec', ['Rules']],
      ['', ['The girls are juveniles: nothing they tick is stored anywhere but their own phone. Never put a girl’s name in this sheet.']],
      ['', ['Anyone who can edit this sheet can publish. Share it for editing only with the coaches who plan.']]
    ],
    Teams: [
      ['t', ['Teams']],
      ['s', ['One team in this sheet. Start must be a Monday.']],
      ['', []],
      ['h', ['Team', 'Team code', 'Programme', 'Start (Monday)', 'Weeks', 'Ends (auto)', 'Status', 'Plan by']],
      ['i', ['Tab name', 'From CoachSmart', 'Shown in the diary', 'yyyy-mm-dd', '1 to 52', '', 'Live or Draft', '']],
      ['', ['Girls 2012', 'TMA47A5', 'Road to Féile 2027', START, String(WEEKS), END, 'Live', 'The coaches']]
    ],
    Phases: [
      ['t', ['Phases']],
      ['s', ['The blocks of the programme. The name and aim show at the top of each day.']],
      ['', []],
      ['h', ['Phase', 'From', 'To', 'Aim']],
      ['i', ['', 'yyyy-mm-dd', 'yyyy-mm-dd', 'One line']],
      ...F.PHASES.map(p => ['', [p.name, p.from, p.to, p.aim]])
    ],
    Exercises: [
      ['t', ['Exercises']],
      ['s', ['The library. Sessions pick from this list. Video is the Watch link.']],
      ['', []],
      ['h', ['Exercise', 'Type', 'Video', 'Coaching cue']],
      ['i', ['Unique name', 'Optional', 'https://…', 'Added after the dose']],
      ...[...ex.keys()].map(n => ['', [n, '', video(n), '']])
    ],
    Sessions: [
      ['t', ['Sessions']],
      ['s', ['One row per exercise. Fill Session, Kind and Minutes on a session’s first row only. Wk 1 to Wk 24: a blank week = the same as the week before.']],
      ['', []],
      ['h', ['Session', 'Kind', 'Subtitle', 'Group work', 'Minutes', 'Session note', 'Section', 'Section minutes', 'Section note', 'Exercise', 'Rest', ...wk]],
      ['i', ['Unique name', 'Home or Run', 'Under the name', 'Football, Camogie or blank', 'Total', 'Optional', 'Heading', 'Optional', 'Optional', 'From Exercises', 'Optional', ...wk.map((_, i) => i ? '' : 'Dose')]],
      ...sessionRows
    ],
    'Girls 2012': team
  };
}
const cells = t => Object.fromEntries(Object.entries(t).map(([k, rows]) => [k, rows.map(r => r[1])]));

// ---------------------------------------------------------------- today's diary, day by day
// The days as diary.js works them out today (planned team week), as session names.
const planned = d => {
  const t = F.TEAM, out = [];
  if (!t.off.some(([a, b]) => within(d, a, b))) t.weekly.filter(w => w.dow === dow(d)).forEach(w => out.push({ kind: w.kind }));
  t.matches.filter(m => m.date === d).forEach(() => out.push({ kind: 'match' }));
  (t.camps || []).filter(c => within(d, c.from, c.to)).forEach(() => out.push({ kind: 'team' }));
  return out;
};
const nextWeekend = d => F.WEEKENDS.find(w => d <= w.to) || F.WEEKENDS[F.WEEKENDS.length - 1];
const NAME = { A: 'Home session A', B: 'Home session B', C: 'Home session C', F: 'Skills night', M: 'Mobility', T: 'Taper sharpener', P: 'Match prep', test: 'Benchmark test',
  HE: 'Hand-eye ladder', QF: 'Quick feet', WALL: 'Club astro hurling wall', GRASS: 'Group skills on grass', J20: 'Jog at talking pace', J30: 'Jog with friends', PR: 'Team parkrun' };
// The Christmas block as change rows, with its times. The walk day is a rest
// day with the walk as an event.
const blockDays = d => (F.blockDay(d) || []).filter(x => x.code !== 'WALK');
const blockChanges = Object.keys(F.BLOCK).filter(d => !planned(d).length).flatMap(d => blockDays(d).map(({ code, t }) =>
  code === 'off' ? { date: d, session: 'Off', note: 'No training at all. Enjoy Christmas with your family.' }
  : code === 'rest' ? { date: d, session: 'Off' } : { date: d, time: code === 'PR' ? t : '', session: NAME[code] }));
function oldDay(d) {
  const p = phaseOf(d).key, team = planned(d);
  const toF = Math.round((parse(nextWeekend(d).from) - parse(d)) / DAY);
  let code;
  if (p === 'feile') return 'feile';
  if (toF <= 2 || F.WEEKENDS.some(w => d > w.to && d <= add(w.to, 2))) return 'fixed-rest';
  if (team.length) code = null;
  else if (F.BLOCK[d]) { const b = blockDays(d).map(x => x.code); return b.length ? b[0] === 'off' ? 'off' : b[0] === 'rest' ? 'rest' : b.map(c => NAME[c]).join(' + ') : 'rest'; }
  else {
    const m = n => planned(add(d, n)).some(e => e.kind === 'match');
    if (m(1)) code = 'P'; else if (m(-1)) code = 'M'; else if (F.BENCHMARKS.includes(d)) code = 'test';
    else code = { 1: 'B', 2: 'A', 3: 'M', 4: 'F', 5: p === 'taper' ? 'T' : m(2) || planned(add(d, 1)).length ? 'C' : 'B', 6: p === 'taper' ? 'T' : 'C', 7: 'rest' }[dow(d)];
  }
  if (code === 'off') return 'off';
  if (code === 'rest') return 'rest';
  if (!code) return '';
  let run = null;
  if (code === 'F') run = 'Midweek run';
  else if (code === 'C') run = 'Long run';
  else if (code === 'T' && dow(d) === 6) run = 'Long run';
  return [run, NAME[code]].filter(Boolean).join(' + ');
}
function newDay(plan, d) {
  const r = dayPlan(plan, d, { weekends: F.WEEKENDS, teamOn: x => planned(x) });
  if (r.feile) return 'feile';
  if (r.fixedRest) return 'fixed-rest';
  if (!r.slots.length) return r.team.length ? '' : r.rest.detail ? 'off' : 'rest';
  return r.slots.map(s => plan.sessions[s.code].name).join(' + ');
}

let changes = blockChanges.slice();
for (let pass = 0; pass < 2; pass++) {
  const res = build(cells(tabs(changes)));
  if (res.errors.length) { console.error(res.errors); process.exit(1); }
  const diff = [];
  for (let d = '2026-11-25'; d <= END; d = add(d, 1)) {
    const a = oldDay(d), b = newDay(res.plan, d);
    if (a !== b) diff.push([d, a, b]);
  }
  if (!diff.length) { console.log(`pass ${pass}: same as today's diary on every day.`, res.summary); console.log(res.warnings.join('\n')); break; }
  if (pass) { console.error('Still different:', diff); process.exit(1); }
  diff.forEach(([d, a]) => {
    if (a === 'off') changes.push({ date: d, session: 'Off', note: 'No training at all. Enjoy Christmas with your family.' });
    else if (a === 'rest' || a === '') changes.push({ date: d, session: 'Off' });
    else a.split(' + ').forEach(s => changes.push({ date: d, session: s }));
  });
  console.log(`pass 0: ${diff.length} day(s) need a change row`);
}

const out = tabs(changes);
const json = JSON.stringify(out);
const file = path.join(here, 'Code.gs');
const gs = fs.readFileSync(file, 'utf8');
const marked = gs.replace(/(\/\/ PREFILL START\n)[\s\S]*(\n\/\/ PREFILL END)/, `$1var PREFILL_ = ${json};$2`);
fs.writeFileSync(file, marked);
console.log('Code.gs updated,', json.length, 'characters of starting content');
