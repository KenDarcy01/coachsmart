(window.DrillEngines = window.DrillEngines || {})['647'] = (() => {

  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Area 25m wide x 30m long (24 units a metre), 5m end zone at each end. Red attack the top zone, blue the bottom.
  // Grid as on the game's picture: end zone 1 at the top, end zone 2 at the bottom, 5 v 5.
  // Red attack end zone 1 (top), white attack end zone 2 (bottom).
  const X0 = 80, X1 = 680, Y0 = 110, Y1 = 850, ZT = 260, ZB = 700;
  const players = {
    R1: ['red', 120, 342, 1], B1: ['blue', 120, 395, 1], R2: ['red', 348, 371, 2], B2: ['blue', 348, 424, 2],
    R3: ['red', 562, 371, 3], B3: ['blue', 562, 424, 3], R5: ['red', 284, 545, 5], B5: ['blue', 284, 597, 5],
    R4: ['red', 562, 555, 4], B4: ['blue', 562, 607, 4],
  };
  const moves = [
    ['R4', 0.3, 0.9, 520, 515], ['B4', 0.4, 1.0, 545, 585],
    ['R3', 1.0, 1.7, 610, 455], ['B3', 1.2, 1.9, 600, 510],
    ['R1', 1.0, 2.0, 170, 292], ['B1', 1.1, 2.1, 205, 345],
    ['R2', 1.4, 2.4, 410, 330], ['B2', 1.5, 2.5, 385, 390],
    ['R5', 1.6, 2.6, 330, 470], ['B5', 1.8, 2.8, 300, 530],
    ['R1', 2.8, 3.7, 235, 185], ['B1', 2.9, 3.8, 255, 262],
    ['B2', 4.6, 5.2, 320, 270], ['R2', 4.7, 5.3, 360, 300],
    ['B4', 5.4, 6.5, 500, 775], ['R4', 5.5, 6.6, 540, 690], ['B5', 5.3, 6.1, 300, 600], ['R5', 5.4, 6.3, 330, 560],
    ['B3', 5.2, 6.2, 610, 610], ['R3', 5.4, 6.4, 590, 560], ['R1', 5.0, 6.0, 250, 330], ['B1', 5.1, 6.1, 230, 400],
  ];
  // Ball: [from, to, t0, t1, kind]
  const passes = [['R5', 'R4', 0.7, 1.2, 'Hand pass'], ['R4', 'R3', 1.6, 2.1, 'Hand pass'], ['R3', 'R1', 2.9, 3.8, 'Kick pass'],
    ['R1', 'B2', 4.8, 5.25, 'Hand pass'], ['B2', 'B4', 5.7, 6.6, 'Kick pass']];
  const steps = ['Keep possession in the main grid with hand passes and kick passes',
    "No camping: attackers can't wait in the end zone before the pass",
    'Score: pass to a team-mate who times a run into an end zone and catches it',
    'Defenders win it? Play goes straight the other way'];
  const lineNo = [1, 3, 2, 4];
  const stepStart = [0.3, 1.2, 2.7, 4.6];
  const notes = [[0.3, 'Short hand passes to keep the ball'], [1.2, 'Wait outside the zone, then time the run'], [2.7, 'Kick pass into the run'],
    [3.85, 'Score! 1 \u2013 0'], [4.6, 'The defender reads the pass and wins it'], [5.4, 'Straight away they attack the other end zone'], [6.65, 'Score! 1 \u2013 1']];
  const SCORES = [3.85, 6.65], DUR = 10.2;
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const posAt = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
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
  el('rect', { width: W, height: H, fill: '#2E7D32' }, svg);
  for (let i = 0; i < 12; i++) if (i % 2) el('rect', { y: i * H / 12, width: W, height: H / 12, fill: '#2a7430' }, svg);
  for (const [y0, y1, c] of [[Y0, ZT, '#ffffff22'], [ZB, Y1, '#ffffff22']]) el('rect', { x: X0, y: y0, width: X1 - X0, height: y1 - y0, fill: c }, svg);
  el('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
  for (const y of [ZT, ZB]) el('line', { x1: X0, y1: y, x2: X1, y2: y, stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '14 10' }, svg);
  for (const [y, t] of [[(Y0 + ZT) / 2 + 10, 'End zone 1'], [(ZB + Y1) / 2 + 10, 'End zone 2']]) {
    const tx = el('text', { x: W / 2, y, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 700, fill: '#ffffff66', 'font-family': 'DM Sans, sans-serif' }, svg); tx.textContent = t;
  }
  for (const [x, y] of [[X0, Y0], [X1, Y0], [X0, ZT], [X1, ZT], [X0, ZB], [X1, ZB], [X0, Y1], [X1, Y1]])
    el('path', { d: `M${x},${y - 16} L${x + 13},${y + 12} L${x - 13},${y + 12} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2 }, svg);
  const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
  const people = el('g', {}, svg);
  const ballG = el('g', {}, svg);
  el('rect', { width: W, height: H, fill: 'url(#pg)' }, svg);
  // Score chip and flash
  const sc = el('g', {}, svg);
  el('rect', { x: W / 2 - 90, y: 26, width: 180, height: 64, rx: 32, fill: '#14181b', stroke: B.accent, 'stroke-width': 3 }, sc);
  const scT = el('text', { x: W / 2, y: 70, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, sc);
  const flash = el('g', { opacity: 0 }, svg);
  el('rect', { x: W / 2 - 130, y: 18, width: 260, height: 80, rx: 40, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
  const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 42, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash); ft.textContent = 'Score!';
  const tok = {};
  for (const id in players) {
    const red = players[id][0] === 'red', g = el('g', {}, people);
    el('ellipse', { cx: 3, cy: 7, rx: 28, ry: 28, fill: '#000', opacity: .22 }, g);
    el('circle', { r: 28, fill: red ? B.accent : '#f1f4f8', stroke: red ? '#fff' : '#14181b', 'stroke-width': 4.5 }, g);
    const nt = el('text', { y: 9, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, fill: red ? '#fff' : '#14181b', 'font-family': 'DM Sans, sans-serif' }, g);
    nt.textContent = players[id][3];
    tok[id] = g;
  }
  const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
  const ball = el('circle', { r: 14, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
  const bc = el('circle', { r: 5, fill: '#222' }, ballG);
  const passEls = passes.map((p) => p[4] === 'Kick pass'
    ? el('path', { stroke: '#FFD400', 'stroke-width': 6, 'marker-end': 'url(#h)', opacity: 0 }, trails)
    : el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails));
  const runEls = [el('path', { stroke: '#fff', 'stroke-width': 4.5, opacity: 0 }, trails), el('path', { stroke: '#fff', 'stroke-width': 4.5, opacity: 0 }, trails)];
  const kindG = el('g', { opacity: 0 }, svg);
  const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
  const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
  const off = (p) => ({ x: p.x + 22, y: p.y - 20 });

  const renderAt = (t) => {
    for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
    let b = off(posAt('R5', t));
    let kind = null;
    passes.forEach(([a, z, t0, t1, k], i) => {
      const e = passEls[i];
      if (t < t0) { e.setAttribute('opacity', 0); return; }
      const A = off(posAt(a, t0)), Z = off(posAt(z, t1)), u = c01((t - t0) / (t1 - t0)), at = lerp(A, Z, ease(u));
      b = u < 1 ? at : off(posAt(z, t));
      if (t <= t1 + 0.4) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
      e.setAttribute('d', `M${A.x},${A.y} L${at.x},${at.y}`);
      e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
    });
    // Each scorer's timed run into the zone, drawn on as it happens.
    [['R1', 2.8, { x: 170, y: 292 }, 4.6], ['B4', 5.4, { x: 545, y: 585 }, 7.4]].forEach(([id, t0, s, t2], i) => {
      const e = runEls[i];
      if (t < t0) { e.setAttribute('opacity', 0); return; }
      const at = posAt(id, t);
      e.setAttribute('d', `M${s.x},${s.y} L${at.x},${at.y}`); e.setAttribute('opacity', c01(1 - (t - t2) / 0.5));
    });
    if (kind) {
      kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
      kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
      kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
      kindG.setAttribute('opacity', 1);
    } else kindG.setAttribute('opacity', 0);
    ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y); bc.setAttribute('cx', b.x); bc.setAttribute('cy', b.y);
    shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9);
    scT.textContent = `${t >= SCORES[0] ? 1 : 0}  \u2013  ${t >= SCORES[1] ? 1 : 0}`;
    let f = 0;
    for (const S of SCORES) if (t >= S && t < S + 1.4) f = Math.min(c01((t - S) / 0.2), c01((S + 1.4 - t) / 0.3));
    flash.setAttribute('opacity', f);
    sc.setAttribute('opacity', 1 - f);
    let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
    let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
    return { s, note: n, num: lineNo[s] };
  };
  return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Endzone Possession Game', sub: 'Hand pass, kick pass, time the run into the zone', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Hand pass, kick pass, time the run into the zone' }], build: (svg, B) => build(svg, B) };
})();
