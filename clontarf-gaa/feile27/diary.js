// Clontarf Girls 2012 · Féile 2027 diary: works out each day from the team
// week and the plan, then draws it.
(function () {
  const F = window.FEILE;
  const DAY = 864e5;
  const DOW = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // ---- dates (all ISO yyyy-mm-dd, handled in UTC so days never drift) ----
  const parse = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const add = (d, n) => iso(parse(d) + n * DAY);
  const dow = d => (new Date(parse(d)).getUTCDay() + 6) % 7 + 1; // 1 = Mon
  const within = (d, from, to) => d >= from && d <= to;
  const todayIso = () => { const n = new Date(); return iso(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
  const clamp = d => d < F.VIEW_START ? F.VIEW_START : d > F.FEILE_END ? F.FEILE_END : d;
  const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const longDate = d => `${DOW[dow(d) - 1]} ${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`;

  // ---- team events: CoachSmart first, the planned week where none are set up ----
  // CoachSmart events come from the public team-diary edge function.
  // Any week (Mon to Sun) with at least one CoachSmart event uses only those
  // events; a week with none falls back to the planned pattern in plan.js,
  // flagged "planned".
  const CACHE = 'feile27:cs';
  // The plan published from the coaches' sheet (feile-diary-publish), saved on
  // the phone for offline use. Until the first publish, plan.js is the plan.
  const PKEY = 'feile27:plan';
  let P = null;
  try { P = JSON.parse(localStorage.getItem(PKEY)); } catch (e) {}
  const R = window.FEILE_RULES;
  let cs = null; // { at, byDate: { date: [event] }, weeks: Set of Mondays }
  const monday = d => add(d, 1 - dow(d));

  function useFeed(body, at) {
    const byDate = {}, weeks = new Set();
    (body.events || []).forEach(e => {
      weeks.add(monday(e.date));
      if (!e.cancelled) (byDate[e.date] = byDate[e.date] || []).push(e);
    });
    cs = { at, byDate, weeks };
  }
  try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c) useFeed(c.body, c.at); } catch (e) {}

  function fromCs(e) {
    ['opposition', 'location'].forEach(k => { if (/^tbc$/i.test(e[k] || '')) e[k] = null; });
    const type = (e.type || '').toLowerCase(), code = e.code === 'Hurling' ? 'Camogie' : e.code;
    const snc = /s\s*&\s*c/i.test(`${e.title} ${e.code}`);
    const kind = type === 'match' ? 'match' : snc ? 'snc' : 'team';
    const fallback = kind === 'match' ? (e.opposition ? `Match v ${e.opposition}` : 'Match') : kind === 'snc' ? 'Group S&C' : `${code && code !== '-' ? code + ' training' : 'Team session'}`;
    const title = e.title || fallback;
    const detail = [e.squad, kind === 'match' && e.opposition && !title.toLowerCase().includes(e.opposition.toLowerCase().slice(0, 5)) ? 'v ' + e.opposition : null,
      e.meet ? 'Meet ' + e.meet : null, e.location].filter(Boolean).join(' · ');
    return { date: e.date, start: e.start, end: hhmm(mins(e.start) + 60), kind, title, detail, squad: e.squad, cs: true };
  }

  function plannedEvents(d) {
    const t = F.TEAM, out = [];
    const off = t.off.some(([a, b]) => within(d, a, b));
    if (!off) t.weekly.filter(w => w.dow === dow(d)).forEach(w => out.push({ date: d, ...w }));
    t.matches.filter(m => m.date === d).forEach(m => out.push({ date: d, kind: 'match', end: hhmm(mins(m.start) + 60), detail: 'Planned fixture', ...m }));
    (t.camps || []).filter(c => within(d, c.from, c.to)).forEach(c => out.push({ date: d, kind: 'team', ...c }));
    return out.map(e => ({ ...e, planned: true }));
  }

  function loadTeamEvents(d) {
    const out = cs && cs.weeks.has(monday(d)) ? (cs.byDate[d] || []).map(fromCs) : plannedEvents(d);
    return out.sort((a, b) => mins(a.start) - mins(b.start));
  }

  // Team events from the public team-diary feed; the plan from the newest
  // publish (feile_diary_plan, open to anyone with the link, like the diary).
  const SB = 'https://gyfporsbdftvtakdvukt.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  const FEED = `${SB}/functions/v1/team-diary?code=${F.TEAM_CODE}&from=${F.VIEW_START}&to=${F.FEILE_END}`;
  // feedState: 'loading' until this visit's fetch works, 'ok' after, 'failed'
  // once retries run out. Retries at 3 s, 10 s and 30 s, and again whenever the
  // diary comes back on screen or the phone comes back online.
  let feedState = 'loading', feedTries = 0, feedTimer = null, feedBusy = false;
  const RETRY = [3000, 10000, 30000];
  const withTimeout = (url, opts, ms) => {
    const c = typeof AbortController === 'function' ? new AbortController() : null;
    const t = c && setTimeout(() => c.abort(), ms);
    return fetch(url, c ? { ...opts, signal: c.signal } : opts).finally(() => t && clearTimeout(t));
  };
  let feedErr = '';
  async function refreshFeed() {
    if (feedBusy) return;
    feedBusy = true; clearTimeout(feedTimer);
    // Each source draws the page as soon as it arrives, so a slow or failed
    // one never holds up the other.
    const feed = withTimeout(FEED, { cache: 'no-store' }, 15000).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(body => {
        const at = new Date().toISOString();
        useFeed(body, at);
        feedState = 'ok'; feedTries = 0; feedErr = '';
        try { localStorage.setItem(CACHE, JSON.stringify({ body, at })); } catch (e) {}
      }).catch(e => {
        console.warn('CoachSmart feed unavailable, trying again', e);
        feedErr = (e && (e.name === 'AbortError' ? 'timed out' : e.message)) || String(e);
        if (feedState !== 'ok') {
          if (feedTries < RETRY.length) feedTimer = setTimeout(refreshFeed, RETRY[feedTries++]);
          else feedState = 'failed';
        }
      }).then(safeRender);
    const plan = withTimeout(`${SB}/rest/v1/rpc/feile_diary_plan`, { method: 'POST', cache: 'no-store', headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }, body: '{}' }, 15000)
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(plan => {
          P = plan && plan.days ? plan : null;
          try { if (P) localStorage.setItem(PKEY, JSON.stringify(P)); else localStorage.removeItem(PKEY); } catch (e) {}
        }).catch(e => console.warn('Published plan unavailable, using the saved copy', e)).then(safeRender);
    await Promise.all([feed, plan]);
    feedBusy = false;
  }
  // Never leave "Loading" on screen for long: after 25 s with no answer the
  // diary says the sessions didn't load (and keeps trying in the background).
  setTimeout(() => { if (feedState === 'loading') { feedState = 'failed'; feedErr = feedErr || 'no answer'; safeRender(); } }, 25000);
  let lastRefresh = Date.now();
  const again = () => { if (Date.now() - lastRefresh < 5000) return; lastRefresh = Date.now(); feedTries = 0; refreshFeed(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') again(); });
  window.addEventListener('online', again);
  window.addEventListener('pageshow', e => { if (e.persisted) again(); });

  const phaseOf = d => {
    if (!P) return F.PHASES.find(p => within(d, p.from, p.to)) || F.PHASES[0];
    const p = P.phases.find(x => within(d, x.from, x.to)) || P.phases[0];
    const w = F.WEEKENDS.find(x => within(d, x.from, x.to));
    return { name: w ? w.name : p.name, aim: p.aim, key: w ? 'feile' : '', code: w && w.code };
  };
  const holidayOf = d => F.HOLIDAYS.find(h => within(d, h.from, h.to));
  // The next Féile weekend still to come on day d (football first, then camogie).
  const nextWeekend = d => F.WEEKENDS.find(w => d <= w.to) || F.WEEKENDS[F.WEEKENDS.length - 1];
  const daysTo = (w, d) => Math.round((parse(w.from) - parse(d)) / DAY);

  // ---- what to do at home on a day ----
  // Worked out from the team sessions around the day: light the day before a
  // match, recovery the day after, the long run on the last free day before
  // the weekend, and nothing extra on a day with a team session.
  function homeFor(d, team) {
    const p = phaseOf(d).key;
    const toFeile = daysTo(nextWeekend(d), d);
    if (p === 'feile') return 'feile';
    if (toFeile <= 2) return 'rest';
    // The two days after a Féile weekend are for recovery.
    if (F.WEEKENDS.some(w => d > w.to && d <= add(w.to, 2))) return 'rest';
    if (team.length) return null;
    if (F.BLOCK[d]) return 'block';
    const ev = n => loadTeamEvents(add(d, n));
    const matchIn = n => ev(n).some(e => e.kind === 'match');
    if (matchIn(1)) return 'P';
    if (matchIn(-1)) return 'M';
    if (F.BENCHMARKS.includes(d)) return 'test';
    switch (dow(d)) {
      case 1: return 'B';
      case 2: return 'A';
      case 3: return 'M';
      case 4: return 'F';
      // A match or team session at the weekend: the long run moves to Friday.
      case 5: return p === 'taper' ? 'T' : matchIn(2) || ev(1).length ? 'C' : 'B';
      case 6: return p === 'taper' ? 'T' : 'C';
      default: return 'rest';
    }
  }

  function sessionFor(code, p) {
    if (code === 'F') {
      const a = F.session('A', p);
      return { code: 'F', name: 'Skills night', sub: 'Football wall ball + mobility', blocks: [a.blocks[2], F.session('M', p).blocks[0]], mins: 23 };
    }
    return F.session(code, p);
  }

  // ---- the run for a day, if there is one ----
  function runFor(d, code, team, phase) {
    if (team.length || !code) return null;
    let day = null;
    if (code === 'F') day = 'thu';
    else if (code === 'C') day = 'sat';
    else if (code === 'T' && dow(d) === 6) day = 'sat';
    if (!day) return null;
    const from = monday(phase.from > F.PLAN_START ? phase.from : F.PLAN_START);
    const week = Math.floor((parse(d) - parse(from)) / DAY / 7);
    return F.run(day, phase.key, week);
  }

  // ---- development groups, picked by the girl and saved on this phone only ----
  // Stored as 'football:ball', 'camogie:score' ... Nothing about them leaves the phone.
  const GKEY = 'feile27:groups';
  let myGroups = (() => { try { return JSON.parse(localStorage.getItem(GKEY)) || []; } catch (e) { return []; } })();
  // Christmas block: hand-eye days carry the football groups, quick-feet days the camogie ones.
  const CODES = [{ code: 'football', name: 'Football', days: ['A', 'F', 'HE'] }, { code: 'camogie', name: 'Camogie', days: ['B', 'C', 'QF'] }];
  function toggleGroup(key) {
    myGroups = myGroups.includes(key) ? myGroups.filter(k => k !== key) : myGroups.concat(key);
    try { localStorage.setItem(GKEY, JSON.stringify(myGroups)); } catch (e) {}
  }
  // One 10-minute drill per picked group of that code, on that code's home nights,
  // until that code's Féile weekend is over.
  function groupWork(d, code) {
    return groupWorkFor(d, CODES.filter(c => c.days.includes(code)).map(c => c.code));
  }
  // codes: 'football' and/or 'camogie', the codes of the day's home sessions.
  // Development groups are not in use (Ken, 14 Dec): no group work, no My groups card.
  const GROUPS_ON = false;
  function groupWorkFor(d, codes) {
    if (!GROUPS_ON) return [];
    const week = Math.floor((parse(d) - parse(monday(F.PLAN_START))) / DAY / 7);
    const out = [];
    CODES.forEach(c => {
      if (!codes.includes(c.code)) return;
      const wk = F.WEEKENDS.find(w => w.code === c.code);
      if (wk && d > wk.to) return;
      F.GROUPS.forEach(g => {
        if (!myGroups.includes(c.code + ':' + g.id)) return;
        const b = F.groupDrill(c.code, g.id, week);
        if (b) out.push({ name: b.title, sub: `${c.name} · ${g.name}`, mins: b.mins, blocks: [b] });
      });
    });
    return out;
  }

  // ---- the day's timeline, from the plan published from the coaches' sheet ----
  function planDayPublished(d) {
    const phase = phaseOf(d), hol = holidayOf(d), team = loadTeamEvents(d);
    const r = R.dayPlan(P, d, { weekends: F.WEEKENDS, teamOn: loadTeamEvents });
    const items = [], tags = [];
    if (r.feile) {
      items.push({ t: '09:30', kind: 'match', title: phase.name + ' games', detail: 'Warm up with the team. Be proud of all the work you did.' });
      return { d, phase, hol, team, items, tags: [{ k: 'match', t: phase.name }], notes: [] };
    }
    team.forEach(e => items.push({ t: e.start, end: e.end, kind: e.kind, title: e.title, detail: e.detail, planned: e.planned }));
    let at = dow(d) >= 6 ? 10 * 60 + 30 : 18 * 60 + 30;
    const codes = [];
    (r.slots || []).forEach(s => {
      const S = P.sessions[s.code];
      const kind = S.kind === 'run' ? 'run' : 'home';
      const t = /^\d\d:\d\d$/.test(s.t) ? s.t : hhmm(at);
      const len = S.mins || 30;
      items.push({ t, end: S.mins ? hhmm(mins(t) + S.mins) : null, fixed: /^\d\d:\d\d$/.test(s.t), kind, title: S.name, detail: [S.sub, s.note].filter(Boolean).join(' · '),
        session: { name: S.name, sub: S.sub, mins: S.mins, blocks: S.blocks } });
      at = Math.max(at, mins(t) + len + (kind === 'run' ? 10 : 5));
      tags.push({ k: kind, t: S.name });
      if (S.group && !codes.includes(S.group)) codes.push(S.group);
    });
    const groups = groupWorkFor(d, codes);
    groups.forEach(g => { items.push({ t: hhmm(at), end: hhmm(at + g.mins), kind: 'group', title: g.name, detail: g.sub, session: g }); at += g.mins; });
    if (groups.length) tags.push({ k: 'group', t: groups.length === 1 ? 'Group work' : `Group work x${groups.length}` });
    // A plain rest day with an event on it (like the New Year walk) shows just the event.
    if (r.fixedRest || (r.rest && (r.rest.detail || !((P.extras || {})[d] || []).length))) {
      const off = r.rest && r.rest.detail;
      items.push({ t: 'Any time', kind: 'rest', title: off ? 'Day off' : 'Rest day', detail: off || 'Recovery is training too. A walk or a cycle is fine.' });
      tags.push({ k: 'rest', t: off ? 'Day off' : 'Rest' });
    }
    ((P.extras || {})[d] || []).forEach(x => items.push({ t: x.t, fixed: /^\d/.test(x.t), kind: 'event', title: x.title, detail: x.where }));
    const order = t => /^\d\d:\d\d$/.test(t) ? mins(t) : t === 'Any time' ? -1 : 9999;
    items.sort((a, b) => order(a.t) - order(b.t));
    team.slice().reverse().forEach(e => tags.unshift({ k: e.kind, t: e.title }));
    return { d, phase, hol, team, items, tags, notes: (P.notes || {})[d] || [] };
  }

  // ---- a day of the Christmas block (plan.js BLOCK) ----
  function blockPlan(d, phase, hol, team) {
    const items = [], tags = [], codes = [];
    let at = 0;
    F.blockDay(d).forEach(({ code, t }) => {
      if (code === 'off' || code === 'rest') {
        items.push({ t, kind: 'rest', title: code === 'off' ? 'Day off' : 'Rest day', detail: code === 'off' ? 'No training at all. Enjoy Christmas with your family.' : 'Recovery is training too. A walk or a cycle is fine.' });
        tags.push({ k: 'rest', t: code === 'off' ? 'Day off' : 'Rest' });
        return;
      }
      if (code === 'WALK') {
        items.push({ t, kind: 'event', title: F.WALK.title, detail: F.WALK.detail });
        tags.push({ k: 'event', t: F.WALK.title });
        return;
      }
      const s = F.session(code, phase.key, d);
      items.push({ t, end: hhmm(mins(t) + s.mins), kind: s.kind, title: s.name, detail: s.sub, session: s, fixed: code === 'PR' });
      tags.push({ k: s.kind, t: s.name });
      at = Math.max(at, mins(t) + s.mins + 5);
      CODES.forEach(c => { if (c.days.includes(code) && !codes.includes(c.code)) codes.push(c.code); });
    });
    const groups = groupWorkFor(d, codes);
    groups.forEach(g => { items.push({ t: hhmm(at), end: hhmm(at + g.mins), kind: 'group', title: g.name, detail: g.sub, session: g }); at += g.mins; });
    if (groups.length) tags.push({ k: 'group', t: groups.length === 1 ? 'Group work' : `Group work x${groups.length}` });
    const order = t => /^\d\d:\d\d$/.test(t) ? mins(t) : t === 'Any time' ? -1 : 9999;
    items.sort((a, b) => order(a.t) - order(b.t));
    return { d, phase, hol, team, code: 'block', items, tags };
  }

  // ---- the day's timeline ----
  // Times show only where they matter: team sessions, matches, and anything
  // with a set time (like parkrun). Home work can be done whenever suits.
  // After the Christmas block (F.PLAN_END) the diary shows only CoachSmart events.
  const AFTER = { key: 'later', name: 'After Christmas', aim: '' };
  const afterPlan = d => d > F.PLAN_END;
  function csOnlyDay(d) {
    const team = cs && cs.weeks.has(monday(d)) ? (cs.byDate[d] || []).map(fromCs).sort((a, b) => mins(a.start) - mins(b.start)) : [];
    const items = team.map(e => ({ t: e.start, end: e.end, kind: e.kind, title: e.title, detail: e.detail }));
    // Never say "Rest" before this visit has heard from CoachSmart.
    if (!items.length && feedState === 'loading') items.push({ t: '', kind: 'wait', title: 'Loading team sessions…', detail: 'Checking CoachSmart for team sessions on this day.' });
    if (!items.length && feedState === 'failed') items.push({ t: '', kind: 'wait', title: 'Team sessions not loaded', detail: "The diary couldn't reach CoachSmart. Check your connection, then close and reopen the diary." });
    return { d, phase: AFTER, hol: null, team, code: 'later', items, tags: team.map(e => ({ k: e.kind, t: e.title })) };
  }
  function planDay(d) {
    const plan = afterPlan(d) ? csOnlyDay(d) : planDayRaw(d);
    plan.items.forEach(i => { if (!i.fixed && !['team', 'snc', 'match'].includes(i.kind)) { i.t = ''; i.end = null; } });
    return plan;
  }
  function planDayRaw(d) {
    if (P) return planDayPublished(d);
    const phase = phaseOf(d), hol = holidayOf(d), team = loadTeamEvents(d);
    const code = homeFor(d, team);
    if (code === 'block') return blockPlan(d, phase, hol, team);
    const sess = code && code !== 'rest' && code !== 'off' ? sessionFor(code, phase.key) : null;
    const items = [];

    if (code === 'feile') {
      items.push({ t: '09:30', kind: 'match', title: phase.name + ' games', detail: 'Warm up with the team. Be proud of all the work you did.' });
      return { d, phase, hol, team, code, items, tags: [{ k: 'match', t: phase.name }] };
    }

    team.forEach(e => items.push({ t: e.start, end: e.end, kind: e.kind, title: e.title, detail: e.detail, planned: e.planned }));
    const run = runFor(d, code, team, phase);
    // School days: everything happens in the evening. Weekends: mid-morning.
    let at = dow(d) >= 6 ? 10 * 60 + 30 : 18 * 60 + 30;
    if (run) {
      items.push({ t: hhmm(at), end: hhmm(at + run.mins), kind: 'run', title: run.name, detail: run.sub, session: run });
      at += run.mins + 10;
    }
    if (sess) { items.push({ t: hhmm(at), end: hhmm(at + sess.mins), kind: 'home', title: sess.name, detail: sess.sub, session: sess }); at += sess.mins + 5; }
    const groups = groupWork(d, code);
    groups.forEach(g => { items.push({ t: hhmm(at), end: hhmm(at + g.mins), kind: 'group', title: g.name, detail: g.sub, session: g }); at += g.mins; });
    if (code === 'rest' || code === 'off') {
      items.push({ t: 'Any time', kind: 'rest', title: code === 'off' ? 'Day off' : 'Rest day', detail: code === 'off' ? 'No training at all. Enjoy Christmas with your family.' : 'Recovery is training too. A walk or a cycle is fine.' });
    }

    const order = t => /^\d\d:\d\d$/.test(t) ? mins(t) : t === 'Any time' ? -1 : 9999;
    items.sort((a, b) => order(a.t) - order(b.t));

    const tags = [];
    team.forEach(e => tags.push({ k: e.kind, t: e.title }));
    if (run) tags.push({ k: 'run', t: run.name });
    if (sess) tags.push({ k: 'home', t: sess.name });
    if (groups.length) tags.push({ k: 'group', t: groups.length === 1 ? 'Group work' : `Group work x${groups.length}` });
    if (code === 'rest') tags.push({ k: 'rest', t: 'Rest' });
    if (code === 'off') tags.push({ k: 'rest', t: 'Day off' });
    return { d, phase, hol, team, code, items, tags };
  }

  // ---- ticks, saved on this phone only ----
  const KEY = 'feile27';
  const store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
  const ticked = (d, id) => !!(store[d] && store[d][id]);
  function toggle(d, id) {
    store[d] = store[d] || {};
    if (store[d][id]) delete store[d][id]; else store[d][id] = 1;
    save();
  }
  const dayTicks = plan => {
    const ids = afterPlan(plan.d) ? [] : F.habitsFor(plan.d).map(h => 'h:' + h.id);
    plan.items.filter(i => i.session || i.kind === 'team' || i.kind === 'snc' || i.kind === 'match').forEach((i, n) => ids.push('i:' + n));
    return { total: ids.length, done: ids.filter(id => ticked(plan.d, id)).length };
  };

  // ---- drawing ----
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ICON = { team: '⚑', snc: '◆', match: '★', run: '➜', home: '⌂', group: '◎', rest: '☾', event: 'i', wait: '…' };
  let current = clamp(new URLSearchParams(location.search).get('d') || todayIso());
  const openSessions = new Set();

  function hero() {
    const today = todayIso();
    const p = phaseOf(clamp(today));
    // One countdown per weekend, side by side: both matter just as much.
    $('#counts').innerHTML = F.WEEKENDS.map(w => {
      const left = daysTo(w, today);
      const n = today > w.to ? '✓' : left <= 0 ? 'Now' : left;
      const label = today > w.to ? 'done' : left <= 0 ? 'Féile' : left === 1 ? 'day to go' : 'days to go';
      return `<div class="count ${w.code}"><i>${w.code === 'football' ? 'Football' : 'Camogie'}</i><b>${n}</b><span>${label}</span></div>`;
    }).join('');
    $('#phase').textContent = p.name;
  }

  function strip() {
    const mon = add(current, 1 - dow(current));
    const today = todayIso();
    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = add(mon, i);
      const inRange = within(d, F.VIEW_START, F.FEILE_END);
      const plan = inRange ? planDay(d) : null;
      const dots = plan ? [...new Set(plan.tags.map(t => t.k))].slice(0, 3).map(k => `<i class="dot k-${k}"></i>`).join('') : '';
      const t = plan ? dayTicks(plan) : null;
      const done = t && t.total && t.done === t.total;
      html += `<button class="day${d === current ? ' on' : ''}${d === today ? ' today' : ''}${done ? ' done' : ''}" data-d="${d}" ${inRange ? '' : 'disabled'} aria-label="${longDate(d)}">
        <span class="dw">${DOW[i].slice(0, 3)}</span><span class="dn">${+d.slice(8)}</span><span class="dots">${dots}</span></button>`;
    }
    $('#days').innerHTML = html;
    const sun = add(mon, 6);
    $('#week-label').textContent = `${+mon.slice(8)} ${MON[+mon.slice(5, 7) - 1].slice(0, 3)} to ${+sun.slice(8)} ${MON[+sun.slice(5, 7) - 1].slice(0, 3)}`;
    $('#prev').disabled = add(mon, -1) < F.VIEW_START;
    $('#next').disabled = add(mon, 7) > F.FEILE_END;
  }

  // No video links (Ken, 14 Dec): the description is the guide.
  function watchLink() { return ''; }
  function watchLinkUnused(name, url) {
    const w = url ? { url, by: /youtube/i.test(url) ? 'YouTube' : 'GAA Activate' } : F.watch(name);
    return w ? `<a class="watch" href="${esc(w.url)}" target="_blank" rel="noopener" title="${w.by}">▶ Watch</a>` : '';
  }

  function sessionHtml(d, sess, idx) {
    return sess.blocks.map((b, bi) => `<div class="block"><div class="bh"><b>${esc(b.title)}</b>${b.mins ? `<span>${b.mins} min</span>` : ''}</div>
      ${b.note ? `<p class="bn">${esc(b.note)}</p>` : ''}
      <ul>${b.items.map((x, xi) => { const id = `x:${idx}:${bi}:${xi}`; return `<li><label><input type="checkbox" data-tick="${id}" ${ticked(d, id) ? 'checked' : ''}><span><b>${esc(x.n)}</b><small>${esc(x.d)}</small></span></label>${watchLink(x.n, x.v)}</li>`; }).join('')}</ul></div>`).join('');
  }

  function dayView() {
    const plan = planDay(current);
    const d = current;
    const tip = F.FOOD_TIPS[Math.round(parse(d) / DAY) % F.FOOD_TIPS.length];
    const nw = nextWeekend(d), toFeile = daysTo(nw, d);
    const challenge = afterPlan(d) ? null : F.challengeOf(d);
    let tickIdx = 0;

    const rows = plan.items.map(it => {
      const tickable = it.session || it.kind === 'team' || it.kind === 'snc' || it.kind === 'match';
      const id = tickable ? 'i:' + (tickIdx++) : null;
      const okey = d + ':' + id;
      const open = it.session && openSessions.has(okey);
      return `<li class="row k-${it.kind}">
        <div class="tm">${esc(it.t)}${it.end ? `<small>${esc(it.end)}</small>` : ''}</div>
        <div class="ev"><div class="ic">${ICON[it.kind] || '•'}</div><div class="tx">
          <div class="tt">${esc(it.title)}${it.planned ? ' <span class="pl">Planned</span>' : ''}${it.session && it.session.mins ? ` <span class="mins">${it.session.mins} min</span>` : ''}</div>
          ${it.detail ? `<div class="td">${esc(it.detail)}</div>` : ''}
          ${it.session ? `<button class="more" data-open="${okey}">${open ? 'Hide' : 'Show what to do'}</button>` : ''}
        </div>
        ${id ? `<label class="chk" title="Done"><input type="checkbox" data-tick="${id}" ${ticked(d, id) ? 'checked' : ''}><span></span></label>` : ''}</div>
        ${open ? `<div class="sess">${sessionHtml(d, it.session, id)}</div>` : ''}
      </li>`;
    }).join('');

    const t = dayTicks(plan);
    $('#day').innerHTML = `
      <div class="page">
        <div class="ph">
          <div><div class="pd">${esc(longDate(d))}</div>
          <div class="pm">${esc(plan.phase.name)}${plan.hol ? ' · ' + esc(plan.hol.name) : ''}${toFeile > 0 ? ` · ${toFeile} days to ${esc(nw.name)}` : ''}</div></div>
          ${t.total ? `<div class="score" aria-label="${t.done} of ${t.total} done"><b>${t.done}</b>/${t.total}</div>` : ''}
        </div>
        <div class="tags">${plan.tags.map(x => `<span class="tag k-${x.k}">${esc(x.t)}</span>`).join('')}</div>
        ${plan.phase.key === 'feile' || !plan.phase.aim ? '' : `<p class="aim">${esc(plan.phase.aim)}</p>`}
        <ol class="timeline">${rows}</ol>
      </div>
      ${plan.notes && plan.notes.length ? `<section class="card coach"><h2>From your coaches</h2>${plan.notes.map(n => `<p>${esc(n)}</p>`).join('')}</section>` : ''}
      ${challenge ? `<section class="card ch"><h2>Challenge of the day</h2><p>${esc(challenge)}</p><label class="hab"><input type="checkbox" data-tick="ch" ${ticked(d, 'ch') ? 'checked' : ''}><span>Done it</span></label></section>` : ''}
      ${groupsCard()}
      ${afterPlan(d) ? '' : `<section class="card"><h2>Today's habits</h2>
        ${F.habitsFor(d).map(h => `<label class="hab"><input type="checkbox" data-tick="h:${h.id}" ${ticked(d, 'h:' + h.id) ? 'checked' : ''}><span><b>${esc(h.n)}</b><small>${esc(h.d)}</small></span></label>${h.v ? watchLink(h.n, h.v) : ''}`).join('')}
      </section>`}
      <section class="card food"><h2>Eating well</h2><p class="tip">${esc(tip)}</p>
        <p><a href="fuel/">Open the full Fuel for Féile guide ›</a></p><details><summary>What good eating looks like</summary><ul>${F.EATING.map(x => `<li><b>${esc(x.t)}.</b> ${esc(x.d)}</li>`).join('')}</ul></details>
      </section>`;
  }

  function groupsCard() {
    if (!GROUPS_ON) return '';
    const n = myGroups.length;
    return `<section class="card groups"><h2>My groups</h2>
      <p class="gn">${n ? 'Your group exercises show on your home nights: football groups with the football sessions, camogie groups with the camogie ones.' : 'Your player card says which development groups you are in. Tap the same ones here and their 10-minute exercises join your plan.'}</p>
      ${CODES.map(c => `<div class="gc"><b>${c.name}</b><div class="gchips">${F.GROUPS.map(g => { const k = c.code + ':' + g.id, on = myGroups.includes(k);
        return `<button type="button" class="gchip${on ? ' on' : ''}" data-group="${k}" aria-pressed="${on}" title="${esc(g.about)}">${esc(g.name)}</button>`; }).join('')}</div></div>`).join('')}
      <p class="gs">Saved on this phone only. Nobody else can see which groups you picked.</p>
    </section>`;
  }

  function weekView() {
    const mon = add(current, 1 - dow(current));
    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = add(mon, i);
      if (!within(d, F.VIEW_START, F.FEILE_END)) continue;
      const p = planDay(d);
      const main = p.items.filter(x => ['team', 'snc', 'match', 'run', 'home', 'group', 'rest', 'event', 'wait'].includes(x.kind));
      html += `<button class="wk${d === current ? ' on' : ''}" data-d="${d}"><span class="wd">${DOW[i].slice(0, 3)} ${+d.slice(8)}</span><span class="wl">${main.map(x => `<span class="k-${x.kind}">${ICON[x.kind]} ${esc(x.title)}${/^\d/.test(x.t) ? ' · ' + x.t : ''}</span>`).join('') || '<span class="k-rest">Rest</span>'}</span></button>`;
    }
    $('#week').innerHTML = html;
  }

  function feedNote() {
    const el = $('#feed'); if (!el) return;
    const pub = P && P.published_at ? ` Home plan from the coaches, published ${new Date(P.published_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' })}.` : '';
    if (feedState === 'loading' && !cs) { el.textContent = 'Loading team sessions from CoachSmart…' + pub; return; }
    if (feedState === 'failed') { el.textContent = `Couldn't reach CoachSmart just now (${feedErr || 'unknown'}). Check your connection, then close and reopen the diary.` + pub + (renderErr ? ` [${renderErr}]` : ''); return; }
    if (!cs) { el.textContent = pub.trim(); return; }
    const t = new Date(cs.at);
    el.textContent = `Team sessions from CoachSmart, updated ${t.toLocaleDateString('en-IE', { day: 'numeric', month: 'short' })} at ${t.toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit' })}. Weeks with nothing set up yet show the planned week.${pub}`;
  }

  function render() {
    // One part failing must never stop the rest of the page drawing.
    [hero, strip, dayView, weekView, feedNote].forEach(f => { try { f(); } catch (e) { console.error(e); renderErr = renderErr || (f.name + ': ' + (e && e.message)); } });
    try { const u = new URL(location.href); u.searchParams.set('d', current); history.replaceState(null, '', u); } catch (e) {}
  }
  let renderErr = '';
  function safeRender() { try { render(); } catch (e) { console.error(e); } }

  document.addEventListener('click', e => {
    const day = e.target.closest('[data-d]');
    if (day && !day.disabled) { current = day.dataset.d; render(); return; }
    const grp = e.target.closest('[data-group]');
    if (grp) { toggleGroup(grp.dataset.group); render(); return; }
    const more = e.target.closest('[data-open]');
    if (more) { const k = more.dataset.open; openSessions.has(k) ? openSessions.delete(k) : openSessions.add(k); dayView(); return; }
    if (e.target.closest('#prev')) { current = clamp(add(current, -7)); render(); }
    if (e.target.closest('#next')) { current = clamp(add(current, 7)); render(); }
    if (e.target.closest('#today')) { current = clamp(todayIso()); render(); }
  });
  document.addEventListener('change', e => {
    const id = e.target.dataset && e.target.dataset.tick;
    if (!id) return;
    toggle(current, id);
    const plan = planDay(current), t = dayTicks(plan);
    const s = document.querySelector('.score'); if (s) s.innerHTML = `<b>${t.done}</b>/${t.total}`;
    strip();
  });
  let x0 = null;
  document.addEventListener('touchstart', e => { if (e.target.closest('.page')) x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 70) { current = clamp(add(current, dx < 0 ? 1 : -1)); render(); }
  }, { passive: true });

  refreshFeed();
  safeRender();
  window.FEILE_DIARY = { planDay, loadTeamEvents };
})();
