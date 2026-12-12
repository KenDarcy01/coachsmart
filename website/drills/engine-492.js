(window.DrillEngines = window.DrillEngines || {})['492'] = (() => {
  // Secret Weapon (kids' fun game, CoachSmart library). Hand-made 2026-12-12 from the old card's layout.
  // Agent simulation run once on load (seeded, so every play is the same): each player steers to a target the game's
  // brain sets every frame, with separation so nobody runs through anyone; balls, bean bags and cones are objects that
  // are carried, thrown or set down. Frames are cached so any moment can be shown.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', DT = 1 / 30;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COL = { team: null, white: '#f1f4f8', coach: '#14181b', grey: '#6b7280' };
  const TITLE = 'Secret Weapon', SUB = 'Only one player can score, and only your team knows who', CODE = 'Football';
  const GX0 = 70, GX1 = 690, GY0 = 270, GY1 = 710, CX = 380, CY = 490;
  const DUR = 26;
  // Old card: a pitch with a goal at each end, 5 v 5, each team in its own half.
  const M = (x, y) => [GX0 + (x - 100) / 908 * (GX1 - GX0), GY0 + (y - 80) / 668 * (GY1 - GY0)];
  const AGENTS = [
    ['G1', 'team', ...M(198, 557), '1', 185], ['G2', 'team', ...M(306, 481), '2', 185], ['G3', 'team', ...M(306, 356), '3', 185], ['G4', 'team', ...M(200, 272), '4', 185], ['G5', 'team', ...M(202, 429), '5', 185],
    ['W1', 'white', ...M(926, 571), '1', 180], ['W2', 'white', ...M(815, 487), '2', 180], ['W3', 'white', ...M(815, 362), '3', 180], ['W4', 'white', ...M(922, 280), '4', 180], ['W5', 'white', ...M(925, 433), '5', 180],
  ];
  const OBJS = [['b0', 'ball', 0, 0], ['b1', 'ball', -200, -200]];
  const STEPS = { steps: ['5 v 5 on a pitch with a goal at each end', 'Each team secretly picks one player: the secret weapon, the only one who can score',
    'The other team doesn’t know who it is, so they must mark everyone', 'Hand pass to keep the ball and work it to your secret weapon', 'Secret weapon scores = 10 points', 'Most points when time is up wins'],
    at: [0, 0.5, 1.6, 2.6, 8.5, DUR - 3], notes: [[0, 'Pick your secret weapon in a huddle'], [1.6, 'Defenders: mark every player'], [2.6, 'Don’t give it away: pass to everyone'], [8.5, 'Then the other team attacks'], [DUR - 3, 'Count the points']] };
  const SQUARE = '-60 40 880 880';
  const FIELD = (K) => {
    K.grid(GX0, GY0, GX1, GY1);
    for (const [x, s] of [[GX0, -1], [GX1, 1]]) { K.line(x, CY - 45, x + s * 26, CY - 45, { solid: true }); K.line(x + s * 26, CY - 45, x + s * 26, CY + 45, { solid: true }); K.line(x + s * 26, CY + 45, x, CY + 45, { solid: true }); K.line(x, CY - 45, x, CY + 45, { solid: true }); }
  };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const PLAN = [{ pos: 'G', sw: 'G3', start: 'G5', ball: 'b0', t0: 0.6, dir: 1 }, { pos: 'W', sw: 'W2', start: 'W5', ball: 'b1', t0: 12.5, dir: -1 }];
  const S = { k: -1, hold: null, fly: null, next: 0, passes: 0, pts: { G: 0, W: 0 }, shot: false };
  const BRAIN = (t, api) => {
    const { A, O } = api;
    let k = -1; PLAN.forEach((p, i) => { if (t >= p.t0) k = i; });
    if (k < 0) return;
    const P = PLAN[k];
    if (k !== S.k) { S.k = k; S.hold = P.start; S.passes = 0; S.shot = false; S.fly = null; S.next = t + 0.8; const b = O[P.ball]; b.x = A[P.start].x; b.y = A[P.start].y; b.gone = false; api.carry(P.ball, P.start); }
    if (S.fly && t >= S.fly.t1) { api.carry(S.fly.b, S.fly.r); S.hold = S.fly.r; S.fly = null; S.next = t + 0.5; }
    const gx = P.dir > 0 ? GX1 : GX0, ball = S.hold ? A[S.hold] : null, prog = Math.min(1, S.passes / 5);
    for (const id in A) {
      const a = A[id];
      if (S.fly && S.fly.r === id) continue;
      if (id[0] === P.pos) {
        if (id === S.hold && S.passes >= 4 && id === P.sw && !S.shot) { api.to(id, gx - P.dir * 120, CY + (a.y > CY ? 30 : -30), 190); continue; }
        if (id === S.hold) { api.to(id, a.x + P.dir * 30, a.y, 120); continue; }
        // attackers move up the pitch as the move goes on, spread across it
        const lane = { 1: 0.92, 2: 0.7, 3: 0.3, 4: 0.08, 5: 0.5 }[id[1]], fx = CX + P.dir * (-80 + prog * 190);
        const ly = GY0 + 30 + lane * (GY1 - GY0 - 60), lx = fx + (id[1] === '5' ? -P.dir * 70 : 0), r = [lx - 90, ly - 45, lx + 90, ly + 45];
        api.wander(id, [cl(r[0], GX0 + 20, GX1 - 20), cl(r[1], GY0 + 10, GY1 - 10), cl(r[2], GX0 + 20, GX1 - 20), cl(r[3], GY0 + 10, GY1 - 10)], t); a.sp = 175;
      } else {
        const m = A[(P.pos === 'G' ? 'G' : 'W') + id[1]], dx = gx - m.x, dy = CY - m.y, d = Math.hypot(dx, dy) || 1;  // goal-side of your player
        api.to(id, m.x + dx / d * 42, m.y + dy / d * 42, 178);
      }
    }
    if (S.hold && !S.fly && t >= S.next && !S.shot) {
      const h = A[S.hold], b = P.ball;
      if (S.hold === P.sw && S.passes >= 4) {
        if (Math.abs(h.x - (gx - P.dir * 120)) < 30) { api.throw(b, gx + P.dir * 14, CY + (h.y > CY ? 22 : -22), t, 0.45, 20); S.shot = true; S.pts[P.pos] += 10; api.flash(t + 0.45, gx - P.dir * 130, CY - 70, `Secret weapon ${P.pos === 'G' ? 'Green' : 'White'} ${P.sw[1]}! +10`); }
        return;
      }
      let best = null;
      for (const id in A) if (id[0] === P.pos && id !== S.hold) {
        const a = A[id], d = api.dist(a, h); let free = 999; for (const jd in A) if (jd[0] !== P.pos) free = Math.min(free, api.dist(a, A[jd]));
        const want = S.passes >= 3 ? (id === P.sw ? 300 : 0) : (id === P.sw ? -60 : 0);
        if (d > 80 && d < 380) { const sc = free + want + (a.x - h.x) * P.dir * 0.3 - Math.abs(d - 190) * 0.2; if (!best || sc > best.sc) best = { id, sc }; }
      }
      if (best) {
        const r = A[best.id]; let dx = r.tx - r.x, dy = r.ty - r.y; const dn = Math.hypot(dx, dy) || 1;
        const ex = cl(r.x + dx / dn * Math.min(90, dn), GX0 + 25, GX1 - 25), ey = cl(r.y + dy / dn * Math.min(90, dn), GY0 + 25, GY1 - 25);
        api.throw(b, ex, ey, t, 0.5, 22); S.fly = { b, r: best.id, t1: t + 0.5 }; S.hold = null; S.passes++;
        api.to(best.id, ex + dx / dn * 60, ey + dy / dn * 60); r.wt = t + 1.0;
      } else S.next = t + 0.2;
    }
    if (S.shot && O[P.ball] && !O[P.ball].fly && t > PLAN[k].t0 + 1 && k === 0 && t > 11.6) O[P.ball].gone = true;
    if (Math.abs(t - (DUR - 1.8)) < 0.017) api.flash(t, 380, 480, `Green ${S.pts.G}  White ${S.pts.W}`);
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
