(window.DrillEngines = window.DrillEngines || {})['604'] = (() => {

  // Dynamite (CoachSmart library, football). Two teams play a hand passing game in a small square inside a pitch with
  // a goal at each end. On the coach's whistle the team with the ball breaks out of the square and attacks the goal
  // the other team defends; the other team turns and defends it. Club colour defend the top goal, white the bottom.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Layout follows the original card (card px * 1.2, shifted).
  const PX0 = 44, PX1 = 716, PY0 = 130, PY1 = 718;
  const GOALS = [[271, 444, PY0], [285, 450, PY1]];
  const SQ = [[226, 296], [481, 296], [226, 533], [481, 533]];
  const players = {
    G1: ['red', 366, 340, '1'], G3: ['red', 225, 412, '3'], G2: ['red', 440, 414, '2'], G4: ['red', 355, 522, '4'],
    W7: ['white', 312, 364, '7'], W5: ['white', 438, 364, '5'], W8: ['white', 265, 468, '8'], W6: ['white', 408, 468, '6'],
  };
  const KF = {
    W6: [[0, 408, 468], [1.0, 440, 500], [2.0, 452, 452], [3.0, 432, 402], [3.6, 452, 432], [4.5, 420, 478], [5.6, 380, 505], [6.6, 330, 470], [7.4, 370, 510], [8.4, 420, 560], [9.4, 452, 618], [10.4, 452, 598], [11.2, 442, 578]],
    W8: [[0, 265, 468], [0.85, 290, 445], [1.6, 300, 420], [2.6, 262, 452], [3.6, 252, 500], [4.6, 292, 505], [5.6, 262, 470], [6.6, 282, 400], [7.4, 290, 472], [8.4, 296, 548], [9.4, 268, 606], [10.4, 262, 590], [11.2, 270, 570]],
    W7: [[0, 312, 364], [1.0, 290, 330], [1.95, 310, 352], [2.6, 340, 330], [3.6, 302, 320], [4.6, 332, 352], [5.6, 382, 340], [6.6, 422, 352], [7.4, 420, 432], [8.4, 440, 518], [9.4, 430, 588], [10.4, 420, 568], [11.2, 410, 548]],
    W5: [[0, 438, 364], [1.0, 460, 340], [2.0, 446, 330], [2.95, 412, 346], [3.6, 396, 330], [4.6, 442, 362], [5.6, 462, 402], [6.6, 452, 332], [7.4, 472, 432], [8.4, 512, 500], [9.4, 545, 578], [10.4, 560, 568], [11.2, 552, 548]],
    G1: [[0, 366, 340], [1.0, 340, 318], [2.0, 362, 332], [3.0, 382, 352], [4.0, 402, 372], [5.0, 362, 330], [6.0, 330, 330], [6.75, 346, 348], [7.3, 352, 405], [7.9, 345, 470], [8.6, 330, 560], [9.4, 322, 622], [10.2, 302, 600], [11.2, 292, 570]],
    G2: [[0, 440, 414], [1.0, 420, 440], [2.0, 410, 472], [3.0, 442, 472], [4.0, 442, 462], [5.0, 462, 452], [6.0, 452, 472], [7.0, 462, 482], [7.6, 520, 530], [8.2, 560, 580], [8.9, 522, 630], [9.6, 502, 660], [10.4, 520, 622], [11.2, 520, 592]],
    G3: [[0, 225, 412], [1.0, 250, 422], [2.0, 265, 392], [3.0, 272, 380], [4.0, 250, 422], [5.0, 260, 412], [5.85, 282, 392], [6.5, 252, 380], [7.3, 230, 470], [8.0, 200, 560], [8.8, 205, 640], [9.6, 238, 672], [10.4, 228, 632], [11.2, 218, 602]],
    G4: [[0, 355, 522], [1.0, 330, 502], [2.0, 322, 482], [3.0, 302, 472], [4.0, 322, 482], [4.8, 342, 488], [5.5, 342, 500], [6.2, 362, 470], [7.0, 382, 482], [7.8, 400, 540], [8.5, 420, 600], [9.0, 412, 640], [9.5, 396, 662], [10.2, 390, 632], [11.2, 380, 602]],
  };
  const SPOT = { GOAL: [367, 738] };
  const BALLS = [{ first: 'W6', passes: [['W6', 'W8', 0.5, 0.85], ['W8', 'W7', 1.6, 1.95], ['W7', 'W5', 2.6, 2.95], ['W5', 'W6', 3.25, 3.6], ['W6', 'G4', 4.5, 4.8, 'Intercepted'],
    ['G4', 'G3', 5.5, 5.85], ['G3', 'G1', 6.4, 6.75], ['G1', 'G2', 7.8, 8.2], ['G2', 'G4', 8.7, 9.0], ['G4', 'GOAL', 9.5, 9.85, 'Goal!']] }];
  const DUR = 11.2;
  const FLASH = [[7.0, 'Whistle! Break out!'], [9.85, 'Goal!']];
  const steps = ['Both teams play a hand passing game in the small square', 'Win it back: intercept, never wait for it',
    'Whistle: the team with the ball breaks out', 'Attack the other team\'s goal', 'The other team turns and defends'];
  const lineNo = [2, 2, 3, 3, 4];
  const stepStart = [0, 4.4, 7.0, 7.8, 8.6];
  const notes = [[0.3, 'Hand pass and move, keep it in the square'], [4.5, 'Read the pass and step in'], [5.5, 'Keep it, keep moving'], [7.0, 'Coach blows the whistle'],
    [7.8, 'Go! Run it out'], [8.6, 'Defenders sprint back to their goal'], [9.5, 'Finish it']];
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
    return p;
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
    svg.setAttribute('viewBox', opt.square ? '-10 40 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: PX0, y: PY0, width: PX1 - PX0, height: PY1 - PY0, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
    const tx = (x, y, s) => { const e = el('text', { x, y, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg); e.textContent = s; };
    tx(360, 170, 'Club colour goal'); tx(367, 700, 'White goal');
    const cone = (x, y, c, s) => {
      el('ellipse', { cx: x + 3, cy: y + 16, rx: 18, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x - 17},${y + 16} L${x},${y - 20} L${x + 17},${y + 16} z`, fill: c, stroke: s, 'stroke-width': 2 }, svg);
    };
    for (const [x0, x1, y] of GOALS) { el('line', { x1: x0, y1: y, x2: x1, y2: y, stroke: '#FFD400', 'stroke-width': 6, opacity: .55 }, svg); cone(x0, y, '#FF7A00', '#c85a00'); cone(x1, y, '#FF7A00', '#c85a00'); }
    for (const [x, y] of SQ) cone(x, y, '#FFB020', '#c88400');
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
    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 790, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 840, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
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
      let fo = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { fo = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 19 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', fo);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Dynamite', sub: 'Hand pass in the square, break out on the whistle', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Hand pass in the square, break out on the whistle' }], build, posAt, players, dur: DUR };
})();
