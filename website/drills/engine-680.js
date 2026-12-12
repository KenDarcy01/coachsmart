(window.DrillEngines = window.DrillEngines || {})['680'] = (() => {

  // 3 v 2 Attack (rugby starter set). Laid out as the original card: a 20 m wide channel with a try line, three
  // attackers on the 22 (1 with the ball) and two defenders near the try line. Attackers create and use the extra
  // player: each carrier fixes a defender and passes, so the third attacker scores out wide.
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
  const K = {
    A1: [[0, 168, 517], [0.6, 168, 508], [1.8, 180, 382], [2.1, 184, 345], [3, 195, 272], [5, 212, 200]],
    A2: [[0, 320, 548], [0.6, 320, 540], [2.0, 320, 420], [2.3, 322, 378], [2.9, 330, 312], [3.7, 342, 242], [5, 362, 172]],
    A3: [[0, 472, 578], [0.6, 472, 570], [2.9, 472, 382], [3.2, 472, 336], [4.0, 472, 200], [4.8, 472, 52], [5.0, 470, 24], [5.8, 462, 12]],
    D1: [[0, 228, 168], [0.8, 224, 190], [2.0, 202, 302], [2.8, 225, 282], [5, 300, 200]],
    D2: [[0, 410, 168], [0.8, 405, 190], [2.6, 362, 268], [2.9, 348, 282], [3.6, 400, 228], [4.6, 448, 140], [5.8, 455, 70]],
  };
  const kf = KP(K, m); tidy(kf);
  const ids = Object.keys(kf), players = Object.fromEntries(ids.map((id) => [id, [id[0] === 'A' ? 'red' : 'white']]));
  const posAt = (id, t) => hermite(kf[id], t);
  const TRY = 5.0, DUR = 6.6;
  const PASSES = [['A1', 'A2', 2.0, 2.3], ['A2', 'A3', 2.9, 3.2]];
  const ballAt = (t) => (t >= TRY ? m(452, 22) : passBall(PASSES, posAt, t));
  const steps = ['Attack from the 22, defenders up from the try line', 'Carrier fixes a defender and passes', 'Next carrier fixes the second defender', 'The extra player scores out wide'];
  const stepStart = [0.6, 1.8, 2.6, 3.3];
  const notes = [[0, '3 attackers v 2 defenders'], [0.6, 'Run straight, hold the defender'], [2.6, 'Pass before contact'], [3.3, 'Use the extra player'], [TRY, 'Try! Rotate after each go']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    { const a = m(53, 30), b = m(585, 30); el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#fff', 'stroke-width': 4 }, g); }
    for (const [x, y] of [[53, 30], [585, 30], [53, 608], [585, 608]]) { const p = m(x, y); cone(g, p.x, p.y); }
    { const a = m(0, 320), b = m(640, 320); el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#ffffff55', 'stroke-width': 2, 'stroke-dasharray': '12 10' }, g); }
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, id[0] === 'A' ? 'G' : 'W', id[0] === 'A' ? id[1] : 'D', acc)]));
    const ball = rball(over);
    const place = (t) => { for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } putR(ball, opt.still ? m(202, 498) : ballAt(t), t >= TRY ? 0 : -25); };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => { place(t); say(t >= TRY ? 'Try! 3 beat 2' : t >= 0.6 ? 'Create the extra player' : ''); return caption(steps, stepStart, notes, t); };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '3 v 2 Attack', sub: 'Fix the defenders, use the extra player', code: 'Rugby',
    phases: [{ n: 1, label: '', sub: 'Fix the defenders, use the extra player' }], build, posAt, players, dur: DUR };
})();
