(window.DrillEngines = window.DrillEngines || {})['480'] = (() => {

  // Out around a cone (kids' football, CoachSmart library). Laid out as the original card: a 25m x 25m grid with
  // cones on the corners and halfway along two sides, 5 v 5 in marking pairs, coach outside with the ball.
  // Coach throws in; hand pass only; every time you pass you sprint out round the nearest cone and back into the game.
  // Three passes in a row scores a point.
  // ---- shared kit (kids' games): keyframe players, white template, pill and captions ----
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', R = 21;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const e01 = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const tidy = (kf) => { for (const id in kf) { const k = kf[id].sort((a, b) => a[0] - b[0]), out = []; for (const p of k) { const l = out[out.length - 1]; if (l && Math.abs(l[0] - p[0]) < 1e-6) { l[1] = p[1]; l[2] = p[2]; } else out.push(p); } kf[id] = out; } };
  const same = (a, b) => a && b && Math.abs(a[1] - b[1]) < .5 && Math.abs(a[2] - b[2]) < .5;
  const hermite = (k, t) => {
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    let i = 0; while (i < k.length - 1 && k[i + 1][0] < t) i++;
    if (i >= k.length - 1) return { x: k[k.length - 1][1], y: k[k.length - 1][2] };
    const tan = (j) => { if (j === 0 || j === k.length - 1 || same(k[j - 1], k[j]) || same(k[j], k[j + 1])) return [0, 0];
      const dt = k[j + 1][0] - k[j - 1][0]; return [(k[j + 1][1] - k[j - 1][1]) / dt, (k[j + 1][2] - k[j - 1][2]) / dt]; };
    const A = k[i], Z = k[i + 1], h = Z[0] - A[0], u = (t - A[0]) / h, m0 = tan(i), m1 = tan(i + 1);
    const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
    return { x: h00 * A[1] + h10 * h * m0[0] + h01 * Z[1] + h11 * h * m1[0], y: h00 * A[2] + h10 * h * m0[1] + h01 * Z[2] + h11 * h * m1[1] };
  };
  const pitch = (svg, B) => {
    svg.innerHTML = '';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
  };
  const cone = (g, x, y, label) => {
    el('ellipse', { cx: x + 3, cy: y + 14, rx: 17, ry: 5, fill: '#000', opacity: .2 }, g);
    el('path', { d: `M${x},${y - 20} L${x + 17},${y + 13} L${x - 17},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, g);
    if (label) { const t = el('text', { x, y: y + 9, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = label; }
  };
  const disc = (g, x, y, c) => { el('ellipse', { cx: x + 2, cy: y + 4, rx: 15, ry: 6, fill: '#000', opacity: .2 }, g); el('ellipse', { cx: x, cy: y, rx: 15, ry: 7, fill: c || '#e53935', stroke: '#8e1b1b', 'stroke-width': 2 }, g); };
  const label = (g, x, y, s, o) => { const t = el('text', { x, y, 'text-anchor': 'middle', 'font-size': (o && o.size) || 18, 'font-weight': 800, 'letter-spacing': 1.5, fill: (o && o.fill) || '#ffffffcc', transform: o && o.rot ? `rotate(${o.rot} ${x} ${y})` : null, 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = s; return t; };
  // team: 'G' club colour, 'W' white, 'C' coach.
  const token = (g, team, txt, acc) => {
    const t = el('g', {}, g), w = team === 'W', c = team === 'C';
    el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, t);
    const body = el('circle', { r: R, fill: c ? '#14181b' : w ? '#f1f4f8' : acc, stroke: w ? '#14181b' : '#fff', 'stroke-width': 3.5 }, t);
    const s = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, fill: w ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, t);
    s.textContent = c ? 'C' : txt; t.body = body; t.txt = s; return t;
  };
  const ballEl = (g) => el('circle', { r: 10, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, g);
  const putBall = (b, p) => { if (!p) { b.setAttribute('opacity', 0); return; } b.setAttribute('opacity', p.op == null ? 1 : p.op); b.setAttribute('cx', p.x); b.setAttribute('cy', p.y - 24 * (p.lob || 0)); b.setAttribute('r', (10 + 4 * (p.lob || 0)) - 2 * (p.down || 0)); };
  const pill = (svg) => {
    const g = el('g', { opacity: 0 }, svg);
    const r = el('rect', { y: 880, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, g);
    const t = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, g);
    return (s) => { g.setAttribute('opacity', s ? 1 : 0); if (!s) return; t.textContent = s; const w = Math.max(200, s.length * 11.5 + 50); r.setAttribute('x', 380 - w / 2); r.setAttribute('width', w); };
  };
  const caption = (steps, stepStart, notes, t) => {
    let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
    let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
    return { s, note: n, num: s + 1 };
  };
  // Hand position and a bounce/solo touch: ball down in front of the player and back.
  const handOf = (p) => ({ x: p.x + 15, y: p.y - 13 });
  const touch = (p, q, u, d) => { const h = handOf(p); if (u <= 0 || u >= 1) return h; const dx = q.x - p.x, dy = q.y - p.y, n = Math.hypot(dx, dy) || 1, w = Math.sin(Math.PI * u);
    return { x: h.x + (p.x + d * dx / n - h.x) * w, y: h.y + (p.y + d * dy / n - h.y) * w, down: w }; };

  const m = (x, y) => ({ x: 380 + (x - 277) * 1.3, y: 430 + (y - 211) * 1.42 });
  const CONES = [[57, 60], [268, 60], [497, 60], [57, 362], [268, 362], [497, 362]];
  const pair = { G1: 'W3', G2: 'W1', G3: 'W4', G4: 'W2', G5: 'W5' };
  const A = {   // own runs (original card coords)
    G1: [[0, 130, 268], [0.5, 135, 262], [1.2, 150, 240], [1.6, 165, 232], [2.3, 100, 325], [2.6, 48, 368], [2.8, 72, 388], [3.0, 95, 352], [3.6, 150, 300]],
    G5: [[0, 258, 242], [0.6, 252, 236], [1.95, 232, 212], [2.4, 240, 180], [3.0, 255, 105], [3.3, 256, 55], [3.5, 282, 50], [3.65, 284, 80], [4.3, 275, 160]],
    G4: [[0, 400, 157], [0.8, 395, 157], [2.0, 365, 148], [2.75, 335, 135], [3.2, 360, 118], [3.8, 450, 80], [4.05, 500, 48], [4.25, 512, 75], [4.8, 460, 130]],
    G3: [[0, 386, 298], [1.0, 384, 292], [2.6, 372, 268], [3.55, 350, 245], [4.1, 330, 240], [4.9, 340, 250]],
    G2: [[0, 150, 143], [1.2, 155, 145], [3.2, 175, 160], [4.0, 200, 172], [4.6, 215, 176]],
    W1: [[4.4, 250, 195], [4.8, 250, 170], [5.3, 252, 112], [5.6, 256, 56], [5.8, 282, 50], [5.95, 285, 80], [6.6, 270, 160], [7.6, 215, 165]],
    W5: [[4.4, 230, 250], [5.15, 200, 262], [5.6, 220, 290], [6.2, 258, 335], [6.45, 256, 372], [6.62, 282, 374], [6.78, 284, 345], [7.4, 270, 270], [8.4, 250, 230]],
    W3: [[4.4, 130, 225], [5.95, 110, 250], [6.4, 100, 285], [6.9, 70, 335], [7.15, 48, 368], [7.32, 72, 388], [7.48, 92, 352], [8.1, 130, 300], [8.8, 170, 270]],
    W4: [[4.4, 380, 270], [5.6, 360, 290], [6.9, 330, 300], [7.4, 345, 270], [8.8, 330, 240]],
    W2: [[4.4, 370, 170], [6.0, 395, 175], [7.4, 405, 195], [7.8, 410, 210], [8.8, 380, 200]],
  };
  const free = { G1: 3.6, G5: 4.3, G4: 4.8, G3: 4.9, G2: 4.6, W1: 0, W2: 0, W3: 0, W4: 0, W5: 0 };
  const markOf = Object.fromEntries(Object.entries(pair).flatMap(([g, w]) => [[g, w], [w, g]]));
  const ids = ['G1', 'G2', 'G3', 'G4', 'G5', 'W1', 'W2', 'W3', 'W4', 'W5'];
  const players = Object.fromEntries(ids.map((id) => [id, [id[0] === 'G' ? 'red' : 'white']]));
  const kf = Object.fromEntries(ids.filter((id) => A[id]).map((id) => [id, A[id].map(([t, x, y]) => { const p = m(x, y); return [t, p.x, p.y]; })]));
  const W0 = { W1: [117, 130], W2: [428, 180], W3: [95, 290], W4: [418, 306], W5: [252, 210] };
  const CEN = m(277, 211);
  const own = (id, t) => hermite(kf[id], t);
  const clampIn = (p) => ({ x: Math.max(m(80, 0).x, Math.min(m(470, 0).x, p.x)), y: Math.max(m(0, 85).y, Math.min(m(0, 335).y, p.y)) });
  const shadow = (id, t) => {                       // marker: goal side of the player they mark, lagging a little
    const o = clampIn(own(markOf[id], t - 0.35)), d = Math.hypot(CEN.x - o.x, CEN.y - o.y) || 1;
    return { x: o.x + (CEN.x - o.x) / d * 44, y: o.y + (CEN.y - o.y) / d * 44 };
  };
  const SWAP = 4.4, DT = 0.05, TMAX = 9.2;
  const active = (id, t) => (id[0] === 'W' ? t >= SWAP : t < free[id]);
  const trk = Object.fromEntries(ids.map((id) => [id, []]));
  {
    const pos = Object.fromEntries(ids.map((id) => [id, id[0] === 'G' ? own(id, 0) : m(...W0[id])]));
    for (let t = 0; t <= TMAX + 1e-9; t += DT) {
      for (const id of ids) if (active(id, t)) {
        if (id[0] === 'W' && t < SWAP + DT / 2) { kf[id][0] = [SWAP, pos[id].x, pos[id].y]; }
        pos[id] = own(id, t);
      }
      for (const id of ids) if (!active(id, t)) {
        const mk = clampIn(pos[markOf[id]]), me = pos[id];
        let dx = me.x - mk.x, dy = me.y - mk.y; const d = Math.hypot(dx, dy) || 1;
        const tx = mk.x + dx / d * 58 + (CEN.x - mk.x) * 0.08, ty = mk.y + dy / d * 58 + (CEN.y - mk.y) * 0.08;
        let vx = (tx - me.x) * 3, vy = (ty - me.y) * 3;
        for (const o of ids) { if (o === id) continue; const q = pos[o], ex = me.x - q.x, ey = me.y - q.y, e = Math.hypot(ex, ey) || 1; if (e < 62) { vx += ex / e * (62 - e) * 9; vy += ey / e * (62 - e) * 9; } }
        const v = Math.hypot(vx, vy), cap = 230; if (v > cap) { vx *= cap / v; vy *= cap / v; }
        pos[id] = { x: me.x + vx * DT, y: me.y + vy * DT };
      }
      for (const id of ids) trk[id].push([t, pos[id].x, pos[id].y]);
    }
  }
  const posAt = (id, t) => { const k = trk[id], i = Math.max(0, Math.min(k.length - 2, Math.floor(t / DT))), u = Math.max(0, Math.min(1, (t - k[i][0]) / DT)); return { x: k[i][1] + (k[i + 1][1] - k[i][1]) * u, y: k[i][2] + (k[i + 1][2] - k[i][2]) * u }; };
  // sanity hook for shadow using posAt of attackers after the swap
  const C0 = m(20, 215);
  const PASSES = [ // [from, to, tRelease, tCatch]
    ['C', 'G1', 0.6, 1.2], ['G1', 'G5', 1.6, 1.95], ['G5', 'G4', 2.4, 2.75], ['G4', 'G3', 3.2, 3.55], ['G3', 'W1', 4.1, 4.4],
    ['W1', 'W5', 4.8, 5.15], ['W5', 'W3', 5.6, 5.95], ['W3', 'W4', 6.4, 6.9], ['W4', 'W2', 7.4, 7.8]];
  const SCORES = [[3.55, 'G'], [6.9, 'W']];
  const DUR = 9.0;
  const ballAt = (t) => {
    if (t < PASSES[0][2]) return { x: C0.x + 30, y: C0.y };
    for (let i = 0; i < PASSES.length; i++) {
      const [f, to, tr, tc] = PASSES[i], nx = PASSES[i + 1];
      const from = f === 'C' ? { x: C0.x + 30, y: C0.y } : handOf(posAt(f, tr));
      if (t < tc) { if (t < tr) continue; const u = (t - tr) / (tc - tr); return { ...lerp(from, handOf(posAt(to, tc)), u), lob: Math.sin(Math.PI * u) * 0.5 }; }
      if (!nx || t < nx[2]) return handOf(posAt(to, t));
    }
    return handOf(posAt('W2', t));
  };
  const steps = ['Coach throws the ball in', 'Hand pass only', 'Pass, then sprint out round the nearest cone and back in', 'Three passes in a row scores a point'];
  const stepStart = [0.6, 1.6, 2.0, 3.55];
  const notes = [[0, '5 v 5, everyone marking'], [0.6, 'Get free for the ball'], [2.0, 'Quick round the cone, straight back in'], [3.55, 'Score! Green 1'],
    [4.4, 'Intercepted: White go'], [6.9, 'Three in a row: White 1'], [7.4, 'Keep going for 3 minutes']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    const a = m(57, 60), b = m(497, 362);
    el('rect', { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y, fill: 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, g);
    for (const c of CONES) { const p = m(...c); disc(g, p.x, p.y); }
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const coach = token(people, 'C', 'C', acc); coach.setAttribute('transform', `translate(${C0.x},${C0.y})`);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, id[0], id[1], acc)]));
    const ball = ballEl(over);
    const place = (t) => { for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } putBall(ball, ballAt(t)); };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => {
      place(t);
      const n = (k) => SCORES.filter((s) => s[1] === k && t >= s[0]).length;
      let run = 0; PASSES.forEach(([f, to, tr, tc]) => { if (t >= tc && f !== 'C') { run = f[0] === to[0] ? run + 1 : 0; } });
      say(t >= 0.6 ? `Green ${n('G')}  ·  White ${n('W')}   (passes: ${Math.min(run, 3)})` : '');
      return caption(steps, stepStart, notes, t);
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Out around a cone', sub: 'Pass, then out round a cone and back in', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Pass, then out round a cone and back in' }], build, posAt, players, dur: DUR };
})();
