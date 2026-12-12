(window.DrillEngines = window.DrillEngines || {})['456'] = (() => {

  // Wrecking Ball (kids' football, CoachSmart library). Laid out as the original card: a 10m x 10m grid with discs on
  // the corners, a big Swiss (exercise) ball in the middle, green team of 4 on the left line and white team of 4 on the
  // right line, each with a ball. Players kick at the big ball from behind their own line to drive it over the other
  // team's line, then run in to fetch their ball and get straight back behind the line for the next kick.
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

  const GX0 = 160, GX1 = 600, GY0 = 210, GY1 = 650, BR = 36, SPD = 210;
  const ROWS = { 4: 250, 3: 370, 2: 500, 1: 610 };
  const ids = ['G1', 'G2', 'G3', 'G4', 'W1', 'W2', 'W3', 'W4'];
  const home = Object.fromEntries(ids.map((id) => [id, { x: id[0] === 'G' ? GX0 - 42 : GX1 + 42, y: ROWS[id[1]] }]));
  const players = Object.fromEntries(ids.map((id) => [id, [id[0] === 'G' ? 'red' : 'white']]));
  const side = (id) => (id[0] === 'G' ? 1 : -1);
  const kick = (id) => ({ x: home[id].x + side(id) * 26, y: home[id].y + 4 });
  // big ball: start in the middle, pushed by each hit (an impulse that glides out over 0.7 s)
  const S0 = { x: 380, y: 430 }, hits = [];
  const bigAt = (t) => {
    let x = S0.x, y = S0.y;
    for (const h of hits) { const u = e01((t - h.t) / 0.7); x += h.dx * u; y += h.dy * u; }
    return { x: Math.max(GX0 - 12, Math.min(GX1 + 12, x)), y };
  };
  const kf = Object.fromEntries(ids.map((id) => [id, [[0, home[id].x, home[id].y]]]));
  const shots = []; let WIN = null;
  {
    const next = { G1: 0.9, G2: 1.5, G3: 1.2, G4: 1.8, W1: 1.35, W2: 1.05, W3: 1.65, W4: 2.0 };
    for (;;) {
      const id = ids.slice().sort((a, b) => next[a] - next[b])[0], ts = next[id];
      if (WIN != null && ts > WIN - 0.1) break;
      if (ts > 40) break;
      const P = kick(id), S = bigAt(ts), d = Math.hypot(S.x - P.x, S.y - P.y), fl = (d - BR) / 430, th = ts + fl;
      const late = th > 5.5, mag = side(id) > 0 ? (late ? 62 : 26) : (late ? 22 : 44);
      const Sh = bigAt(th), ux = (Sh.x - P.x) / d, uy = (Sh.y - P.y) / d;
      let dy = uy * mag * 0.25 + (S0.y - Sh.y) * 0.12; if (Sh.y + dy < GY0 + 70 || Sh.y + dy > GY1 - 70) dy = -dy * 0.5;
      hits.push({ t: th, dx: Math.sign(ux) * mag, dy });
      // rebound: back towards the kicker's own line, in the kicker's own lane
      const Sa = bigAt(th), line = side(id) > 0 ? GX0 : GX1;
      const R2 = { x: line + (Sa.x - line) * 0.45, y: home[id].y + (Sa.y - home[id].y) * 0.2 };
      const tr = th + 0.6, go = th - 0.15;
      const arrive = Math.max(tr + 0.05, go + Math.hypot(R2.x - home[id].x, R2.y - home[id].y) / SPD);
      const back = arrive + 0.12 + Math.hypot(R2.x - home[id].x, R2.y - home[id].y) / SPD;
      shots.push({ id, ts, th, P, R2, tr, arrive, back });
      kf[id].push([ts - 0.25, home[id].x, home[id].y], [ts + 0.12, home[id].x, home[id].y], [go, home[id].x, home[id].y],
        [arrive, R2.x - side(id) * 14, R2.y], [back, home[id].x, home[id].y]);
      next[id] = back + 0.35;
      const B = bigAt(th + 0.7); if (WIN == null && (B.x > GX1 || B.x < GX0)) WIN = th + 0.7;
    }
    tidy(kf);
  }
  const posAt = (id, t) => hermite(kf[id], t);
  const END = WIN, DUR = END + 2.2;
  const ballAt = (id, t) => {
    const mine = shots.filter((s) => s.id === id);
    const hold = (p) => ({ x: p.x + side(id) * 24, y: p.y + 4 });
    for (let i = 0; i < mine.length; i++) {
      const s = mine[i];
      if (t < s.ts) return hold(posAt(id, t));
      if (t < s.th) { const S = bigAt(t); return lerp(s.P, { x: S.x - side(id) * BR, y: S.y }, (t - s.ts) / (s.th - s.ts)); }
      const S = bigAt(s.th), from = { x: S.x - side(id) * (BR + 4), y: S.y };
      if (t < s.tr) return lerp(from, s.R2, e01((t - s.th) / (s.tr - s.th)));
      if (t < s.arrive) return s.R2;
      if (i === mine.length - 1 || t < mine[i + 1].ts) return hold(posAt(id, t));
    }
    return hold(posAt(id, t));
  };
  const steps = ['Kick at the big ball from behind your own line',
    'Run in, fetch your ball, straight back out behind the line',
    'Keep kicking to drive the big ball over their line'];
  const stepStart = [0.9, 2.4, 5.5];
  const notes = [[0, 'Two teams of 4, a ball each'], [0.9, 'Only kick from behind your line'], [2.4, 'Quick feet, no waiting'],
    [5.5, 'Accuracy beats power'], [END, 'Over the line: Green win!'], [DUR - 0.4, '']];

  function swiss(g) {
    const s = el('g', {}, g);
    el('ellipse', { cx: 5, cy: 9, rx: BR, ry: BR, fill: '#000', opacity: .22 }, s);
    el('circle', { r: BR, fill: '#fff', stroke: '#444', 'stroke-width': 3 }, s);
    el('path', { d: `M${-BR + 6},-12 Q0,-30 ${BR - 6},-12 L${BR - 2},2 Q0,-14 ${-BR + 2},2 z`, fill: '#FFC107' }, s);
    el('path', { d: `M-10,${-BR + 2} Q-26,0 -6,${BR - 1} L8,${BR - 2} Q-10,0 4,${-BR + 1} z`, fill: '#FF9800' }, s);
    el('circle', { r: BR, fill: 'none', stroke: '#444', 'stroke-width': 3 }, s);
    return s;
  }
  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    el('rect', { x: GX0, y: GY0, width: GX1 - GX0, height: GY1 - GY0, fill: 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, g);
    for (const x of [GX0, GX1]) for (const y of [GY0, GY1]) disc(g, x, y);
    const big = swiss(el('g', {}, svg));
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, id[0], id[1], acc)]));
    const bEls = Object.fromEntries(ids.map((id) => [id, ballEl(over)]));
    const place = (t) => {
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); putBall(bEls[id], ballAt(id, t)); }
      const S = bigAt(t); big.setAttribute('transform', `translate(${S.x},${S.y}) rotate(${(S.x - S0.x) * 1.6 + (S.y - S0.y) * 0.8})`);
    };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => { place(t); say(t >= END ? 'Over the line! Green win' : t >= 0.9 ? 'Drive the big ball over their line' : ''); return caption(steps, stepStart, notes, t); };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Wrecking Ball', sub: 'Kick the big ball over their line', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Kick the big ball over their line' }], build, posAt, players, dur: DUR };
})();
