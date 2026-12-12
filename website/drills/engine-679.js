(window.DrillEngines = window.DrillEngines || {})['679'] = (() => {

  // 2 v 1 Overlap (rugby starter set). Laid out as the original card: a channel 10 m wide with a try line, two
  // attackers on the start line (1 with the ball), one defender up near the try line. Go 1: the carrier runs at the
  // defender's inside shoulder, the defender commits, pass to the support player for the try. Go 2: the defender
  // drifts to the support player, so the carrier steps inside and scores.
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
  // Rugby ball (oval) and a mover for it.
  const rball = (g) => { const b = el('g', {}, g); el('ellipse', { rx: 13, ry: 8, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, b); el('line', { x1: -5, y1: 0, x2: 5, y2: 0, stroke: '#222', 'stroke-width': 1.5 }, b); return b; };
  const putR = (b, p, rot) => { if (!p) { b.setAttribute('opacity', 0); return; } b.setAttribute('opacity', 1); const s = 1 + 0.35 * (p.lob || 0); b.setAttribute('transform', `translate(${p.x},${p.y - 22 * (p.lob || 0)}) rotate(${rot == null ? -25 : rot}) scale(${s})`); };
  // Generic pass list: [from, to, release, catch]; carriers hold the ball in hand between passes.
  const passBall = (passes, posAt, t, start) => {
    if (t < passes[0][2]) return start ? start(t) : handOf(posAt(passes[0][0], t));
    for (let i = 0; i < passes.length; i++) {
      const [f, to, tr, tc] = passes[i], nx = passes[i + 1];
      if (t < tr) return handOf(posAt(f, t));
      if (t < tc) { const u = (t - tr) / (tc - tr); return { ...lerp(handOf(posAt(f, tr)), handOf(posAt(to, tc)), u), lob: Math.sin(Math.PI * u) * 0.35 }; }
      if (!nx || t < nx[2]) return handOf(posAt(to, t));
    }
  };
  const KP = (A, m) => Object.fromEntries(Object.entries(A).map(([id, k]) => [id, k.map(([t, x, y]) => { const p = m(x, y); return [t, p.x, p.y]; })]));

  const m = (x, y) => ({ x: x * 1.1875, y: 50 + y * 1.1875 });
  const G1 = {
    A1: [[0, 234, 552], [0.6, 236, 540], [2.0, 262, 350], [2.4, 270, 300], [3.2, 280, 232], [4.6, 292, 170]],
    A2: [[0, 405, 580], [0.6, 405, 570], [2.3, 410, 382], [2.7, 410, 326], [3.5, 410, 180], [4.0, 410, 62], [4.6, 404, 40]],
    D: [[0, 320, 160], [0.8, 315, 182], [2.3, 282, 278], [2.7, 314, 262], [3.2, 330, 245], [4.6, 372, 140]],
  };
  const G2 = {
    A1: [[5.1, 234, 552], [5.3, 236, 540], [6.4, 255, 382], [6.9, 262, 302], [7.3, 250, 250], [7.8, 245, 150], [8.3, 240, 62], [8.8, 238, 42]],
    A2: [[5.1, 405, 580], [5.3, 405, 570], [6.9, 405, 330], [8.3, 400, 160], [8.8, 398, 120]],
    D: [[5.1, 320, 160], [5.4, 322, 172], [6.3, 360, 250], [6.8, 378, 288], [7.8, 330, 222], [8.8, 292, 140]],
  };
  const k1 = KP(G1, m), k2 = KP(G2, m); tidy(k1); tidy(k2);
  const ids = ['A1', 'A2', 'D'];
  const players = { A1: ['red'], A2: ['red'], D: ['white'] };
  const FADE = 4.85, TRY1 = 4.0, TRY2 = 8.3, DUR = 9.3;
  const posAt = (id, t) => hermite(t < FADE ? k1[id] : k2[id], t);
  const opAt = (t) => (t < FADE ? 1 - e01((t - 4.6) / 0.25) : e01((t - FADE) / 0.25));
  const ballAt = (t) => {
    if (t < FADE) { if (t >= TRY1) return m(392, 56); return passBall([['A1', 'A2', 2.3, 2.6]], posAt, t); }
    if (t >= TRY2) return m(222, 56); return handOf(posAt('A1', t));
  };
  const steps = ['Carrier runs at the defender\'s inside shoulder', 'Defender commits: pass to the support player', 'Try!', 'Go 2: defender drifts, carrier steps inside and scores'];
  const stepStart = [0.6, 2.3, TRY1, FADE];
  const notes = [[0, '2 attackers v 1 defender'], [0.6, 'Fix the defender first'], [2.3, 'Pass in front of the support runner'], [TRY1, 'Try!'], [FADE, 'Read the defender'], [TRY2, 'Try!']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    { const a = m(141, 67), b = m(498, 67); el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#fff', 'stroke-width': 4 }, g); label(g, a.x + 70, a.y - 14, 'TRY LINE', { size: 16 }); }
    for (const [x, y] of [[141, 67], [498, 67], [141, 608], [498, 608]]) { const p = m(x, y); cone(g, p.x, p.y); }
    { const a = m(0, 320), b = m(640, 320); el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#ffffff55', 'stroke-width': 2, 'stroke-dasharray': '12 10' }, g); }
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = { A1: token(people, 'G', '1', acc), A2: token(people, 'G', '2', acc), D: token(people, 'W', 'D', acc) };
    const ball = rball(over);
    const place = (t) => {
      const o = opt.still ? 1 : opAt(t);
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); tok[id].setAttribute('opacity', o); }
      putR(ball, opt.still ? m(202, 562) : ballAt(t), (t >= TRY1 && t < FADE) || t >= TRY2 ? 0 : -25); ball.setAttribute('opacity', o);
    };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => { place(t); say(t >= TRY2 ? 'Try! Stepped inside' : t >= FADE ? 'Go 2' : t >= TRY1 ? 'Try! Passed to the overlap' : t >= 0.6 ? 'Go 1' : ''); return caption(steps, stepStart, notes, t); };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '2 v 1 Overlap', sub: 'Fix the defender, then pass or step', code: 'Rugby',
    phases: [{ n: 1, label: '', sub: 'Fix the defender, then pass or step' }], build, posAt, players, dur: DUR };
})();
