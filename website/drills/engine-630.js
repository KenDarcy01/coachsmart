(window.DrillEngines = window.DrillEngines || {})['630'] = (() => {

  const W = 900, H = 900, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Stations from the game's diagram (600 grid x 1.5): front spot and the way the line runs out from the square.
  const ST = { 1: [322, 188, 0, -1], 8: [180, 262, -1, 0], 6: [578, 188, 0, -1], 7: [720, 262, 1, 0],
    3: [180, 638, -1, 0], 2: [322, 712, 0, 1], 5: [578, 712, 0, 1], 4: [720, 638, 1, 0] };
  const GAP = 62;
  const slot = (s, i) => ({ x: ST[s][0] + ST[s][2] * GAP * i, y: ST[s][1] + ST[s][3] * GAP * i });
  const steps = [
    'Player 1 kicks long down the side to Player 2',
    'Player 2 pops a hand pass to Player 3, running across',
    'Player 3 kicks long across to Player 4',
    '4 hand passes to 5, who kicks long up to 6',
    '6 hand passes to 7, who kicks across to 8',
    'Everyone has moved on one line: go again',
  ];
  const notes = [[0.75, 'Then follow your pass to the back of that line'], [2.3, 'Pop it into the space in front, not at the runner'],
    [3.25, 'Catch and kick without breaking stride'], [4.9, 'Hand pass into the runner\u2019s path'], [7.0, 'Call loudly for the ball'],
    [9.4, 'Then 8 pops it in front of 1'], [11.0, '']];
  const stepStart = [0.6, 2.3, 3.25, 4.9, 7.0, 11.0];
  // Hand-pass receivers run across in front of the passer, catch on the move and kick without stopping: [station, t0, t1, path]
  const runs = [['3', 2.3, 3.6, [[180, 638], [400, 638]]], ['5', 4.9, 6.2, [[578, 712], [648, 650], [640, 520]]],
    ['7', 7.0, 8.2, [[720, 262], [470, 262]]], ['1', 9.4, 10.6, [[322, 188], [258, 258], [275, 360]]]];
  const passes = [
    { kind: 'kick', from: '1', to: '2', t0: 0.6, t1: 2.0 }, { kind: 'hand', from: '2', to: '3', t0: 2.75, t1: 3.1 },
    { kind: 'kick', from: '3', to: '4', t0: 3.25, t1: 4.65 }, { kind: 'hand', from: '4', to: '5', t0: 5.05, t1: 5.45 },
    { kind: 'kick', from: '5', to: '6', t0: 5.6, t1: 7.0 }, { kind: 'hand', from: '6', to: '7', t0: 7.33, t1: 7.68 },
    { kind: 'kick', from: '7', to: '8', t0: 7.85, t1: 9.25 }, { kind: 'hand', from: '8', to: '1', t0: 9.63, t1: 9.98 },
  ];
  const END = 11.0, DUR = 13.4, DT = 1 / 60, JOG = 210, STEP = 170;
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
    let d = u * tot, i = 0;
    while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; }
    const f = L[i] ? d / L[i] : 0;
    return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f };
  };
  const runOf = (s, t) => runs.find((r) => r[0] === s && t >= r[1] && !passes.some((p) => p.from === s && t >= p.t0 + 0.15 && p.t0 > r[1]));

  // Simulate the lines: two players per station, the passer leaves just after the pass for the back of the next line,
  // and everyone behind steps up. Frames are cached so any time can be shown.
  const ids = []; const q0 = {};
  for (const s in ST) { q0[s] = []; for (let i = 0; i < 2; i++) { const id = s + '-' + i; ids.push(id); q0[s].push(id); } }
  const frames = [];
  {
    const pos = {}, queues = {}, running = {};
    for (const s in ST) { queues[s] = [...q0[s]]; queues[s].forEach((id, i) => (pos[id] = slot(s, i))); }
    const released = new Set(), started = new Set();
    for (let k = 0; k * DT <= DUR + 0.01; k++) {
      const t = k * DT;
      for (const p of passes) if (!released.has(p) && t >= p.t0 + 0.15) {
        released.add(p); const who = queues[p.from].shift(); queues[p.to].push(who); delete running[p.from];
      }
      for (const r of runs) if (t >= r[1] && !started.has(r)) { started.add(r); running[r[0]] = { id: queues[r[0]][0], r }; }
      for (const s in ST) queues[s].forEach((id, i) => {
        const run = running[s] && running[s].id === id ? running[s].r : null;
        if (run && t <= run[2]) { pos[id] = along(run[3], c01((t - run[1]) / (run[2] - run[1]))); return; }
        if (run) delete running[s];
        const tg = slot(s, i), d = Math.hypot(tg.x - pos[id].x, tg.y - pos[id].y), v = (i === 0 && d < GAP * 1.5 ? STEP : JOG) * DT;
        if (d > 0.5) pos[id] = d <= v ? tg : lerp(pos[id], tg, v / d);
      });
      frames.push({ pos: Object.fromEntries(ids.map((id) => [id, { ...pos[id] }])), front: Object.fromEntries(Object.keys(ST).map((s) => [s, queues[s][0]])) });
    }
  }
  const frameAt = (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.round(t / DT)))];

  function build(svg, B) {
  svg.innerHTML = '';
  svg.setAttribute('viewBox', '20 24 860 852');
  const defs = el('defs', {}, svg);
  const g = el('radialGradient', { id: 'pg', cx: '50%', cy: '35%', r: '65%' }, defs);
  el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .3 }, g); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, g);
  for (const [k, c] of [['kick', '#FFD400'], ['hand', '#ffffff']]) {
    const m = el('marker', { id: 'h-' + k, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
  }
  el('rect', { x: 0, y: 0, width: W, height: H, fill: '#2E7D32' }, svg);
  for (let i = 0; i < 10; i++) if (i % 2) el('rect', { y: i * H / 10, width: W, height: H / 10, fill: '#2a7430' }, svg);
  el('rect', { x: 150, y: 158, width: 600, height: 584, fill: 'none', stroke: '#ffffff55', 'stroke-width': 2.5, 'stroke-dasharray': '10 12' }, svg);
  for (const s in ST) {
    const [x, y, ox, oy] = ST[s], px = -oy, py = ox;
    const c = { x: x + px * 50, y: y + py * 50 }, n = { x: x - px * 52, y: y - py * 52 };
    el('ellipse', { cx: c.x + 3, cy: c.y + 18, rx: 20, ry: 6, fill: '#000', opacity: .2 }, svg);
    el('path', { d: `M${c.x},${c.y - 22} L${c.x + 18},${c.y + 16} L${c.x - 18},${c.y + 16} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    el('circle', { cx: n.x, cy: n.y, r: 19, fill: '#14181b', stroke: '#fff', 'stroke-width': 2.5 }, svg);
    const tx = el('text', { x: n.x, y: n.y + 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
    tx.textContent = s;
  }
  const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
  const people = el('g', {}, svg);
  const ballG = el('g', {}, svg);
  el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#pg)' }, svg);
  const tok = {};
  for (const id of ids) {
    const gg = el('g', {}, people);
    el('ellipse', { cx: 3, cy: 7, rx: 27, ry: 27, fill: '#000', opacity: .22 }, gg);
    el('circle', { r: 27, fill: B.accent, stroke: '#fff', 'stroke-width': 4.5 }, gg);
    tok[id] = gg;
  }
  const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
  const ball = el('circle', { r: 14, fill: '#fff', stroke: '#333', 'stroke-width': 2.2 }, ballG);
  const passEls = passes.map((p) => el('path', { stroke: p.kind === 'kick' ? '#FFD400' : '#fff', 'stroke-width': p.kind === 'kick' ? 5 : 4, 'stroke-dasharray': p.kind === 'kick' ? '16 11' : '7 8', 'marker-end': `url(#h-${p.kind})`, opacity: 0 }, trails));
  const off = (p) => ({ x: p.x + 22, y: p.y + 18 });

  const renderAt = (t) => {
    const f = frameAt(t);
    for (const id of ids) tok[id].setAttribute('transform', `translate(${f.pos[id].x},${f.pos[id].y})`);
    let b = off(f.pos[frameAt(0).front['1']]), lift = 0;
    passes.forEach((p, i) => {
      const e = passEls[i];
      if (t < p.t0) { e.setAttribute('opacity', 0); return; }
      const f0 = frameAt(p.t0), f1 = frameAt(p.t1);
      const giver = frameAt(Math.max(0, p.t0 - 0.05)).front[p.from];
      const a = off(f0.pos[giver]), recv = f1.front[p.to], z = off(f1.pos[recv]);
      const u = c01((t - p.t0) / (p.t1 - p.t0)), eu = ease(u), at = lerp(a, z, eu);
      if (u < 1) { b = at; if (p.kind === 'kick') lift = Math.sin(Math.PI * eu); } else b = off(f.pos[recv]);
      e.setAttribute('d', `M${a.x},${a.y} L${at.x},${at.y}`);
      e.setAttribute('opacity', t > END + 1.2 ? c01(1 - (t - END - 1.2) / .6) : 1);
    });
    ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 70); ball.setAttribute('r', 14 + lift * 9);
    shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 8); shadow.setAttribute('opacity', .3 - lift * .15);
    let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
    let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
    return { s, note: n };
  };
  return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '8-Cone Kicking Drill', sub: 'Kick pass and hand pass around the square', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Kick pass and hand pass around the square' }], build: (svg, B) => build(svg, B) };
})();
