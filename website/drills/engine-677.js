(window.DrillEngines = window.DrillEngines || {})['677'] = (() => {

  // Tag Rugby 4 v 4 (rugby starter set). Laid out as the original card: a 30m x 20m area with a try line at each end,
  // 4 attackers (green) near their own line with the ball, 4 defenders (white) up the pitch. Attack runs and passes
  // (sideways or backwards only) to score over the far line; a tag pulled is a tackle and the carrier stops and passes
  // within 3 seconds.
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
  const A = {
    A1: [[0, 198, 527], [0.6, 198, 518], [1.7, 205, 394], [1.9, 207, 388], [2.6, 208, 386], [4, 238, 335], [6.5, 262, 262]],
    A2: [[0, 295, 527], [0.6, 295, 520], [2.4, 282, 425], [2.9, 300, 352], [3.5, 298, 300], [5, 285, 232], [6.5, 275, 192]],
    A3: [[0, 400, 567], [0.6, 400, 560], [2.1, 392, 475], [3.2, 386, 400], [3.7, 400, 335], [4.5, 418, 275], [6.5, 430, 200]],
    A4: [[0, 505, 582], [0.6, 505, 575], [2.9, 500, 465], [4.0, 506, 372], [4.6, 522, 248], [5.0, 526, 160], [5.4, 516, 62], [6.0, 500, 38], [6.6, 490, 36]],
    D1: [[0, 198, 270], [0.6, 198, 274], [1.7, 200, 360], [2.6, 222, 335], [4, 222, 268], [6.5, 195, 215]],
    D2: [[0, 326, 270], [1.2, 322, 292], [2.9, 322, 318], [3.7, 342, 292], [5, 370, 252], [6.5, 385, 222]],
    D3: [[0, 455, 270], [1.2, 452, 290], [2.9, 432, 328], [3.7, 445, 318], [4.4, 480, 302], [5.4, 500, 205], [6.5, 495, 150]],
    D4: [[0, 326, 142], [2, 340, 170], [3.7, 420, 200], [4.6, 494, 195], [5.2, 480, 150], [6.6, 450, 100]],
  };
  const kf = KP(A, m), ids = Object.keys(kf);
  tidy(kf);
  const players = Object.fromEntries(ids.map((id) => [id, [id[0] === 'A' ? 'red' : 'white']]));
  const posAt = (id, t) => hermite(kf[id], t);
  const PASSES = [['A1', 'A2', 2.1, 2.4], ['A2', 'A3', 2.9, 3.2], ['A3', 'A4', 3.7, 4.0]];
  const TAG = 1.7, TRY = 5.4, DUR = 7.2;
  const ballAt = (t) => { if (t >= TRY) { const p = m(516, 58); return p; } return passBall(PASSES, posAt, t); };
  const steps = ['Attack runs at the defence with the ball', 'Tag pulled: stop and pass within 3 seconds', 'Pass sideways or backwards to the support runner', 'Use the space out wide and score the try'];
  const stepStart = [0.6, TAG, 2.1, 3.7];
  const notes = [[0, '4 v 4, tag belts on'], [0.6, 'Run straight to commit the defender'], [TAG, 'Tag 1 of 5'], [2.9, 'Pass before the tag, into space'], [TRY, 'Try!']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    for (const y of [52, 607]) { const a = m(87, y), b = m(573, y); el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#fff', 'stroke-width': 4 }, g); cone(g, a.x, a.y); cone(g, b.x, b.y); }
    { const a = m(0, 320), b = m(640, 320); el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#ffffff55', 'stroke-width': 2, 'stroke-dasharray': '12 10' }, g); }
    label(g, m(87, 52).x + 70, m(87, 52).y - 14, 'TRY LINE', { size: 16 });
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, id[0] === 'A' ? 'G' : 'W', id[1], acc)]));
    const ball = rball(over);
    const place = (t) => {
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
      putR(ball, opt.still ? { x: m(160, 527).x, y: m(160, 527).y } : ballAt(t), t >= TRY ? 0 : -25);
      tok.A1.body.setAttribute('stroke', t >= TAG && t < TAG + 0.9 ? '#FFD400' : '#fff');
    };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => { place(t); say(t >= TRY ? 'Try! Green 1' : t >= TAG && t < TAG + 1.2 ? 'Tag! Pass within 3 seconds' : t >= 0.6 ? 'Tags: ' + (t >= TAG ? 1 : 0) + ' of 5' : ''); return caption(steps, stepStart, notes, t); };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Tag Rugby 4 v 4', sub: 'Run, pass and score over the far line', code: 'Rugby',
    phases: [{ n: 1, label: '', sub: 'Run, pass and score over the far line' }], build, posAt, players, dur: DUR };
})();
