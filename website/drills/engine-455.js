(window.DrillEngines = window.DrillEngines || {})['455'] = (() => {

  // Fill The Volcano (kids' football, CoachSmart library). Laid out as the original card: an outer circle of discs,
  // an inner circle about 5 m from a basket in the middle, footballs scattered between the circles and two teams of 4.
  // Players grab a ball, run to the inner circle and hand pass it into the basket from outside the line, then go
  // straight for the next ball. The team with more balls in the basket when they are all gone wins.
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

  const C = { x: 380, y: 430 }, ROUT = 300, RIN = 100, SP = 170;
  const m = (x, y) => ({ x: 380 + (x - 350) * 1.1, y: 430 + (y - 265) * 1.38 });
  const START = { G1: [435, 330], G2: [283, 363], G3: [222, 292], G4: [370, 97], W1: [413, 168], W2: [258, 97], W3: [160, 180], W4: [532, 290] };
  const BALLS = [[315, 128], [253, 150], [480, 200], [525, 192], [510, 240], [108, 290], [240, 268], [190, 342], [280, 330], [318, 397], [413, 368], [522, 323]].map(([x, y]) => m(x, y));
  const ids = Object.keys(START);
  const players = Object.fromEntries(ids.map((id) => [id, [id[0] === 'G' ? 'red' : 'white']]));
  const kf = Object.fromEntries(ids.map((id) => [id, []])), S0 = 0.6;
  const ballEv = BALLS.map(() => null), score = [];
  {
    const free = Object.fromEntries(ids.map((id) => { const p = m(...START[id]); kf[id].push([0, p.x, p.y], [S0, p.x, p.y]); return [id, { t: S0, p }]; }));
    const left = new Set(BALLS.map((_, i) => i));
    while (left.size) {
      const id = ids.slice().sort((a, b) => free[a].t - free[b].t)[0], f = free[id];
      let bi = -1, bd = 1e9; for (const i of left) { const d = Math.hypot(BALLS[i].x - f.p.x, BALLS[i].y - f.p.y); if (d < bd) { bd = d; bi = i; } }
      left.delete(bi);
      const b = BALLS[bi], tp = f.t + bd / SP + 0.05;
      const ang = Math.atan2(b.y - C.y, b.x - C.x), spot = { x: C.x + (RIN + 55) * Math.cos(ang), y: C.y + (RIN + 55) * Math.sin(ang) };
      const tt = tp + 0.2 + Math.hypot(spot.x - b.x, spot.y - b.y) / SP;
      kf[id].push([tp, b.x, b.y + 4], [tt, spot.x, spot.y]);
      ballEv[bi] = { id, tp, tt, team: id[0] };
      score.push([tt + 0.45, id[0]]);
      // carry on away from the line after the pass, towards the outer ring
      const out = { x: C.x + (RIN + 120) * Math.cos(ang + 0.5), y: C.y + (RIN + 120) * Math.sin(ang + 0.5) };
      free[id] = { t: tt + 0.35, p: out }; kf[id].push([tt + 0.35, out.x, out.y]);
    }
    ids.forEach((id, i) => {                                   // all done: jog out to a spot of their own on the outer ring
      const l = kf[id][kf[id].length - 1], a = i * Math.PI / 4 - Math.PI / 2 + 0.3, q = { x: C.x + 240 * Math.cos(a), y: C.y + 240 * Math.sin(a) };
      const tq = l[0] + Math.hypot(q.x - l[1], q.y - l[2]) / 180 + 0.2; kf[id].push([tq, q.x, q.y], [tq + 0.5, q.x, q.y]);
    });
    tidy(kf);
  }
  const posAt = (id, t) => hermite(kf[id], t);
  const END = Math.max(...score.map((s) => s[0])), DUR = END + 1.8;
  const ballAt = (i, t) => {
    const e = ballEv[i], b = BALLS[i];
    if (t < e.tp) return { x: b.x, y: b.y };
    if (t < e.tt) return handOf(posAt(e.id, t));
    const v = (t - e.tt) / 0.45; if (v >= 1) return null;
    const A = handOf(posAt(e.id, e.tt)); return { ...lerp(A, C, v), lob: Math.sin(Math.PI * v) * 0.8 };
  };
  const firstPass = Math.min(...ballEv.map((e) => e.tt));
  const steps = ['Grab a ball anywhere between the circles',
    'Hand pass it into the volcano from outside the inner circle',
    'Straight off for the next ball',
    'All the balls in: the team with more wins'];
  const stepStart = [S0, firstPass, firstPass + 0.6, END];
  const notes = [[0, 'Two teams of 4, balls spread out'], [S0, 'Move quickly'], [firstPass, 'Accurate hand pass, try the other hand too'],
    [firstPass + 0.6, 'Know your range: get close enough'], [END, 'Count them up'], [DUR - 0.4, '']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    for (const [r, n] of [[ROUT, 12], [RIN, 4]]) {
      el('circle', { cx: C.x, cy: C.y, r, fill: 'none', stroke: '#ffffffaa', 'stroke-width': 2.5, 'stroke-dasharray': '10 8' }, g);
      for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n - Math.PI / 2; disc(g, C.x + r * Math.cos(a), C.y + r * Math.sin(a)); }
    }
    // the volcano: a basket in the middle
    el('ellipse', { cx: C.x + 3, cy: C.y + 6, rx: 34, ry: 34, fill: '#000', opacity: .2 }, g);
    el('circle', { cx: C.x, cy: C.y, r: 32, fill: '#5d1010', stroke: '#e53935', 'stroke-width': 6 }, g);
    el('circle', { cx: C.x, cy: C.y, r: 22, fill: 'none', stroke: '#e53935', 'stroke-width': 3, opacity: .8 }, g);
    const balls = el('g', {}, svg), people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, id[0], id[1], acc)]));
    const bEls = BALLS.map(() => ballEl(over));
    const place = (t) => {
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
      BALLS.forEach((_, i) => putBall(bEls[i], ballAt(i, t)));
    };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => {
      place(t);
      const gs = score.filter((s) => t >= s[0] && s[1] === 'G').length, ws = score.filter((s) => t >= s[0] && s[1] === 'W').length;
      say(t >= S0 ? (t >= END ? (gs > ws ? 'Volcano full! Green win ' : gs < ws ? 'Volcano full! White win ' : 'Volcano full! A draw ') + `${gs}-${ws}` : `Green ${gs}  ·  White ${ws}`) : '');
      return caption(steps, stepStart, notes, t);
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Fill The Volcano', sub: 'Grab a ball, hand pass it into the volcano', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Grab a ball, hand pass it into the volcano' }], build, posAt, players, dur: DUR };
})();
