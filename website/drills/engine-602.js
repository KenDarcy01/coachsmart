(window.DrillEngines = window.DrillEngines || {})['602'] = (() => {

  // Hand Pass Team Game (CoachSmart library, football). Two small pitches side by side, 2 v 2 on each, no keepers,
  // hand pass only. Score by hand passing the ball through the cone goal you attack. On Pitch 1 club colour attack
  // right, white left; Pitch 2 plays the same pattern the other way. After a score the other team collects the ball
  // behind the goal and goes again. Play never stops; receivers run onto every pass.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Layout follows the original card (card px * 1.75, shifted).
  const PX0 = 44, PX1 = 681, PY0 = 130, PY1 = 728, MID = 429;
  const CONES = [[221, 335], [536, 650]]; // goal posts (y) on both side lines, Pitch 1 then Pitch 2
  const players = {
    G3: ['red', 179, 286, '3'], W3: ['white', 196, 337, '3'], G4: ['red', 450, 223, '4'], W4: ['white', 473, 272, '4'],
    W1: ['white', 168, 527, '1'], G1: ['red', 168, 583, '1'], W2: ['white', 457, 562, '2'], G2: ['red', 506, 543, '2'],
  };
  // Pitch 1 script. Pitch 2 plays it mirrored left-right with the colours swapped, a beat later.
  const S1 = {
    G3: [[0, 179, 286], [0.9, 230, 292], [1.6, 340, 305], [2.5, 460, 318], [3.1, 585, 292], [3.6, 640, 310], [4.3, 600, 350], [5.2, 470, 375], [6.2, 360, 382],
      [7.2, 250, 378], [8.2, 170, 362], [9.2, 135, 335], [10.3, 210, 322], [11.4, 320, 300], [12.4, 430, 300]],
    G4: [[0, 450, 223], [1.0, 500, 205], [1.7, 540, 215], [2.5, 520, 250], [3.3, 560, 200], [4.2, 590, 215], [5.0, 480, 280], [6.0, 380, 292], [7.0, 280, 292],
      [7.8, 205, 282], [8.5, 130, 262], [9.3, 58, 292], [10.0, 120, 250], [11.4, 250, 232], [12.4, 360, 230]],
    W3: [[0, 196, 337], [1.0, 250, 335], [1.8, 360, 342], [2.6, 470, 355], [3.2, 575, 335], [3.8, 625, 320], [4.5, 560, 310], [5.3, 470, 300], [6.3, 350, 305],
      [7.3, 240, 310], [8.0, 160, 300], [8.6, 112, 296], [9.4, 165, 236], [10.4, 280, 250], [11.4, 380, 300], [12.4, 470, 330]],
    W4: [[0, 473, 272], [1.0, 520, 248], [1.8, 565, 255], [2.6, 600, 300], [3.4, 650, 370], [4.0, 690, 300], [4.5, 640, 255], [5.3, 530, 240], [6.0, 440, 238],
      [6.9, 330, 230], [7.6, 250, 222], [8.4, 190, 240], [9.2, 230, 300], [10.2, 330, 280], [11.4, 440, 262], [12.4, 540, 262]],
  };
  const SPOT1 = { GR: [712, 282], GL: [16, 282] };
  const PASS1 = [['G3', 'G4', 1.0, 1.35], ['G4', 'G3', 2.15, 2.5], ['G3', 'GR', 3.05, 3.45, 'Score!'], ['GR', 'W4', 3.75, 4.0, ''],
    ['W4', 'W3', 4.3, 4.6], ['W3', 'W4', 5.6, 5.95], ['W4', 'W3', 6.9, 7.25], ['W3', 'GL', 7.9, 8.3, 'Score!'], ['GL', 'G4', 9.0, 9.3, ''], ['G4', 'G3', 9.9, 10.3],
    ['G3', 'G4', 11.0, 11.35]];
  const MAP = { G3: 'W2', G4: 'W1', W3: 'G2', W4: 'G1' }, DY = 315, MX = 725, D2 = 0.5;
  const KF = {}, SPOT = {}, PASS = [];
  for (const id in S1) { KF[id] = S1[id]; KF[MAP[id]] = S1[id].map(([t, x, y]) => [t + D2, MX - x, y + DY]); }
  for (const k in SPOT1) { SPOT[k + '1'] = SPOT1[k]; SPOT[(k === 'GR' ? 'GL' : 'GR') + '2'] = [MX - SPOT1[k][0], SPOT1[k][1] + DY]; }
  const ren = (id, n) => (SPOT1[id] ? (n === 1 ? id + '1' : (id === 'GR' ? 'GL' : 'GR') + '2') : n === 1 ? id : MAP[id]);
  const BALLS = [{ first: 'G3', passes: PASS1.map(([a, b, t0, t1, k]) => [ren(a, 1), ren(b, 1), t0, t1, k]) },
    { first: 'W2', passes: PASS1.map(([a, b, t0, t1, k]) => [ren(a, 2), ren(b, 2), t0 + D2, t1 + D2, k]) }];
  const DUR = 12.4;
  const steps = ['2 v 2 on each pitch, hand pass only, no keepers', 'Give and go to get past your marker', 'Score by hand passing through the goal',
    'The other team collects it behind the goal and goes again', 'First team to 3 wins, then winners play winners'];
  const lineNo = [1, 2, 2, 3, 4];
  const stepStart = [0, 1.0, 3.0, 3.8, 8.0];
  const notes = [[0.3, 'Pass and move'], [2.15, 'Back to 3 on the run'], [3.05, 'Hand pass it through the cones'], [3.8, 'Collect and go again straight away'],
    [5.6, 'Keep it moving'], [7.9, 'Score!'], [9.0, 'Back the other way']];

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const curve = (k, t) => {
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    if (t >= k[k.length - 1][0]) { const z = k[k.length - 1]; return { x: z[1], y: z[2] }; }
    let i = 0; while (k[i + 1][0] < t) i++;
    const P = (j) => k[Math.max(0, Math.min(k.length - 1, j))];
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), dt = p2[0] - p1[0], u = (t - p1[0]) / dt;
    const m1 = (c) => (p2[c] - p0[c]) / Math.max(0.001, p2[0] - p0[0]) * dt, m2 = (c) => (p3[c] - p1[c]) / Math.max(0.001, p3[0] - p1[0]) * dt;
    const h = (c) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1(c) + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2(c); };
    return { x: h(1), y: h(2) };
  };
  const basePos = (id, t) => {
    const p = curve(KF[id], t);
    if (S1[id]) return p;
    // Pitch 2 starts from the card's positions and settles into the pattern over the first second and a bit.
    const pic = { x: players[id][1], y: players[id][2] };
    return lerp(pic, p, ease(c01(t / 1.4)));
  };
  // Markers and runners come close all the time: a small push keeps tokens from overlapping.
  const FPS = 30, NF = Math.ceil(DUR * FPS) + 2, IDS = Object.keys(players), SIM = {};
  IDS.forEach((id) => { SIM[id] = []; });
  {
    const off = IDS.map(() => ({ x: 0, y: 0 }));
    for (let f = 0; f < NF; f++) {
      const t = f / FPS, b = IDS.map((id) => basePos(id, t));
      off.forEach((o) => { o.x *= 0.92; o.y *= 0.92; });
      for (let it = 0; it < 5; it++) for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
        const ax = b[i].x + off[i].x, ay = b[i].y + off[i].y, bx = b[j].x + off[j].x, by = b[j].y + off[j].y;
        let dx = ax - bx, dy = ay - by; const d = Math.hypot(dx, dy);
        if (d >= 64) continue;
        if (d < 0.01) { dx = 0; dy = 1; }
        const k = (64 - d) / 2 * 0.6 / (d || 1);
        off[i].x += dx * k; off[i].y += dy * k; off[j].x -= dx * k; off[j].y -= dy * k;
      }
      IDS.forEach((id, i) => SIM[id].push({ x: b[i].x + off[i].x, y: b[i].y + off[i].y }));
    }
  }
  const posAt = (id, t) => {
    if (SPOT[id]) return { x: SPOT[id][0], y: SPOT[id][1] };
    const u = Math.max(0, Math.min(NF - 1.001, t * FPS)), f = Math.floor(u);
    return lerp(SIM[id][f], SIM[id][f + 1], u - f);
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });
  const hp = (id, t) => (SPOT[id] ? posAt(id, t) : hand(posAt(id, t)));

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-28 40 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: PX0, y: PY0, width: PX1 - PX0, height: PY1 - PY0, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
    el('line', { x1: PX0, y1: MID, x2: PX1, y2: MID, stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '10 8' }, svg);
    const tx = (x, y, s) => { const e = el('text', { x, y, 'font-size': 22, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg); e.textContent = s; };
    tx(64, 160, 'Pitch 1'); tx(64, 462, 'Pitch 2');
    // Goals: a cone each side of the mouth, on both side lines.
    for (const [y0, y1] of CONES) for (const x of [PX0, PX1]) {
      el('line', { x1: x, y1: y0, x2: x, y2: y1, stroke: '#FFD400', 'stroke-width': 6, opacity: .55 }, svg);
      for (const y of [y0, y1]) {
        el('ellipse', { cx: x + 3, cy: y + 16, rx: 18, ry: 5, fill: '#000', opacity: .2 }, svg);
        el('path', { d: `M${x - 17},${y + 16} L${x},${y - 20} L${x + 17},${y + 16} z`, fill: '#FF7A00', stroke: '#c85a00', 'stroke-width': 2 }, svg);
      }
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: k === 'red' ? acc : '#f1f4f8', stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: k === 'white' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const bEls = BALLS.map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));

    if (opt.still) { place(0); BALLS.forEach((bl, i) => { const p = hand(posAt(bl.first, 0)); bEls[i].b.setAttribute('cx', p.x); bEls[i].b.setAttribute('cy', p.y); bEls[i].sh.setAttribute('opacity', 0); }); return {}; }

    const passEls = [];
    BALLS.forEach((bl) => bl.passes.forEach((p) => { if (p[4] !== '') passEls.push({ p, e: el('path', { stroke: '#FFD400', 'stroke-width': p[4] ? 6 : 5, 'stroke-dasharray': p[4] ? null : '14 10', 'marker-end': 'url(#h)', opacity: 0 }, trails) }); }));
    const kindEls = BALLS.map(() => { const g = el('g', { opacity: 0 }, svg); return { g, r: el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, g), t: el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, g) }; });

    const renderAt = (t) => {
      place(t);
      BALLS.forEach((bl, i) => {
        let at = hand(posAt(bl.first, t)), kind = null;
        for (const [f, to, t0, t1, k] of bl.passes) {
          if (t < t0) break;
          const A = hp(f, t0), Z = hp(to, t1), u = c01((t - t0) / (t1 - t0));
          at = t < t1 ? lerp(A, Z, u) : hp(to, t);
          if (k && t <= t1 + 0.9) kind = { k, x: Math.max(80, Math.min(680, Z.x)), y: Z.y };
        }
        bEls[i].b.setAttribute('cx', at.x); bEls[i].b.setAttribute('cy', at.y); bEls[i].sh.setAttribute('cx', at.x + 3); bEls[i].sh.setAttribute('cy', at.y + 9);
        const K = kindEls[i];
        if (kind) { K.t.textContent = kind.k; const w = kind.k.length * 13 + 30; K.r.setAttribute('x', kind.x - w / 2); K.r.setAttribute('y', kind.y - 72); K.r.setAttribute('width', w); K.t.setAttribute('x', kind.x); K.t.setAttribute('y', kind.y - 45); K.g.setAttribute('opacity', 1); }
        else K.g.setAttribute('opacity', 0);
      });
      for (const { p: [f, to, t0, t1], e } of passEls) {
        if (t < t0 || t > t1 + 1.2) { e.setAttribute('opacity', 0); continue; }
        const A = hp(f, t0), Z = hp(to, t1), q = lerp(A, Z, c01((t - t0) / (t1 - t0)));
        e.setAttribute('d', `M${A.x},${A.y} L${q.x},${q.y}`);
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.6) / 0.4));
      }
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Hand Pass Team Game', sub: '2 v 2, hand pass only, pass it through the goal', code: 'Football',
    phases: [{ n: 1, label: '', sub: '2 v 2, hand pass only, pass it through the goal' }], build, posAt, players, dur: DUR };
})();
