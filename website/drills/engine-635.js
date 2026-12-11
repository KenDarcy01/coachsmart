(window.DrillEngines = window.DrillEngines || {})['635'] = (() => {

  // Backs & Forwards (Clontarf football). Half pitch, goal at the top. Backs (club colour) mark forwards (white)
  // 1 v 1 in the full-back and half-back lines, midfielders 8 and 9 near the 65, coach with balls at midfield.
  // Three pictures: coach's high ball into the full-forward line (score), coach's low ball into space (backs
  // intercept and give it back to the coach), keeper's kickout to midfield (feed the half-forwards, score).
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 70, X1 = 690, YE = 120, GX = 380, GOAL = { x: 380, y: 120 };
  const players = {
    R1: ['red', 380, 142, 1],
    R2: ['red', 215, 322, 2], R3: ['red', 380, 322, 3], R4: ['red', 545, 322, 4],
    R5: ['red', 0, 0, 5], R6: ['red', 0, 0, 6], R7: ['red', 0, 0, 7],
    W15: ['white', 215, 205, 15], W14: ['white', 380, 205, 14], W13: ['white', 545, 205, 13],
    W12: ['white', 190, 560, 12], W11: ['white', 380, 545, 11], W10: ['white', 570, 560, 10],
    R8: ['red', 255, 770, 8], W9: ['white', 480, 760, 9],
    C: ['coach', 380, 865, 'C'],
  };
  // Backs mark goal-side: a step towards the goal from their forward, a beat behind them.
  const LAG = 0.1, GAP = 64;
  // Per player, in order: ['m', t0, t1, ...path] moves along a path; ['s', of, t0, t1] marks a forward.
  const segs = {
    // Full backs hold the line in front of the inside forwards and slide with the ball.
    R2: [['m', 0.8, 2.2, [250, 324]], ['m', 4.8, 6.6, [215, 322]]], R3: [['m', 0.8, 2.2, [345, 324]], ['m', 4.8, 6.6, [380, 322]]],
    R4: [['m', 0.8, 2.2, [505, 324]], ['m', 4.8, 6.6, [545, 322]]], R7: [['s', 'W10', 0, 99]],
    R5: [['s', 'W12', 0, 6.8], ['m', 6.8, 7.4, [262, 545], [282, 618]], ['m', 7.4, 8.2, [292, 655]], ['m', 9.0, 10.4, [215, 505]], ['s', 'W12', 10.4, 99]],
    R6: [['s', 'W11', 0, 7.5], ['m', 7.5, 8.7, [345, 500], [312, 525]], ['m', 8.9, 9.9, [380, 485]], ['s', 'W11', 9.9, 99]],
    // Picture 1: inside forwards work across the goal and swap sides; 13 comes across to take the high ball.
    W14: [['m', 0.3, 1.8, [470, 198], [548, 202]], ['m', 4.8, 6.6, [470, 200], [380, 205]]],
    W13: [['m', 0.3, 2.3, [505, 262], [400, 266], [300, 264], [255, 256]], ['m', 4.8, 6.8, [300, 266], [460, 266], [545, 205]]],
    W15: [['m', 0.6, 3.4, [290, 198], [335, 204]], ['m', 5.0, 6.8, [215, 205]]],
    // Picture 2: low ball into space, the back gets there first.
    W12: [['m', 6.3, 7.9, [203, 588], [218, 612]], ['m', 8.2, 9.8, [190, 560]]],
    // Picture 3: keeper's kickout to midfield, feed the half-forwards.
    W9: [['m', 10.6, 12.2, [462, 718], [455, 702]], ['m', 15.6, 17.2, [480, 760]]],
    R8: [['m', 10.6, 12.4, [330, 730], [360, 712]], ['m', 15.6, 17.2, [255, 770]]],
    W11: [['m', 11.8, 13.6, [392, 595], [398, 615]], ['m', 15.6, 17.4, [380, 545]]],
    W10: [['m', 12.8, 14.4, [520, 495], [480, 460]], ['m', 15.6, 17.4, [570, 560]]],
  };
  // Ball: [ball, from, to (or null), t0, t1, kind, at]. Each picture has its own ball.
  const PT = { x: 380, y: 80 };
  const passes = [
    [0, 'C', 'W13', 0.7, 2.15, 'High ball'], [0, 'W13', 'W15', 2.5, 2.9, 'Hand pass'], [0, 'W15', null, 3.3, 4.15, 'Point', PT],
    [1, 'C', 'R5', 6.6, 7.4, 'Low ball'], [1, 'R5', 'R6', 7.9, 8.3, 'Hand pass'], [1, 'R6', 'C', 8.7, 9.9, 'Back to the coach'],
    [2, 'R1', 'W9', 10.6, 12.0, 'Kickout'], [2, 'W9', 'W11', 12.4, 13.2, 'Kick pass'], [2, 'W11', 'W10', 13.55, 13.95, 'Hand pass'], [2, 'W10', null, 14.25, 15.1, 'Point', PT],
  ];
  const LOFT = { 'High ball': 1, Point: 1, Kickout: 1, 'Back to the coach': 1, 'Kick pass': 0.5 };
  const steps = ['Inside forwards swap sides; coach feeds a high ball in',
    'Forwards react and work a score',
    'Coach changes the picture: a low ball into space',
    'Backs tackle or intercept, then give it back to the coach',
    "Or start from the keeper's kickout to the midfielders",
    'Midfield feeds the half-forwards: react and work a score'];
  const lineNo = [2, 3, 2, 4, 1, 3];
  const stepStart = [0, 2.15, 6.0, 7.4, 10.3, 12.4];
  const notes = [[0.3, 'Inside forwards work across the goal and swap sides'], [1.4, '13 comes across behind the backs'], [2.15, 'Take it on the run'], [2.5, 'Pop it inside to 15'], [3.3, 'Strike on the run'],
    [4.15, 'Point!'], [6.6, 'Into the space in front of 12'], [7.4, 'The back reads it and steps in front'], [7.9, 'Out of defence: hand pass, then kick it back'],
    [10.6, 'Kickout to the middle'], [12.0, '9 wins it and looks up'], [12.4, 'Kick pass into 11 leading out'], [13.55, 'Pop to 10 cutting inside'], [15.1, 'Point!']];
  const FLASH = [[4.15, 'Point!'], [7.4, 'Intercepted!'], [15.1, 'Point!']], DUR = 18.2;

  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
    let s = u * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return lerp(pts[i], pts[i + 1], L[i] ? c01(s / L[i]) : 1); s -= L[i]; }
    return pts[pts.length - 1];
  };
  const flow = (u) => { const a = 0.18; if (u < a) return (u * u) / (2 * a) / (1 - a); if (u > 1 - a) return 1 - ((1 - u) * (1 - u)) / (2 * a) / (1 - a); return (u - a / 2) / (1 - a); };
  const markSpot = (of, t) => {
    const q = posAt(of, Math.max(0, t - LAG)), dx = GOAL.x - q.x, dy = GOAL.y - q.y, L = Math.hypot(dx, dy) || 1;
    return { x: q.x + dx / L * GAP, y: q.y + dy / L * GAP };
  };
  const posAt = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
    for (const sg of segs[id] || []) {
      if (sg[0] === 'm') {
        const [, t0, t1, ...path] = sg; if (t < t0) break;
        p = along([p, ...path.map(([x, y]) => ({ x, y }))], flow(c01((t - t0) / (t1 - t0))));
      } else {
        const [, of, t0, t1] = sg; if (t < t0) break;
        const tt = Math.min(t, t1), q = markSpot(of, tt);
        p = t0 === 0 ? q : lerp(p, q, ease(c01((tt - t0) / 0.5)));
      }
    }
    return p;
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-40 70 840 840' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    for (const [id, c] of [['h', '#FFD400'], ['hw', '#fff']]) {
      const m = el('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
    }
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    // Half pitch: endline, small and large rectangles, 20m line and arc, 45 and 65.
    const ln = { stroke: '#fff', 'stroke-width': 3, fill: 'none' };
    el('path', { d: `M${X0},${H + 20} L${X0},${YE} L${X1},${YE} L${X1},${H + 20}`, ...ln }, svg);
    el('rect', { x: 330, y: YE, width: 100, height: 45, ...ln }, svg);
    el('rect', { x: 275, y: YE, width: 210, height: 130, ...ln }, svg);
    for (const y of [330, 600, 830]) el('line', { x1: X0, y1: y, x2: X1, y2: y, ...ln }, svg);
    el('path', { d: 'M285,330 A95,95 0 0 0 475,330', ...ln }, svg);
    for (const [y, t] of [[322, '20m'], [592, '45m'], [822, '65m']]) {
      const tx = el('text', { x: X0 + 10, y, 'font-size': 18, 'font-weight': 700, fill: '#ffffff88', 'font-family': 'DM Sans, sans-serif' }, svg); tx.textContent = t;
    }
    // Goal: net behind the line, crossbar, posts.
    el('rect', { x: 350, y: YE - 26, width: 60, height: 26, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
    el('line', { x1: 350, y1: YE, x2: 410, y2: YE, stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg);
    for (const x of [350, 410]) el('circle', { cx: x, cy: YE, r: 9, fill: '#fff', stroke: '#14181b', 'stroke-width': 3 }, svg);
    // Spare balls: by the posts and beside the coach.
    for (const [x, y] of [[318, 98], [442, 98], [322, 884], [346, 890], [334, 862]]) el('circle', { cx: x, cy: y, r: 10, fill: '#fff', stroke: '#444', 'stroke-width': 2 }, svg);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : k === 'coach' ? '#14181b' : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': players[id][3] > 9 ? 21 : 24, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const arc = (A, Z, u, bow) => {
      const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy) || 1;
      const C = { x: mx - (dy / L) * bow, y: my + (dx / L) * bow };
      const q = (s) => ({ x: (1 - s) * (1 - s) * A.x + 2 * (1 - s) * s * C.x + s * s * Z.x, y: (1 - s) * (1 - s) * A.y + 2 * (1 - s) * s * C.y + s * s * Z.y });
      let d = `M${A.x},${A.y}`; for (let i = 1; i <= 24; i++) { const p = q((i / 24) * u); d += ` L${p.x},${p.y}`; }
      return { d, at: q(u) };
    };

    if (opt.still) {
      // The game's picture: everyone in place, and the three ways the ball comes in.
      place(0);
      const P = (id) => posAt(id, 0);
      const line = (A, Z, o) => {
        const dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy), a = o.a || 34, z = o.z || 34;
        const A2 = { x: A.x + dx / L * a, y: A.y + dy / L * a }, Z2 = { x: Z.x - dx / L * z, y: Z.y - dy / L * z };
        el('path', { d: o.bow ? arc(A2, Z2, 1, o.bow).d : `M${A2.x},${A2.y} L${Z2.x},${Z2.y}`, stroke: o.c || '#FFD400', 'stroke-width': o.w || 5.5, 'stroke-dasharray': o.dash, 'marker-end': `url(#${o.c ? 'hw' : 'h'})` }, trails);
      };
      // Forwards' leads (white), then the feeds into them (yellow).
      const lead14 = { x: 262, y: 256 }, lead12 = { x: 218, y: 612 }, lead9 = { x: 455, y: 702 };
      // Inside forwards swap: 13 across under the posts to the left, 15 into the middle, 14 out right.
      el('path', { d: 'M520,232 C470,268 330,272 288,258', stroke: '#fff', 'stroke-width': 4.5, fill: 'none', 'marker-end': 'url(#hw)' }, trails);
      line(P('W15'), { x: 335, y: 204 }, { c: '#fff', w: 4.5, z: 8 }); line(P('W14'), { x: 548, y: 180 }, { c: '#fff', w: 4.5, a: 30, z: 4, bow: -25 }); line(P('W12'), lead12, { c: '#fff', w: 4.5, z: 8 });
      line(P('C'), lead14, { z: 16 }); line(P('C'), lead12, { z: 16, dash: '16 11' });
      for (const q of [lead14, lead12]) el('circle', { cx: q.x, cy: q.y, r: 21, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 3, 'stroke-dasharray': '6 5' }, trails);
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': p[5] === 'Hand pass' || p[5] === 'Low ball' ? 5 : 6, 'stroke-dasharray': p[5] === 'Hand pass' || p[5] === 'Low ball' ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      let b = null, lift = 0, kind = null;
      passes.forEach(([bi, a, z, t0, t1, k, at], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(posAt(a, t0)), Z = z ? hand(posAt(z, t1)) : at, u = c01((t - t0) / (t1 - t0));
        const lo = LOFT[k] || 0;
        let pt;
        if (lo) { const r = arc(A, Z, u, 26 * lo); pt = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u) * lo; }
        else { pt = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`); }
        // This ball is in play until the next ball's first pass (or it is scored / handed back).
        const last = !passes.slice(i + 1).some((q) => q[0] === bi);
        if (u < 1) b = pt; else if (!last) b = hand(posAt(z, t)); else if (t < t1 + 0.6) b = z ? hand(posAt(z, t)) : Z;
        if (t <= t1 + 0.35) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
      });
      // Before a picture's first pass, the ball waits in the feeder's hands.
      if (!b) for (const bi of [0, 1, 2]) {
        const f = passes.find((q) => q[0] === bi);
        const prevEnd = Math.max(-1, ...passes.filter((q) => q[0] === bi - 1).map((q) => q[4] + 0.6));
        if (t >= prevEnd && t < f[3]) b = hand(posAt(f[1], t));
      }
      if (kind && kind.k !== 'Point') {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      ballG.setAttribute('opacity', b ? 1 : 0);
      if (b) {
        ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 26); ball.setAttribute('r', 13 + lift * 7);
        shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9); shadow.setAttribute('opacity', 0.3 - lift * 0.15);
      }
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 22 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Backs & Forwards', sub: 'Read the feed, work a score, backs win it back', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Read the feed, work a score, backs win it back' }], build, posAt, players };
})();
