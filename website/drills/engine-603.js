(window.DrillEngines = window.DrillEngines || {})['603'] = (() => {

  // Pass & Shoot (CoachSmart library, football). Laid out as the original card: a line at cone A (top left, by the
  // goal), a line at cone C (bottom middle), 4 on cone B and 8 on cone D, a coach behind the goal and one at the bottom.
  // The A runner hand passes to 4, takes it back on the run, hand passes to the C runner and joins the C line.
  // The C runner gives and goes off 8 the same way and shoots on the run, then jogs back to the A line and the coach
  // behind the goal feeds them a ball on the way. A new ball goes from A every 2 seconds, so two balls are in play.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 71, X1 = 682, Y0 = 190, Y1 = 725, R = 22;
  const CONE = { A: [269, 271], B: [172, 449], C: [367, 595], D: [570, 449] };
  const AQ = [[226, 222], [172, 222], [118, 222], [64, 222]], CQ = [[335, 640], [272, 640], [210, 640], [148, 640]];
  const P4 = [118, 446], P8 = [623, 446], CT = [364, 140], CB = [461, 640], GOAL = [374, 202];
  const P = 2.0, S0 = 0.6, NREP = 5, DUR = 12.8;
  const ids = ['1', '2', '3', '4', '5', '6', '7', '8', 'CT', 'CB'];
  const players = Object.fromEntries(ids.map((id) => [id, [id[0] === 'C' ? 'coach' : 'red']]));

  // Keyframes per player, built by running the drill: [t, x, y].
  const kf = Object.fromEntries(ids.map((id) => [id, []]));
  const key = (id, t, x, y) => kf[id].push([t, x, y]);
  const reps = [];
  {
    const aq = ['1', '2', '3'], cq = ['5', '6', '7'];
    aq.forEach((id, i) => key(id, 0, ...AQ[i])); cq.forEach((id, i) => key(id, 0, ...CQ[i]));
    for (const id of ['4', '8', 'CT', 'CB']) key(id, 0, ...{ 4: P4, 8: P8, CT, CB }[id]);
    const ev = [];                                         // queue events in time order
    for (let k = 0; k < NREP; k++) { const T = S0 + k * P; ev.push([T, 'aL', k], [T + 1.4, 'cL', k], [T + 2.6, 'cJ', k], [T + 5.5, 'aJ', k]); }
    ev.sort((a, b) => a[0] - b[0]);
    const shuffle = (q, slots, t) => q.forEach((id, i) => { key(id, t + 0.1, ...slots[i + 1]); key(id, t + 0.7, ...slots[i]); });
    for (const [t, e, k] of ev) {
      const r = reps[k] = reps[k] || { T: S0 + k * P };
      if (e === 'aL') {
        r.a = aq.shift(); shuffle(aq, AQ, t);
        [[0.0, 226, 222], [0.5, 258, 300], [0.85, 250, 380], [1.3, 238, 462], [1.7, 275, 525], [2.0, 252, 568], [2.3, 190, 590]].forEach(([u, x, y]) => key(r.a, r.T + u, x, y));
      } else if (e === 'cL') {
        r.c = cq.shift(); shuffle(cq, CQ, t);
        [[1.4, 335, 640], [2.0, 395, 560], [2.4, 465, 495], [2.85, 515, 430], [3.1, 515, 385], [3.3, 505, 350], [3.6, 535, 300], [4.0, 615, 230],
          [4.35, 640, 150], [4.65, 540, 98], [5.0, 400, 92], [5.3, 260, 100], [5.55, 140, 140]].forEach(([u, x, y]) => key(r.c, r.T + u, x, y));
      } else if (e === 'cJ') {
        cq.push(r.a); key(r.a, t + 0.35, ...CQ[cq.length - 1]);
      } else {
        aq.push(r.c); key(r.c, t + 0.4, ...AQ[aq.length - 1]);
      }
    }
    for (const id of ids) kf[id].sort((a, b) => a[0] - b[0]);
  }
  // Hermite through the keyframes; a key next to a hold gets zero speed, so starts and stops are eased.
  const same = (a, b) => a && b && Math.abs(a[1] - b[1]) < .5 && Math.abs(a[2] - b[2]) < .5;
  const posAt = (id, t) => {
    const k = kf[id];
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    let i = 0; while (i < k.length - 1 && k[i + 1][0] < t) i++;
    if (i >= k.length - 1) return { x: k[k.length - 1][1], y: k[k.length - 1][2] };
    const tan = (j) => { if (j === 0 || j === k.length - 1 || same(k[j - 1], k[j]) || same(k[j], k[j + 1])) return [0, 0];
      const dt = k[j + 1][0] - k[j - 1][0]; return [(k[j + 1][1] - k[j - 1][1]) / dt, (k[j + 1][2] - k[j - 1][2]) / dt]; };
    const A = k[i], Z = k[i + 1], h = Z[0] - A[0], u = (t - A[0]) / h, m0 = tan(i), m1 = tan(i + 1);
    const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
    return { x: h00 * A[1] + h10 * h * m0[0] + h01 * Z[1] + h11 * h * m1[0], y: h00 * A[2] + h10 * h * m0[1] + h01 * Z[2] + h11 * h * m1[1] };
  };
  const hand = (id, t) => { const p = posAt(id, t); return { x: p.x + 16, y: p.y - 14 }; };
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });

  // Ball of rep k: [holder or pass, from, to, t0, t1, kind] relative to the rep start.
  const flight = (r) => [['h', r.a, null, -99, 0.5], ['p', r.a, '4', 0.5, 0.85, 'Hand pass'], ['h', '4', null, 0.85, 1.0], ['p', '4', r.a, 1.0, 1.3, 'Hand pass'],
    ['h', r.a, null, 1.3, 1.7], ['p', r.a, r.c, 1.7, 2.0, 'Hand pass'], ['h', r.c, null, 2.0, 2.4], ['p', r.c, '8', 2.4, 2.75, 'Hand pass'], ['h', '8', null, 2.75, 2.85],
    ['p', '8', r.c, 2.85, 3.1, 'Hand pass'], ['h', r.c, null, 3.1, 3.3], ['s', r.c, null, 3.3, 3.75, 'Shot']];
  const ballAt = (k, t) => {
    const r = reps[k], u = t - r.T;
    if (k >= 3 && u < 0) {                                  // fed by the coach to the shooter of rep k-3 on the way back
      const s = reps[k - 3], v = t - s.T;
      if (v < 4.45) return null;
      if (v < 4.7) return { ...lerp(hand('CT', s.T + 4.45), hand(s.c, s.T + 4.7), (v - 4.45) / 0.25), kind: 'Coach feeds a ball' };
      return hand(s.c, t);
    }
    for (const [m, a, z, t0, t1, kind] of flight(r)) {
      if (u >= t1) continue;
      if (m === 'h') return hand(a, t);
      const A = hand(a, r.T + t0), v = (u - t0) / (t1 - t0);
      if (m === 'p') { const Z = hand(z, r.T + t1); return { ...lerp(A, Z, v), kind, line: [A, Z] }; }
      const Z = { x: GOAL[0] + 30, y: GOAL[1] - 4 }; return { ...lerp(A, Z, v), kind, line: [A, Z], lob: Math.sin(Math.PI * v) };
    }
    const fade = u - 3.75; return fade < 0.5 ? { x: GOAL[0] + 30, y: GOAL[1] - 4, op: 1 - fade / 0.5, kind: 'Shot' } : null;
  };

  const steps = ['1 hand passes to 4 at cone B and keeps running',
    '4 pops it straight back as 1 runs past',
    '1 hand passes to 5 coming off cone C, then joins the cone C line',
    'Next ball goes from cone A: two balls in play',
    '5 hand passes to 8 at cone D, 8 pops it back as 5 runs past',
    '5 shoots on the run',
    'The coach feeds 5 a ball on the way back to the cone A line',
    'Keep it flowing: swap 4 and 8 out regularly'];
  const stepStart = [S0, S0 + 1.0, S0 + 1.7, S0 + P, S0 + 2.4, S0 + 3.3, S0 + 4.4, S0 + 5.2];
  const notes = [[0, 'Lines at cones A and C, 4 and 8 on cones B and D'], [S0, 'Pass and keep running'], [S0 + 1.0, 'Take it on the run, never stop'],
    [S0 + 1.7, 'Time the run off the cone, meet the ball'], [S0 + P, 'Go when the first ball reaches cone C'], [S0 + 2.4, 'Give and go'],
    [S0 + 3.3, 'Strike it on the run, eyes on the target'], [S0 + 4.4, 'Shooters jog back to cone A'], [S0 + 5.2, 'Lots of involvements in one move'], [DUR - 0.5, '']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-3 78 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, stroke: '#fff', 'stroke-width': 3, fill: 'none' }, svg);
    // Goal on the top line: net behind, posts and crossbar.
    el('rect', { x: GOAL[0] - 98, y: Y0 - 30, width: 196, height: 30, fill: '#fff', 'fill-opacity': .18, stroke: '#ffffffaa', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, svg);
    el('line', { x1: GOAL[0] - 98, y1: Y0, x2: GOAL[0] + 98, y2: Y0, stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg);
    for (const dx of [-98, 98]) el('circle', { cx: GOAL[0] + dx, cy: Y0, r: 7, fill: '#fff', stroke: '#14181b', 'stroke-width': 2 }, svg);
    // Spare balls by the coach behind the goal.
    for (const [dx, dy] of [[-50, -8], [-36, 6], [-58, 10]]) el('circle', { cx: CT[0] + dx, cy: CT[1] + dy, r: 9, fill: '#fff', stroke: '#222', 'stroke-width': 2 }, svg);
    for (const L in CONE) {
      const [x, y] = CONE[L];
      el('ellipse', { cx: x + 3, cy: y + 14, rx: 17, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 20} L${x + 17},${y + 13} L${x - 17},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
      const t = el('text', { x, y: y + 9, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
      t.textContent = L;
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const coach = id[0] === 'C', g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      el('circle', { r: R, fill: coach ? '#14181b' : acc, stroke: '#fff', 'stroke-width': 3.5 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = coach ? 'C' : id;
      tok[id] = g;
    }
    const place = (t) => { for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const balls = reps.map(() => el('circle', { r: 11, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG));
    const putBalls = (t) => balls.forEach((b, k) => {
      const p = ballAt(k, t); b.setAttribute('opacity', p ? (p.op == null ? 1 : p.op) : 0);
      if (p) { b.setAttribute('cx', p.x); b.setAttribute('cy', p.y - 26 * (p.lob || 0)); b.setAttribute('r', 11 + 4 * (p.lob || 0)); }
    });
    if (opt.still) { place(0); putBalls(0); return {}; }
    const lines = reps.map(() => el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '10 8', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 230, y: 880, width: 300, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t); putBalls(t);
      let kind = '';
      reps.forEach((r, k) => {
        const p = ballAt(k, t), ln = lines[k];
        if (p && p.line) {
          const [A] = p.line; ln.setAttribute('d', `M${A.x},${A.y} L${p.x},${p.y}`); ln.setAttribute('opacity', 0.75);
        } else ln.setAttribute('opacity', 0);
        if (p && p.kind && (!kind || p.kind === 'Shot')) kind = p.kind;
      });
      kt.textContent = kind; kindG.setAttribute('opacity', kind ? 1 : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Pass & Shoot', sub: 'Give and go off cones B and D, shoot on the run', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Give and go off cones B and D, shoot on the run' }], build, posAt, players, dur: DUR };
})();
