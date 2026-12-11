(window.DrillEngines = window.DrillEngines || {})['586'] = (() => {

  // Obstacle Course (CoachSmart library). Layout taken from the old card, turned upright: two mirrored lanes,
  // each team queues at the start cone. Out: slalom the poles, rapid feet over the hurdles, round the far cone;
  // back: hop through the staggered hoops, fast feet up the ladder, sprint to the finish. The top player of each
  // team race each other; the next pair go 5 seconds later. Club colour on the left, white on the right.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const OUTX = 150, RETX = 300, QY = [820, 875, 930];
  const mir = (x) => W - x;
  // Left lane kit (mirrored for the right lane).
  const POLES = [[128, 712], [172, 679], [128, 643], [172, 607]];
  const HURDLES = [463, 406, 346, 292];
  const TURN = [213, 196];
  const HOOPS = [[322, 288], [278, 334], [322, 380], [278, 426]];
  const LADDER = [493, 604];
  const START = [62, 808];
  // The course as sections: [speed px/s, kind, ...points].
  const course = [
    [380, 'run', [OUTX, 745]],
    [280, 'run', [172, 712], [128, 679], [172, 643], [128, 607], [OUTX, 560]],
    [380, 'run', [OUTX, 485]],
    [230, 'hurdle', [OUTX, 270]],
    [300, 'run', [OUTX, 220], [165, 172], [213, 150], [258, 168], [285, 205], [RETX, 260]],
    [220, 'hoop', ...HOOPS.map(([x, y]) => [x, y]), [RETX, 470]],
    [170, 'ladder', [RETX, LADDER[0]], [RETX, LADDER[1]]],
    [400, 'run', [RETX, 800]],
  ];
  const players = {};
  for (let i = 1; i <= 3; i++) { players['L' + i] = ['red', OUTX, QY[i - 1], i]; players['R' + i] = ['white', mir(OUTX), QY[i - 1], i]; }
  const GO = { 1: 0.6, 2: 5.6, 3: 10.6 };
  const PACE = { L1: 1.0, R1: 0.95, L2: 0.93, R2: 1.0, L3: 1.0, R3: 0.97 };

  // Smooth the corners (Chaikin), keeping each piece's speed and kind.
  const smooth = (pts) => {
    let p = pts;
    for (let r = 0; r < 2; r++) {
      const q = [p[0]];
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1];
        if (b.k !== 'run' || a.k !== 'run') { q.push(b); continue; }
        q.push({ x: a.x * .75 + b.x * .25, y: a.y * .75 + b.y * .25, v: b.v, k: b.k }, { x: a.x * .25 + b.x * .75, y: a.y * .25 + b.y * .75, v: b.v, k: b.k });
      }
      q.push(p[p.length - 1]); p = q;
    }
    return p;
  };
  // Build each runner's timeline: queue step-ups, the course, then a jog to the back of the queue.
  const TL = {};
  const track = (id) => {
    if (TL[id]) return TL[id];
    const side = id[0], n = +id[1], fx = (x) => (side === 'L' ? x : mir(x)), pace = PACE[id];
    const ev = []; // [t, x, y, hop]
    let t = 0, x = fx(OUTX), y = QY[n - 1];
    const add = (tt, xx, yy, h) => { ev.push([tt, xx, yy, h || 0]); t = tt; x = xx; y = yy; };
    add(0, x, y);
    // Queue: step up each time someone ahead leaves.
    const ahead = [1, 2, 3].filter((k) => k < n);
    for (const k of ahead) { const ny = y - 55; add(GO[k] + 0.15, x, y); add(GO[k] + 0.75, x, ny); }
    add(GO[n], x, y);
    // The course.
    let pts = [{ x, y, v: 380, k: 'run' }];
    for (const [v, k, ...ps] of course) for (const [px, py] of ps) pts.push({ x: fx(px), y: py, v: v * pace, k });
    pts = smooth(pts);
    let d = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(L / 6));
      for (let s = 1; s <= steps; s++) {
        const u = s / steps, px = a.x + (b.x - a.x) * u, py = a.y + (b.y - a.y) * u, dl = L / steps;
        // Ease away from the start (first 0.35 s).
        const v = b.v * Math.min(1, 0.35 + (t - GO[n]) / 0.5);
        d += dl;
        let h = 0;
        if (b.k === 'hurdle') h = Math.pow(Math.abs(Math.cos(Math.PI * (py - 292) / 57)), 2);
        else if (b.k === 'hoop') h = 0.7 * Math.max(0, 1 - Math.min(...HOOPS.map(([hx, hy]) => Math.hypot(fx(hx) - px, hy - py))) / 30);
        else if (b.k === 'ladder') h = Math.abs(Math.sin(Math.PI * (py - LADDER[0]) / 15.9)) * 0.35;
        add(t + dl / v, px, py, h);
      }
    }
    TL[id + 'fin'] = t;
    // Ease to a stop past the line, then jog to the back of the queue.
    add(t + 0.35, fx(RETX), 850);
    const back = { 1: 875, 2: 875, 3: 930 }[n];
    add(t + 0.75, fx(RETX - 30), back);
    add(t + 0.6, fx(OUTX), back);
    // Step up later when the queue moves (only player 1, behind player 3 who then leaves).
    if (n === 1) { add(Math.max(t, GO[3] + 0.15), x, y); add(GO[3] + 0.75, x, back - 55); }
    TL[id] = ev;
    return ev;
  };
  const sample = (id, t) => {
    const ev = track(id);
    if (t <= ev[0][0]) return ev[0];
    for (let i = 1; i < ev.length; i++) if (t <= ev[i][0]) {
      const a = ev[i - 1], b = ev[i], span = b[0] - a[0];
      let u = span > 0 ? (t - a[0]) / span : 1;
      if (span > 0.3) u = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; // queue steps and jogs ease
      return [t, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u];
    }
    return ev[ev.length - 1];
  };
  const posAt = (id, t) => { const s = sample(id, t); return { x: s[1], y: s[2] }; };
  const finish = (id) => { track(id); return TL[id + 'fin']; };

  const steps = ['Top player of each team race each other', 'Slalom through the poles', 'Rapid feet over the hurdles',
    'Round the cone, hop through the hoops', 'Fast feet up the ladder, sprint to the finish', 'Next pair go 5 seconds later'];
  const stepStart = [0, 0.85, 1.7, 2.9, 4.1, 5.6];
  const lineNo = [2, 1, 3, 4, 5, 3];
  const notes = [[0.6, 'Go!'], [0.85, 'Quick feet round each pole'], [1.7, 'Knees up, fast feet'], [2.9, 'Tight round the cone'],
    [3.4, 'Two feet in each hoop'], [4.1, 'One foot in each gap'], [4.6, 'Sprint through the line'], [5.6, 'Pair 2 go'], [10.6, 'Pair 3 go']];
  const DUR = 17.5;

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-40 140 840 840' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 300, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 14; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    const kit = el('g', {}, svg);
    const cone = (x, y) => el('path', { d: `M${x - 17},${y + 14} L${x},${y - 20} L${x + 17},${y + 14} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, kit);
    for (const f of [(x) => x, mir]) {
      // Slalom poles: red pole bases seen from above.
      for (const [x, y] of POLES) { el('circle', { cx: f(x), cy: y, r: 11, fill: '#b3121b', stroke: '#fff', 'stroke-width': 3 }, kit); el('circle', { cx: f(x), cy: y, r: 3.5, fill: '#fff' }, kit); }
      // Hurdles across the out lane.
      for (const y of HURDLES) {
        el('line', { x1: f(OUTX - 34), y1: y, x2: f(OUTX + 34), y2: y, stroke: '#b3121b', 'stroke-width': 8, 'stroke-linecap': 'round' }, kit);
        for (const dx of [-34, 34]) el('line', { x1: f(OUTX + dx), y1: y - 9, x2: f(OUTX + dx), y2: y + 9, stroke: '#7d0c12', 'stroke-width': 6, 'stroke-linecap': 'round' }, kit);
      }
      // Staggered hoops on the way back.
      for (const [x, y] of HOOPS) el('ellipse', { cx: f(x), cy: y, rx: 23, ry: 21, fill: 'none', stroke: '#1f5fd6', 'stroke-width': 6 }, kit);
      // Speed ladder.
      const lx0 = f(RETX) - 26, lx1 = f(RETX) + 26;
      el('line', { x1: lx0, y1: LADDER[0], x2: lx0, y2: LADDER[1], stroke: '#c9542a', 'stroke-width': 5 }, kit);
      el('line', { x1: lx1, y1: LADDER[0], x2: lx1, y2: LADDER[1], stroke: '#c9542a', 'stroke-width': 5 }, kit);
      for (let y = LADDER[0]; y <= LADDER[1] + 1; y += (LADDER[1] - LADDER[0]) / 7) el('line', { x1: lx0, y1: y, x2: lx1, y2: y, stroke: '#fff3d6', 'stroke-width': 4 }, kit);
      cone(f(TURN[0]), TURN[1]); cone(f(START[0]), START[1]);
    }
    // Start / finish line between the cones.
    el('line', { x1: START[0] + 22, y1: 808, x2: mir(START[0]) - 22, y2: 808, stroke: '#ffffff88', 'stroke-width': 3, 'stroke-dasharray': '12 10' }, svg);
    const lt = el('text', { x: W / 2, y: 836, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 700, fill: '#ffffffaa', 'font-family': 'DM Sans, sans-serif' }, svg); lt.textContent = 'Start / Finish';
    const people = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 300, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people), inner = el('g', {}, g);
      const fill = k === 'red' ? acc : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      const sh = el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, inner);
      el('circle', { r: 25, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, inner);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, inner);
      nt.textContent = players[id][3];
      tok[id] = { g, inner, sh };
    }
    const place = (t) => {
      for (const id in tok) {
        const s = sample(id, t), h = s[3];
        tok[id].g.setAttribute('transform', `translate(${s[1]},${s[2] - h * 10})`);
        tok[id].inner.setAttribute('transform', `scale(${1 + h * 0.14})`);
        tok[id].sh.setAttribute('cy', 7 + h * 12);
      }
    };
    if (opt.still) { place(0); return {}; }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const FLASH = [];
    for (const n of [1, 2, 3]) {
      FLASH.push([GO[n], n === 1 ? 'Go!' : `Pair ${n}: go!`]);
      const l = finish('L' + n), r = finish('R' + n);
      FLASH.push([Math.min(l, r), l < r ? 'Club colour first!' : 'White first!']);
    }
    const renderAt = (t) => {
      place(t);
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.2) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.2 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 21 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  const c01 = (u) => Math.max(0, Math.min(1, u));
  return { title: 'Obstacle Course', sub: 'Race your opposite player round the course', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Race your opposite player round the course' }], build, posAt, players };
})();
