(window.DrillEngines = window.DrillEngines || {})['639'] = (() => {

  // 4 Goal Game (Clontarf football). Main grid with a small cone box in each corner: reds own the top-left and
  // bottom-right boxes, whites the top-right and bottom-left. One target player waits in each box; 4 v 4 in the
  // middle. Score by passing to a team-mate in one of your boxes; the box player is released into play with the
  // ball and the passer goes into the box. A turnover hands the ball to the other team, who do the same.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const BOX = { TL: [140, 260], TR: [620, 260], BL: [140, 700], BR: [620, 700] }, BH = 56;
  const players = {
    R1: ['red', 140, 260, 1], R2: ['red', 620, 700, 1], W1: ['white', 620, 260, 2], W2: ['white', 140, 700, 2],
    R3: ['red', 272, 346, 3], W3: ['white', 334, 346, 3], R4: ['red', 384, 460, 4], W4: ['white', 446, 460, 4],
    R5: ['red', 272, 606, 5], W5: ['white', 334, 606, 5], R6: ['red', 384, 692, 6], W6: ['white', 446, 692, 6],
  };
  // Moves: [t0, t1, ...path]. Markers stay a step off their player; nobody stands still for long.
  const moves = {
    // Red attack: 3 leads, 4 pops it to 3, 3 kicks into the top-left box; 1 comes out with it, 3 goes in.
    R3: [[0.3, 1.6, [280, 312], [320, 300]], [1.9, 2.7, [280, 320]], [3.8, 5.3, [220, 250], [142, 258]]],
    W3: [[0.3, 1.9, [390, 320]], [2.0, 2.9, [345, 340]], [5.9, 7.4, [420, 400]]],
    R4: [[2.0, 3.2, [410, 500]], [6.2, 7.6, [450, 470]]],
    W4: [[2.0, 3.2, [470, 510]], [5.9, 7.4, [500, 420]]],
    R5: [[0.5, 2.0, [230, 520]], [3.4, 4.8, [200, 560]], [5.9, 7.3, [250, 645], [345, 630]]],
    W5: [[0.7, 2.2, [300, 540]], [4.6, 5.6, [262, 480]], [5.9, 7.0, [300, 560]], [9.3, 10.7, [200, 560], [142, 640], [142, 698]]],
    R6: [[0.9, 2.4, [480, 620]], [6.2, 7.6, [410, 580]]],
    W6: [[0.6, 2.2, [520, 680]], [5.9, 7.6, [470, 620]]],
    R1: [[2.0, 3.2, [168, 288]], [3.7, 5.0, [215, 370], [250, 420]], [5.8, 7.2, [270, 500]]],
    W2: [[7.2, 8.4, [168, 676]], [8.5, 9.8, [250, 730], [330, 700]]],
  };
  const LAG = 0.35;
  const shadows = [];
  const balls = [
    { life: [0, 11.6], first: 'R4', passes: [['R4', 'R3', 1.55, 1.95, 'Hand pass'], ['R3', 'R1', 2.6, 3.4, 'Kick pass'],
      ['R1', 'W5', 5.2, 5.55, 'Hand pass'], ['W5', 'W2', 7.3, 8.15, 'Kick pass']] },
  ];
  const FLASH = [[3.4, 'In the box!'], [5.55, 'Turnover!'], [8.15, 'In the box!']], DUR = 11.8;
  const steps = ['4 v 4 in the middle, one target player in each box',
    'Keep possession and pass into one of your own boxes',
    'The box player is released with the ball; the passer goes into the box',
    'Turnover: whites win it and go for their boxes',
    'White 2 is released; white 5 goes into the box'];
  const lineNo = [1, 2, 3, 1, 4];
  const stepStart = [0, 1.55, 3.4, 5.3, 8.15];
  const notes = [[0.3, 'Move to make a passing lane'], [1.55, 'Head up: which box is open?'], [2.0, 'Box player moves across to show for it'],
    [3.8, 'Released player goes straight into play'], [5.3, 'Read the pass and step in front'], [6.0, 'Spread out, find the free box'],
    [7.3, 'Weight it so it can be caught in the box'], [9.0, 'Passer takes over in the box']];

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
  const base = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
    for (const [t0, t1, ...path] of moves[id] || []) {
      if (t < t0) break;
      p = along([p, ...path.map(([x, y]) => ({ x, y }))], flow(c01((t - t0) / (t1 - t0))));
    }
    return p;
  };
  const posAt = (id, t, depth = 0) => {
    let p = base(id, t);
    if (depth > 2) return p;
    for (const [who, of, dx, dy, t0, t1] of shadows) {
      if (who !== id || t < t0 - 0.01 || t > t1 + 0.6) continue;
      const w = Math.min(t0 === 0 ? 1 : ease(c01((t - t0) / 0.6)), ease(c01((t1 + 0.6 - t) / 0.6)));
      const q = posAt(of, Math.max(0, Math.min(t, t1) - LAG), depth + 1);
      p = lerp(p, { x: q.x + dx, y: q.y + dy }, w);
    }
    return p;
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
    el('rect', { x: 60, y: 180, width: 640, height: 600, fill: 'none', stroke: '#ffffff55', 'stroke-width': 2.5, 'stroke-dasharray': '10 12' }, svg);
    for (const k in BOX) {
      const [x, y] = BOX[k], own = k === 'TL' || k === 'BR';
      el('rect', { x: x - BH, y: y - BH, width: BH * 2, height: BH * 2, fill: '#ffffff1c', stroke: '#fff', 'stroke-width': 3 }, svg);
      for (const [cx, cy] of [[x - BH, y - BH], [x + BH, y - BH], [x - BH, y + BH], [x + BH, y + BH]]) {
        el('ellipse', { cx: cx + 3, cy: cy + 17, rx: 18, ry: 6, fill: '#000', opacity: .2 }, svg);
        el('path', { d: `M${cx},${cy - 20} L${cx + 16},${cy + 14} L${cx - 16},${cy + 14} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
      }
      const t = el('text', { x, y: y + (y < 480 ? -BH - 28 : BH + 44), 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 700, fill: '#ffffffbb', 'font-family': 'DM Sans, sans-serif' }, svg);
      t.textContent = own ? 'Red box' : 'White box';
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: k === 'red' ? acc : '#f1f4f8', stroke: k === 'red' ? '#fff' : '#14181b', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: k === 'red' ? '#fff' : '#14181b', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };

    if (opt.still) {
      // The game's picture: set-up only, no arrows (Ken 2026-12-11).
      place(0);
      const b = hand(posAt('R4', 0));
      el('circle', { cx: b.x, cy: b.y, r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 64, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 114, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const sh = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = [];
    balls.forEach((bl) => bl.passes.forEach((p) => passEls.push({ p, e: el('path', { stroke: '#FFD400', 'stroke-width': p[4] === 'Kick pass' ? 6 : 5, 'stroke-dasharray': p[4] === 'Kick pass' ? null : '14 10', 'marker-end': 'url(#h)', opacity: 0 }, trails) })));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const arcPt = (A, Z, u) => { const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2 - Math.hypot(Z.x - A.x, Z.y - A.y) * 0.18; return { x: (1 - u) * (1 - u) * A.x + 2 * (1 - u) * u * mx + u * u * Z.x, y: (1 - u) * (1 - u) * A.y + 2 * (1 - u) * u * my + u * u * Z.y }; };

    const renderAt = (t) => {
      place(t);
      let kind = null, lift = 0;
      const bl = balls[0];
      let at = hand(posAt(bl.first, t));
      for (const [f, to, t0, t1, k] of bl.passes) {
        if (t < t0) break;
        const A = hand(posAt(f, t0)), Z = hand(posAt(to, t1)), u = c01((t - t0) / (t1 - t0));
        if (t < t1) { at = k === 'Kick pass' ? arcPt(A, Z, u) : lerp(A, Z, u); if (k === 'Kick pass') lift = Math.sin(Math.PI * u); }
        else at = hand(posAt(to, t));
        if (t <= t1 + 0.3) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
      }
      ball.setAttribute('cx', at.x); ball.setAttribute('cy', at.y - lift * 30); ball.setAttribute('r', 13 + lift * 6);
      sh.setAttribute('cx', at.x + 3); sh.setAttribute('cy', at.y + 9 + lift * 10);
      for (const { p: [f, to, t0, t1, k], e } of passEls) {
        if (t < t0) { e.setAttribute('opacity', 0); continue; }
        const A = hand(posAt(f, t0)), Z = hand(posAt(to, t1)), u = c01((t - t0) / (t1 - t0));
        let d = `M${A.x},${A.y}`;
        for (let i = 1; i <= 20; i++) { const q = k === 'Kick pass' ? arcPt(A, Z, (i / 20) * u) : lerp(A, Z, (i / 20) * u); d += ` L${q.x},${q.y}`; }
        e.setAttribute('d', d);
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.7) / 0.4));
      }
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 21 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '4 Goal Game', sub: 'Keep the ball, pass into your boxes', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Keep the ball, pass into your boxes' }], build, posAt, players, dur: DUR };
})();
