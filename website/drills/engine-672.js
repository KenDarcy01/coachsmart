(window.DrillEngines = window.DrillEngines || {})['672'] = (() => {
  // Ball Warm-up (kids' fun game, CoachSmart library). Hand-made 2026-12-12 from the old card's layout.
  // Agent simulation run once on load (seeded, so every play is the same): each player steers to a target the game's
  // brain sets every frame, with separation so nobody runs through anyone; balls, bean bags and cones are objects that
  // are carried, thrown or set down. Frames are cached so any moment can be shown.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', DT = 1 / 30;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COL = { team: null, white: '#f1f4f8', coach: '#14181b', grey: '#6b7280' };
  const TITLE = 'Ball Warm-up', SUB = 'Dribble, react to the calls, then pass and move', CODE = 'Soccer';
  const GX0 = 110, GX1 = 650, GY0 = 230, GY1 = 770;
  const DUR = 22;
  // Old card: an area with a tall cone at each corner, 5 players dribbling with a ball each, the coach on the bottom line.
  const M = (x, y) => [GX0 + (x - 62) * 540 / 575, GY0 + (y - 33) * 540 / 575];
  const PL = [[185, 157], [473, 172], [284, 370], [530, 469], [169, 502]];
  const AGENTS = [['C', 'coach', ...M(349, 665), 'C', 70], ...PL.map((p, i) => ['P' + (i + 1), 'team', ...M(...p), String(i + 1), 150])];
  const OBJS = PL.map((p, i) => ['b' + (i + 1), 'ball', M(...p)[0] + 18, M(...p)[1] + 14]);
  const STEPS = { steps: ['Everyone dribbles freely round the area with a ball', 'Coach calls “Sole!”: roll the ball with the sole', 'Coach calls “Turn!”: change direction',
    'Coach calls “Stop!”: stop the ball dead', 'Then in pairs: pass and move round the area', 'Finish with light dynamic stretches'],
    at: [0, 3.0, 5.6, 7.6, 10.4, DUR - 2.4], notes: [[0, 'Small touches, keep it close'], [3.0, 'Sole!'], [5.6, 'Turn!'], [7.6, 'Stop!'], [10.4, 'Pairs: pass on the ground, move after every pass'], [DUR - 2.4, 'Build the pace up gradually']] };
  const SQUARE = '-60 40 880 880';
  const FIELD = (K) => { for (const [x, y] of [[GX0, GY0], [GX1, GY0], [GX0, GY1], [GX1, GY1]]) K.cone(x, y); };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const PAIR = { P1: 'P2', P2: 'P1', P3: 'P4', P4: 'P3', P5: 'C' };
  const D = { hold: {}, next: {}, fly: {} };
  const R = [GX0 + 10, GY0 + 10, GX1 - 10, GY1 - 10];
  const BRAIN = (t, api) => {
    const { A, O } = api;
    if (!D.init) { D.init = 1; for (let i = 1; i <= 5; i++) api.carry('b' + i, 'P' + i); }
    for (const [tt, txt] of [[3.0, 'Sole!'], [5.6, 'Turn!'], [7.6, 'Stop!'], [10.4, 'Pairs: pass and move']]) if (t >= tt && !D[txt]) { D[txt] = 1; api.flash(t, 380, GY1 + 10, txt); }
    if (t < 10.4) {
      api.to('C', A.C.x, A.C.y, 60);
      for (let i = 1; i <= 5; i++) {
        const id = 'P' + i, a = A[id];
        if (t >= 7.6 && t < 9.0) { api.to(id, a.x, a.y, 0.01); continue; }                       // stop dead
        if (t >= 5.6 && !D['turn' + i]) { D['turn' + i] = 1; a.tx = cl(2 * a.x - a.tx, R[0] + 30, R[2] - 30); a.ty = cl(2 * a.y - a.ty, R[1] + 30, R[3] - 30); a.wt = t + 1.2; }
        api.wander(id, R, t); a.sp = t >= 3.0 && t < 5.6 ? 60 : 140;                                // sole roll: slow
      }
      return;
    }
    // pairs: 1-2 and 3-4 share a ball, 5 plays with the coach; spare balls rolled to the coach
    if (!D.pairs) { D.pairs = 1; for (const [b, x] of [['b2', 300], ['b4', 340]]) { api.throw(b, x, GY1 + 70, t, 0.8, 0); } for (const id of ['P1', 'P3', 'P5']) { D.hold[id] = 'b' + id[1]; D.next[id] = t + 0.9; } }
    api.to('C', cl(A.P5.x, GX0 + 60, GX1 - 60), GY1 + 50, 90);
    for (const id of ['P1', 'P2', 'P3', 'P4', 'P5']) {
      const a = A[id], q = D.fly[id];
      if (q && t >= q.t1) { api.carry(q.b, id); D.hold[id] = q.b; D.next[id] = t + 0.7; delete D.fly[id]; }
      if (D.fly[id]) continue;
      if (D.hold[id] && t >= D.next[id] && t < DUR - 1.5) {
        const p = PAIR[id], r = A[p];
        if (p === 'C') { api.throw(D.hold[id], r.x + 6, r.y - 10, t, 0.6, 0); D.cb = { b: D.hold[id], t: t + 1.2 }; delete D.hold[id]; api.to(id, cl(a.x + (api.rnd() - 0.5) * 200, R[0] + 40, R[2] - 40), cl(a.y - 60 - api.rnd() * 120, R[1] + 40, R[3] - 40), 160); a.wt = t + 1.2; continue; }
        let dx = r.tx - r.x, dy = r.ty - r.y; const dn = Math.hypot(dx, dy) || 1; const ex = cl(r.x + dx / dn * Math.min(70, dn), R[0] + 25, R[2] - 25), ey = cl(r.y + dy / dn * Math.min(70, dn), R[1] + 25, R[3] - 25);
        api.throw(D.hold[id], ex + 14, ey + 10, t, 0.6, 0); D.fly[p] = { b: D.hold[id], t1: t + 0.6 }; delete D.hold[id];
        api.to(p, ex + dx / dn * 60, ey + dy / dn * 60, 160); r.wt = t + 1.0;
        api.to(id, cl(a.x + (api.rnd() - 0.5) * 220, R[0] + 40, R[2] - 40), cl(a.y + (api.rnd() - 0.5) * 220, R[1] + 40, R[3] - 40), 160); a.wt = t + 1.1;
        continue;
      }
      api.wander(id, R, t); a.sp = 150;
    }
    if (D.cb && t >= D.cb.t) { const a = A.P5; api.throw(D.cb.b, a.tx + 10, a.ty + 10, t, 0.6, 0); D.fly.P5 = { b: D.cb.b, t1: t + 0.6 }; D.cb = null; }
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
