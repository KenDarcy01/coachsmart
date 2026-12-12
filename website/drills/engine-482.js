(window.DrillEngines = window.DrillEngines || {})['482'] = (() => {

  // Formula 1 (kids' hurling, CoachSmart library). Laid out as the original card: 5 cones in a line on the left with
  // a pair of players at each, and a cone opposite each one 10-12 m away. Relay in pairs: run out balancing the
  // sliotar (on the hurley, not drawn), round the far cone and back, partner goes as soon as you are back.
  // The first pair to finish 3 turns each wins.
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

  const m = (x, y) => ({ x: 380 + (x - 270) * 1.3, y: 430 + (y - 210) * 1.5 });
  const LANES = [[57, '9', '10', 455], [122, '7', '8', 440], [197, '5', '6', 470], [285, '3', '4', 430], [362, '1', '2', 450]];
  const ids = [], kf = {}, players = {}, runs = [];
  const T0 = 0.6;
  LANES.forEach(([y, a, b, sp], li) => {
    const front = m(60, y), back = m(20, y), tagSpot = m(84, y + 15);
    const out = [m(110, y - 12), m(495, y - 12)], loop = [m(528, y - 4), m(528, y + 8)], home = [m(495, y + 13), m(130, y + 13)];
    for (const id of [a, b]) { ids.push(id); players[id] = ['red']; }
    kf[a] = [[0, front.x, front.y]]; kf[b] = [[0, back.x, back.y]];
    let t = T0, cur = a, wait = b;
    for (let n = 0; n < 6; n++) {
      const p0 = hermite(kf[cur], t), path = [p0, ...out, ...loop, ...home, tagSpot];
      let tt = t; kf[cur].push([t, p0.x, p0.y]);
      for (let i = 1; i < path.length; i++) { tt += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y) / sp; kf[cur].push([tt, path[i].x, path[i].y]); }
      runs.push({ id: cur, lane: li, t0: t, t1: tt, n });
      // partner steps up to the front cone while the runner is away
      const w = hermite(kf[wait], t); kf[wait].push([t + 0.1, w.x, w.y], [t + 0.8, front.x, front.y]);
      // runner, back home, drops in behind
      if (n === 5) { const f = m(112, y + 24); kf[cur].push([tt + 0.5, f.x, f.y]); }
      t = tt; [cur, wait] = [wait, cur];
    }
  });
  tidy(kf);
  const posAt = (id, t) => hermite(kf[id], t);
  const done = LANES.map((_, li) => Math.max(...runs.filter((r) => r.lane === li).map((r) => r.t1)));
  const WIN = done.indexOf(Math.min(...done)), END = done[WIN], DUR = END + 1.8;
  const ballAt = (id, t) => {
    const p = posAt(id, t), q = posAt(id, t + 0.08), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
    if (d < 4) return handOf(p);
    const wob = Math.sin(t * 13 + +id) * 3;
    return { x: p.x + dx / d * 28 - dy / d * wob, y: p.y + dy / d * 28 + dx / d * wob - 6 };
  };
  const steps = ['Run out balancing the ball', 'Round the far cone and back', 'Partner goes as soon as you are back', 'First pair to 3 turns each wins'];
  const r0 = runs[0];
  const stepStart = [T0, T0 + (r0.t1 - r0.t0) * 0.42, r0.t1, END];
  const notes = [[0, 'A pair at each cone'], [T0, 'Eyes on the ball, keep it steady'], [r0.t1, 'Keep it on: if it falls, stop and balance it again'], [END, `Pair ${LANES[WIN][1]} and ${LANES[WIN][2]} win!`]];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    const a = m(90, 57), b = m(512, 362);
    el('rect', { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y, fill: 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, g);
    for (const [y] of LANES) for (const x of [90, 512]) { const p = m(x, y); disc(g, p.x, p.y); }
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, 'G', id, acc)]));
    for (const id of ids) if (id.length > 1) { tok[id].txt.setAttribute('font-size', 16); tok[id].txt.setAttribute('y', 6); }
    const bEls = Object.fromEntries(ids.map((id) => [id, el('circle', { r: 7.5, fill: '#FFD600', stroke: '#7a6400', 'stroke-width': 2 }, over)]));
    const place = (t) => { for (const id of ids) { const p = posAt(id, t), q = ballAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); bEls[id].setAttribute('cx', q.x); bEls[id].setAttribute('cy', q.y); } };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => {
      place(t);
      const turns = runs.filter((r) => r.lane === WIN && r.t1 <= t).length;
      say(t >= T0 ? (t >= END ? `Pair ${LANES[WIN][1]} and ${LANES[WIN][2]} finish first!` : `Leaders: ${turns} of 6 turns`) : '');
      return caption(steps, stepStart, notes, t);
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Formula 1', sub: 'Balance the ball: out round the cone and back', code: 'Hurling',
    phases: [{ n: 1, label: '', sub: 'Balance the ball: out round the cone and back' }], build, posAt, players, dur: DUR };
})();
