(window.DrillEngines = window.DrillEngines || {})['631'] = (() => {

  // Zig Zag Solo & Pass (Clontarf warm-up). Layout from the game's picture (500 x 700 space, mapped by M):
  // start cone at the bottom with 1 in front and 3 behind, a cone out to the left, one out to the right,
  // and the far cone 30m away with 2 waiting. The player solos to the left cone, cuts, solos to the right
  // cone and kicks to the far end; the receiver runs onto it, solos back and hand passes to the next player.
  // The kicker follows on to the far cone, so the drill keeps cycling.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const M = (x, y) => ({ x: 380 + (x - 250) * 1.65, y: -20 + y * 1.45 });
  const CONES = [[275, 568], [123, 465], [383, 380], [255, 75]];
  const players = { P1: ['red', 275, 518, 1], P2: ['red', 255, 118, 2], P3: ['red', 275, 612, 3] };
  const ZIG = (t0) => [['m', t0, t0 + 1.5, [160, 505], [100, 478]], ['m', t0 + 1.5, t0 + 3.6, [250, 420], [415, 392]],
    ['m', t0 + 3.6, t0 + 6.2, [410, 300], [330, 150], [258, 118]]];
  const BACK = (t0) => [['m', t0, t0 + 0.65, [258, 165]], ['m', t0 + 0.65, t0 + 3.7, [272, 440]]];
  const segs = {
    P1: [...ZIG(0.4), ...BACK(11.3)],
    P2: [...BACK(4.2), ['m', 7.9, 9.4, [330, 520], [322, 600], [275, 614]]],
    P3: [['m', 1.0, 1.9, [275, 520]], ...ZIG(7.5).slice(0, 2), ['m', 11.1, 13.6, [410, 300], [330, 150], [300, 120]]],
  };
  // Ball: [from, to, t0, t1, kind].
  const passes = [['P1', 'P2', 3.85, 4.85, 'Kick pass'], ['P2', 'P3', 7.7, 8.0, 'Hand pass'], ['P3', 'P1', 10.95, 11.95, 'Kick pass']];
  const HOLD = [[0, 3.85, 'P1'], [4.85, 7.7, 'P2'], [8.0, 10.95, 'P3'], [11.95, 99, 'P1']];
  const steps = ['Solo diagonally to the cone on the left', 'Cut and solo diagonally to the cone on the right',
    'Kick pass to the receiver at the far cone', 'Receiver solos back and hand passes to the next player', 'Follow your kick to the far cone: keep it going'];
  const stepStart = [0, 1.9, 3.85, 4.85, 8.0];
  const lineNo = [1, 2, 3, 4, 4];
  const notes = [[0.4, 'Ball on the toe, eyes up'], [1.9, 'Sharp cut at the cone'], [3.85, 'Kick on the run'], [4.2, 'Receiver attacks the ball'],
    [4.85, 'Solo back, left and right foot'], [7.7, 'Pop it to the next player going'], [8.0, 'Kicker follows to the far cone'],
    [10.95, 'Next kick to the far cone'], [11.95, 'And again']];
  const DUR = 14.2;

  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
    let s = u * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return lerp(pts[i], pts[i + 1], L[i] ? c01(s / L[i]) : 1); s -= L[i]; }
    return pts[pts.length - 1];
  };
  const flow = (u, inS, outS) => {
    const a = 0.18, ai = inS ? a : 0, ao = outS ? a : 0, n = 1 - ai / 2 - ao / 2;
    if (u < ai) return (u * u) / (2 * ai) / n;
    if (u > 1 - ao) return 1 - ((1 - u) * (1 - u)) / (2 * ao) / n;
    return (u - ai / 2) / n;
  };
  // Chained runs keep their speed (no stop at the joins).
  const raw = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
    const ss = segs[id] || [];
    for (let i = 0; i < ss.length; i++) {
      const [, t0, t1, ...path] = ss[i]; if (t < t0) break;
      const prev = ss[i - 1], next = ss[i + 1];
      const inS = !prev || prev[2] < t0 - 0.01, outS = !next || next[1] > t1 + 0.01;
      // Round the corners a little so cuts at the cones read as a cut, not a stop.
      p = along([p, ...path.map(([x, y]) => ({ x, y }))], flow(c01((t - t0) / (t1 - t0)), inS, outS));
    }
    return p;
  };
  const posAt = (id, t) => { const p = raw(id, t); return M(p.x, p.y); };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-50 48 860 860' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    const mid = M(0, 350).y;
    el('line', { x1: -100, y1: mid, x2: W + 100, y2: mid, stroke: '#ffffff55', 'stroke-width': 3, 'stroke-dasharray': '14 12' }, svg);
    for (const [cx, cy] of CONES) { const { x, y } = M(cx, cy); el('path', { d: `M${x - 19},${y + 16} L${x},${y - 22} L${x + 19},${y + 16} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg); }
    const lab = (txt, cx, cy) => { const { x, y } = M(cx, cy); const t = el('text', { x, y, 'font-size': 21, 'font-weight': 700, fill: '#ffffffcc', 'font-family': 'DM Sans, sans-serif' }, svg); t.textContent = txt; };
    lab('Start', 300, 575); lab('30m', 290, 345);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 26, ry: 26, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 26, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 25, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    if (opt.still) {
      // Set-up picture with arrows for the direction only (Ken 2026-12-11): solo legs white, kick dashed yellow.
      place(0);
      const wm = el('marker', { id: 'hw', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#fff' }, wm);
      const arrow = (pts, o) => {
        const q = pts.map(([x, y]) => M(x, y));
        el('path', { d: 'M' + q.map((p) => `${p.x},${p.y}`).join(' L'), fill: 'none', 'stroke-linecap': 'round', ...o }, svg);
      };
      const W1 = { stroke: '#fff', 'stroke-width': 5, 'marker-end': 'url(#hw)' };
      const lbl = (txt, cx, cy) => { const { x, y } = M(cx, cy); const g = el('g', {}, svg), w = txt.length * 11 + 26;
        el('rect', { x: x - w / 2, y: y - 18, width: w, height: 34, rx: 17, fill: '#14181b', opacity: .85 }, g);
        const t = el('text', { x, y: y + 6, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = txt; };
      arrow([[255, 505], [150, 480]], W1);
      arrow([[145, 455], [355, 393]], W1);
      arrow([[385, 355], [278, 150]], { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '14 10', 'marker-end': 'url(#h)' });
      arrow([[236, 160], [248, 470]], { ...W1, 'stroke-dasharray': '3 11', 'stroke-width': 4.5 });
      lbl('Solo', 175, 525); lbl('Solo', 330, 440); lbl('Kick', 352, 250); lbl('Solo back', 180, 300);
      return {};
    }

    const arc = (A, Z, u, bow) => {
      const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy) || 1;
      const C = { x: mx - (dy / L) * bow, y: my + (dx / L) * bow };
      const q = (s) => ({ x: (1 - s) * (1 - s) * A.x + 2 * (1 - s) * s * C.x + s * s * Z.x, y: (1 - s) * (1 - s) * A.y + 2 * (1 - s) * s * C.y + s * s * Z.y });
      let d = `M${A.x},${A.y}`; for (let i = 1; i <= 24; i++) { const p = q((i / 24) * u); d += ` L${p.x},${p.y}`; }
      return { d, at: q(u) };
    };
    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': p[4] === 'Hand pass' ? 5 : 6, 'stroke-dasharray': p[4] === 'Hand pass' ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const soloG = el('g', { opacity: 0 }, svg);
    el('rect', { width: 64, height: 32, rx: 16, x: -32, y: -16, fill: '#14181b', opacity: .85 }, soloG);
    const st = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, soloG); st.textContent = 'Solo';

    const renderAt = (t) => {
      place(t);
      let b = null, lift = 0, kind = null;
      passes.forEach(([a, z, t0, t1, k], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(posAt(a, t0)), Z = hand(posAt(z, t1)), u = c01((t - t0) / (t1 - t0));
        if (k === 'Kick pass') { const r = arc(A, Z, u, 40); e.setAttribute('d', r.d); if (u < 1) { b = r.at; lift = Math.sin(Math.PI * u); } }
        else { const pt = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`); if (u < 1) b = pt; }
        if (t <= t1 + 0.35) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
      });
      soloG.setAttribute('opacity', 0);
      if (!b) for (const [t0, t1, id] of HOLD) if (t >= t0 && t < t1) {
        const p = posAt(id, t), q = posAt(id, t + 0.05), moving = Math.hypot(q.x - p.x, q.y - p.y) > 2;
        b = hand(p);
        // Solo: the ball drops to the toe and back up every 0.8 s while the player is on the move.
        if (moving) {
          const ph = ((t - t0) % 0.8) / 0.8, dip = ph < 0.4 ? Math.sin(Math.PI * ph / 0.4) : 0;
          b = { x: b.x - dip * 6, y: b.y + dip * 34 };
          soloG.setAttribute('transform', `translate(${p.x},${p.y + 46})`); soloG.setAttribute('opacity', 1);
        }
      }
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 70); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 43);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      ballG.setAttribute('opacity', b ? 1 : 0);
      if (b) {
        ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 40); ball.setAttribute('r', 13 + lift * 7);
        shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9); shadow.setAttribute('opacity', 0.3 - lift * 0.15);
      }
      let s = 0; stepStart.forEach((st2, i) => { if (t >= st2) s = i; });
      let n = ''; notes.forEach(([st2, x]) => { if (t >= st2) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Zig Zag Solo & Pass', sub: 'Solo the zig zag, kick, follow your pass', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Solo the zig zag, kick, follow your pass' }], build, posAt, players };
})();
