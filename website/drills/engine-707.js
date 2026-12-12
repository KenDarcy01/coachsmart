(window.DrillEngines = window.DrillEngines || {})['707'] = (() => {

  // 4 v 2 Rondo (Dublin camogie). 20m square, cone at each corner. Four on the outside (club colour) keep the ball
  // from two in the middle (white). The four keep sliding along their sides so they always take the ball on the move.
  // An interception swaps the passer into the middle and the defender who won it out to the side (Ken's drill rules:
  // nobody stops, the ball is never handed over, it is won back).
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Layout follows the original card (card px * 780/700 - 10, + 90).
  const CONES = [[62, 198], [694, 198], [62, 828], [676, 828]];
  const SPARE = [[98, 851], [120, 842]];
  const players = {
    O1: ['red', 380, 221], O2: ['red', 677, 515], O3: ['red', 380, 809], O4: ['red', 86, 515],
    D1: ['white', 339, 460], D2: ['white', 442, 571],
  };
  // Keyframes [t, x, y]; a smooth curve runs through them so nobody ever stops.
  const KF = {
    O1: [[0, 380, 221], [1.2, 440, 221], [2.4, 400, 221], [3.8, 330, 221], [5.0, 300, 221], [6.5, 360, 221], [8.0, 400, 221], [8.9, 430, 221],
      [10.5, 450, 221], [11.7, 400, 221], [13, 340, 221], [15.5, 380, 221]],
    O2: [[0, 677, 515], [1.2, 677, 435], [2.0, 677, 400], [3, 677, 450], [5, 677, 500], [6.5, 677, 560], [7.6, 677, 600], [8.2, 677, 530], [8.9, 677, 500],
      // Intercepted: the passer goes into the middle and presses.
      [9.6, 600, 500], [10.3, 520, 500], [11.7, 205, 380], [12.8, 300, 560], [14.1, 470, 610], [15.5, 470, 560]],
    O3: [[0, 380, 809], [1.2, 430, 809], [2.4, 470, 809], [3.0, 480, 809], [4.0, 420, 809], [5.0, 340, 809], [6.2, 300, 809], [6.8, 310, 809], [8, 360, 809],
      [9.5, 330, 809], [11, 280, 809], [12.8, 250, 809], [14.1, 300, 809], [15.5, 360, 809]],
    O4: [[0, 86, 515], [1.5, 86, 480], [3.0, 86, 470], [5.0, 86, 420], [6.2, 86, 450], [8, 86, 500], [9.5, 86, 420], [11.7, 86, 330], [13, 86, 380], [15.5, 86, 450]],
    D1: [[0, 339, 460], [1.2, 470, 360], [2.4, 560, 430], [3.2, 545, 520], [3.8, 460, 400], [4.4, 330, 330], [5.0, 195, 420], [6.2, 420, 480], [7.6, 580, 560],
      [8.6, 560, 480], [9.5, 520, 420], [10.5, 440, 330], [11.7, 330, 440], [12.8, 280, 700], [14.1, 575, 560], [15.5, 560, 500]],
    D2: [[0, 442, 571], [1.2, 520, 560], [2.4, 470, 640], [3.0, 570, 720], [3.8, 420, 610], [5.0, 250, 600], [6.2, 320, 700], [7.0, 450, 560], [8.2, 520, 420],
      // Wins it, and carries straight out to take the passer's side.
      [8.6, 548, 375], [9.6, 677, 380], [10.0, 677, 392], [11, 677, 450], [12.8, 677, 520], [14.1, 677, 560], [15.5, 677, 520]],
  };
  const SWAP = 8.9; // O2 turns defender (white), D2 joins the four (club colour)
  const team = (id, t) => (t >= SWAP && id === 'O2' ? 'white' : t >= SWAP && id === 'D2' ? 'red' : players[id][0]);
  const passes = [
    ['O1', 'O2', 0.6, 1.2], ['O2', 'O3', 1.8, 2.4], ['O3', 'O1', 3.0, 3.8, 'Split pass'], ['O1', 'O4', 4.4, 5.0], ['O4', 'O3', 5.6, 6.2],
    ['O3', 'O2', 6.8, 7.6], ['O2', 'D2', 8.2, 8.6, 'Intercepted'], ['D2', 'O1', 9.9, 10.5], ['O1', 'O4', 11.0, 11.7], ['O4', 'O3', 12.2, 12.8], ['O3', 'D2', 13.4, 14.1],
  ];
  const FLASH = [[3.8, 'Through the middle!'], [8.6, 'Intercepted!'], [9.2, 'Passer goes in']], DUR = 15.5;
  const steps = ['The four keep the ball from the two in the middle', 'Keep moving along your side and take it on the run',
    'Intercepted: the passer goes into the middle straight away', 'Keep width and use all of the square'];
  const lineNo = [1, 4, 2, 5];
  const stepStart = [0, 4.4, 8.2, 11.0];
  const notes = [[0.3, 'Pass and keep moving'], [3.0, 'Split the two with a pass through the middle'], [4.4, 'Slide along your side to make an angle'],
    [6.8, 'Long pass across the square'], [8.2, 'Lazy pass: it gets picked off'], [8.9, 'Passer in, defender out to the side'],
    [9.9, 'Straight into the game again'], [11.0, 'Talk to each other, use all of the square']];

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  // Catmull-Rom through the keyframes: speed is continuous, so a receiver arrives moving and carries on.
  const posAt = (id, t) => {
    const k = KF[id];
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    if (t >= k[k.length - 1][0]) { const z = k[k.length - 1]; return { x: z[1], y: z[2] }; }
    let i = 0; while (k[i + 1][0] < t) i++;
    const P = (j) => k[Math.max(0, Math.min(k.length - 1, j))];
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const u = (t - p1[0]) / (p2[0] - p1[0]), dt = p2[0] - p1[0];
    const m1 = (c) => (p2[c] - p0[c]) / Math.max(0.001, p2[0] - p0[0]) * dt, m2 = (c) => (p3[c] - p1[c]) / Math.max(0.001, p3[0] - p1[0]) * dt;
    const h = (c) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1(c) + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2(c); };
    return { x: h(1), y: h(2) };
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-10 90 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    const lab = el('text', { x: 380, y: 133, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
    lab.textContent = '20m';
    for (const [x, y] of CONES) {
      el('ellipse', { cx: x + 3, cy: y + 16, rx: 18, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x - 17},${y + 16} L${x},${y - 20} L${x + 17},${y + 16} z`, fill: '#FF7A00', stroke: '#c85a00', 'stroke-width': 2 }, svg);
    }
    for (const [x, y] of SPARE) el('circle', { cx: x, cy: y, r: 10, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      const c = el('circle', { r: 25, 'stroke-width': 4 }, g);
      tok[id] = { g, c };
    }
    const paint = (id, t) => { const k = team(id, t); tok[id].c.setAttribute('fill', k === 'red' ? acc : '#f1f4f8'); tok[id].c.setAttribute('stroke', k === 'white' ? '#14181b' : '#fff'); };
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].g.setAttribute('transform', `translate(${p.x},${p.y})`); paint(id, t); } };

    if (opt.still) {
      // The game's picture: set-up only, no arrows (Ken 2026-12-11).
      place(0);
      const b = hand(posAt('O1', 0));
      el('circle', { cx: b.x, cy: b.y, r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 30, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 80, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const sh = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => ({ p, e: el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '14 10', 'marker-end': 'url(#h)', opacity: 0 }, trails) }));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      let kind = null, at = hand(posAt('O1', t));
      for (const [f, to, t0, t1, k] of passes) {
        if (t < t0) break;
        const A = hand(posAt(f, t0)), Z = hand(posAt(to, t1)), u = c01((t - t0) / (t1 - t0));
        at = t < t1 ? lerp(A, Z, u) : hand(posAt(to, t));
        if (k && t <= t1 + 0.4) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
      }
      ball.setAttribute('cx', at.x); ball.setAttribute('cy', at.y);
      sh.setAttribute('cx', at.x + 3); sh.setAttribute('cy', at.y + 9);
      for (const { p: [f, to, t0, t1], e } of passEls) {
        if (t < t0) { e.setAttribute('opacity', 0); continue; }
        const A = hand(posAt(f, t0)), Z = hand(posAt(to, t1)), q = lerp(A, Z, c01((t - t0) / (t1 - t0)));
        e.setAttribute('d', `M${A.x},${A.y} L${q.x},${q.y}`);
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.6) / 0.4));
      }
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.2) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.2 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 19 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '4 v 2 Rondo', sub: 'Four keep the ball from two in the middle', code: 'Camogie',
    phases: [{ n: 1, label: '', sub: 'Four keep the ball from two in the middle' }], build, posAt, players, dur: DUR };
})();
