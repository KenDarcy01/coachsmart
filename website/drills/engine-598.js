(window.DrillEngines = window.DrillEngines || {})['598'] = (() => {

  // Tackle Bags (CoachSmart library, football). Laid out as the original card: a line of 8 at the start cone, two coaches
  // holding tackle bags in the middle, an end cone at the bottom. Each player bounces, bursts through the gap between
  // the bags with the ball tight to the chest, solos round the end cone and races back up the right, soloing, to the back
  // of the line. The next player goes as soon as the one ahead is through the bags.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 70, X1 = 682, Y0 = 150, Y1 = 790, R = 20;
  const START = [380, 280], END = [380, 721], BAGS = [[291, 496, -32], [341, 496, 32]], COACH = [[268, 530], [364, 530]];
  // Waiting spots as on the card: 1 and 2 in front of the row; the row reads 6 5 3 4 7 8.
  const SLOTS = [[316, 271], [316, 229], [314, 186], [360, 186], [268, 186], [222, 186], [406, 186], [452, 186]];
  const G = 1.1, S0 = 0.6, N = 8, DUR = 11.6;
  const ids = ['1', '2', '3', '4', '5', '6', '7', '8'];
  const players = Object.fromEntries(ids.map((id) => [id, ['red']]));
  const RUN = [[0, 316, 271], [0.4, 316, 335], [0.85, 316, 450], [1.05, 316, 496], [1.25, 318, 545], [1.6, 325, 640], [1.95, 345, 745], [2.2, 395, 768],
    [2.45, 432, 715], [2.9, 438, 580], [3.35, 438, 430], [3.75, 446, 300]];
  const BURST = 1.05, BOUNCE = 0.4, SOLOS = [1.8, 2.6, 3.2];

  const kf = Object.fromEntries(ids.map((id) => [id, []]));
  const key = (id, t, x, y) => { const k = kf[id], l = k[k.length - 1]; if (l && Math.abs(l[0] - t) < 1e-6) { l[1] = x; l[2] = y; return; } k.push([t, x, y]); };
  const reps = [];
  {
    // Minimal moves, as a real line would: when one goes, the next steps up to the cone, the one after comes out of the
    // row to second place, and returners fill the gap left in the row.
    ids.forEach((id, i) => key(id, 0, ...SLOTS[i]));
    let s0 = '1', s1 = '2';
    const row = ids.slice(2).map((id, i) => ({ id, spot: i + 2 }));   // waiting in the row, in turn order
    const free = [];
    const ev = [];
    for (let t = S0; t < DUR; t += G) ev.push([t, 'go']);
    for (let i = 0; i < ev.length; i++) {
      ev.sort((x, y) => x[0] - y[0]);
      const [t, e, id] = ev[i];
      if (e === 'go') {
        if (!s0) continue;
        const a = s0; reps.push({ T: t, id: a });
        RUN.forEach(([u, x, y]) => key(a, t + u, x, y));
        ev.push([t + RUN[RUN.length - 1][0], 'back', a]);
        s0 = s1; if (s0) { key(s0, t + 0.15, ...SLOTS[1]); key(s0, t + 0.65, ...SLOTS[0]); }
        const nx = row.shift(); s1 = nx ? nx.id : null;
        if (nx) {
          const [x, y] = SLOTS[nx.spot]; key(nx.id, t + 0.3, x, y);
          if (x !== 314) key(nx.id, t + 0.55, x + (316 - x) * 0.3, 234);
          key(nx.id, t + 0.95, ...SLOTS[1]);
          free.push(nx.spot);
        }
      } else {
        const sp = free.shift(); row.push({ id, spot: sp });
        const [sx, sy] = SLOTS[sp];
        if (sx < 420) { key(id, t + 0.3, 495, 145); key(id, t + 0.35 + (495 - sx) / 420, sx, 138); key(id, t + 0.55 + (495 - sx) / 420, sx, sy); }
        else key(id, t + 0.45, sx, sy);
      }
    }
    for (const id of ids) kf[id].sort((a, b) => a[0] - b[0]);
  }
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
  // Each player carries a ball: in the hand, tight to the chest through the bags, down to the ground or foot for a bounce or solo.
  const ballAt = (id, t) => {
    const p = posAt(id, t), r = [...reps].reverse().find((x) => x.id === id && t >= x.T);
    let b = { x: p.x + 15, y: p.y - 13 };
    if (!r) return b;
    const u = t - r.T;
    if (Math.abs(u - BURST) < 0.3) b = { x: p.x + 4, y: p.y - 6 };           // tight in through the bags
    const touches = [[BOUNCE, 0, 34], ...SOLOS.map((s) => [s, 1, 26])];
    for (const [s, solo, d] of touches) {
      const v = (u - s) / 0.3; if (v > 0 && v < 1) { const w = Math.sin(Math.PI * v), q = posAt(id, t + 0.12); const dx = q.x - p.x, dy = q.y - p.y, n = Math.hypot(dx, dy) || 1;
        const g = { x: p.x + dx / n * d, y: p.y + dy / n * d }; return { x: b.x + (g.x - b.x) * w, y: b.y + (g.y - b.y) * w, down: w }; }
    }
    return b;
  };
  const moveAt = (t) => {
    let best = null;
    for (const r of reps) {
      const u = t - r.T; if (u < 0 || u > RUN[RUN.length - 1][0]) continue;
      if (Math.abs(u - BOUNCE - 0.15) < 0.25) best = best || 'Bounce';
      if (Math.abs(u - BURST) < 0.3) best = 'Burst!';
      for (const s of SOLOS) if (Math.abs(u - s - 0.15) < 0.25) best = best || 'Solo';
    }
    return best;
  };

  const steps = ['The first player runs out and bounces the ball',
    'Burst through the gap between the tackle bags',
    'The next player goes as soon as the one ahead is through',
    'Solo round the end cone',
    'Race back up the side, soloing, to the back of the line'];
  const stepStart = [S0, S0 + 0.85, S0 + G, S0 + 1.6, S0 + 2.4];
  const notes = [[0, 'One ball each, line up behind the start cone'], [S0, 'Bounce on the way out'], [S0 + 0.85, 'Ball tight to the chest, push through'],
    [S0 + G, 'Keep the line moving'], [S0 + 1.6, 'Keep the pace up round the cone'], [S0 + 2.4, 'It’s a race back'], [DUR - 0.5, '']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-4 90 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, stroke: '#fff', 'stroke-width': 3, fill: 'none' }, svg);
    for (const [x, y] of [START, END]) {
      el('ellipse', { cx: x + 3, cy: y + 14, rx: 17, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 20} L${x + 17},${y + 13} L${x - 17},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const bagEls = BAGS.map(([x, y, a]) => {
      const g = el('g', { transform: `translate(${x},${y}) rotate(${a})` }, svg);
      el('rect', { x: -21, y: -12, width: 42, height: 24, rx: 7, fill: '#c62828', stroke: '#14181b', 'stroke-width': 2.5 }, g);
      el('line', { x1: -10, y1: -12, x2: -10, y2: 12, stroke: '#14181b', 'stroke-width': 1.5, opacity: .5 }, g);
      el('line', { x1: 10, y1: -12, x2: 10, y2: 12, stroke: '#14181b', 'stroke-width': 1.5, opacity: .5 }, g);
      return g;
    });
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    for (const [x, y] of COACH) {
      const g = el('g', { transform: `translate(${x},${y})` }, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      el('circle', { r: R, fill: '#14181b', stroke: '#fff', 'stroke-width': 3.5 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = 'C';
    }
    const tok = {}, balls = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      el('circle', { r: R, fill: acc, stroke: '#fff', 'stroke-width': 3.5 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = id; tok[id] = g;
      balls[id] = el('circle', { r: 10, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    }
    const place = (t) => {
      for (const id of ids) {
        const p = posAt(id, t), b = ballAt(id, t);
        tok[id].setAttribute('transform', `translate(${p.x},${p.y})`);
        balls[id].setAttribute('cx', b.x); balls[id].setAttribute('cy', b.y); balls[id].setAttribute('r', 10 - 2 * (b.down || 0));
      }
      // The coaches give a little as each player bursts through, then square the bags up again.
      let push = 0; for (const r of reps) { const v = 1 - Math.abs(t - r.T - BURST) / 0.25; if (v > push) push = v; }
      BAGS.forEach(([x, y, a], i) => bagEls[i].setAttribute('transform', `translate(${x + (i ? 6 : -6) * push},${y + 4 * push}) rotate(${a + (i ? 14 : -14) * push})`));
    };
    if (opt.still) { place(0); return {}; }
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 270, y: 880, width: 220, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const renderAt = (t) => {
      place(t);
      const k = moveAt(t); kt.textContent = k || ''; kindG.setAttribute('opacity', k ? 1 : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Tackle Bags', sub: 'Bounce, burst through the bags, solo round and race back', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Bounce, burst through the bags, solo round and race back' }], build, posAt, players, dur: DUR };
})();
