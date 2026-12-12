(window.DrillEngines = window.DrillEngines || {})['486'] = (() => {
  // 4 Goal Games (kids' fun game, CoachSmart library). Hand-made 2026-12-12 from the old card's layout.
  // Agent simulation run once on load (seeded, so every play is the same): each player steers to a target the game's
  // brain sets every frame, with separation so nobody runs through anyone; balls, bean bags and cones are objects that
  // are carried, thrown or set down. Frames are cached so any moment can be shown.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', DT = 1 / 30;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COL = { team: null, white: '#f1f4f8', coach: '#14181b', grey: '#6b7280' };
  const TITLE = '4 Goal Games', SUB = 'Hand pass to keep it, score through any goal', CODE = 'Football';
  const GX0 = 80, GX1 = 680, GY0 = 270, GY1 = 710, CX = 380, CY = 490;
  const DUR = 24;
  // Old card: a grid with a small goal (2 discs) in the middle of each side, 4 v 4 in pairs, coach outside the top corner with the balls.
  const GOALS = [{ n: 'top', x: CX, y: GY0, v: 0 }, { n: 'bottom', x: CX, y: GY1, v: 0 }, { n: 'left', x: GX0, y: CY, v: 1 }, { n: 'right', x: GX1, y: CY, v: 1 }];
  const AGENTS = [
    ['C', 'coach', 70, 215, 'C', 120],
    ['G1', 'team', 255, 560, '1', 185], ['G2', 'team', 505, 380, '2', 185], ['G3', 'team', 250, 410, '3', 185], ['G4', 'team', 565, 615, '4', 185],
    ['W1', 'white', 250, 625, '1', 180], ['W2', 'white', 490, 440, '2', 180], ['W3', 'white', 300, 370, '3', 180], ['W4', 'white', 500, 610, '4', 180],
  ];
  const OBJS = []; for (let i = 0; i < 5; i++) OBJS.push(['b' + i, 'ball', i < 2 ? 0 + i * 30 + 6 : 95 + (i - 2) * 30, 212 + (i % 2) * 6]);
  const STEPS = { steps: ['4 v 4 in a grid with a small goal on each side', 'The coach throws the ball in', 'Hand pass to keep the ball, keep moving into space',
    'Score by hand passing through any of the 4 goals', 'After a goal, your next one must be in a different goal', 'Most goals after the set time wins'],
    at: [0, 0.6, 1.6, 6, 8, DUR - 2.4], notes: [[0, 'Everyone marks a player'], [1.6, 'Run onto the pass, never stand still'], [6, 'Look for the goal nobody is guarding'], [8, 'Different goal each time'], [DUR - 2.4, 'Count the goals']] };
  const SQUARE = '-60 40 880 880';
  const FIELD = (K) => { K.grid(GX0, GY0, GX1, GY1, { nocones: true }); for (const g of GOALS) for (const s of [-1, 1]) K.disc(g.v ? g.x : g.x + s * 45, g.v ? g.y + s * 45 : g.y); };
  const QUAD = { 1: [0, 1], 2: [1, 0], 3: [0, 0], 4: [1, 1] };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const S = { pos: null, hold: null, ball: -1, next: 0.4, passes: 0, last: { G: null, W: null }, goals: { G: 0, W: 0 }, rx: null, fly: null, target: null, order: ['G', 'W', 'G', 'W'], k: 0 };
  const BRAIN = (t, api) => {
    const { A, O } = api;
    const mates = (p) => Object.keys(A).filter((id) => id[0] === p);
    // restart: coach throws a new ball to the next team
    if (S.pos === null && t >= S.next && S.k < S.order.length && t < DUR - 4) {
      S.pos = S.order[S.k++]; S.ball++; const b = 'b' + S.ball, r = S.pos + (S.k % 2 ? '3' : '1');
      O[b].x = A.C.x + 16; O[b].y = A.C.y + 10; const a = A[r];
      api.throw(b, a.x + 30, a.y - 30, t, 0.8, 60); api.to(r, a.x + 30, a.y - 30, 190); S.fly = { b, r, t1: t + 0.8 }; S.passes = 0; S.hold = null;
    }
    if (S.fly && t >= S.fly.t1) { api.carry(S.fly.b, S.fly.r); S.hold = S.fly.r; S.fly = null; S.next = t + 0.55; if (S.goalT) { S.goalT = null; } }
    const ball = S.ball >= 0 ? A[S.hold] || null : null;
    for (const id in A) {
      if (id === 'C') { api.to(id, 70 + Math.sin(t) * 12, 215, 60); continue; }
      const a = A[id], p = id[0];
      if (S.fly && S.fly.r === id) continue;
      if (id === S.hold) {
        if (S.target) api.to(id, S.target.ax, S.target.ay, 160);
        else api.to(id, cl(a.x + Math.sin(t * 2 + a.y) * 40, GX0 + 40, GX1 - 40), cl(a.y + Math.cos(t * 2 + a.x) * 40, GY0 + 40, GY1 - 40), 120);
        continue;
      }
      if (S.pos && p === S.pos) { const q = QUAD[id[1]]; api.wander(id, [q[0] ? CX - 60 : GX0 + 10, q[1] ? CY - 50 : GY0 + 10, q[0] ? GX1 - 10 : CX + 60, q[1] ? GY1 - 10 : CY + 50], t); a.sp = 175; continue; }
      if (S.pos && p !== S.pos) {   // mark your number, a step goal-side towards the ball
        const m = A[(p === 'G' ? 'W' : 'G') + id[1]], h = ball || m;
        const dx = h.x - m.x, dy = h.y - m.y, d = Math.hypot(dx, dy) || 1;
        api.to(id, m.x + dx / d * 40, m.y + dy / d * 40, 175); continue;
      }
      api.wander(id, [GX0 + 20, GY0 + 20, GX1 - 20, GY1 - 20], t); a.sp = 110;
    }
    // possession: pass every ~1.1s, then go for a goal
    if (S.hold && !S.fly && t >= S.next) {
      const h = A[S.hold], b = 'b' + S.ball;
      if (S.passes >= 3 && !S.target) {
        let best = null; for (const g of GOALS) if (g.n !== S.last[S.pos]) { const d = Math.hypot(g.x - h.x, g.y - h.y); if (!best || d < best.d) best = { g, d }; }
        const g = best.g; S.target = { g, ax: g.v ? g.x + (g.x < CX ? 90 : -90) : g.x, ay: g.v ? g.y : g.y + (g.y < CY ? 90 : -90) };
      }
      if (S.target) {
        if (Math.hypot(h.x - S.target.ax, h.y - S.target.ay) < 30) {
          const g = S.target.g, ox = g.v ? g.x + (g.x < CX ? -70 : 70) : g.x, oy = g.v ? g.y : g.y + (g.y < CY ? -70 : 70);
          api.throw(b, ox, oy, t, 0.5, 18); S.goals[S.pos]++; S.last[S.pos] = g.n;
          api.flash(t + 0.5, cl(g.x, 180, 580), cl(g.y, 330, 650), S.pos === 'G' ? 'Green goal!' : 'White goal!');
          const done = b; setTimeout0(done, t + 1.4); S.pos = null; S.hold = null; S.target = null; S.next = t + 1.2;
        }
        return;
      }
      let best = null;
      for (const id of mates(S.pos)) if (id !== S.hold) {
        const a = A[id]; let free = 999; for (const jd in A) if (jd[0] !== S.pos && jd !== 'C') free = Math.min(free, api.dist(a, A[jd]));
        const d = api.dist(a, h); if (d > 90 && d < 400) { const sc = free - Math.abs(d - 200) * 0.2; if (!best || sc > best.sc) best = { id, sc }; }
      }
      if (best) {
        const r = A[best.id]; let dx = r.tx - r.x, dy = r.ty - r.y; const dd = Math.hypot(dx, dy) || 1;
        if (dd < 40) { dx = (CX - r.x); dy = (CY - r.y); }
        const dn = Math.hypot(dx, dy) || 1, ex = cl(r.x + dx / dn * 95, GX0 + 30, GX1 - 30), ey = cl(r.y + dy / dn * 95, GY0 + 30, GY1 - 30);
        api.to(best.id, cl(r.x + dx / dn * 190, GX0 + 30, GX1 - 30), cl(r.y + dy / dn * 190, GY0 + 30, GY1 - 30), 190); r.wt = t + 1.2;
        api.throw(b, ex, ey, t, 0.5, 22); S.fly = { b, r: best.id, t1: t + 0.5 }; S.hold = null; S.passes++;
      } else S.next = t + 0.2;
    }
    for (const q of S.gone || []) if (t >= q.t) O[q.b].gone = true;
    if (Math.abs(t - (DUR - 1.6)) < 0.017) api.flash(t, 380, 490, `Green ${S.goals.G}  White ${S.goals.W}`);
  };
  function setTimeout0(b, t) { (S.gone || (S.gone = [])).push({ b, t }); }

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
