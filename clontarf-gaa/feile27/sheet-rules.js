// Clontarf Girls 2012 · Féile 2027 diary: the fixed rules applied to the plan
// published from the coaches' sheet (feile-diary-publish). The sheet gives each
// day's sessions; these rules fit them around the team's CoachSmart events and
// the two Féile weekends. Also used by tools/feile-diary-sheet/prefill.mjs to
// check the sheet gives the same days as before.
(function (root) {
  const DAY = 864e5;
  const parse = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const add = (d, n) => iso(parse(d) + n * DAY);
  const dow = d => (new Date(parse(d)).getUTCDay() + 6) % 7 + 1; // 1 = Mon

  // P: the published plan. env.weekends: the Féile weekends ({from, to}).
  // env.teamOn(d): the team's events on day d ({kind: 'team' | 'snc' | 'match'}).
  // Returns { feile } on a Féile weekend, { fixedRest } on the rest days around
  // one, otherwise { team, slots, rest, week }: slots are the day's sessions
  // ({t, code, note}), rest the rest slot when there are none and no team event.
  function dayPlan(P, d, env) {
    const W = env.weekends;
    if (W.some(w => d >= w.from && d <= w.to)) return { feile: true };
    const next = W.find(w => d <= w.to) || W[W.length - 1];
    const toF = Math.round((parse(next.from) - parse(d)) / DAY);
    if ((toF >= 0 && toF <= 2) || W.some(w => d > w.to && d <= add(w.to, 2))) return { fixedRest: true };
    const team = env.teamOn(d);
    const week = Math.floor((parse(d) - parse(P.start)) / DAY / 7);
    let slots = (P.days || {})[d] || [];
    const named = n => { const k = (P.byWeek[n] || [])[Math.max(0, Math.min(week, P.weeks - 1))]; return k ? [{ t: 'Any time', code: k }] : null; };
    if (!slots.some(s => s.change)) {
      const match = n => env.teamOn(add(d, n)).some(e => e.kind === 'match');
      if (team.length) slots = [];
      else if (match(1) && named('match prep')) slots = named('match prep');
      else if (match(-1) && named('mobility')) slots = named('mobility');
      else if (dow(d) === 5 && (match(2) || env.teamOn(add(d, 1)).length) && P.days[add(d, 1)]) slots = P.days[add(d, 1)].filter(s => !s.change);
    }
    const sessions = slots.filter(s => s.code && P.sessions[s.code]);
    const rest = sessions.length || team.length ? null : (slots.find(s => s.kind === 'rest') || { detail: '' });
    return { team, slots: sessions, rest, week };
  }
  root.FEILE_RULES = { dayPlan };
})(typeof window !== 'undefined' ? window : globalThis);
