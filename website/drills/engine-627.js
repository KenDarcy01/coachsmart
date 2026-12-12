(window.DrillEngines = window.DrillEngines || {})['627'] = (() => {

  // 3 Player Handpass Weave (Clontarf football), laid out as the original card: three start cones at the bottom
  // (1 left, 2 middle, 3 right), three end cones at the top, groups of 3 queued behind the start cones.
  // 2 hand passes to 3 and loops behind 3; 3 cuts in, passes to 1 and loops behind 1; 1 cuts in and passes to 2
  // coming in off the right, who carries on and finishes over the end line. The group runs back round the outside
  // to the back of the queue; the next group goes when the one in front is halfway up.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X = { 1: 170, 2: 380, 3: 590 }, S = 750, R1 = 860, R2 = 925, G = 4.2, DUR = 18;
  // Keyframes [t, x, y] from the moment the group sets off. Role 2 starts with the ball in the middle.
  const KF = {
    2: [[0, 380, 750], [1.0, 380, 662], [1.4, 470, 690], [1.9, 575, 655], [2.6, 600, 560], [3.1, 575, 480], [3.4, 545, 438], [4.2, 430, 320], [4.8, 390, 232],
      [5.25, 300, 196], [5.75, 150, 222], [6.2, 95, 300], [8.3, 95, 860], [8.7, 140, 950], [9.3, 330, 950], [9.8, 380, 862]],
    3: [[0, 590, 750], [1.0, 590, 664], [1.4, 540, 622], [1.9, 470, 580], [2.3, 360, 600], [2.75, 240, 568], [3.4, 180, 450], [4.2, 175, 345], [4.8, 182, 300],
      [5.3, 45, 330], [9.0, 45, 860], [9.8, 170, 862]],
    1: [[0, 170, 750], [1.0, 172, 664], [1.9, 190, 572], [2.7, 300, 478], [3.3, 405, 432], [3.7, 470, 455], [4.2, 590, 415], [4.8, 610, 330],
      [5.3, 712, 350], [8.6, 712, 880], [9.8, 590, 862]],
  };
  const PASSES = [[1.0, 1.3, 2, 3, 'Hand pass'], [1.9, 2.2, 3, 1, 'Hand pass'], [3.3, 3.6, 1, 2, 'Hand pass']];
  const FINISH = [4.55, 4.95], GOAL = { x: 380, y: 140 };
  // Group g (players g1, g2, g3) sets off at START[g]; before that it steps up the queue.
  const START = [[0, G * 3], [G, G * 4], [G * 2, G * 5]];
  const ROW0 = [S, R1, R2];
  const STEPS = [[], [[G - 1.2, G - 0.4, R1, S]], [[G - 1.2, G - 0.4, R2, R1], [2 * G - 1.2, 2 * G - 0.4, R1, S]]];
  const ids = [], players = {};
  for (let g = 0; g < 3; g++) for (const r of [1, 2, 3]) { const id = 'G' + g + r; ids.push(id); players[id] = ['red']; }
  const cr = (k, t) => {
    let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++;
    const a = k[Math.max(0, i - 1)], b = k[i], c = k[i + 1], d = k[Math.min(k.length - 1, i + 2)];
    const u = Math.max(0, Math.min(1, (t - b[0]) / (c[0] - b[0]))), u2 = u * u, u3 = u2 * u;
    const f = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
    return { x: f(a[1], b[1], c[1], d[1]), y: f(a[2], b[2], c[2], d[2]) };
  };
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  // Sides swap every run (3 finishes on the left, 1 on the right), so roles 1 and 3 swap for the next run.
  const sw = (r) => (r === 1 ? 3 : r === 3 ? 1 : 2);
  const roleAt = (id, t) => {
    const g = +id[1]; let r = +id[2];
    START[g].forEach((s0, k) => { if (t > s0 + 9.8) r = sw(r); });
    return r;
  };
  const posAt = (id, t) => {
    const g = +id[1];
    for (const s0 of START[g]) if (t >= s0 && t <= s0 + 9.8) return cr(KF[roleAt(id, t)], t - s0);
    const x = X[roleAt(id, t)];
    // In the queue: before the first run step up as listed; after a run wait at the front row behind the start line,
    // then step up to the start line just before the next run.
    const done = START[g].filter((s0) => t > s0 + 9.8);
    let y = ROW0[g];
    if (!done.length) { for (const [t0, t1, from, to] of STEPS[g]) if (t >= t0) y = from + (to - from) * ease(c01((t - t0) / (t1 - t0))); }
    else {
      y = R1;
      const next = START[g].find((s0) => s0 > done[done.length - 1]);
      if (next != null && t >= next - 1.2) y = R1 + (S - R1) * ease(c01((t - (next - 1.2)) / 0.8));
    }
    return { x, y };
  };
  const who = (g, r, s0) => ids.find((id) => +id[1] === g && roleAt(id, s0 + 0.01) === r);
  const hand = (p) => ({ x: p.x + 18, y: p.y - 20 });
  const steps = ['Groups of 3 abreast: 2 in the middle has the ball', '2 hand passes to 3 and loops behind 3',
    '3 cuts in, hand passes to 1 and loops behind 1', '1 cuts in and hand passes to 2 coming in off the right',
    '2 finishes over the end line', 'Back round the outside to the queue; the next 3 go at halfway'];
  const stepStart = [0, 1.0, 1.9, 3.3, 4.4, 4.95];
  const notes = [[0, 'Run in a line, ball in the middle'], [1.0, 'Pass in front of the runner'], [1.9, 'Take it in stride, never stop'],
    [3.3, 'Loop behind the player you passed to'], [4.55, 'Finish at pace'], [5.3, 'Keep the groups coming'], [DUR - 1, '']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-55 105 870 870' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('line', { x1: 120, y1: 140, x2: 640, y2: 140, stroke: '#ffffff99', 'stroke-width': 3, 'stroke-dasharray': '12 10' }, svg);
    const cone = (x, y) => {
      el('ellipse', { cx: x + 3, cy: y + 18, rx: 20, ry: 6, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 22} L${x + 18},${y + 16} L${x - 18},${y + 16} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    };
    for (const r of [1, 2, 3]) { cone(X[r], 178); cone(X[r], 805); }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {}, lbl = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      const t = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = id[2]; lbl[id] = t;
      tok[id] = g;
    }
    const place = (t) => { for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); const r = String(roleAt(id, t)); if (lbl[id].textContent !== r) lbl[id].textContent = r; } };
    const balls = [0, 1, 2].map(() => el('circle', { r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG));
    if (opt.still) {
      // Set-up only, no arrows (Ken 2026-12-11).
      place(0);
      [0, 1, 2].forEach((g) => { const h = hand(posAt('G' + g + '2', 0)); balls[g].setAttribute('cx', h.x); balls[g].setAttribute('cy', h.y); });
      return {};
    }
    const lines = [0, 1, 2].map(() => el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '12 9', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const renderAt = (t) => {
      place(t);
      let kind = null;
      [0, 1, 2].forEach((g) => {
        const b = balls[g], ln = lines[g];
        // which run of this group is current (or the last one done)
        let s0 = START[g][0]; for (const s of START[g]) if (t >= s) s0 = s;
        const rt = t - s0;
        const P = (r) => who(g, r, s0);
        let at = hand(posAt(t >= s0 ? P(2) : who(g, 2, t), t)), show = 1;
        ln.setAttribute('opacity', 0);
        if (t >= s0) {
          let holder = 2;
          for (const [a, z, f, to, k] of PASSES) {
            if (rt < a) break;
            const A = hand(posAt(P(f), s0 + a)), Z = hand(posAt(P(to), s0 + z)), u = c01((rt - a) / (z - a));
            holder = to;
            if (rt < z) { at = { x: A.x + (Z.x - A.x) * u, y: A.y + (Z.y - A.y) * u }; holder = 0; ln.setAttribute('d', `M${A.x},${A.y} L${at.x},${at.y}`); ln.setAttribute('opacity', .8); kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 }; }
            else if (rt < z + 0.5) { ln.setAttribute('d', `M${A.x},${A.y} L${Z.x},${Z.y}`); ln.setAttribute('opacity', .8 * (1 - (rt - z) / 0.5)); }
          }
          if (holder) at = hand(posAt(P(holder), t));
          if (rt >= FINISH[0] && rt <= 9.8) {
            const A = hand(posAt(P(2), s0 + FINISH[0])), u = c01((rt - FINISH[0]) / (FINISH[1] - FINISH[0]));
            at = { x: A.x + (GOAL.x - A.x) * u, y: A.y + (GOAL.y - A.y) * u };
            if (u < 1) kind = { k: 'Finish', x: (A.x + GOAL.x) / 2, y: (A.y + GOAL.y) / 2 };
            show = rt < FINISH[1] + 0.4 ? 1 : 0;
            if (rt > 9.0) { at = hand(posAt(P(2), t)); show = 1; }
          }
        }
        b.setAttribute('cx', at.x); b.setAttribute('cy', at.y); b.setAttribute('opacity', show);
      });
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2 + 60); kindR.setAttribute('y', kind.y - 30); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x + 60); kindT.setAttribute('y', kind.y - 3);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let rt = t % G; if (rt < 0.8 && t >= G) rt += G;
      let s = 0; stepStart.forEach((st, i) => { if (rt >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '3 Player Handpass Weave', sub: 'Pass and loop behind the receiver, finish over the line', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Pass and loop behind the receiver, finish over the line' }], build, posAt, players, dur: DUR };
})();
