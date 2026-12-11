(window.DrillEngines = window.DrillEngines || {})['645'] = (() => {

  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Laid out as on the game's picture (Clontarf, Shooting Circle): start queue bottom right,
  // Player 2 right, Player 3 queue at the top, Player 4 left, H-posts in the middle.
  const GOAL = { x: 367, y: 664 };
  const players = {
    P1: [449, 706, 1], P6: [449, 766, 6], P7: [449, 826, 7], P8: [449, 886, 8],
    P2: [521, 380, 2], P3: [332, 182, 3], P5: [332, 132, 5], P4: [215, 372, 4],
  };
  const cones = [[571, 380], [332, 84], [171, 372]];
  // Moves: [player, t0, t1, x, y] (each starts where the player is).
  const moves = [
    ['P1', 1.0, 2.0, 449, 430], ['P1', 2.0, 2.6, 440, 372],
    ['P6', 1.4, 2.0, 449, 706], ['P7', 1.6, 2.2, 449, 766], ['P8', 1.8, 2.4, 449, 826],
    ['P1', 3.0, 4.4, 332, 132], ['P5', 3.7, 4.2, 332, 182],
    ['P3', 3.6, 4.6, 300, 405], ['P3', 4.6, 5.0, 296, 440],
    ['P3', 5.9, 6.9, 395, 630], ['P3', 6.9, 7.4, 590, 720], ['P3', 7.4, 7.9, 590, 890], ['P3', 7.9, 8.4, 449, 886],
  ];
  // Ball: [from, to ('GOAL' = the net), t0, t1, kind]
  const passes = [['P1', 'P2', 0.4, 0.9, 'Hand pass'], ['P2', 'P1', 1.5, 1.95, 'Pop pass'], ['P1', 'P3', 2.5, 2.95, 'Hand pass'],
    ['P3', 'P4', 3.3, 3.7, 'Hand pass'], ['P4', 'P3', 4.3, 4.7, 'Pop pass'], ['P3', 'GOAL', 5.1, 5.6, 'Shot']];
  const steps = ['Player 1 hand passes to Player 2 and runs past for a pop pass back',
    "Player 1 hand passes to Player 3, then joins the back of Player 3's queue",
    'Player 3 hand passes to Player 4 and runs past for a pop pass back',
    'Player 3 shoots on goal at pace',
    'Player 3 gets the ball and joins the back of the starting queue'];
  const stepStart = [0.3, 2.4, 3.2, 4.8, 5.9];
  const notes = [[0.3, 'Crisp hand pass, weighted in front'], [1.4, 'Take the pop pass at full pace'], [2.4, 'Follow your pass to the top queue'],
    [3.2, 'Time the run, don’t stop'], [4.8, 'Head up, compose, then shoot'], [5.65, 'Goal!'], [5.9, 'Next player in the queue goes']];
  const SCORE = 5.65, DUR = 9.6;
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const posAt = (id, t) => {
    if (id === 'GOAL') return GOAL;
    let p = { x: players[id][0], y: players[id][1] };
    for (const [w, t0, t1, x, y] of moves) if (w === id && t >= t0) p = lerp(p, { x, y }, ease(c01((t - t0) / (t1 - t0))));
    return p;
  };

  function build(svg, B) {
  svg.innerHTML = '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const defs = el('defs', {}, svg);
  const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
  el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .28 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
  const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
  el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
  const mw = el('marker', { id: 'hw', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
  el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#fff' }, mw);
  el('rect', { width: W, height: H, fill: '#2E7D32' }, svg);
  for (let i = 0; i < 12; i++) if (i % 2) el('rect', { y: i * H / 12, width: W, height: H / 12, fill: '#2a7430' }, svg);
  // H-posts, as on the picture
  const gx = GOAL.x, gy = GOAL.y;
  el('rect', { x: gx - 30, y: gy - 12, width: 60, height: 30, fill: '#ffffff30' }, svg);
  for (let i = 1; i < 6; i++) el('line', { x1: gx - 30 + i * 10, y1: gy - 12, x2: gx - 30 + i * 10, y2: gy + 18, stroke: '#ffffff70', 'stroke-width': 1.5 }, svg);
  el('line', { x1: gx - 30, y1: gy + 3, x2: gx + 30, y2: gy + 3, stroke: '#ffffff70', 'stroke-width': 1.5 }, svg);
  el('line', { x1: gx - 30, y1: gy - 12, x2: gx + 30, y2: gy - 12, stroke: '#fff', 'stroke-width': 5 }, svg);
  for (const x of [gx - 30, gx + 30]) el('line', { x1: x, y1: gy - 50, x2: x, y2: gy + 20, stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round' }, svg);
  for (const [x, y] of cones) el('path', { d: `M${x},${y - 18} L${x + 15},${y + 13} L${x - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2 }, svg);
  const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
  const people = el('g', {}, svg);
  const ballG = el('g', {}, svg);
  el('rect', { width: W, height: H, fill: 'url(#pg)' }, svg);
  const flash = el('g', { opacity: 0 }, svg);
  el('rect', { x: W / 2 - 120, y: 18, width: 240, height: 80, rx: 40, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
  const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 42, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash); ft.textContent = 'Goal!';
  const tok = {}, held = {};
  const mkBall = (p, r) => {
    const g = el('g', {}, p);
    el('ellipse', { cx: 3, cy: 8, rx: r * .85, ry: r * .5, fill: '#000', opacity: .3 }, g);
    el('circle', { r, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, g);
    el('circle', { r: r * .36, fill: '#222' }, g);
    return g;
  };
  for (const id in players) {
    const g = el('g', {}, people);
    el('ellipse', { cx: 3, cy: 7, rx: 27, ry: 27, fill: '#000', opacity: .22 }, g);
    el('circle', { r: 27, fill: B.accent, stroke: '#fff', 'stroke-width': 4.5 }, g);
    const nt = el('text', { y: 9, 'text-anchor': 'middle', 'font-size': 25, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
    nt.textContent = players[id][2];
    tok[id] = g;
  }
  // Players waiting in the start queue hold a ball each.
  for (const id of ['P6', 'P7', 'P8']) held[id] = mkBall(ballG, 12);
  const ball = mkBall(ballG, 14);
  const passEls = passes.map((p) => p[4] === 'Shot'
    ? el('path', { stroke: '#FFD400', 'stroke-width': 7, 'marker-end': 'url(#h)', opacity: 0 }, trails)
    : el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails));
  const runs = [['P1', 1.0, 2.6, 3.4], ['P3', 3.6, 5.0, 5.8]];
  const runEls = runs.map(() => el('path', { stroke: '#fff', 'stroke-width': 4.5, 'marker-end': 'url(#hw)', opacity: 0 }, trails));
  const kindG = el('g', { opacity: 0 }, svg);
  const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
  const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
  const off = (p) => ({ x: p.x + 24, y: p.y - 18 });

  const renderAt = (t) => {
    for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
    for (const id in held) { const p = posAt(id, t); held[id].setAttribute('transform', `translate(${p.x + 26},${p.y - 14})`); }
    let b = off(posAt('P1', t)), kind = null;
    passes.forEach(([a, z, t0, t1, k], i) => {
      const e = passEls[i];
      if (t < t0) { e.setAttribute('opacity', 0); return; }
      const A = off(posAt(a, t0)), Z = z === 'GOAL' ? GOAL : off(posAt(z, t1)), u = c01((t - t0) / (t1 - t0)), at = lerp(A, Z, ease(u));
      b = u < 1 ? at : (z === 'GOAL' ? GOAL : off(posAt(z, t)));
      if (t <= t1 + 0.4) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
      e.setAttribute('d', `M${A.x},${A.y} L${at.x},${at.y}`);
      e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
    });
    // The shot stays in the net until Player 3 picks it up and carries it back.
    if (t >= 6.9) b = off(posAt('P3', t));
    runs.forEach(([id, t0, t1, t2], i) => {
      const e = runEls[i];
      if (t < t0 + 0.05) { e.setAttribute('opacity', 0); return; }
      const pts = [posAt(id, t0)];
      for (let s = 1; s <= 12; s++) pts.push(posAt(id, t0 + (Math.min(t, t1) - t0) * s / 12));
      e.setAttribute('d', 'M' + pts.map((p) => `${p.x},${p.y}`).join(' L'));
      e.setAttribute('opacity', c01(1 - (t - t2) / 0.5));
    });
    if (kind) {
      kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
      kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
      kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
      kindG.setAttribute('opacity', 1);
    } else kindG.setAttribute('opacity', 0);
    ball.setAttribute('transform', `translate(${b.x},${b.y})`);
    const f = t >= SCORE && t < SCORE + 1.4 ? Math.min(c01((t - SCORE) / 0.2), c01((SCORE + 1.4 - t) / 0.3)) : 0;
    flash.setAttribute('opacity', f);
    let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
    let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
    return { s, note: n, num: s + 1 };
  };
  return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Shooting Circle', sub: 'Hand pass, pop pass, shoot at pace', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Hand pass, pop pass, shoot at pace' }], build: (svg, B) => build(svg, B) };
})();
