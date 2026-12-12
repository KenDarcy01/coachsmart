(window.DrillEngines = window.DrillEngines || {})['489'] = (() => {
  // Tag Team (kids' fun game, CoachSmart library). Hand-made 2026-12-12 from the old card's layout.
  // Agent simulation run once on load (seeded, so every play is the same): each player steers to a target the game's
  // brain sets every frame, with separation so nobody runs through anyone; balls, bean bags and cones are objects that
  // are carried, thrown or set down. Frames are cached so any moment can be shown.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', DT = 1 / 30;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COL = { team: null, white: '#f1f4f8', coach: '#14181b', grey: '#6b7280' };
  const TITLE = 'Tag Team', SUB = 'Keep your ball in, tag a team-mate for a rest', CODE = 'Football';
  const GX0 = 50, GX1 = 710, GY0 = 240, GY1 = 720;
  const DUR = 24;
  // Old card: a big grid with 4 small boxes, a resting player in each box, 6 players with a ball each, 2 chasers.
  const M = (x, y) => [GX0 + (x - 72) / 1018 * (GX1 - GX0), GY0 + (y - 68) / 690 * (GY1 - GY0)];
  const BOX = [[213, 622], [363, 315], [743, 523], [890, 185]].map((p) => M(...p)), BH = 44;
  const RUN = [[6, 243, 120], [7, 620, 140], [4, 148, 443], [8, 966, 403], [9, 568, 708], [10, 968, 650]];
  const AGENTS = [
    ...BOX.map((b, i) => ['R' + i, 'team', b[0], b[1], ['1', '2', '3', '5'][i], 160]),
    ...RUN.map(([n, x, y]) => ['P' + n, 'team', ...M(x, y), String(n), 165]),
    ['X1', 'white', ...M(447, 518), '1', 180], ['X2', 'white', ...M(658, 358), '2', 180],
  ];
  const OBJS = RUN.map(([n, x, y]) => ['b' + n, 'ball', M(x, y)[0] + 24, M(x, y)[1] + 16]);
  const STEPS = { steps: ['A big grid with 4 small boxes, one player resting in each box', 'Everyone else moves round the grid with a ball: bounce, solo or dribble',
    'Chasers try to knock the balls out of the grid: 1 point each', 'Need a rest? Tag a player in a box and swap: they take your ball', 'The game ends when every ball is out of the grid'],
    at: [0, 0.6, 2.2, 4.5, DUR - 3], notes: [[0, 'Keep the ball close'], [2.2, 'Heads up, keep away from the chasers'], [4.5, 'Swap in the box, fresh legs out'], [DUR - 3, 'Count the chasers’ points']] };
  const SQUARE = '-60 40 880 880';
  const FIELD = (K) => { K.grid(GX0, GY0, GX1, GY1); for (const [x, y] of BOX) K.grid(x - BH, y - BH, x + BH, y + BH, { fill: '#ffffff1f', solid: true }); };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const inBox = (x, y, pad) => BOX.some(([bx, by]) => Math.abs(x - bx) < BH + pad && Math.abs(y - by) < BH + pad);
  const holder = {}; for (const [n] of RUN) holder['b' + n] = 'P' + n;
  const box = { R0: 0, R1: 1, R2: 2, R3: 3 }, KO = [3.4, 6.6, 9.8, 13.0, 16.2, 19.4], SWAP = [[4.4, 2], [10.6, 0], [15.0, 3]];
  let ko = 0, sw = 0, pts = { X1: 0, X2: 0 }; const outs = {}, swaps = {};
  const BRAIN = (t, api) => {
    const { A, O } = api;
    const carriers = Object.keys(holder).filter((b) => holder[b] && !O[b].fly).map((b) => holder[b]);
    // swaps: the carrier nearest the box runs in, the resting player comes out with the ball
    if (sw < SWAP.length && t >= SWAP[sw][0]) {
      const bi = SWAP[sw][1], [bx, by] = BOX[bi]; let best = null;
      for (const id of carriers) if (!swaps[id]) { const d = Math.hypot(A[id].x - bx, A[id].y - by); if (!best || d < best.d) best = { id, d }; }
      const rest = Object.keys(box).find((k) => box[k] === bi);
      if (best && rest) swaps[best.id] = { bi, rest }; sw++;
    }
    for (const id in A) {
      const a = A[id];
      if (id[0] === 'X') continue;
      if (id in box) { const [bx, by] = BOX[box[id]]; api.to(id, bx + Math.sin(t + bx) * 8, by + Math.cos(t * 1.2 + by) * 8, 60); continue; }
      if (outs[id]) { api.to(id, outs[id][0], outs[id][1], 140); continue; }
      const sp = swaps[id];
      if (sp) {
        const [bx, by] = BOX[sp.bi]; api.to(id, bx, by, 175);
        if (Math.hypot(a.x - bx, a.y - by) < 40) {
          const b = Object.keys(holder).find((k) => holder[k] === id); holder[b] = sp.rest; box[id] = sp.bi; delete box[sp.rest]; delete swaps[id];
          A[sp.rest].sp = 165; api.flash(t, bx, by - 20, 'Tag team swap!');
        }
        continue;
      }
      if (!carriers.includes(id)) continue;
      let near = null; for (const x of ['X1', 'X2']) { const d = api.dist(a, A[x]); if (!near || d < near.d) near = { x, d }; }
      if (near.d < 150) { const c = A[near.x]; let dx = a.x - c.x, dy = a.y - c.y; const d = Math.hypot(dx, dy) || 1, sx = (+id.slice(1) % 2 ? 1 : -1);
        const qx = 380 - a.x, qy = 480 - a.y, q = Math.hypot(qx, qy) || 1, w = Math.min(1, q / 280);
        let vx = dx / d + qx / q * w + dy / d * 0.5 * sx, vy = dy / d + qy / q * w - dx / d * 0.5 * sx; const v = Math.hypot(vx, vy) || 1;
        api.to(id, cl(a.x + vx / v * 110, GX0 + 30, GX1 - 30), cl(a.y + vy / v * 110, GY0 + 30, GY1 - 30), 165); a.wt = t + 0.3; }
      else { api.wander(id, [GX0, GY0, GX1, GY1], t); if (inBox(a.tx, a.ty, 30)) a.wt = 0; }
    }
    for (const b in holder) { const h = holder[b], o = O[b]; if (!h || o.fly) continue; const a = A[h], ph = (t * 1.6 + b.length * 0.37 + (+b.slice(1)) * 0.21) % 1; o.x = a.x + 24; o.y = a.y + 16; o.h = ph < 0.5 ? 10 * Math.abs(ph * 4 - 1) : 10; }
    for (const x of ['X1', 'X2']) {
      const c = A[x]; let best = null;
      for (const id of carriers) if (!swaps[id]) { const d = api.dist(c, A[id]); if (!best || d < best.d) best = { id, d }; }
      if (!best || t < 0.8) { api.to(x, c.x + Math.sin(t) * 30, c.y); continue; }
      const p = A[best.id]; api.to(x, p.x, p.y, 180);
      if (best.d < 56 && ko < KO.length && t >= KO[ko]) {
        const b = Object.keys(holder).find((k) => holder[k] === best.id), o = O[b];
        const ex = [p.x - GX0, GX1 - p.x, p.y - GY0, GY1 - p.y], m = ex.indexOf(Math.min(...ex));
        const tx = m === 0 ? GX0 - 60 : m === 1 ? GX1 + 60 : p.x, ty = m === 2 ? GY0 - 60 : m === 3 ? GY1 + 60 : p.y;
        api.throw(b, tx, ty, t, 0.8, 30); holder[b] = null; pts[x]++; ko++;
        outs[best.id] = [GX0 + 40 + (ko - 1) * 90, GY1 + 110]; A[best.id].out = true;
        api.flash(t, p.x, p.y, 'Knocked out! 1 point');
      }
    }
    if (Math.abs(t - (DUR - 1.8)) < 0.017) api.flash(t, 380, 470, `All balls out: chaser 1 ${pts.X1}, chaser 2 ${pts.X2}`);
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
