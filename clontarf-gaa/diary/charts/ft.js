// Fitness testing charts, shared by the coach dashboard's Testing tab and the
// players' My tests. Loaded only for a team that is testing (see testing.js and
// extras/tests.js), so a team that isn't testing never gets this file.
//
//   FTCharts.squad(el, H, dayId, opts)     coaches: the whole squad on one test day
//   FTCharts.player(el, P, opts)           one player (coach view or the player's own)
//
// H is the diary-tests 'history' answer. P is built with FTCharts.fromHistory(H, dayId, member)
// for coaches, or FTCharts.fromMe(me, member) for a player, who only ever gets their own
// results plus squad averages and spreads (never a team-mate's result or name).
// Nothing here is specific to one club: tests come from the team's own battery, and
// bodyweight is the team's kg test that isn't scored.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const short = d => `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`;
  const mon = d => MON[+d.slice(5, 7) - 1];
  const r1 = x => Math.round(x * 10) / 10;
  const avg = a => { a = a.filter(x => typeof x === 'number'); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : undefined; };
  const ord = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const lst = a => a.length < 2 ? a.join('') : a.length <= 5 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a.slice(0, 5).join(', ') + ` and ${a.length - 5} more`;
  const dirOf = t => (t.better === 'lower' ? -1 : 1);
  const unit = t => (t.unit === 'm:ss' ? '' : ' ' + (t.unit === 'points' ? 'pts' : t.unit));
  const fmt = (t, v) => {
    if (typeof v !== 'number') return '–';
    if (t.unit === 'm:ss') { const s = Math.round(v); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    return v.toFixed(t.decimals ?? 1);
  };
  const fu = (t, v) => fmt(t, v) + unit(t);
  const dlt = (t, d) => { const a = Math.abs(d); return t.unit === 'm:ss' ? (a >= 60 ? fmt(t, a) : Math.round(a) + ' s') : a.toFixed(t.decimals ?? 1) + unit(t); };
  const sgn = (v, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  const initials = n => String(n).split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();

  // Which part of fitness a test measures, from its unit and name (good enough to group;
  // the club's own names don't need to match anything exactly).
  function areaOf(t) {
    const n = (t.name || '').toLowerCase();
    if (t.unit === 'm:ss' || /\bkm\b|yo-?yo|beep|bronco|shuttle run|endurance|aerobic|time trial/.test(n)) return 'Engine';
    if (t.unit === 's' || t.unit === 'cm' || /sprint|jump|cmj|agility|speed|broad/.test(n)) return 'Speed and power';
    if (['kg', 'points', 'reps'].includes(t.unit) || /press|lift|chin|pull|squat|hex|dead|strength/.test(n)) return 'Strength';
    return 'Other';
  }
  const AREA_NOTE = { 'Speed and power': 'sprints and jumps', Strength: 'lifts and chin-ups', Engine: 'running fitness', Other: 'other tests' };
  // Metres in a run's name ("1 km time trial", "400 m"), for the race view.
  function metres(t) { const m = /(\d+(?:\.\d+)?)\s*(km|m)\b/i.exec(t.name || ''); return m && t.unit === 'm:ss' ? +m[1] * (m[2].toLowerCase() === 'km' ? 1000 : 1) : null; }

  // ---------------------------------------------------------------- tooltip and svg
  let tip = null;
  function hover(node, text) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'ft-tip'; document.body.appendChild(tip); }
    node.addEventListener('pointerenter', () => { tip.textContent = text; tip.style.display = 'block'; });
    node.addEventListener('pointermove', e => { tip.style.left = Math.min(e.clientX + 12, innerWidth - 250) + 'px'; tip.style.top = e.clientY + 12 + 'px'; });
    node.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
  }
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, at, parent, text) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function nice(lo, hi, n) { const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(m => m * p).find(v => v >= raw), out = []; for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(6)); return out; }
  function lin(pts) { const mx = avg(pts.map(o => o.x)), my = avg(pts.map(o => o.y)); let a = 0, b = 0, c = 0; pts.forEach(o => { a += (o.x - mx) * (o.y - my); b += (o.x - mx) ** 2; c += (o.y - my) ** 2; }); const m = b ? a / b : 0; return { m, c: my - m * mx, r: b && c ? a / Math.sqrt(b * c) : 0 }; }
  const svgW = svg => Math.max(280, svg.clientWidth || svg.parentNode.clientWidth || 520);

  // ---------------------------------------------------------------- small pictures for the SWOT
  const pos01 = (v, lo, hi, dir) => { const f = (v - lo) / ((hi - lo) || 1); return Math.max(2, Math.min(98, 100 * (dir > 0 ? f : 1 - f))); };
  const V = {
    meter: (n, N, bad) => N > 40 ? `<div class="ft-mtr"><b style="width:${100 * n / N}%" class="${bad ? 'r' : ''}"></b></div>` : `<div class="ft-dots">${Array.from({ length: N }, (_, i) => `<i class="${i < n ? (bad ? 'r' : 'on') : ''}"></i>`).join('')}</div>`,
    people: (ids, name) => `<div class="ft-ppl">${ids.slice(0, 8).map(p => `<button type="button" data-ftp="${esc(p)}" title="${esc(name(p))}">${esc(initials(name(p)))}</button>`).join('')}${ids.length > 8 ? `<span>+${ids.length - 8}</span>` : ''}</div>`,
    // The squad on one test: team-mates as faint dots (coaches only) or the middle half as a band.
    dist: (t, o) => {
      const xs = o.dots || [], d = dirOf(t), refs = o.refs || [], pool = [...xs, ...refs.map(r => r[0]), o.mine, o.lo, o.hi].filter(x => typeof x === 'number');
      if (pool.length < 2) return '';
      const lo = Math.min(...pool), hi = Math.max(...pool), P = v => pos01(v, lo, hi, d);
      const rs = refs.filter(r => typeof r[0] === 'number').map(r => [P(r[0]), r[1]]).sort((a, b) => a[0] - b[0]);
      return `<div class="ft-ds"><span class="ln"></span>${o.q1 !== undefined ? `<span class="iq" style="left:${Math.min(P(o.q1), P(o.q3))}%;width:${Math.abs(P(o.q3) - P(o.q1))}%"></span>` : ''}${xs.map(x => `<span class="d" style="left:${P(x)}%"></span>`).join('')}${rs.map(([x, l], i) => { const close = rs.length > 1 && Math.abs(rs[1][0] - rs[0][0]) < 12, tr = close ? (i ? 'translateX(4px)' : 'translateX(calc(-100% - 4px))') : 'translateX(-50%)'; return `<span class="rf" style="left:${x}%"></span><span class="rl" style="left:${x}%;transform:${tr}">${esc(l)}</span>`; }).join('')}${typeof o.mine === 'number' ? `<span class="me" style="left:${P(o.mine)}%"></span>` : ''}<span class="e0">worse</span><span class="e1">better</span></div>`;
    },
    vs: (rows, dir, lo, hi) => `<div class="ft-vs">${rows.map(([l, v, txt, me]) => `<div><span>${esc(l)}</span><i><u class="${me ? 'me' : ''}" style="width:${pos01(v, lo, hi, dir)}%"></u></i><b>${esc(txt)}</b></div>`).join('')}</div>`,
    spark: (vals, labs, dir) => {
      const W = 150, H = 40, lo = Math.min(...vals), hi = Math.max(...vals), x = i => 10 + i * (W - 20) / Math.max(1, vals.length - 1), y = v => { const g = (v - lo) / ((hi - lo) || 1); return 8 + (H - 16) * (dir > 0 ? 1 - g : g); };
      const good = dir * (vals[vals.length - 1] - vals[0]) >= 0, c = good ? 'var(--navy)' : 'var(--red)';
      return `<svg class="ft-spk" viewBox="0 0 ${W} ${H + 14}" style="max-width:${W}px" aria-hidden="true"><polyline points="${vals.map((v, i) => x(i) + ',' + y(v)).join(' ')}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>${vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${i === vals.length - 1 ? 5 : 3.5}" fill="${c}"/><text x="${x(i)}" y="${H + 12}" text-anchor="middle">${esc(labs[i])}</text>`).join('')}</svg>`;
    }
  };
  const it = (big, head, note, viz = '') => ({ big, head, note, viz });
  const ICO = ['▲', '▼', '➚', '!'];
  function swotHtml(q, squad) {
    const H = [['Strengths', squad ? 'What the squad does well' : 'What this player does well'], ['Weaknesses', squad ? 'Where the squad is short' : 'Where this player is short'], ['Opportunities', 'The quickest gains from here'], ['Threats', 'Risks to keep an eye on']];
    return `<div class="ft-sw">${H.map(([h, sub], i) => `<div class="q${i}"><div class="sh"><span class="ic" aria-hidden="true">${ICO[i]}</span><div><h3>${h} <em>${q[i].length}</em></h3><small>${sub}</small></div></div>${q[i].map(x => `<div class="si"><div class="bg">${esc(x.big)}</div><div class="tx"><b>${esc(x.head)}</b>${x.viz}<p>${esc(x.note)}</p></div></div>`).join('') || '<p class="none">Nothing flagged from these results.</p>'}</div>`).join('')}</div>`;
  }

  // ---------------------------------------------------------------- squad model (coaches)
  function squadModel(H, dayId) {
    const tests = H.tests, scored = tests.filter(t => t.scored), bwT = tests.find(t => t.unit === 'kg' && t.better === 'none') || null;
    const done = H.days.filter(d => d.done && d.players && Object.keys(d.players).length);
    const D = done.find(d => d.id === dayId) || done[done.length - 1];
    if (!D) return null;
    const before = done.filter(d => d.day < D.day);
    const onDay = t => D.tests.includes(t.id);
    const dayTests = scored.filter(onDay);
    const names = {}; H.roster.forEach(r => { names[r.member_id] = r.name; });
    const name = m => names[m] || 'Player';
    const P = D.players, ranked = Object.keys(P).filter(m => typeof P[m].avg === 'number').sort((a, b) => (P[a].rank ?? 1e9) - (P[b].rank ?? 1e9));
    // Earliest day that had each test (for change since the start), and the last one before.
    const firstWith = t => before.find(d => d.tests.includes(t.id) && d.players);
    const lastWith = t => [...before].reverse().find(d => d.tests.includes(t.id) && d.players);
    const val = (d, m, t) => d && d.players && d.players[m] && d.players[m].values ? d.players[m].values[t.id] : undefined;
    const areas = [];
    dayTests.forEach(t => { const a = areaOf(t); let g = areas.find(x => x.n === a); if (!g) areas.push(g = { n: a, tests: [] }); g.tests.push(t); });
    const areaScores = m => areas.map((g, i) => ({ i, n: g.n, v: avg(g.tests.map(t => P[m] && P[m].t[t.id])) })).filter(o => o.v !== undefined).sort((a, b) => a.v - b.v);
    const sh = D.shape || { spread: {}, size: {}, tot: null, bw: null };
    const lifts = scored.filter(t => sh.size && sh.size[t.id]);
    const tot = sh.tot;
    const totOf = m => tot && bwT && tot.ids.every(id => typeof val(D, m, { id }) === 'number') ? tot.ids.reduce((a, id) => a + val(D, m, { id }), 0) : undefined;
    const residual = m => { const w = val(D, m, bwT || {}), y = totOf(m); return tot && tot.fit && typeof w === 'number' && typeof y === 'number' ? y - (tot.fit.m * w + tot.fit.c) : undefined; };
    return { H, D, before, done, tests, scored, dayTests, bwT, names, name, P, ranked, firstWith, lastWith, val, areas, areaScores, sh, lifts, tot, totOf, residual };
  }

  function swotSquad(M) {
    const { D, dayTests, P, ranked, name, val, H } = M, S = [], Wk = [], O = [], Th = [], n4 = ranked.length;
    const sq = D.squad, sp = M.sh.spread || {};
    const dotsOf = t => ranked.map(m => val(D, m, t)).filter(x => typeof x === 'number');
    for (const t of dayTests) {
      if (typeof t.ic_avg !== 'number' || !sq[t.id] || !(sq[t.id].sd > 0)) continue;
      const z = dirOf(t) * (sq[t.id].mean - t.ic_avg) / sq[t.id].sd;
      (z < -0.1 ? Wk : S).push(it(fu(t, sq[t.id].mean), `${t.name}: ${z > 0.1 ? 'ahead of' : z < -0.1 ? 'behind' : 'level with'} inter-county`, `Squad average ${fu(t, sq[t.id].mean)} against an inter-county average of ${fu(t, t.ic_avg)}.`, V.dist(t, { dots: dotsOf(t), refs: [[sq[t.id].mean, 'squad'], [t.ic_avg, 'IC']] })));
    }
    const ch = dayTests.map(t => {
      const F = M.firstWith(t); if (!F || !sq[t.id]) return null;
      const ps = ranked.filter(m => typeof val(D, m, t) === 'number' && typeof val(F, m, t) === 'number'), ds = ps.map(m => dirOf(t) * (val(D, m, t) - val(F, m, t)));
      return ps.length >= 5 ? { t, F, n: ps.length, m: avg(ds), up: ds.filter(x => x > 0).length, z: avg(ds) / (sq[t.id].sd || 1) } : null;
    }).filter(Boolean).sort((a, b) => b.z - a.z);
    ch.slice(0, 2).filter(c => c.z > 0.1).forEach(c => S.push(it('+' + dlt(c.t, c.m), `${c.t.name} improving`, `Average gain since ${short(c.F.day)}. ${c.up} of ${c.n} players improved.`, V.meter(c.up, c.n))));
    ch.filter(c => c.z <= 0.05).forEach(c => Wk.push(it(`${c.up}/${c.n}`, `${c.t.name} has stalled`, `Only ${c.up} of ${c.n} players improved since ${short(c.F.day)}.`, V.meter(c.up, c.n, true))));
    if (M.tot && M.tot.fit) {
      const pred = m => M.tot.fit.m * val(D, m, M.bwT) + M.tot.fit.c;
      const rs = ranked.map(m => ({ m, r: M.residual(m) })).filter(o => o.r !== undefined), lim = 0.1;
      const hi = rs.filter(o => o.r >= lim * pred(o.m)).sort((a, b) => b.r - a.r).map(o => o.m), lo = rs.filter(o => o.r <= -lim * pred(o.m)).sort((a, b) => a.r - b.r).map(o => o.m);
      const what = M.lifts.map(t => t.name).join(' plus ');
      if (hi.length) S.push(it(hi.length, 'Strong for their size', `10% or more above what the squad trend predicts for their bodyweight on ${what}: ${lst(hi.map(name))}.`, V.people(hi, name)));
      if (lo.length) O.push(it(lo.length, 'Strength is the easy win', `10% or more below the squad trend for their bodyweight on ${what}: ${lst(lo.map(name))}.`, V.people(lo, name)));
    }
    const wide = dayTests.filter(t => sp[t.id] && sq[t.id] && sq[t.id].mean).map(t => ({ t, cv: sq[t.id].sd / Math.abs(sq[t.id].mean) })).sort((a, b) => b.cv - a.cv)[0];
    if (wide) { const s = sp[wide.t.id]; Wk.push(it(`${fmt(wide.t, s.lo)}–${fmt(wide.t, s.hi)}`, `${wide.t.name}: widest spread`, 'The biggest gap between the best and the rest of any test.', V.dist(wide.t, { dots: dotsOf(wide.t) }))); }
    if (M.areas.length > 1) {
      const cnt = M.areas.map(() => 0), one = [];
      ranked.forEach(m => { const a = M.areaScores(m); if (!a.length || a[0].v >= 50) return; cnt[a[0].i]++; if (a[0].v < 45 && a.length > 1 && a.slice(1).every(x => x.v >= 50)) one.push(m); });
      const big = cnt.indexOf(Math.max(...cnt));
      if (cnt[big]) O.push(it(`${cnt[big]}/${n4}`, `${M.areas[big].n} block`, `The weakest area for ${cnt[big]} of ${n4} players, so one shared block reaches the most.`, V.meter(cnt[big], n4)));
      if (one.length) O.push(it(one.length, 'One weak area away', `Only one area holds back ${lst(one.map(m => `${name(m)} (${M.areaScores(m)[0].n.toLowerCase()})`))}.`, V.people(one, name)));
    }
    for (const t of dayTests) {
      if (typeof t.ic_avg !== 'number' || !sq[t.id] || !(sq[t.id].sd > 0)) continue;
      const near = ranked.filter(m => { const v = val(D, m, t); if (typeof v !== 'number') return false; const g = dirOf(t) * (t.ic_avg - v) / sq[t.id].sd; return g > 0 && g <= 0.3; });
      if (near.length) O.push(it(near.length, `Close to inter-county on ${t.name}`, `Within a small step of ${fu(t, t.ic_avg)}: ${lst(near.map(name))}.`, V.people(near, name)));
    }
    const roster = H.roster.map(r => String(r.member_id)), away = D.away || {};
    Th.push(it(`${n4}/${roster.length}`, `Turn-out on ${short(D.day)}`, `${roster.length - n4} of the squad were absent, injured or not tested.`, V.meter(n4, roster.length)));
    const recent = [...M.before.slice(-3), D];
    const missCount = m => recent.filter(d => !(d.players && d.players[m])).length;
    const injCount = m => recent.filter(d => (d.away || {})[m] === 'injured').length;
    const miss = roster.filter(m => missCount(m) >= 2), injNow = roster.filter(m => away[m] === 'injured'), injRep = roster.filter(m => injCount(m) >= 2);
    if (recent.length >= 3 && miss.length) Th.push(it(miss.length, `Missed 2+ of the last ${recent.length} test days`, `${lst(miss.map(name))}.`, V.people(miss, name)));
    if (injNow.length) Th.push(it(injNow.length, `Injured on ${short(D.day)}`, `${lst(injNow.map(name))}.`, V.people(injNow, name)));
    if (injRep.length) Th.push(it(injRep.length, 'Injured on 2+ test days', `${lst(injRep.map(name))}.`, V.people(injRep, name)));
    const F0 = M.before.find(d => d.players && Object.keys(d.players).length >= 5 && d.tests.length >= D.tests.length * 0.6);
    if (F0) {
      const slide = ranked.filter(m => F0.players[m] && typeof F0.players[m].avg === 'number' && F0.players[m].avg - P[m].avg >= 2);
      if (slide.length) Th.push(it(slide.length, `Slipping since ${short(F0.day)}`, `Average T down 2 or more: ${lst(slide.map(name))}.`, V.people(slide, name)));
    }
    const gaps = ranked.filter(m => dayTests.some(t => typeof val(D, m, t) !== 'number'));
    if (gaps.length) Th.push(it(gaps.length, `Missed a test on ${short(D.day)}`, 'Their scores rest on fewer tests.', V.people(gaps, name)));
    return [S, Wk, O, Th];
  }

  // ---------------------------------------------------------------- player model (both views)
  // days: the done days with this player's result or absence, oldest first, each with
  //   mine {values, t, avg, rank}, squad {test: {n, mean, sd}}, shape {spread, size, tot, bw}, ranked
  // others (coaches only): team-mates' values on each day, names, average T, so charts can show them.
  function fromHistory(H, dayId, member) {
    const m = String(member), names = {}; H.roster.forEach(r => { names[r.member_id] = r.name; });
    const done = H.days.filter(d => d.done && d.players);
    const base = done.find(d => d.id === dayId) || done[done.length - 1];
    const days = done.filter(d => d.day <= base.day && (d.players[m] || (d.away || {})[m])).map(d => ({
      id: d.id, day: d.day, name: d.name, tests: d.tests, approved: d.approved, away: (d.away || {})[m] || null,
      mine: d.players[m] ? { values: d.players[m].values, t: d.players[m].t || {}, avg: d.players[m].avg, rank: d.players[m].rank } : null,
      squad: d.squad || {}, shape: d.shape || {}, ranked: d.ranked,
      others: { values: Object.fromEntries(Object.entries(d.players).filter(([k]) => k !== m).map(([k, p]) => [k, p.values])), avg: Object.fromEntries(Object.entries(d.players).map(([k, p]) => [k, p.avg])) }
    }));
    const missed = done.filter(d => d.day <= base.day && !d.players[m]).length;
    return { name: names[m] || 'Player', member: m, tests: H.tests, days, missed, of: done.filter(d => d.day <= base.day).length, names, coach: true, showRank: true };
  }
  function fromMe(T, member) {
    const m = String(member), mem = (T.members || []).find(x => String(x.member_id) === m) || {};
    const days = T.results.filter(r => r.mine && r.mine[m]).map(r => ({
      id: r.day_id, day: r.day, name: r.name, tests: r.tests, approved: true, away: r.mine[m].away || null,
      mine: r.mine[m].away ? null : { values: r.mine[m].values, t: r.mine[m].t || {}, avg: r.mine[m].avg, rank: r.mine[m].rank },
      squad: r.squad || {}, shape: r.shape || {}, ranked: r.ranked
    }));
    return { name: mem.name || 'You', member: m, tests: T.tests, days, missed: days.filter(d => d.away).length, of: days.length, coach: false, showRank: T.players_see !== 'own' };
  }

  function swotPlayer(Pm) {
    const S = [], Wk = [], O = [], Th = [], have = Pm.days.filter(d => d.mine), B = have[have.length - 1];
    if (!B) return [S, Wk, O, Th];
    const like = d => d !== B && d.tests.length >= B.tests.length * 0.6, F = have.find(like) || null, prev = [...have].reverse().find(like) || null;
    const tests = Pm.tests.filter(t => t.scored && B.tests.includes(t.id)), me = B.mine, raw = me.values, sq = B.squad, sp = (B.shape && B.shape.spread) || {};
    const bwT = Pm.tests.find(t => t.unit === 'kg' && t.better === 'none');
    const got = tests.filter(t => typeof raw[t.id] === 'number' && typeof me.t[t.id] === 'number');
    const dotsOf = t => Pm.coach ? Object.values(B.others.values).map(v => v && v[t.id]).filter(x => typeof x === 'number') : [];
    const rankIn = t => { if (!Pm.coach) return null; const xs = [raw[t.id], ...dotsOf(t)]; return [xs.filter(x => dirOf(t) * (x - raw[t.id]) > 0).length + 1, xs.length]; };
    const distOf = (t, refs) => V.dist(t, { dots: dotsOf(t), mine: raw[t.id], refs, q1: sp[t.id] && sp[t.id].q1, q3: sp[t.id] && sp[t.id].q3, lo: sp[t.id] && sp[t.id].q1, hi: sp[t.id] && sp[t.id].q3 });
    const line = (t, arr) => { const r = rankIn(t); arr.push(it(fu(t, raw[t.id]), r ? `${t.name} · ${ord(r[0])} of ${r[1]}` : `${t.name} · T ${Math.round(me.t[t.id])}`, `T-score ${Math.round(me.t[t.id])}. Squad average ${sq[t.id] ? fu(t, sq[t.id].mean) : '–'}${typeof t.ic_avg === 'number' ? `, inter-county ${fu(t, t.ic_avg)} (IC)` : ''}.`, distOf(t, typeof t.ic_avg === 'number' ? [[t.ic_avg, 'IC']] : []))); };
    const top = got.filter(t => me.t[t.id] >= 57).sort((x, y) => me.t[y.id] - me.t[x.id]).slice(0, 3), low = got.filter(t => me.t[t.id] <= 45).sort((x, y) => me.t[x.id] - me.t[y.id]).slice(0, 3);
    top.forEach(t => line(t, S)); low.forEach(t => line(t, Wk));
    const shown = new Set([...top, ...low].map(t => t.id));
    for (const t of got) {
      if (typeof t.ic_avg !== 'number' || shown.has(t.id)) continue;
      const d = dirOf(t) * (raw[t.id] - t.ic_avg), lo = Math.min(raw[t.id], t.ic_avg), hi = Math.max(raw[t.id], t.ic_avg);
      const small = sq[t.id] && Math.abs(d) < 0.1 * sq[t.id].sd;
      if (!small && (d > 0 || (d < 0 && me.t[t.id] < 50))) (d > 0 ? S : Wk).push(it((d > 0 ? '+' : '−') + dlt(t, d), `${t.name} v inter-county`, `${fu(t, raw[t.id])} against ${fu(t, t.ic_avg)}.`, V.vs([[Pm.coach ? 'Player' : 'You', raw[t.id], fu(t, raw[t.id]), 1], ['Inter-county', t.ic_avg, fu(t, t.ic_avg)]], dirOf(t), dirOf(t) > 0 ? lo * 0.8 : lo * 0.95, dirOf(t) > 0 ? hi * 1.02 : hi * 1.05)));
    }
    // Strength for size: the player's lifts against the squad trend for their bodyweight.
    const tot = B.shape && B.shape.tot, w = bwT && raw[bwT.id];
    if (tot && tot.fit && typeof w === 'number' && tot.ids.every(id => typeof raw[id] === 'number')) {
      const y = tot.ids.reduce((a, id) => a + raw[id], 0), pr = tot.fit.m * w + tot.fit.c, r = y - pr;
      const what = tot.ids.map(id => (Pm.tests.find(t => t.id === id) || {}).name).filter(Boolean).join(' + ');
      if (r >= 0.1 * pr) S.push(it('+' + Math.round(r) + ' kg', Pm.coach ? 'Strong for size' : 'Strong for your size', `More on ${what} than the squad trend predicts for ${r1(w)} kg.`));
      else if (r <= -0.1 * pr) Wk.push(it('−' + Math.round(-r) + ' kg', 'Light on strength for size', `Less on ${what} than the squad trend predicts for ${r1(w)} kg.`));
    }
    const labs = have.map(d => mon(d.day));
    if (F) {
      const both = got.filter(t => typeof F.mine.values[t.id] === 'number'), up = both.filter(t => dirOf(t) * (raw[t.id] - F.mine.values[t.id]) > 0);
      if (both.length >= 3 && up.length >= both.length * 0.6) S.push(it(`${up.length}/${both.length}`, `Tests improved since ${short(F.day)}`, `Measured against your ${short(F.day)} results.`, V.meter(up.length, both.length)));
      both.filter(t => dirOf(t) * (raw[t.id] - F.mine.values[t.id]) < -0.01 * Math.abs(F.mine.values[t.id])).slice(0, 3).forEach(t => {
        const series = have.map(d => d.mine.values[t.id]).filter(x => typeof x === 'number');
        Th.push(it('−' + dlt(t, raw[t.id] - F.mine.values[t.id]), `${t.name} gone backwards`, `${fu(t, F.mine.values[t.id])} on ${short(F.day)} to ${fu(t, raw[t.id])} now.`, series.length >= 2 ? V.spark(series.slice(-4), labs.slice(-Math.min(4, series.length)), dirOf(t)) : ''));
      });
      if (bwT && typeof F.mine.values[bwT.id] === 'number' && typeof w === 'number' && Math.abs(w - F.mine.values[bwT.id]) >= 2) {
        const series = have.map(d => d.mine.values[bwT.id]).filter(x => typeof x === 'number');
        Th.push(it(sgn(w - F.mine.values[bwT.id], 1) + ' kg', `Bodyweight change since ${short(F.day)}`, 'Check that it is intended.', series.length >= 2 ? V.spark(series.slice(-4), labs.slice(-Math.min(4, series.length)), 1) : ''));
      }
    }
    if (have.length >= 3) got.filter(t => { const s = have.slice(-3).map(d => d.mine.values[t.id]); return s.every(x => typeof x === 'number') && dirOf(t) * (s[1] - s[0]) > 0 && dirOf(t) * (s[2] - s[1]) > 0; }).slice(0, 2).forEach(t => {
      const s = have.slice(-3).map(d => d.mine.values[t.id]);
      O.push(it('+' + dlt(t, s[2] - s[0]), `${t.name}: up every test`, 'Momentum to build on.', V.spark(s, labs.slice(-3), dirOf(t))));
    });
    const wk = got.slice().sort((x, y) => me.t[x.id] - me.t[y.id])[0];
    if (wk && me.t[wk.id] < 48 && sq[wk.id]) {
      const ts = got.map(t => (t.id === wk.id ? 50 : me.t[t.id])), a2 = avg(ts), gap = dirOf(wk) * (sq[wk.id].mean - raw[wk.id]);
      let big = '+' + r1(a2 - me.avg) + ' T';
      if (Pm.coach && me.rank) { const nr = Object.entries(B.others.avg).filter(([k, v]) => k !== Pm.member && typeof v === 'number' && v > a2).length + 1; if (nr < me.rank) big = `${ord(me.rank)} → ${ord(nr)}`; }
      O.push(it(big, `Bring ${wk.name} to squad average`, `That is ${dlt(wk, gap)} better, to ${fu(wk, sq[wk.id].mean)}.`, distOf(wk, [[sq[wk.id].mean, 'avg']])));
    }
    if (Pm.coach && me.rank > 1) {
      const ahead = Object.entries(B.others.avg).filter(([k, v]) => typeof v === 'number' && v > me.avg).sort((a, b) => a[1] - b[1])[0];
      if (ahead) O.push(it(r1(ahead[1] - me.avg) + ' T', `Behind ${Pm.names[ahead[0]] || 'Player'} in ${ord(me.rank - 1)}`, 'The gap to the next place up.', V.people([ahead[0]], k => Pm.names[k] || 'Player')));
    }
    if (prev && typeof prev.mine.avg === 'number' && prev.mine.avg - me.avg >= 1.5) Th.push(it('−' + r1(prev.mine.avg - me.avg) + ' T', `Average T down since ${short(prev.day)}`, `${prev.mine.avg} on ${short(prev.day)}, ${me.avg} on ${short(B.day)}.`, V.spark([prev.mine.avg, me.avg], [mon(prev.day), mon(B.day)], 1)));
    if (Pm.missed && Pm.of) { const inj = Pm.days.filter(d => d.away === 'injured').length; Th.push(it(`${Pm.missed}/${Pm.of}`, 'Test days missed', inj ? `${inj} through injury. Trends are less certain.` : 'Trends are less certain.', V.meter(Pm.missed, Pm.of, true))); }
    const none = tests.filter(t => typeof raw[t.id] !== 'number').map(t => t.name);
    if (none.length) Th.push(it(none.length, `No ${lst(none)} on ${short(B.day)}`, `The score rests on ${got.length} tests.`));
    return [S, Wk, O, Th];
  }

  // ---------------------------------------------------------------- scatter
  function scat(svg, pts, o) {
    svg.innerHTML = '';
    const W = svgW(svg), H = Math.max(300, Math.min(W * 0.8, 440)), L = 52, R = 14, Tp = 14, B = 40;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
    const ext = (a, pad, min) => { let lo = Math.min(...a), hi = Math.max(...a); if (o.zero) { lo = Math.min(lo, -min); hi = Math.max(hi, min); } const d = (hi - lo || 1) * pad; return [lo - d, hi + d]; };
    const [x0, x1] = o.xr || ext(pts.map(q => q.x), 0.1, 2), [y0, y1] = o.yr || ext(pts.map(q => q.y), o.zero && W < 480 ? 0.24 : 0.12, 5);
    const sx = v => L + (W - L - R) * (v - x0) / (x1 - x0), sy = v => { const g = (v - y0) / (y1 - y0); return Tp + (H - Tp - B) * (o.inv ? g : 1 - g); };
    const id = 'c' + Math.random().toString(36).slice(2);
    const cp = el('clipPath', { id }, svg); el('rect', { x: L, y: Tp, width: W - L - R, height: H - Tp - B }, cp);
    const fx = o.fx || (v => v), fy = o.fy || (v => v);
    if (o.quads) o.quads(sx, sy, x0, x1, y0, y1);
    nice(x0, x1, W < 480 ? 4 : 6).forEach(v => el('text', { x: sx(v), y: H - B + 16, 'text-anchor': 'middle', class: 'tk' }, svg, fx(v)));
    nice(y0, y1, 6).forEach(v => { el('line', { x1: L, x2: W - R, y1: sy(v), y2: sy(v), class: 'ax' }, svg); el('text', { x: L - 8, y: sy(v) + 4, 'text-anchor': 'end', class: 'tk' }, svg, fy(v)); });
    if (o.zero) {
      el('line', { x1: sx(0), x2: sx(0), y1: Tp, y2: H - B, class: 'ax2' }, svg); el('line', { x1: L, x2: W - R, y1: sy(0), y2: sy(0), class: 'ax2' }, svg);
      o.zero.forEach((t, i) => el('text', { x: i % 2 ? W - R - 6 : L + 6, y: i < 2 ? Tp + 14 + (W < 480 && i % 2 ? 16 : 0) : H - B - 8 - (W < 480 && i % 2 ? 16 : 0), 'text-anchor': i % 2 ? 'end' : 'start', class: 'q halo' }, svg, t));
    }
    if (o.mid) { el('line', { x1: sx(o.mid[0]), x2: sx(o.mid[0]), y1: Tp, y2: H - B, class: 'ax2' }, svg); el('line', { x1: L, x2: W - R, y1: sy(o.mid[1]), y2: sy(o.mid[1]), class: 'ax2' }, svg); }
    (o.rat || []).forEach(r => {
      el('line', { x1: sx(x0), y1: sy(x0 * r), x2: sx(x1), y2: sy(x1 * r), class: 'rat', 'clip-path': `url(#${id})` }, svg);
      const lx = Math.min(x1, y1 / r) - (x1 - x0) * 0.012; if (lx * r > y0 && lx > x0) el('text', { x: sx(lx) - 4, y: Math.max(Tp + 12, sy(lx * r) - 8), 'text-anchor': 'end', class: 'q' }, svg, W < 480 ? `${r}×` : `${r}× bodyweight`);
    });
    if (o.trend) el('line', { x1: sx(x0), y1: sy(o.trend.m * x0 + o.trend.c), x2: sx(x1), y2: sy(o.trend.m * x1 + o.trend.c), class: 'trend', 'clip-path': `url(#${id})` }, svg);
    el('text', { x: (L + W - R) / 2, y: H - 6, 'text-anchor': 'middle', class: 'tk' }, svg, o.xl);
    el('text', { x: 12, y: (Tp + H - B) / 2, transform: `rotate(-90 12 ${(Tp + H - B) / 2})`, 'text-anchor': 'middle', class: 'tk' }, svg, o.yl);
    pts.slice().sort((a, b) => (a.on ? 1 : 0) - (b.on ? 1 : 0)).forEach(q => {
      const g = el('g', {}, svg), X = sx(q.x), Y = sy(q.y), far = X > L + (W - L - R) * 0.6;
      el('circle', { cx: X, cy: Y, r: 14, fill: 'transparent' }, g); el('circle', { cx: X, cy: Y, r: q.on ? 8 : 5.5, class: q.on ? 'pt on' : 'pt' }, g);
      if (q.on && o.lab) el('text', { x: X + (far ? -12 : 12), y: Y + 4, 'text-anchor': far ? 'end' : 'start', class: 'lab halo' }, g, o.lab(q));
      if (o.tip) hover(g, o.tip(q));
      if (q.p && o.pick) { g.style.cursor = 'pointer'; g.addEventListener('click', () => o.pick(q.p)); }
    });
  }
  const ratioSteps = (lo, hi) => { const st = hi - lo > 1.2 ? 0.5 : 0.25, out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(2)); return out.slice(0, 4); };

  // ---------------------------------------------------------------- squad view
  const FT = { opts: {} };
  function band(n, id, t, sub) { return `<h2 class="ft-band" id="${id}"><span class="num">${n}</span>${esc(t)}</h2><p class="ft-bandsub">${esc(sub)}</p>`; }
  function sec(wide, title, why, body) { return `<section class="ft-sec${wide ? ' wide' : ''}"><h3 class="ft-h">${esc(title)}</h3>${why ? `<p class="ft-why">${esc(why)}</p>` : ''}${body}</section>`; }
  function heatColour(v) { const stops = [[35, [198, 16, 31]], [42, [243, 166, 173]], [50, [230, 232, 238]], [58, [157, 182, 224]], [65, [27, 58, 107]]]; v = Math.max(35, Math.min(65, v)); for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [a, c0] = stops[i - 1], [b, c1] = stops[i], f = (v - a) / (b - a); return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * f)).join(',')})`; } }

  let pk = null, lgSort = 'tot';
  function squad(root, H, dayId, opts) {
    FT.opts = opts || {};
    const M = squadModel(H, dayId);
    if (!M) { root.innerHTML = '<section class="card"><p class="muted">No test results yet.</p></section>'; return; }
    const pick = FT.opts.pick || (() => {}), { D, name, ranked, P, val } = M;
    const sizeOK = M.bwT && M.lifts.length && M.sh.size;
    const engine = M.dayTests.find(t => metres(t));
    const sp = M.areas.find(a => a.n === 'Speed and power'), st = M.areas.find(a => a.n === 'Strength');
    const prog = M.before.find(d => d.players && Object.keys(d.players).length >= 5 && d.tests.length >= D.tests.length * 0.6);
    const bumpDays = [...M.before.filter(d => d.players && Object.keys(d.players).length >= 5 && d.tests.length >= D.tests.length * 0.6).slice(-3), D];
    let n = 0, s2 = '', s3 = '', s4 = '';
    if ((sp && st) || M.areas.length > 1 || engine) {
      s2 = band(++n + 1, 'ft-s2', 'Strengths and gaps', 'Who is strong at what, and how to group them for training.') + '<div class="ft-grid">' +
        (sp && st ? sec(false, 'Where each player is strong', `Speed and power (${sp.tests.map(t => t.name).join(', ')}) across, strength (${st.tests.map(t => t.name).join(', ')}) up, as T-scores. The lines are the squad average, so each corner says what a player needs next.`, '<svg class="ft-svg" data-ft="quad"></svg>') : '') +
        sec(false, 'Squad shapes', 'Every player\'s profile as a small radar. The inner ring is the squad average; a missed test sits on that ring. Tap one to open that player.', '<div class="ft-mini" data-ft="minis"></div>') +
        (M.areas.length > 1 ? sec(true, 'Who needs what', 'Each player goes in the group for their weakest area, weakest first. A ready-made list for splitting the squad in the gym or on the pitch.', '<div class="ft-gr" data-ft="groups"></div>') : '') +
        (engine ? sec(true, `The ${engine.name} as a race`, `Everyone's ${short(D.day)} time replayed together: where each player is when the fastest finishes, at even pace.`, '<svg class="ft-svg" data-ft="race"></svg>') : '') + '</div>';
    }
    if (sizeOK) {
      s3 = band(++n + 1, 'ft-s3', 'Strength for size', 'Lifts set against bodyweight, so a light player lifting well gets credit.') + '<div class="ft-grid">' +
        sec(false, 'Pound for pound', 'Any test against bodyweight. Players above the solid line do better than their size predicts.', '<div class="ft-seg" data-ft="p4seg"></div><svg class="ft-svg" data-ft="p4p"></svg><p class="ft-why" data-ft="p4note"></p>') +
        (M.tot && M.tot.fit ? sec(false, 'Stronger than their size predicts', `${M.lifts.map(t => t.name).join(' plus ')}, compared with what the squad trend says a player of that bodyweight lifts. Blue lifts more than expected, red less.`, '<svg class="ft-svg" data-ft="exp"></svg>') : '') +
        sec(true, 'Strength for size league', '× BW is the lift divided by bodyweight. Tap a heading to sort, tap a row to open that player.', '<div class="ft-scroll"><table class="ft-lg" data-ft="league"></table></div>') +
        sec(true, 'Weight classes', 'The squad split into three even bodyweight bands. The best band on each row is in bold.', '<div class="ft-scroll"><table class="ft-cls" data-ft="cls"></table></div><div class="ft-gr" data-ft="clsp"></div>') +
        (prog && M.lifts[0] && prog.tests.includes(M.bwT.id) ? sec(true, 'Bigger, lighter, stronger?', `Change in bodyweight against change in ${M.lifts[0].name} since ${short(prog.day)}. Each corner tells a different story about what the block did.`, '<svg class="ft-svg" data-ft="chg"></svg>') : '') + '</div>';
    }
    if (prog) {
      s4 = band(++n + 1, 'ft-s4', 'Progress', `How the squad has moved since ${short(prog.day)}.`) + '<div class="ft-grid">' +
        sec(true, `Who improved since ${short(prog.day)}`, `Average T on ${short(prog.day)} (grey dot) and ${short(D.day)} (coloured dot) for everyone who did both. Blue moved up within the squad, red moved down.`, '<svg class="ft-svg" data-ft="prog"></svg>') +
        (bumpDays.length >= 3 ? sec(true, 'Rank over time', 'Squad ranking by average T on the main test days. Follow one line to see who is climbing.', '<svg class="ft-svg" data-ft="bump"></svg>') : '') + '</div>';
    }
    root.innerHTML = `<nav class="ft-jump">${[['ft-s1', 'Overview'], s2 && ['ft-s2', 'Strengths and gaps'], s3 && ['ft-s3', 'Strength for size'], s4 && ['ft-s4', 'Progress']].filter(Boolean).map(([h, l]) => `<a href="#${h}" data-ftjump="${h}">${l}</a>`).join('')}</nav>
      ${band(1, 'ft-s1', 'Squad overview', `Where the squad stands on ${short(D.day)}${D.approved ? '' : ' (draft, not yet approved)'}, in words and in one table.`)}
      <div class="ft-grid">${sec(true, 'Squad SWOT', 'Written from the results by fixed rules, so it rewrites itself after every test day. Tap a player\'s initials to open them.', swotHtml(swotSquad(M), true))}
      ${sec(true, 'Every player, every test', 'T-scores. Blue is above the squad, red below, grey about average. Sorted by average T. Blank means not tested. Tap a name to open that player.', `<div class="ft-legend"><span><i style="background:#c6101f"></i>35 or less</span><span><i style="background:#f3a6ad"></i>40</span><span><i style="background:#e6e8ee"></i>50</span><span><i style="background:#9db6e0"></i>60</span><span><i style="background:#1b3a6b"></i>65 or more</span></div><div class="ft-scroll"><table class="ft-hm" data-ft="heat"></table></div>`)}</div>
      ${s2}${s3}${s4}`;
    const q = k => root.querySelector(`[data-ft="${k}"]`);
    const draw = () => {
      // heat map
      q('heat').innerHTML = `<thead><tr><th class="n">Player</th>${M.dayTests.map(t => `<th>${esc(t.name)}</th>`).join('')}<th>Avg T</th></tr></thead><tbody>${ranked.map(m => { const a = P[m].avg; return `<tr data-ftp="${esc(m)}"><td class="n">${esc(name(m))}</td>${M.dayTests.map(t => { const v = P[m].t[t.id]; return typeof v !== 'number' ? '<td></td>' : `<td style="background:${heatColour(v)};${v >= 60 || v <= 38 ? 'color:#fff' : ''}" title="${esc(fu(t, val(D, m, t)))}">${Math.round(v)}</td>`; }).join('')}<td style="background:${heatColour(a)};font-weight:600;${a >= 60 || a <= 38 ? 'color:#fff' : ''}">${a}</td></tr>`; }).join('')}</tbody>`;
      if (q('quad')) scat(q('quad'), ranked.map(m => ({ p: m, x: avg(sp.tests.map(t => P[m].t[t.id])), y: avg(st.tests.map(t => P[m].t[t.id])) })).filter(o => o.x !== undefined && o.y !== undefined),
        { xl: 'Speed and power (T) →', yl: 'Strength (T) →', xr: [25, 75], yr: [25, 75], mid: [50, 50], pick, tip: o => `${name(o.p)}: speed and power ${r1(o.x)}, strength ${r1(o.y)}`,
          quads: (sx, sy) => { const svg = q('quad'); [[25, 50, 50, 75, 'Strong, needs speed'], [50, 75, 50, 75, 'Strong and fast'], [25, 50, 25, 50, 'Needs both'], [50, 75, 25, 50, 'Fast, needs strength']].forEach(([a, b, c, d, t], i) => { el('rect', { x: sx(a), y: sy(d), width: sx(b) - sx(a), height: sy(c) - sy(d), class: 'qd q' + i }, svg); el('text', { x: i % 2 ? sx(b) - 8 : sx(a) + 8, y: d === 75 ? sy(d) + 18 : sy(c) - 8, 'text-anchor': i % 2 ? 'end' : 'start', class: 'q' }, svg, t); }); } });
      if (q('minis')) { const ts = M.dayTests, k = ts.length, ptx = (i, v) => { const r = 40 * (Math.max(20, Math.min(80, v)) - 20) / 60, a = -Math.PI / 2 + 2 * Math.PI * i / k; return (50 + r * Math.cos(a)).toFixed(1) + ',' + (50 + r * Math.sin(a)).toFixed(1); }, ring = v => ts.map((t, i) => ptx(i, v)).join(' ');
        q('minis').innerHTML = k < 3 ? '<p class="ft-why">Needs three or more tests on the day.</p>' : ranked.map(m => `<button type="button" data-ftp="${esc(m)}"><svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${ring(80)}" fill="none" stroke="var(--line)"/><polygon points="${ring(50)}" fill="#eceef3"/><polygon points="${ts.map((t, i) => ptx(i, typeof P[m].t[t.id] === 'number' ? P[m].t[t.id] : 50)).join(' ')}" fill="rgba(27,58,107,.25)" stroke="var(--navy)" stroke-width="2"/></svg>${esc(name(m))}</button>`).join(''); }
      if (q('groups')) { const G = M.areas.map(g => ({ g, ps: [] })), ok = [];
        ranked.forEach(m => { const a = M.areaScores(m); if (!a.length) return; a[0].v >= 50 ? ok.push({ m, v: a[0].v }) : G[a[0].i].ps.push({ m, v: a[0].v }); });
        const chips = ps => ps.sort((a, b) => a.v - b.v).map(o => `<button type="button" class="ft-chip" data-ftp="${esc(o.m)}"><span>${esc(name(o.m))}</span><b>T ${Math.round(o.v)}</b></button>`).join('') || '<p class="ft-why">Nobody</p>';
        q('groups').innerHTML = G.map(x => `<div><h4>${esc(x.g.n)} · ${x.ps.length}</h4><p>${esc(x.g.tests.map(t => t.name).join(', '))}</p>${chips(x.ps)}</div>`).join('') + `<div><h4>On track · ${ok.length}</h4><p>At or above the squad average in every area. The number is their lowest area.</p>${chips(ok)}</div>`; }
      if (q('race')) raceDraw(q('race'), M, engine, pick);
      if (sizeOK) sizeDraw(q, M, pick, prog);
      if (q('prog')) progDraw(q('prog'), M, prog, pick);
      if (q('bump')) bumpDraw(q('bump'), M, bumpDays, pick);
      root.querySelectorAll('[data-ftp]').forEach(b => { b.style.cursor = 'pointer'; b.onclick = () => pick(b.dataset.ftp); });
    };
    draw();
    FT._redraw = draw;
  }

  function raceDraw(svg, M, t, pick) {
    svg.innerHTML = '';
    const dist = metres(t), pts = M.ranked.filter(m => typeof M.val(M.D, m, t) === 'number').map(m => ({ p: m, t: M.val(M.D, m, t) })); if (!pts.length) return;
    const tb = Math.min(...pts.map(o => o.t)); pts.forEach(o => { o.m = dist * (1 - tb / o.t); });
    const step = dist >= 1000 ? 50 : 10, maxm = Math.max(step, Math.ceil(Math.max(...pts.map(o => o.m)) / step) * step);
    const W = svgW(svg), H = 170, L = 12, R = 40, top = 34, bot = 128; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
    const sx = m => W - R - (W - L - R) * m / maxm, every = Math.ceil(maxm / step / (W < 600 ? 5 : 10)) * step;
    el('rect', { x: L - 8, y: top, width: W - R - L + 8, height: bot - top, rx: 10, class: 'track' }, svg);
    for (let m = every; m <= maxm; m += every) { el('line', { x1: sx(m), x2: sx(m), y1: top, y2: bot, class: 'lane' }, svg); el('text', { x: sx(m), y: bot + 16, 'text-anchor': 'middle', class: 'tk' }, svg, W < 600 ? `${m} m` : `${m} m back`); }
    el('rect', { x: sx(0) - 2, y: top - 6, width: 5, height: bot - top + 12, class: 'finish' }, svg); el('text', { x: sx(0), y: bot + 30, 'text-anchor': 'middle', class: 'lab' }, svg, 'Finish');
    const placed = [], offs = [0, -22, 22, -11, 11, -33, 33];
    pts.sort((a, b) => a.m - b.m).forEach(o => { o.x = sx(o.m); const mid = (top + bot) / 2; o.y = mid + (offs.find(f => !placed.some(q => Math.abs(q.x - o.x) < 14 && Math.abs(q.y - (mid + f)) < 11)) ?? 0); placed.push(o); });
    pts.forEach(o => { const g = el('g', {}, svg); el('circle', { cx: o.x, cy: o.y, r: 13, fill: 'transparent' }, g); el('circle', { cx: o.x, cy: o.y, r: 5.5, class: 'pt' }, g); hover(g, `${M.name(o.p)}: ${fmt(t, o.t)}${o.m < 0.5 ? ', first home' : `, ${Math.round(o.m)} m behind`}`); g.style.cursor = 'pointer'; g.addEventListener('click', () => pick(o.p)); });
    el('text', { x: L - 8, y: 20, class: 'tk' }, svg, `Winner ${fmt(t, tb)}. Hover or tap a dot for each player.`);
  }

  function sizeDraw(q, M, pick, prog) {
    const { D, ranked, val, bwT, name } = M;
    // pound for pound
    const opts = M.dayTests.filter(t => t.id !== bwT.id);
    if (!pk || !opts.some(t => t.id === pk)) pk = (M.lifts[0] || opts[0]).id;
    q('p4seg').innerHTML = opts.map(t => `<button type="button" data-k="${t.id}" class="${t.id === pk ? 'on' : ''}">${esc(t.name)}</button>`).join('');
    q('p4seg').querySelectorAll('button').forEach(b => { b.onclick = () => { pk = +b.dataset.k; sizeDraw(q, M, pick, prog); }; });
    const t = opts.find(x => x.id === pk), dir = dirOf(t), isLift = M.lifts.some(x => x.id === t.id);
    const pts = ranked.filter(m => typeof val(D, m, bwT) === 'number' && typeof val(D, m, t) === 'number').map(m => ({ p: m, x: val(D, m, bwT), y: val(D, m, t) })), f = lin(pts);
    q('p4note').textContent = Math.abs(f.r) < 0.15 ? `${t.name}: bodyweight makes almost no difference in this squad.` : `${t.name}: every extra 10 kg of bodyweight goes with about ${dlt(t, 10 * f.m)} ${f.m * dir > 0 ? 'better' : 'worse'} in this squad.`;
    const rr = pts.length ? [Math.min(...pts.map(o => o.y / o.x)), Math.max(...pts.map(o => o.y / o.x))] : [1, 2];
    if (pts.length) scat(q('p4p'), pts, { xl: `${bwT.name} (kg)`, yl: `${t.name}${t.unit === 'm:ss' ? '' : ` (${t.unit})`}${dir < 0 ? ', faster is up' : ''}`, inv: dir < 0, fy: v => (t.unit === 'm:ss' ? fmt(t, v) : Number.isInteger(v) ? String(v) : fmt(t, v)), rat: isLift ? ratioSteps(rr[0], rr[1]) : null, trend: f, pick,
      tip: o => { const ex = dir * (o.y - (f.m * o.x + f.c)); return `${name(o.p)}: ${fu(t, o.y)} at ${o.x} kg${isLift ? ` = ${(o.y / o.x).toFixed(2)}× bodyweight` : ''}. ${dlt(t, ex)} ${ex >= 0 ? 'better' : 'worse'} than the trend for that weight.`; } });
    // stronger than size predicts
    if (q('exp')) {
      const svg = q('exp'); svg.innerHTML = '';
      const rows = ranked.map(m => ({ m, v: M.residual(m) })).filter(o => o.v !== undefined).sort((a, b) => b.v - a.v);
      const W = svgW(svg), rh = 24, Tp = 26, H = Tp + rows.length * rh + 6, L = Math.min(150, W * 0.36), R = 58; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
      const mx = Math.max(1, ...rows.map(o => Math.abs(o.v))) * 1.05, sx = v => L + (W - L - R) * (v + mx) / (2 * mx), x0 = sx(0);
      el('text', { x: x0 - 8, y: 14, 'text-anchor': 'end', class: 'tk' }, svg, '← Less'); el('text', { x: x0 + 8, y: 14, class: 'tk' }, svg, 'More than expected →');
      rows.forEach((o, i) => { const y = Tp + i * rh + rh / 2, g = el('g', {}, svg), x1 = sx(o.v), s = o.v >= 0 ? 1 : -1, h = 7, w = Math.abs(x1 - x0), r = Math.min(4, w);
        el('text', { x: L - 10, y: y + 4, 'text-anchor': 'end' }, g, name(o.m));
        el('path', { d: `M${x0},${y - h}H${x1 - s * r}Q${x1},${y - h} ${x1},${y - h + r}V${y + h - r}Q${x1},${y + h} ${x1 - s * r},${y + h}H${x0}Z`, class: o.v >= 0 ? 'bar up' : 'bar dn' }, g);
        el('text', { x: W - R + 8, y: y + 4, class: 'tk' }, g, sgn(o.v) + ' kg');
        hover(g, `${name(o.m)}: ${Math.round(M.totOf(o.m))} kg at ${val(D, o.m, bwT)} kg. The trend predicts ${Math.round(M.tot.fit.m * val(D, o.m, bwT) + M.tot.fit.c)} kg.`); g.style.cursor = 'pointer'; g.addEventListener('click', () => pick(o.m)); });
      el('line', { x1: x0, x2: x0, y1: Tp - 4, y2: H - 4, class: 'ax2' }, svg);
    }
    // league
    const SZ = m => { const w = val(D, m, bwT), o = { w, u: {} }; if (typeof w !== 'number') return o; M.lifts.forEach(t => { const v = val(D, m, t); if (typeof v === 'number') o.u[t.id] = v / w; }); const tt = M.totOf(m); if (tt !== undefined) o.tot = tt / w; o.exp = M.residual(m); return o; };
    const Z = {}; ranked.forEach(m => { Z[m] = SZ(m); });
    const cols = [['w', bwT.name], ...M.lifts.map(t => ['u' + t.id, `${t.name} × BW`]), ...(M.tot ? [['tot', 'Lifted per kg'], ['exp', 'v size trend']] : [])];
    const get = (m, k) => k === 'w' ? Z[m].w : k[0] === 'u' ? Z[m].u[k.slice(1)] : Z[m][k];
    if (!cols.some(c => c[0] === lgSort)) lgSort = M.tot ? 'tot' : cols[1][0];
    const mxr = {}; M.lifts.forEach(t => { mxr[t.id] = Math.max(0.01, ...ranked.map(m => Z[m].u[t.id] || 0)); });
    const cell = (m, k) => { const v = get(m, k); if (typeof v !== 'number') return '–'; if (k === 'w') return r1(v) + ' kg'; if (k === 'tot') return v.toFixed(2) + ' kg'; if (k === 'exp') return sgn(v) + ' kg'; const id = k.slice(1); return `<span class="bc"><i style="width:${Math.round(60 * v / mxr[id])}px"></i>${v.toFixed(2)}× <small>${fmt(M.tests.find(t => String(t.id) === id), val(D, m, { id }))} kg</small></span>`; };
    const rows = ranked.slice().sort((a, b) => (get(b, lgSort) ?? -1e9) - (get(a, lgSort) ?? -1e9));
    q('league').innerHTML = `<thead><tr><th><span>Player</span></th>${cols.map(([k, l]) => `<th><button type="button" data-k="${k}" class="${k === lgSort ? 'on' : ''}">${esc(l)}${k === lgSort ? ' ▼' : ''}</button></th>`).join('')}</tr></thead><tbody>${rows.map((m, i) => `<tr data-ftp="${esc(m)}"><td class="n">${i + 1}. ${esc(name(m))}</td>${cols.map(([k]) => `<td>${cell(m, k)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    q('league').querySelectorAll('th button').forEach(b => { b.onclick = () => { lgSort = b.dataset.k; sizeDraw(q, M, pick, prog); q('league').closest('.ft-sec').parentNode.parentNode.querySelectorAll('[data-ftp]').forEach(x => { x.onclick = () => pick(x.dataset.ftp); }); }; });
    // weight classes
    const ws = ranked.map(m => Z[m].w).filter(x => typeof x === 'number').sort((a, b) => a - b);
    if (ws.length >= 6) {
      const qq = g => { const i = (ws.length - 1) * g, a = Math.floor(i); return ws[a] + (ws[Math.min(a + 1, ws.length - 1)] - ws[a]) * (i - a); }, c1 = Math.round(qq(1 / 3)), c2 = Math.round(qq(2 / 3));
      const C = [['Lighter', `Under ${c1} kg`, w => w < c1], ['Middle', `${c1} to ${c2} kg`, w => w >= c1 && w <= c2], ['Heavier', `Over ${c2} kg`, w => w > c2]].map(([n, d, f]) => ({ n, d, ps: ranked.filter(m => typeof Z[m].w === 'number' && f(Z[m].w)) }));
      const R = [['Players', ps => ps.length, v => v, 0], [`Average ${bwT.name.toLowerCase()}`, ps => avg(ps.map(m => Z[m].w)), v => r1(v) + ' kg', 0],
        ...M.dayTests.filter(t => t.id !== bwT.id).flatMap(t => [[t.name, ps => avg(ps.map(m => val(D, m, t))), v => fu(t, v), dirOf(t)], ...(M.lifts.some(x => x.id === t.id) ? [[`${t.name} × bodyweight`, ps => avg(ps.map(m => Z[m].u[t.id])), v => v.toFixed(2) + '×', 1]] : [])])];
      q('cls').innerHTML = `<thead><tr><th></th>${C.map(c => `<th>${c.n}<small>${c.d}</small></th>`).join('')}</tr></thead><tbody>${R.map(([l, g, f, d]) => { const vs = C.map(c => g(c.ps)), best = d ? Math.max(...vs.filter(v => typeof v === 'number').map(v => d * v)) : null; return `<tr><td>${esc(l)}</td>${vs.map(v => typeof v !== 'number' ? '<td>–</td>' : `<td class="${d && d * v === best ? 'best' : ''}">${esc(f(v))}</td>`).join('')}</tr>`; }).join('')}</tbody>`;
      q('clsp').innerHTML = M.tot ? C.map(c => `<div><h4>${c.n} · ${c.ps.length}</h4><p>${c.d}. Strongest for size first.</p>${c.ps.slice().sort((a, b) => (Z[b].tot ?? -1) - (Z[a].tot ?? -1)).map(m => `<button type="button" class="ft-chip" data-ftp="${esc(m)}"><span>${esc(name(m))} <small>${r1(Z[m].w)} kg</small></span><b>${Z[m].tot ? Z[m].tot.toFixed(2) + ' /kg' : '–'}</b></button>`).join('')}</div>`).join('') : '';
    } else q('cls').closest('.ft-sec').hidden = true;
    // bigger, lighter, stronger
    if (q('chg')) {
      const L1 = M.lifts[0], pts2 = ranked.filter(m => [val(prog, m, bwT), val(prog, m, L1), val(D, m, bwT), val(D, m, L1)].every(x => typeof x === 'number')).map(m => ({ p: m, x: r1(val(D, m, bwT) - val(prog, m, bwT)), y: val(D, m, L1) - val(prog, m, L1) }));
      if (pts2.length >= 3) scat(q('chg'), pts2, { xl: `${bwT.name} change (kg)`, yl: `${L1.name} change (kg)`, zero: ['Lighter and stronger', 'Heavier and stronger', 'Lighter, not stronger', 'Heavier, not stronger'], fx: v => sgn(v, Number.isInteger(v) ? 0 : 1), fy: v => sgn(v, Number.isInteger(v) ? 0 : 1), pick,
        tip: o => `${name(o.p)}: bodyweight ${sgn(o.x, 1)} kg (now ${val(D, o.p, bwT)} kg), ${L1.name.toLowerCase()} ${sgn(o.y, 1)} kg (now ${val(D, o.p, L1)} kg)` });
      else q('chg').closest('.ft-sec').hidden = true;
    }
  }

  function progDraw(svg, M, F, pick) {
    svg.innerHTML = '';
    const rows = M.ranked.filter(m => F.players[m] && typeof F.players[m].avg === 'number').map(m => ({ p: m, a: F.players[m].avg, b: M.P[m].avg })).sort((x, y) => (y.b - y.a) - (x.b - x.a));
    const W = svgW(svg), rh = 24, Tp = 24, H = Tp + rows.length * rh + 30, L = Math.min(170, W * 0.36), R = 60; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
    const lo = Math.min(25, ...rows.map(o => Math.min(o.a, o.b)) ) - 1, hi = Math.max(70, ...rows.map(o => Math.max(o.a, o.b))) + 1, sx = v => L + (W - L - R) * (v - lo) / (hi - lo);
    nice(lo, hi, 5).forEach(v => { el('line', { x1: sx(v), x2: sx(v), y1: Tp - 6, y2: H - 26, class: v === 50 ? 'ax2' : 'ax' }, svg); el('text', { x: sx(v), y: H - 8, 'text-anchor': 'middle', class: 'tk' }, svg, v); });
    el('text', { x: sx(50), y: 12, 'text-anchor': 'middle', class: 'tk' }, svg, 'Squad average');
    rows.forEach((o, i) => { const y = Tp + i * rh + rh / 2, up = o.b >= o.a, g = el('g', {}, svg);
      el('text', { x: L - 10, y: y + 4, 'text-anchor': 'end' }, g, M.name(o.p));
      el('line', { x1: sx(o.a), x2: sx(o.b), y1: y, y2: y, class: up ? 'ln up' : 'ln dn' }, g);
      el('circle', { cx: sx(o.a), cy: y, r: 4.5, class: 'pt0' }, g); el('circle', { cx: sx(o.b), cy: y, r: 5.5, class: up ? 'pt' : 'pt dn' }, g);
      el('text', { x: W - R + 8, y: y + 4, class: 'tk' }, g, (up ? '+' : '') + r1(o.b - o.a));
      hover(g, `${M.name(o.p)}: ${o.a} on ${short(F.day)} → ${o.b} on ${short(M.D.day)}`); g.style.cursor = 'pointer'; g.addEventListener('click', () => pick(o.p)); });
  }

  function bumpDraw(svg, M, ds, pick) {
    svg.innerHTML = '';
    const rk = {}; ds.forEach(d => Object.entries(d.players).filter(([, p]) => typeof p.avg === 'number').sort((a, b) => b[1].avg - a[1].avg).forEach(([m], i) => { (rk[m] = rk[m] || {})[d.id] = i + 1; }));
    const n = Math.max(...ds.map(d => Object.keys(d.players).length)), W = svgW(svg), side = Math.min(150, W * 0.31), rh = 20, Tp = 30, H = Tp + n * rh + 6; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
    const x = i => side + (W - 2 * side) * i / (ds.length - 1), y = r => Tp + (r - 0.5) * rh, f = ds[0].id, l = ds[ds.length - 1].id;
    ds.forEach((d, i) => el('text', { x: x(i), y: 14, 'text-anchor': 'middle', class: 'tk lab' }, svg, short(d.day)));
    Object.keys(rk).forEach(m => { const pts = ds.map((d, i) => rk[m][d.id] ? [x(i), y(rk[m][d.id])] : null).filter(Boolean), str = pts.map(q => q.join(',')).join(' '), g = el('g', { class: 'bmp' }, svg);
      if (pts.length > 1) { el('polyline', { points: str, fill: 'none', stroke: 'transparent', 'stroke-width': 14 }, g); el('polyline', { points: str, class: 'bl' }, g); }
      pts.forEach(q => el('circle', { cx: q[0], cy: q[1], r: 3, class: 'bd' }, g));
      if (rk[m][f]) el('text', { x: x(0) - 10, y: y(rk[m][f]) + 4, 'text-anchor': 'end' }, g, `${M.name(m)}  ${rk[m][f]}`);
      if (rk[m][l]) el('text', { x: x(ds.length - 1) + 10, y: y(rk[m][l]) + 4 }, g, `${rk[m][l]}  ${M.name(m)}`);
      hover(g, `${M.name(m)}: ${ds.map(d => `${short(d.day)} ${rk[m][d.id] ? '#' + rk[m][d.id] : 'not tested'}`).join(', ')}`); g.style.cursor = 'pointer'; g.addEventListener('click', () => pick(m)); });
  }

  // ---------------------------------------------------------------- player view
  function player(root, Pm, opts) {
    FT.opts = opts || {};
    const have = Pm.days.filter(d => d.mine), B = have[have.length - 1];
    if (!B) { root.innerHTML = `<section class="ft-sec"><p class="ft-why">${esc(Pm.name)} has no results yet.</p></section>`; return; }
    const like = d => d !== B && d.tests.length >= B.tests.length * 0.6, prev = [...have].reverse().find(like) || null, me = B.mine, raw = me.values, sq = B.squad, sp = (B.shape && B.shape.spread) || {};
    const tests = Pm.tests.filter(t => t.scored && B.tests.includes(t.id)), got = tests.filter(t => typeof raw[t.id] === 'number');
    const bwT = Pm.tests.find(t => t.unit === 'kg' && t.better === 'none'), w = bwT && raw[bwT.id];
    const you = Pm.coach ? Pm.name : 'You';
    const best = got.slice().sort((a, b) => (me.t[b.id] ?? 0) - (me.t[a.id] ?? 0))[0], worst = got.slice().sort((a, b) => (me.t[a.id] ?? 0) - (me.t[b.id] ?? 0))[0];
    const first = have.find(like) || null;
    const card = `<div class="ft-pc"><div><div class="nm">${esc(Pm.name)}</div><div class="big">${me.avg ?? '–'}</div><small>Average T on ${short(B.day)}</small>${Pm.showRank && me.rank ? `<small>Ranked ${me.rank} of ${B.ranked}</small>` : ''}${first && typeof first.mine.avg === 'number' && typeof me.avg === 'number' ? `<small>${me.avg >= first.mine.avg ? 'Up' : 'Down'} ${r1(Math.abs(me.avg - first.mine.avg))} since ${short(first.day)}</small>` : ''}
      <div class="badges">${best ? `<span>Best: ${esc(best.name)}</span>` : ''}${worst && worst !== best ? `<span class="w">Work on: ${esc(worst.name)}</span>` : ''}</div></div>
      <div class="att">${tests.map(t => typeof raw[t.id] !== 'number' ? `<div><span>${esc(t.name)}</span><b>–</b><span>Not tested</span></div>` : `<div><span>${esc(t.name)}</span><b>${esc(fu(t, raw[t.id]))}</b><span>T ${Math.round(me.t[t.id])}</span><i><u style="width:${Math.max(4, Math.min(100, (me.t[t.id] - 20) / 60 * 100))}%"></u></i></div>`).join('')}</div></div>`;
    // size tiles
    const lifts = Pm.tests.filter(t => B.shape && B.shape.size && B.shape.size[t.id]);
    const tot = B.shape && B.shape.tot;
    const tile = (l, v, s) => `<div class="ft-tile"><span>${esc(l)}</span><b>${esc(v)}</b><span>${esc(s)}</span></div>`;
    let size = '';
    if (bwT && typeof w === 'number' && lifts.length) {
      const fw = first && first.mine.values[bwT.id];
      const tiles = [tile(bwT.name, r1(w) + ' kg', typeof fw === 'number' ? (Math.abs(w - fw) < 0.05 ? `Same as ${short(first.day)}` : `${w > fw ? 'Up' : 'Down'} ${r1(Math.abs(w - fw))} kg since ${short(first.day)}`) : '')];
      lifts.forEach(t => { const v = raw[t.id], s = B.shape.size[t.id]; tiles.push(tile(`${t.name} ÷ bodyweight`, typeof v === 'number' ? (v / w).toFixed(2) + '×' : '–', typeof v === 'number' ? `${fu(t, v)}. Squad average ${s.ratio.mean.toFixed(2)}×` : 'Not tested')); });
      if (tot && tot.ids.every(id => typeof raw[id] === 'number')) {
        const y = tot.ids.reduce((a, id) => a + raw[id], 0);
        tiles.push(tile('Lifted per kg of bodyweight', (y / w).toFixed(2) + ' kg', `Squad average ${tot.ratio.mean.toFixed(2)} kg`));
        if (tot.fit) { const r = y - (tot.fit.m * w + tot.fit.c); tiles.push(tile('Against the size trend', (Math.abs(r) < 0.5 ? '0' : sgn(r)) + ' kg', Math.abs(r) < 0.5 ? `Right on the squad trend for ${r1(w)} kg` : `${r > 0 ? 'More' : 'Less'} than the squad trend predicts at ${r1(w)} kg`)); }
      }
      size = band(3, 'ft-p3', 'Strength for size', `${Pm.coach ? 'The player\'s' : 'Your'} lifts set against bodyweight.`) + `<div class="ft-grid">${sec(true, `${Pm.coach ? Pm.name + ': s' : 'S'}trength for size`, `On ${short(B.day)}.`, `<div class="ft-tiles">${tiles.join('')}</div>`)}${sec(true, 'Where you sit for size', 'Size-adjusted numbers against the squad: the shaded band is the middle half of the squad, the line is the squad average.', '<div data-ft="sstrip"></div>')}</div>`;
    }
    root.innerHTML = `<nav class="ft-jump"><a href="#ft-p1" data-ftjump="ft-p1">Summary</a><a href="#ft-p2" data-ftjump="ft-p2">Profile</a>${size ? '<a href="#ft-p3" data-ftjump="ft-p3">Strength for size</a>' : ''}</nav>
      ${band(1, 'ft-p1', 'Summary', `${short(B.day)}${B.approved ? '' : ' (draft, not yet approved)'}.`)}
      <div class="ft-grid">${sec(true, '', '', card)}${sec(true, `${Pm.coach ? Pm.name + ': ' : ''}SWOT`, `Written from ${Pm.coach ? 'the' : 'your'} results by fixed rules against the squad.`, swotHtml(swotPlayer(Pm), false))}</div>
      ${band(2, 'ft-p2', 'Profile', 'Every test, as a shape and in real numbers against the squad.')}
      <div class="ft-grid">${tests.length >= 3 ? sec(false, 'Profile', `Each spoke is one test, as a T-score. The grey ring is the squad average (50).${prev ? ` The dashed shape is ${short(prev.day)}.` : ''}`, `<svg class="ft-svg" data-ft="radar"></svg><div class="ft-legend"><span><i style="background:var(--red)"></i>${short(B.day)}</span>${prev ? `<span><i style="background:transparent;border:2px dashed var(--navy)"></i>${short(prev.day)}</span>` : ''}<span><i style="background:#eceef3"></i>Squad average</span></div>`) : ''}
      ${sec(tests.length < 3, 'Where you sit in the squad', `Real numbers, right is better on every row. ${Pm.coach ? 'Each dot is a team-mate; the' : 'The'} shaded band is the middle half of the squad, the line is the squad average${tests.some(t => typeof t.ic_avg === 'number') ? ', the diamond is the inter-county average' : ''}.`, '<div data-ft="strip"></div>')}</div>
      ${size}`;
    const q = k => root.querySelector(`[data-ft="${k}"]`);
    const draw = () => {
      if (q('radar')) radarDraw(q('radar'), tests, me.t, prev && prev.mine.t);
      const rows = got.map(t => ({ l: t.name, sub: t.better === 'lower' ? 'Lower is better' : 'Higher is better', dir: dirOf(t), f: v => fu(t, v), mine: raw[t.id], mean: sq[t.id] && sq[t.id].mean, sp: sp[t.id], ic: t.ic_avg, dots: Pm.coach ? Object.values(B.others.values).map(v => v && v[t.id]).filter(x => typeof x === 'number') : [] }));
      q('strip').innerHTML = rows.map(stripRow).join('');
      if (q('sstrip')) {
        const r2 = [];
        lifts.forEach(t => { const v = raw[t.id], s = B.shape.size[t.id]; if (typeof v === 'number') r2.push({ l: t.name, sub: '× bodyweight', dir: 1, f: x => x.toFixed(2) + '×', mine: v / w, mean: s.ratio.mean, sp: s.ratio, dots: Pm.coach ? Object.values(B.others.values).filter(o => o && typeof o[t.id] === 'number' && o[bwT.id] > 0).map(o => o[t.id] / o[bwT.id]) : [] }); });
        if (tot && tot.ids.every(id => typeof raw[id] === 'number')) r2.push({ l: 'All lifts', sub: 'kg per kg of bodyweight', dir: 1, f: x => x.toFixed(2) + ' kg', mine: tot.ids.reduce((a, id) => a + raw[id], 0) / w, mean: tot.ratio.mean, sp: tot.ratio, dots: Pm.coach ? Object.values(B.others.values).filter(o => o && o[bwT.id] > 0 && tot.ids.every(id => typeof o[id] === 'number')).map(o => tot.ids.reduce((a, id) => a + o[id], 0) / o[bwT.id]) : [] });
        q('sstrip').innerHTML = r2.map(stripRow).join('');
      }
      root.querySelectorAll('[data-ftp]').forEach(b => { b.style.cursor = 'pointer'; b.onclick = () => FT.opts.pick && FT.opts.pick(b.dataset.ftp); });
    };
    draw();
    FT._redraw = draw;
  }
  function stripRow(r) {
    const vals = [...r.dots, r.mine, r.mean, r.ic, r.sp && r.sp.q1, r.sp && r.sp.q3].filter(x => typeof x === 'number');
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo || 1) * 0.06, pos = v => Math.max(0, Math.min(100, 100 * (r.dir > 0 ? v - lo + pad : hi - v + pad) / (hi - lo + 2 * pad)));
    const a = r.sp ? pos(r.sp.q1) : null, b = r.sp ? pos(r.sp.q3) : null;
    return `<div class="ft-sp"><div class="lab">${esc(r.l)}<small>${esc(r.sub)}</small></div><div class="trk"><span class="ln"></span>${a !== null ? `<span class="iqr" style="left:${Math.min(a, b)}%;width:${Math.abs(a - b)}%"></span>` : ''}${typeof r.mean === 'number' ? `<span class="mean" style="left:${pos(r.mean)}%" title="Squad average ${esc(r.f(r.mean))}"></span>` : ''}${typeof r.ic === 'number' ? `<span class="ic" style="left:${pos(r.ic)}%" title="Inter-county ${esc(r.f(r.ic))}"></span>` : ''}${r.dots.map(v => `<span class="d" style="left:${pos(v)}%"></span>`).join('')}<span class="me" style="left:${pos(r.mine)}%"></span><span class="val" style="left:${Math.max(8, Math.min(92, pos(r.mine)))}%">${esc(r.f(r.mine))}</span>${typeof r.mean === 'number' ? `<span class="e0">avg ${esc(r.f(r.mean))}</span>` : ''}</div></div>`;
  }
  function radarDraw(svg, tests, now, before) {
    svg.innerHTML = '';
    const W = svgW(svg), H = Math.min(W, 380), cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 50; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
    const n = tests.length, ang = i => -Math.PI / 2 + 2 * Math.PI * i / n, rr = v => R * (Math.max(20, Math.min(80, v)) - 20) / 60, P = (i, v) => [cx + rr(v) * Math.cos(ang(i)), cy + rr(v) * Math.sin(ang(i))];
    [30, 40, 60, 70, 80].forEach(v => el('polygon', { points: tests.map((t, i) => P(i, v).join(',')).join(' '), fill: 'none', class: 'ax' }, svg));
    el('polygon', { points: tests.map((t, i) => P(i, 50).join(',')).join(' '), class: 'avg' }, svg);
    tests.forEach((t, i) => { const [x, y] = P(i, 80); el('line', { x1: cx, y1: cy, x2: x, y2: y, class: 'ax' }, svg); const lx = cx + (R + 20) * Math.cos(ang(i)), ly = cy + (R + 20) * Math.sin(ang(i)); el('text', { x: lx, y: ly + 4, 'text-anchor': Math.abs(lx - cx) < 10 ? 'middle' : lx > cx ? 'start' : 'end', class: 'lab' }, svg, t.name); });
    const shape = (o, cls) => { if (!o) return; const ks = tests.map((t, i) => typeof o[t.id] === 'number' ? P(i, o[t.id]) : null); if (ks.filter(Boolean).length < 3) return; el('polygon', { points: ks.map((p, i) => (p || P(i, 50)).join(',')).join(' '), class: cls }, svg); };
    shape(before, 'was'); shape(now, 'now');
    tests.forEach((t, i) => { const v = now[t.id]; if (typeof v !== 'number') return; const [x, y] = P(i, v), g = el('g', {}, svg); el('circle', { cx: x, cy: y, r: 12, fill: 'transparent' }, g); el('circle', { cx: x, cy: y, r: 4.5, class: 'pt on' }, g); hover(g, `${t.name}: T ${r1(v)}${before && typeof before[t.id] === 'number' ? ` (was ${r1(before[t.id])})` : ''}`); });
  }

  let lastW = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== lastW && FT._redraw) { lastW = innerWidth; FT._redraw(); } });
  document.addEventListener('click', e => { const a = e.target.closest('[data-ftjump]'); if (a) { e.preventDefault(); const t = document.getElementById(a.dataset.ftjump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });

  Object.assign(FT, { squad, player, fromHistory, fromMe, areaOf });
  window.FTCharts = FT;
})();
