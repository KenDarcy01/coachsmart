(window.DrillEngines = window.DrillEngines || {})['633'] = (() => {

  // 360 Point Scoring Game (Clontarf football). A circle of cones about 30m across with one goal in the middle.
  // Half of each team on Side A (bottom), half on Side B (top). Two passes, then a point over the bar into the
  // other side, where team-mates gather it on the run and go back the other way.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const CX = 380, CY = 500, RAD = 350, GL = 300, GR = 460;
  const players = {
    // Side A (bottom)
    R1: ['red', 210, 720, 1], R2: ['red', 390, 790, 2], R3: ['red', 590, 710, 3],
    W1: ['white', 0, 0, 1], W2: ['white', 0, 0, 2], W3: ['white', 0, 0, 3],
    // Side B (top)
    R4: ['red', 200, 320, 4], R5: ['red', 400, 245, 5], R6: ['red', 600, 300, 6],
    W4: ['white', 0, 0, 4], W5: ['white', 0, 0, 5], W6: ['white', 0, 0, 6],
  };
  // White mark a red player goal-side, a step behind, until they go on their own: [of, dx, dy, until].
  const LAG = 0.35;
  const shadow = { W1: ['R1', -30, -66, 7.7], W2: ['R2', 50, -50, 6.8], W3: ['R3', 25, -68, 7.2],
    W4: ['R4', 30, 66, 99], W5: ['R5', -70, -10, 9.8], W6: ['R6', 30, 66, 99] };
  // [id, t0, t1, path...]: each move runs from wherever the player is along the points.
  const moves = [
    // Red build-up on Side A: everyone on the move, catches made on the run.
    ['R1', 0.3, 1.2, [250, 700]],
    ['R2', 0.4, 2.3, [360, 740], [320, 690], [290, 650]],
    ['R3', 1.1, 2.9, [585, 790], [571, 846]],
    ['R2', 3.4, 5.0, [390, 790]], ['R3', 3.6, 5.3, [590, 710]],
    // Side B gathers the point on the run and goes back the other way.
    ['R4', 2.6, 4.4, [250, 330], [300, 330], [345, 320]],
    ['R5', 3.6, 5.3, [430, 270], [450, 295]],
    ['R6', 4.4, 6.3, [600, 245], [586, 170]],
    ['R4', 5.0, 6.6, [200, 320]], ['R5', 5.4, 7.0, [400, 245]], ['R6', 6.6, 8.2, [600, 300]],
    // Side A: R1 gathers the point, white win it back and go the same way.
    ['R1', 5.9, 7.6, [270, 690], [310, 670], [345, 668]],
    ['R3', 7.0, 8.2, [565, 740], [520, 745]],
    ['R1', 8.2, 9.6, [400, 725]], ['R3', 8.4, 9.8, [570, 715]], ['R2', 8.2, 9.8, [460, 800]],
    ['W3', 7.2, 8.0, [520, 680], [432, 705]], ['W3', 8.0, 8.8, [460, 660]],
    ['W1', 7.7, 9.4, [250, 610], [230, 630]],
    ['W2', 6.8, 7.9, [360, 720], [300, 750]], ['W2', 8.6, 10.4, [292, 800], [285, 880]],
    ['W5', 9.8, 11.6, [410, 300], [385, 300], [372, 296]], ['R5', 10.0, 11.6, [440, 230]],
  ];
  // Ball: [from, to, t0, t1, kind]. 'Point' is lofted over the bar and lands on the team-mate's run.
  const passes = [
    ['R1', 'R2', 0.8, 1.2, 'Hand pass'], ['R2', 'R3', 1.75, 2.15, 'Hand pass'], ['R3', 'R4', 2.7, 3.85, 'Point'],
    ['R4', 'R5', 4.05, 4.5, 'Hand pass'], ['R5', 'R6', 4.95, 5.45, 'Hand pass'], ['R6', 'R1', 5.85, 7.05, 'Point'],
    ['R1', 'W3', 7.6, 8.0, 'Turnover'], ['W3', 'W1', 8.4, 8.8, 'Hand pass'], ['W1', 'W2', 9.2, 9.65, 'Hand pass'],
    ['W2', 'W5', 10.0, 11.2, 'Point'],
  ];
  const steps = ['Half of each team on Side A, half on Side B',
    'Red start on Side A: 2 passes, work it outside the circle, then a point',
    'Shot taken: play switches straight to Side B',
    'Side B gather it inside the circle, work it outside, shoot back over',
    'Back and forth, nonstop: a point for every score over the bar'];
  const stepStart = [0, 0.4, 2.7, 3.85, 7.05];
  const notes = [[0.4, 'Hand pass into the run: 1'], [1.75, 'Pass and move inside the circle'], [2.15, 'Carry it outside the circle: only then shoot'], [2.7, 'Shot from outside the circle'],
    [3.3, 'Point! Red 1 – 0'], [3.85, 'Gather it inside your half of the circle'], [4.95, 'Pass 2, then out of the circle'], [5.85, 'From outside the circle, over the bar'],
    [6.4, 'Point! Red 2 – 0'], [7.6, 'White read the pass and win it'], [8.4, 'White go the same way: 2 passes'], [9.2, 'Work it outside the circle'], [10.0, 'From outside, over the bar into Side B'],
    [10.6, 'Point! White: 2 – 1'], [11.2, 'Play keeps going back and forth']];
  const POINTS = [[3.3, 'r'], [6.45, 'r'], [10.6, 'w']], DUR = 13.2;

  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  // Along a path at constant speed, eased gently at the start and end only (runs flow through catches).
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
    let s = u * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return lerp(pts[i], pts[i + 1], L[i] ? c01(s / L[i]) : 1); s -= L[i]; }
    return pts[pts.length - 1];
  };
  const flow = (u) => { const a = 0.18; if (u < a) return (u * u) / (2 * a) / (1 - a); if (u > 1 - a) return 1 - ((1 - u) * (1 - u)) / (2 * a) / (1 - a); return (u - a / 2) / (1 - a); };
  const posAt = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
    const sh = shadow[id];
    if (sh) { const q = posAt(sh[0], Math.max(0, Math.min(t, sh[3]) - LAG)); p = { x: q.x + sh[1], y: q.y + sh[2] }; }
    for (const [w, t0, t1, ...path] of moves) {
      if (w !== id || t < t0) continue;
      const pts = [p, ...path.map(([x, y]) => ({ x, y }))];
      p = along(pts, flow(c01((t - t0) / (t1 - t0))));
    }
    return p;
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? `${CX - RAD - 40} ${CY - RAD - 40} ${2 * RAD + 80} ${2 * RAD + 80}` : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '60%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    const mw = el('marker', { id: 'hw', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#fff' }, mw);
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -200, y: i * H / 12, width: W + 400, height: H / 12, fill: '#2a7430' }, svg);
    // The circle, Side A / Side B halves, and the goal in the middle.
    el('circle', { cx: CX, cy: CY, r: RAD, fill: '#ffffff10', stroke: '#ffffffaa', 'stroke-width': 3, 'stroke-dasharray': '4 14', 'stroke-linecap': 'round' }, svg);
    el('line', { x1: CX - RAD, y1: CY, x2: GL - 14, y2: CY, stroke: '#ffffff55', 'stroke-width': 3, 'stroke-dasharray': '14 12' }, svg);
    el('line', { x1: GR + 14, y1: CY, x2: CX + RAD, y2: CY, stroke: '#ffffff55', 'stroke-width': 3, 'stroke-dasharray': '14 12' }, svg);
    for (const [y, t] of [[CY - 22, 'SIDE B'], [CY + 46, 'SIDE A']]) {
      const tx = el('text', { x: CX - RAD + 115, y, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, 'letter-spacing': 3, fill: '#ffffff55', 'font-family': 'DM Sans, sans-serif' }, svg); tx.textContent = t;
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8, x = CX + RAD * Math.cos(a), y = CY + RAD * Math.sin(a);
      el('path', { d: `M${x},${y - 17} L${x + 14},${y + 11} L${x - 14},${y + 11} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2 }, svg);
    }
    // Goal from above: ground frame, crossbar, two posts.
    el('rect', { x: GL, y: CY - 7, width: GR - GL, height: 14, rx: 4, fill: '#00000030' }, svg);
    el('line', { x1: GL, y1: CY, x2: GR, y2: CY, stroke: '#fff', 'stroke-width': 9, 'stroke-linecap': 'round' }, svg);
    for (const x of [GL, GR]) { el('circle', { cx: x, cy: CY, r: 12, fill: '#fff', stroke: '#14181b', 'stroke-width': 3 }, svg); }
    // Label the goal, just off the right post on the halfway line.
    el('rect', { x: GR + 24, y: CY - 19, width: 92, height: 38, rx: 19, fill: '#14181b', stroke: '#fff', 'stroke-width': 2.5 }, svg);
    const gt = el('text', { x: GR + 70, y: CY + 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, 'letter-spacing': 1.5, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg); gt.textContent = 'GOAL';
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const red = players[id][0] === 'red', g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 26, ry: 26, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 26, fill: red ? acc : '#f1f4f8', stroke: red ? '#fff' : '#14181b', 'stroke-width': 4.5 }, g);
      const nt = el('text', { y: 9, 'text-anchor': 'middle', 'font-size': 25, 'font-weight': 700, fill: red ? '#fff' : '#14181b', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const arcPath = (A, Z, u) => {
      // Lofted: a gentle bow to one side, drawn as far as u.
      const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy) || 1;
      const C = { x: mx - (dy / L) * 22, y: my + (dx / L) * 22 };
      const q = (s) => ({ x: (1 - s) * (1 - s) * A.x + 2 * (1 - s) * s * C.x + s * s * Z.x, y: (1 - s) * (1 - s) * A.y + 2 * (1 - s) * s * C.y + s * s * Z.y });
      let d = `M${A.x},${A.y}`; for (let i = 1; i <= 24; i++) { const p = q((i / 24) * u); d += ` L${p.x},${p.y}`; }
      return { d, at: q(u) };
    };

    if (opt.still) {
      // The game's picture: red start positions, white marking just off them, the pattern drawn once each way.
      const SW = { W1: [165, 655], W2: [318, 845], W3: [628, 645], W4: [150, 385], W5: [330, 205], W6: [630, 392] };
      for (const id in tok) { const q = SW[id] || posAt(id, 0); tok[id].setAttribute('transform', `translate(${q.x || q[0]},${q.y || q[1]})`); }
      const P = (id) => posAt(id, 0), E3 = { x: 571, y: 846 }, E6 = { x: 586, y: 172 };
      const draw = (A, Z, k, bow, z) => {
        const dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy);
        const A2 = { x: A.x + dx / L * 34, y: A.y + dy / L * 34 }, Z2 = { x: Z.x - dx / L * (z || 40), y: Z.y - dy / L * (z || 40) };
        if (k === 'Point') {
          const mx = (A2.x + Z2.x) / 2 - (dy / L) * bow, my = (A2.y + Z2.y) / 2 + (dx / L) * bow;
          el('path', { d: `M${A2.x},${A2.y} Q${mx},${my} ${Z2.x},${Z2.y}`, stroke: '#FFD400', 'stroke-width': 6, 'marker-end': 'url(#h)' }, trails);
        } else if (k === 'Run') el('path', { d: `M${A2.x},${A2.y} L${Z2.x},${Z2.y}`, stroke: '#fff', 'stroke-width': 4.5, 'marker-end': 'url(#hw)' }, trails);
        else el('path', { d: `M${A2.x},${A2.y} L${Z2.x},${Z2.y}`, stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)' }, trails);
      };
      for (const q of [E3, E6]) el('circle', { cx: q.x, cy: q.y, r: 23, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 3, 'stroke-dasharray': '6 5' }, trails);
      const C3 = { x: 548, y: 728 }, C6 = { x: 578, y: 292 };
      draw(P('R1'), P('R2'), 'Hand pass'); draw(P('R2'), C3, 'Hand pass', 0, 30); draw(C3, E3, 'Run', 0, 26); draw(E3, P('R4'), 'Point', 60);
      draw(P('R4'), P('R5'), 'Hand pass'); draw(P('R5'), C6, 'Hand pass', 0, 30); draw(C6, E6, 'Run', 0, 26); draw(E6, P('R1'), 'Point', 60);
      for (const [id, q] of [['R3', C3], ['R6', C6]]) tok[id].setAttribute('transform', `translate(${q.x},${q.y})`);
      el('circle', { cx: posAt('R1', 0).x + 20, cy: posAt('R1', 0).y - 18, r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
      return {};
    }

    // Score chip and flash
    const sc = el('g', {}, svg);
    el('rect', { x: W / 2 - 110, y: 34, width: 220, height: 64, rx: 32, fill: '#14181b', stroke: acc, 'stroke-width': 3 }, sc);
    el('circle', { cx: W / 2 - 78, cy: 66, r: 13, fill: acc, stroke: '#fff', 'stroke-width': 3 }, sc);
    el('circle', { cx: W / 2 + 78, cy: 66, r: 13, fill: '#f1f4f8', stroke: '#14181b', 'stroke-width': 3 }, sc);
    const scT = el('text', { x: W / 2, y: 77, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, sc);
    const flash = el('g', { opacity: 0 }, svg);
    el('rect', { x: W / 2 - 120, y: 26, width: 240, height: 80, rx: 40, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 80, 'text-anchor': 'middle', 'font-size': 42, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash); ft.textContent = 'Point!';
    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => p[4] === 'Hand pass' || p[4] === 'Turnover'
      ? el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails)
      : el('path', { stroke: '#FFD400', 'stroke-width': 6, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      let b = hand(posAt('R1', t)), lift = 0, kind = null;
      passes.forEach(([a, z, t0, t1, k], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(posAt(a, t0)), Z = hand(posAt(z, t1)), u = c01((t - t0) / (t1 - t0));
        let at;
        if (k === 'Point') { const r = arcPath(A, Z, u); at = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u); }
        else { at = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${at.x},${at.y}`); }
        b = u < 1 ? at : hand(posAt(z, t));
        if (t <= t1 + 0.35) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
      });
      if (kind && kind.k !== 'Point') {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      // In the air the ball rises (bigger) and its shadow stays on the ground.
      ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 26); ball.setAttribute('r', 13 + lift * 7);
      shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9); shadow.setAttribute('opacity', 0.3 - lift * 0.15);
      let r = 0, w = 0, f = 0;
      for (const [S, who] of POINTS) {
        if (t >= S) { if (who === 'r') r++; else w++; }
        if (t >= S && t < S + 1.3) f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3));
      }
      scT.textContent = `${r}  –  ${w}`;
      flash.setAttribute('opacity', f); sc.setAttribute('opacity', f > 0 ? 0 : 1);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '360 Point Scoring Game', sub: '2 passes, then a point over the bar, then the other way', code: 'Football',
    phases: [{ n: 1, label: '', sub: '2 passes, then a point over the bar, then the other way' }], build, posAt, players };
})();
