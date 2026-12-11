(window.DrillEngines = window.DrillEngines || {})['645'] = (() => {

  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Laid out as on the game's picture (Clontarf, Shooting Circle): start queue bottom right,
  // Player 2 out on the right wing, Player 3 queue at the top, Player 4 out on the left wing,
  // H-posts in the middle. Phase 2 is the mirror image: clockwise, working off the left side.
  // Ken 2026-12-11: receivers never stop to take a pass, so each run is one continuous path.
  const T = { pop1: 2.85, hp3: 3.35, pop2: 5.5, shot: 6.05 };
  const BASE = {
    goal: { x: 367, y: 664 },
    players: { P1: [449, 706, 1], P6: [449, 766, 6], P7: [449, 826, 7], P8: [449, 886, 8],
      P2: [652, 380, 2], P3: [332, 182, 3], P5: [332, 132, 5], P4: [100, 372, 4] },
    cones: [[704, 380], [332, 84], [48, 372]],
    // Straight steps: [player, t0, t1, x, y]
    moves: [['P6', 1.4, 2.0, 449, 706], ['P7', 1.6, 2.2, 449, 766], ['P8', 1.8, 2.4, 449, 826], ['P5', 4.25, 4.6, 332, 182]],
    // Runs: [player, t0, t1, [points]] at one flowing pace (eased only at the very start and end)
    runs: [
      // Player 1 arcs out tight past Player 2 on the right wing, takes the pop pass on the
      // turn, hand passes to Player 3 and curves on up to the back of the top queue.
      ['P1', 0.8, 4.8, [[449, 706], [478, 620], [510, 545], [530, 478], [540, 425], [535, 370], [518, 318], [492, 268], [450, 215], [400, 172], [360, 140], [332, 132]]],
      // Player 3 arcs out tight past Player 4 on the left wing, takes the pop pass, then
      // curves in towards the posts and shoots without stopping.
      ['P3', 4.2, 6.35, [[332, 182], [290, 222], [255, 270], [228, 325], [216, 380], [220, 430], [238, 470], [262, 500], [285, 515]]],
      ['P3', 6.7, 9.4, [[285, 515], [315, 600], [335, 690], [367, 728], [365, 820], [390, 900], [449, 888]]],
    ],
    trails: [['P1', 0.8, 3.4, 4.2], ['P3', 4.2, 6.0, 6.8]],
    passes: [['P1', 'P2', 0.35, 0.85, 'Hand pass'], ['P2', 'P1', T.pop1 - 0.3, T.pop1, 'Pop pass'], ['P1', 'P3', T.hp3, T.hp3 + 0.45, 'Hand pass'],
      ['P3', 'P4', 3.9, 4.3, 'Hand pass'], ['P4', 'P3', T.pop2 - 0.3, T.pop2, 'Pop pass'], ['P3', 'GOAL', T.shot, T.shot + 0.45, 'Shot']],
  };
  const steps = ['Player 1 hand passes to Player 2 and runs past for a pop pass back',
    "Player 1 hand passes to Player 3, then joins the back of Player 3's queue",
    'Player 3 hand passes to Player 4 and runs past for a pop pass back',
    'Player 3 kicks a point at pace',
    'Player 3 gets the ball and joins the back of the starting queue'];
  const stepStart = [0.3, 3.3, 3.9, 5.9, 6.7];
    const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  // Eased in over the first 15% and out over the last 15%, steady in between (no stop mid-run).
  const flow = (u) => { const a = 0.15, v = 1 / (1 - a); if (u < a) return v * u * u / (2 * a); if (u > 1 - a) return 1 - v * (1 - u) * (1 - u) / (2 * a); return v * (u - a / 2); };
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const seg = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
    let k = u * tot;
    for (let i = 0; i < seg.length; i++) {
      if (k <= seg[i] || i === seg.length - 1) { const f = seg[i] ? Math.min(1, k / seg[i]) : 1; return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f }; }
      k -= seg[i];
    }
    return { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] };
  };
  const mirror = (C) => {
    const mx = (x) => 760 - x, mp = ([x, y, n]) => [mx(x), y, n];
    const players = {}; for (const k in C.players) players[k] = mp(C.players[k]);
    return { ...C, goal: { x: mx(C.goal.x), y: C.goal.y }, players, cones: C.cones.map(([x, y]) => [mx(x), y]),
      moves: C.moves.map(([w, a, b, x, y]) => [w, a, b, mx(x), y]), runs: C.runs.map(([w, a, b, pts]) => [w, a, b, pts.map(([x, y]) => [mx(x), y])]) };
  };
  const CONF = {
    1: { ...BASE, shot: 'Point off the right',
      notes: [[0.3, 'Crisp hand pass, weighted in front'], [2.4, "Take the pop pass at full pace, don't stop"], [3.3, 'Follow your pass to the top queue'],
        [3.9, 'Arc tight round the wing cone, keep moving'], [5.9, 'Head up, pick your spot, over the bar'], [6.5, 'Point!'], [6.7, 'Next player in the queue goes']] },
    2: { ...mirror(BASE), shot: 'Point off the left',
      notes: [[0.3, 'Reversed: work off the left side'], [2.4, "Take the pop pass at full pace, don't stop"], [3.3, 'Follow your pass to the top queue'],
        [3.9, 'Arc tight round the wing cone, keep moving'], [5.9, 'Point off the left'], [6.5, 'Point!'], [6.7, 'Next player in the queue goes']] },
  };

  // Phase 3: a shadow defender (D) steps out from the posts to put pressure on the point.
  const D0 = [250, 690];
  CONF[3] = { ...BASE, shot: 'Point under pressure',
    players: { ...BASE.players, D: [D0[0], D0[1], 'D'] },
    moves: [...BASE.moves, ['D', 5.0, 5.95, 250, 565], ['D', 6.6, 7.5, D0[0] - 20, D0[1]]],
    steps: [...steps.slice(0, 3), 'Player 3 kicks a point with the shadow defender closing', steps[4]],
    notes: [[0.3, 'Same as Phase 1, off the right'], [2.4, "Take the pop pass at full pace, don't stop"], [3.3, 'Follow your pass to the top queue'],
      [3.9, 'Arc tight round the wing cone, keep moving'], [5.0, 'Shadow defender closes, no tackle'], [5.9, 'Stay composed, over the bar'], [6.5, 'Point!'], [6.7, 'Next player in the queue goes']] };
  // Phase 4 (Ken 2026-12-11): the defender comes out live and there is a goalkeeper. Player 3
  // dummies to their right (screen left, running down the pitch), breaks to their left past the
  // defender and picks the corner away from the keeper.
  CONF[4] = { ...BASE, shot: 'Shot for goal', goalTarget: { x: 338, y: 656 }, score: 7.5, pickup: 8.8, flashText: 'Goal!', dur: 11.8,
    players: { ...BASE.players, D: [D0[0], D0[1], 'D'], K: [367, 640, 'GK'] },
    moves: [...BASE.moves, ['D', 5.0, 5.9, 285, 535], ['D', 6.25, 6.6, 228, 565], ['D', 6.75, 7.35, 290, 575], ['D', 7.8, 8.7, D0[0], D0[1]],
      ['K', 7.1, 7.4, 402, 645], ['K', 9.3, 9.7, 367, 640]],
    runs: [BASE.runs[0],
      ['P3', 4.2, 6.2, [[332, 182], [290, 222], [255, 270], [228, 325], [216, 380], [220, 430], [240, 455], [270, 470]]],
      ['P3', 6.2, 6.55, [[270, 470], [242, 500]]],
      ['P3', 6.55, 7.2, [[242, 500], [285, 505], [320, 512], [345, 522]]],
      ['P3', 8.0, 10.7, [[345, 522], [325, 600], [338, 656], [350, 720], [365, 820], [390, 900], [449, 888]]]],
    passes: [...BASE.passes.slice(0, 5), ['P3', 'GOAL', 7.15, 7.45, 'Shot']],
    stepStart: [0.3, 3.3, 3.9, 6.15, 8.0],
    steps: [...steps.slice(0, 3), 'Player 3 dummies right, goes left past the defender and shoots for goal', steps[4]],
    notes: [[0.3, 'Same as Phase 1, off the right'], [2.4, "Take the pop pass at full pace, don't stop"], [3.3, 'Follow your pass to the top queue'],
      [3.9, 'Arc tight round the wing cone, keep moving'], [5.0, 'Defender comes out live'], [6.15, 'Drop the shoulder: dummy right'], [6.55, 'Go left, past the defender'],
      [7.0, 'Pick the corner away from the keeper'], [7.5, 'Goal!'], [8.0, 'Next player in the queue goes']] };

  function build(svg, B, phase) {
  const C = CONF[phase] || CONF[1], STEPS = C.steps || steps, STEPSTART = C.stepStart || stepStart,
    SCORE = C.score || 6.5, DUR = C.dur || 10.6, PICKUP = C.pickup || 8.0, GOAL = C.goal, players = C.players, cones = C.cones, passes = C.passes, notes = C.notes;
  const posAt = (id, t) => {
    if (id === 'GOAL') return C.goalTarget || { x: GOAL.x, y: GOAL.y + 60 };
    let p = { x: players[id][0], y: players[id][1] };
    for (const [w, t0, t1, x, y] of C.moves) if (w === id && t >= t0) p = lerp(p, { x, y }, ease(c01((t - t0) / (t1 - t0))));
    for (const [w, t0, t1, pts] of C.runs) if (w === id && t >= t0) p = along(pts, flow(c01((t - t0) / (t1 - t0))));
    return p;
  };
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
  const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 42, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash); ft.textContent = C.flashText || 'Point!';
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
    el('circle', { r: 27, fill: id === 'D' ? '#14181b' : id === 'K' ? '#FFD400' : B.accent, stroke: id === 'D' ? '#FFD400' : id === 'K' ? '#14181b' : '#fff', 'stroke-width': 4.5 }, g);
    const nt = el('text', { y: id === 'K' ? 7 : 9, 'text-anchor': 'middle', 'font-size': id === 'K' ? 19 : 25, 'font-weight': 700, fill: id === 'K' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
    nt.textContent = players[id][2];
    tok[id] = g;
  }
  // Players waiting in the start queue hold a ball each.
  for (const id of ['P6', 'P7', 'P8']) held[id] = mkBall(ballG, 12);
  const ball = mkBall(ballG, 14);
  const passEls = passes.map((p) => p[4] === 'Shot'
    ? el('path', { stroke: '#FFD400', 'stroke-width': 7, 'marker-end': 'url(#h)', opacity: 0 }, trails)
    : el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails));
  const runs = C.trails;
  const runEls = runs.map(() => el('path', { stroke: '#fff', 'stroke-width': 4.5, 'marker-end': 'url(#hw)', opacity: 0 }, trails));
  const kindG = el('g', { opacity: 0 }, svg);
  const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
  const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
  const off = (p) => ({ x: p.x + 24, y: p.y - 18 });

  const renderAt = (t) => {
    for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
    for (const id in held) { const p = posAt(id, t); held[id].setAttribute('transform', `translate(${p.x + 26},${p.y - 14})`); }
    let b = off(posAt('P1', t)), kind = null, bs = 1;
    passes.forEach(([a, z, t0, t1, k], i) => {
      const e = passEls[i];
      if (t < t0) { e.setAttribute('opacity', 0); return; }
      const A = off(posAt(a, t0)), Z = z === 'GOAL' ? posAt('GOAL') : off(posAt(z, t1)), u = c01((t - t0) / (t1 - t0)), at = lerp(A, Z, ease(u));
      b = u < 1 ? at : (z === 'GOAL' ? Z : off(posAt(z, t)));
      if (z === 'GOAL' && u < 1 && !C.goalTarget) bs = 1 + 0.7 * Math.sin(Math.PI * u);
      if (t <= t1 + 0.4) kind = k === 'Shot' ? { k: C.shot, x: Z.x + (players.P6[0] > GOAL.x ? -150 : 150), y: Z.y + 50 } : { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
      e.setAttribute('d', `M${A.x},${A.y} L${at.x},${at.y}`);
      e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
    });
    // The shot stays in the net until Player 3 picks it up and carries it back.
    if (t >= PICKUP) b = off(posAt('P3', t));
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
    ball.setAttribute('transform', `translate(${b.x},${b.y}) scale(${bs})`);
    const f = t >= SCORE && t < SCORE + 1.4 ? Math.min(c01((t - SCORE) / 0.2), c01((SCORE + 1.4 - t) / 0.3)) : 0;
    flash.setAttribute('opacity', f);
    let s = 0; STEPSTART.forEach((st, i) => { if (t >= st) s = i; });
    let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
    return { s, note: n, num: s + 1 };
  };
  return { renderAt, duration: DUR, steps: STEPS, stepStart: STEPSTART };
  }
  return { title: 'Shooting Circle', sub: 'Hand pass, pop pass, score at pace', code: 'Football',
    phases: [{ n: 1, label: 'Phase 1', sub: 'Phase 1 \u00b7 Anticlockwise, point off the right' },
      { n: 2, label: 'Phase 2', sub: 'Phase 2 \u00b7 Clockwise, point off the left' },
      { n: 3, label: 'Phase 3', sub: 'Phase 3 \u00b7 Shadow defender, point off the right' },
      { n: 4, label: 'Phase 4', sub: 'Phase 4 \u00b7 Beat the defender, go for goal' }], build: (svg, B, n) => build(svg, B, n) };
})();
