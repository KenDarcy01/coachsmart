(window.DrillEngines = window.DrillEngines || {})['674'] = (() => {
  // Overlap 2 v 1 (kids' fun game, CoachSmart library). Hand-made 2026-12-12 from the old card's layout.
  // Agent simulation run once on load (seeded, so every play is the same): each player steers to a target the game's
  // brain sets every frame, with separation so nobody runs through anyone; balls, bean bags and cones are objects that
  // are carried, thrown or set down. Frames are cached so any moment can be shown.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', DT = 1 / 30;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COL = { team: null, white: '#f1f4f8', coach: '#14181b', grey: '#6b7280' };
  const TITLE = 'Overlap 2 v 1', SUB = 'Draw the defender, slip it into the overlap', CODE = 'Soccer';
  const X0 = 146, X1 = 613, Y0 = 110, Y1 = 858, GX = 380, GW = 46;
  const DUR = 12.5;
  // Old card: a wide channel with a tall cone at each corner; the winger (W) with the ball, the full-back (FB) behind
  // and outside, one defender (D) in the middle. A small goal on the top end line.
  const M = (x, y) => [X0 + (x - 392) * 0.46, Y0 + (y - 85) * 0.46];
  const AGENTS = [['D', 'white', ...M(877, 655), 'D', 160], ['W', 'team', ...M(798, 1305), 'W', 170], ['FB', 'team', ...M(1143, 1550), 'FB', 200]];
  const OBJS = [['b', 'ball', M(877, 1245)[0], M(877, 1245)[1]]];
  const STEPS = { steps: ['2 attackers v 1 defender in a wide channel with a small goal', 'The winger dribbles straight at the defender', 'The full-back calls “Round!” and overlaps round the outside at full speed',
    'The winger draws the defender and slips the pass into the runner’s stride', 'The full-back scores in the small goal (or crosses)', 'If the defender goes with the runner, drive inside and shoot'],
    at: [0, 0.6, 1.0, 2.2, 3.0, 7.6], notes: [[0, 'Winger: commit the defender'], [1.0, 'Round!'], [2.2, 'Pass into the stride'], [3.4, 'Goal'], [4.4, 'Again: the defender reads it this time'], [7.6, 'Defender goes with the runner: go inside'], [8.9, 'Goal']] };
  const SQUARE = '-60 40 880 880';
  const FIELD = (K) => {
    for (const [x, y] of [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]]) K.cone(x, y);
    K.line(X0, Y0, X1, Y0); K.line(GX - GW, Y0, GX - GW, Y0 - 26, { solid: true }); K.line(GX + GW, Y0, GX + GW, Y0 - 26, { solid: true }); K.line(GX - GW, Y0 - 26, GX + GW, Y0 - 26, { solid: true });
  };
  const [D0, W0, F0] = [M(877, 655), M(798, 1305), M(1143, 1550)];
  const TL = [
    [0.6, 'W', 352, 520, 150], [1.6, 'W', 362, 470, 120], [2.3, 'W', 340, 430, 110], [2.9, 'W', 360, 330, 140],
    [0.6, 'FB', 560, 650, 230], [1.4, 'FB', 575, 470, 240], [2.1, 'FB', 552, 330, 240], [2.7, 'FB', 470, 200, 220], [3.4, 'FB', 430, 160, 120],
    [0.6, 'D', D0[0], 400, 120], [1.6, 'D', 362, 425, 110], [2.3, 'D', 380, 400, 130], [2.7, 'D', 470, 300, 170],
    [4.4, 'D', ...D0, 130], [4.4, 'W', ...W0, 150], [4.4, 'FB', ...F0, 170],
    [6.4, 'W', 352, 520, 150], [7.2, 'W', 360, 475, 120], [7.6, 'W', 300, 420, 190], [8.2, 'W', 330, 260, 200], [8.8, 'W', 360, 190, 120],
    [6.4, 'FB', 560, 650, 230], [7.0, 'FB', 575, 470, 240], [7.7, 'FB', 560, 330, 220], [8.6, 'FB', 520, 250, 120],
    [6.4, 'D', D0[0], 400, 120], [7.1, 'D', 420, 430, 130], [7.5, 'D', 500, 420, 190], [8.3, 'D', 470, 320, 160],
  ];
  const EV = [
    [0.0, (api) => api.carry('b', 'W')], [1.0, (api) => api.flash(api.t, 575, 560, 'Round!')],
    [2.2, (api) => api.throw('b', 545, 335, api.t, 0.6, 0)], [2.8, (api) => api.carry('b', 'FB')],
    [3.05, (api) => api.throw('b', GX + 18, Y0 - 14, api.t, 0.4, 10)], [3.45, (api) => api.flash(api.t, GX, Y0 + 80, 'Goal!')],
    [4.4, (api) => api.throw('b', W0[0] + 18, W0[1] + 14, api.t, 1.4, 40)], [5.8, (api) => api.carry('b', 'W')],
    [6.9, (api) => api.flash(api.t, 575, 560, 'Round!')], [7.6, (api) => api.flash(api.t, 300, 470, 'Defender goes with the runner: drive inside')],
    [8.55, (api) => api.throw('b', GX - 18, Y0 - 14, api.t, 0.4, 10)], [8.95, (api) => api.flash(api.t, GX, Y0 + 80, 'Goal!')],
  ];
  let ei = 0, ti = 0; const ord = EV.slice().sort((a, b) => a[0] - b[0]), tl = TL.slice().sort((a, b) => a[0] - b[0]);
  const BRAIN = (t, api) => {
    api.t = t;
    while (ti < tl.length && t >= tl[ti][0]) { const [, id, x, y, sp] = tl[ti++]; api.to(id, x, y, sp); }
    while (ei < ord.length && t >= ord[ei][0]) ord[ei++][1](api);
  };

  // ---- simulation ----
  const A = {}, O = {};
  for (const [id, team, x, y, label, sp] of AGENTS) A[id] = { id, team, x, y, tx: x, ty: y, sp: sp || 150, label: label || '', out: false, wait: 0 };
  for (const [id, kind, x, y] of (typeof OBJS !== 'undefined' ? OBJS : [])) O[id] = { id, kind, x, y, h: 0, by: null, fly: null, gone: false };
  const ids = Object.keys(A), oids = Object.keys(O);
  const flashes = [], frames = [];
  const api = {
    A, O, rnd, dist,
    to: (id, x, y, sp) => { const a = A[id]; a.tx = x; a.ty = y; if (sp) a.sp = sp; },
    wander: (id, r, t) => { const a = A[id]; if (t >= (a.wt || 0) || Math.hypot(a.tx - a.x, a.ty - a.y) < 12) { a.tx = r[0] + 30 + rnd() * (r[2] - r[0] - 60); a.ty = r[1] + 30 + rnd() * (r[3] - r[1] - 60); a.wt = t + 1.2 + rnd() * 1.2; } },
    carry: (oid, id) => { O[oid].by = id; O[oid].fly = null; },
    drop: (oid, x, y) => { const o = O[oid]; o.by = null; o.fly = null; if (x != null) { o.x = x; o.y = y; } },
    throw: (oid, x, y, t, dur, hgt) => { const o = O[oid]; o.by = null; o.fly = { x0: o.x, y0: o.y, x1: x, y1: y, t0: t, t1: t + dur, h: hgt == null ? 40 : hgt }; },
    flash: (t, x, y, text) => flashes.push({ t, x, y, text }),
  };
  for (let k = 0; k * DT <= DUR + 0.01; k++) {
    const t = k * DT;
    BRAIN(t, api);
    for (const id of ids) {
      const a = A[id]; if (a.out === 'gone') continue;
      let dx = a.tx - a.x, dy = a.ty - a.y; const d = Math.hypot(dx, dy);
      let vx = 0, vy = 0;
      if (d > 2) { const v = Math.min(a.sp, d * 4); vx = dx / d * v; vy = dy / d * v; }
      for (const jd of ids) {            // separation: keep tokens apart
        if (jd === id) continue; const b = A[jd]; if (b.out === 'gone') continue;
        const ex = a.x - b.x, ey = a.y - b.y, e = Math.hypot(ex, ey) || 1;
        if (e < 60) { const f = (60 - e) * 9; vx += ex / e * f; vy += ey / e * f; }
      }
      const s = Math.hypot(vx, vy), mx = a.sp * 1.25; if (s > mx) { vx *= mx / s; vy *= mx / s; }
      a.x += vx * DT; a.y += vy * DT;
    }
    for (const oid of oids) {
      const o = O[oid];
      if (o.by) { const a = A[o.by]; o.x = a.x + 18; o.y = a.y + 14; o.h = 0; }
      else if (o.fly) { const f = o.fly, u = c01((t - f.t0) / (f.t1 - f.t0)); o.x = f.x0 + (f.x1 - f.x0) * u; o.y = f.y0 + (f.y1 - f.y0) * u; o.h = Math.sin(Math.PI * u) * f.h; if (u >= 1) o.fly = null; }
    }
    const f = {};
    for (const id of ids) f[id] = { x: A[id].x, y: A[id].y, o: A[id].out ? 1 : 0, g: A[id].out === 'gone' };
    for (const oid of oids) f['~' + oid] = { x: O[oid].x, y: O[oid].y, h: O[oid].h, g: O[oid].gone };
    frames.push(f);
  }
  const frameAt = (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.round(t / DT)))];
  const posAt = (id, t) => frameAt(t)[id];
  const players = Object.fromEntries(ids.map((id) => [id, [A[id].team]]));

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? (typeof SQUARE !== 'undefined' ? SQUARE : '-60 40 880 880') : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pgk', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: '#2E7D32' }, svg);
    for (let i = -2; i < 14; i++) if (i % 2) el('rect', { x: -200, y: i * H / 12, width: W + 400, height: H / 12, fill: '#2a7430' }, svg);
    const K = {
      grid: (x0, y0, x1, y1, o) => { el('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: (o && o.fill) || 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': (o && o.solid) ? null : '12 9' }, svg); if (!(o && o.nocones)) for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) K.disc(x, y); },
      disc: (x, y) => { el('ellipse', { cx: x, cy: y + 3, rx: 13, ry: 6, fill: '#000', opacity: .2 }, svg); el('ellipse', { cx: x, cy: y, rx: 13, ry: 7, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2 }, svg); },
      cone: (x, y, p) => { const g = el('g', {}, p || svg); el('ellipse', { cx: x + 3, cy: y + 16, rx: 17, ry: 5, fill: '#000', opacity: .2 }, g); el('path', { d: `M${x},${y - 20} L${x + 15},${y + 13} L${x - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, g); return g; },
      circle: (x, y, r, o) => el('circle', { cx: x, cy: y, r, fill: (o && o.fill) || 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': (o && o.solid) ? null : '12 9' }, svg),
      line: (x0, y0, x1, y1, o) => el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': (o && o.solid) ? null : '12 9' }, svg),
      goal: (x, y, w, vert) => { for (const s of [-1, 1]) K.cone(vert ? x : x + s * w / 2, vert ? y + s * w / 2 : y); },
      text: (x, y, s, o) => { const t = el('text', { x, y, 'text-anchor': 'middle', 'font-size': (o && o.size) || 22, 'font-weight': 700, fill: '#ffffffcc', 'font-family': 'DM Sans, sans-serif' }, svg); t.textContent = s; return t; },
    };
    FIELD(K, acc);
    const objG = el('g', {}, svg), people = el('g', {}, svg), airG = el('g', {}, svg);
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: 'url(#pgk)' }, svg);
    const tok = {};
    for (const id of ids) {
      const a = A[id], g = el('g', {}, people), c = a.team === 'team' ? acc : COL[a.team];
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: c, stroke: a.team === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      if (a.label) { const t = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: a.team === 'white' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = a.label; }
      tok[id] = g;
    }
    const ob = {};
    for (const oid of oids) {
      const o = O[oid], g = el('g', {}, objG);
      el('ellipse', { cx: 2, cy: 7, rx: 11, ry: 5, fill: '#000', opacity: .3, class: 'sh' }, g);
      const b = el('g', { class: 'bd' }, g);
      if (o.kind === 'ball') el('circle', { r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, b);
      else if (o.kind === 'bag') el('rect', { x: -12, y: -9, width: 24, height: 18, rx: 4, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 2.5 }, b);
      else if (o.kind === 'cone') { el('path', { d: 'M0,-20 L15,13 L-15,13 z', fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, b); }
      else if (o.kind === 'flag') { el('line', { x1: 0, y1: 14, x2: 0, y2: -40, stroke: '#fff', 'stroke-width': 4 }, b); el('path', { d: 'M0,-40 L30,-31 L0,-22 z', fill: '#FFD400' }, b); }
      ob[oid] = { g, sh: g.querySelector('.sh'), b };
    }
    const fl = el('g', { opacity: 0 }, svg), flR = el('rect', { height: 46, rx: 23, fill: '#FFD400' }, fl);
    const flT = el('text', { 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, fl);
    const place = (t) => {
      const f = frameAt(t);
      for (const id of ids) { const q = f[id]; tok[id].setAttribute('transform', `translate(${q.x},${q.y})`); tok[id].setAttribute('opacity', q.g ? 0 : q.o ? 0.45 : 1); }
      for (const oid of oids) { const q = f['~' + oid], o = ob[oid]; o.g.setAttribute('opacity', q.g ? 0 : 1); o.b.setAttribute('transform', `translate(${q.x},${q.y - q.h})`); o.sh.setAttribute('transform', `translate(${q.x},${q.y})`); (q.h > 2 ? airG : objG).appendChild(o.g); }
    };
    if (opt.still) { place(0); fl.remove(); return {}; }
    const renderAt = (t) => {
      place(t);
      let cur = null; for (const f of flashes) if (t >= f.t && t < f.t + 1.1) cur = f;
      if (cur) { flT.textContent = cur.text; const w = cur.text.length * 13 + 34; flR.setAttribute('x', cur.x - w / 2); flR.setAttribute('y', cur.y - 80); flR.setAttribute('width', w); flT.setAttribute('x', cur.x); flT.setAttribute('y', cur.y - 49); fl.setAttribute('opacity', Math.min(c01((t - cur.t) / 0.15), c01((cur.t + 1.1 - t) / 0.25))); }
      else fl.setAttribute('opacity', 0);
      let s = 0; STEPS.at.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; STEPS.notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps: STEPS.steps, stepStart: STEPS.at };
  }
  return { title: TITLE, sub: SUB, code: CODE, phases: [{ n: 1, label: '', sub: SUB }], build, posAt, players, dur: DUR };
})();
