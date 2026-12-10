(window.DrillEngines = window.DrillEngines || {})['665'] = (() => {

  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Area 25m wide x 30m long (24 units a metre), 5m end zone at each end. Red attack the top zone, blue the bottom.
  const X0 = 80, X1 = 680, Y0 = 120, Y1 = 840, ZT = 240, ZB = 720;
  const players = {
    R1: ['red', 300, 600], R2: ['red', 590, 560], R3: ['red', 430, 440], R4: ['red', 230, 340],
    B1: ['blue', 380, 510], B2: ['blue', 520, 480], B3: ['blue', 320, 370], B4: ['blue', 600, 350],
  };
  // Moves: [player, t0, t1, x, y] (each starts where the player is).
  const moves = [
    ['B2', 0.9, 1.7, 560, 505], ['B1', 1.0, 1.8, 470, 520],
    ['R3', 1.2, 1.8, 455, 430], ['R4', 1.5, 2.5, 290, 262],
    ['B3', 2.1, 2.9, 405, 375], ['B1', 2.2, 3.0, 430, 470], ['R1', 1.6, 2.6, 330, 520],
    ['R4', 3.1, 3.9, 360, 170], ['B4', 3.1, 4.1, 440, 255], ['B3', 3.2, 4.0, 330, 285],
    ['B4', 4.9, 5.4, 470, 175], ['R4', 5.6, 6.6, 360, 300], ['R2', 5.8, 6.8, 600, 420], ['R3', 6.0, 6.8, 520, 330],
    ['B2', 5.4, 6.2, 610, 330], ['B1', 6.4, 7.2, 330, 560], ['R1', 6.6, 7.4, 360, 480],
  ];
  // Ball passes: [from player, to player, t0, t1]
  const passes = [['R1', 'R2', 0.5, 1.1], ['R2', 'R3', 1.7, 2.2], ['R3', 'R4', 3.1, 3.9], ['R4', 'B4', 5.15, 5.5], ['B4', 'B2', 6.0, 6.6], ['B2', 'B1', 6.95, 7.55]];
  const steps = ['Teams keep possession in the middle area', 'Players cannot wait in the end zone before the pass',
    'Score by passing to a team-mate who runs into the end zone and controls the ball', 'After a score, the other team starts from their own end zone'];
  const lineNo = [1, 3, 2, 4];
  const stepStart = [0.5, 1.5, 3.0, 4.8];
  const notes = [[0.5, 'Spread out to make the pitch big'], [1.5, 'Hold the run on the edge of the zone'], [3.0, 'Look up early to spot the run'],
    [4.0, 'Score! 1 \u2013 0'], [4.8, 'The other team restarts from the end zone they defend']];
  const SCORE = 3.95, END = 7.6, DUR = 10.2;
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
  for (const [y, t] of [[(Y0 + ZT) / 2 + 10, 'End zone'], [(ZB + Y1) / 2 + 10, 'End zone']]) {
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
  el('rect', { x: W / 2 - 140, y: 280, width: 280, height: 80, rx: 40, fill: '#FFD400' }, flash);
  const ft = el('text', { x: W / 2, y: 334, 'text-anchor': 'middle', 'font-size': 42, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash); ft.textContent = 'Score!';
  const tok = {};
  for (const id in players) {
    const red = players[id][0] === 'red', g = el('g', {}, people);
    el('ellipse', { cx: 3, cy: 7, rx: 28, ry: 28, fill: '#000', opacity: .22 }, g);
    el('circle', { r: 28, fill: red ? B.accent : '#f1f4f8', stroke: red ? '#fff' : '#14181b', 'stroke-width': 4.5 }, g);
    tok[id] = g;
  }
  const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
  const ball = el('circle', { r: 14, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
  const bc = el('circle', { r: 5, fill: '#222' }, ballG);
  const passEls = passes.map(() => el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails));
  const runEl = el('path', { stroke: '#fff', 'stroke-width': 4.5, 'marker-end': '', opacity: 0 }, trails);
  const off = (p) => ({ x: p.x + 22, y: p.y - 20 });

  const renderAt = (t) => {
    for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
    let b = off(posAt('R1', t));
    passes.forEach(([a, z, t0, t1], i) => {
      const e = passEls[i];
      if (t < t0) { e.setAttribute('opacity', 0); return; }
      const A = off(posAt(a, t0)), Z = off(posAt(z, t1)), u = c01((t - t0) / (t1 - t0)), at = lerp(A, Z, ease(u));
      b = u < 1 ? at : off(posAt(z, t));
      e.setAttribute('d', `M${A.x},${A.y} L${at.x},${at.y}`);
      e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
    });
    // The scorer's timed run into the zone, drawn on as it happens.
    if (t >= 3.1 && t < 5.2) {
      const s = { x: 290, y: 262 }, at = posAt('R4', t);
      runEl.setAttribute('d', `M${s.x},${s.y} L${at.x},${at.y}`); runEl.setAttribute('opacity', c01(1 - (t - 4.6) / 0.5));
    } else runEl.setAttribute('opacity', 0);
    ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y); bc.setAttribute('cx', b.x); bc.setAttribute('cy', b.y);
    shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9);
    scT.textContent = `${t >= SCORE ? 1 : 0}  \u2013  0`;
    const f = t >= SCORE && t < SCORE + 1.4 ? Math.min(c01((t - SCORE) / 0.2), c01((SCORE + 1.4 - t) / 0.3)) : 0;
    flash.setAttribute('opacity', f);
    let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
    let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
    return { s, note: n, num: lineNo[s] };
  };
  return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Endzone Possession', sub: 'Keep the ball, time the run, score in the zone', code: 'Soccer',
    phases: [{ n: 1, label: '', sub: 'Keep the ball, time the run, score in the zone' }], build: (svg, B) => build(svg, B) };
})();
