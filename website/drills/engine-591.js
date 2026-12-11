(window.DrillEngines = window.DrillEngines || {})['591'] = (() => {

  // Hand Pass Game (CoachSmart library, football). 4 v 4, hand pass only. Each team has a Catcher who stays in
  // their box at the end they attack; a team scores by hand passing to its Catcher. Club colour attack the top box,
  // white the bottom one. One spell of play: club colour pass and move, white intercept and go the other way to score.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 70, X1 = 690, Y0 = 110, Y1 = 900;
  const BOX = { x: 290, w: 180, h: 110 };
  const players = {
    A1: ['red', 380, 650, 1], A2: ['red', 230, 570, 2], A3: ['red', 540, 540, 3], A4: ['red', 380, 170, 4],
    W1: ['white', 380, 570, 1], W2: ['white', 255, 470, 2], W3: ['white', 520, 450, 3], W4: ['white', 380, 840, 4],
  };
  const segs = {
    A2: [['m', 0.3, 1.5, [190, 500], [175, 440]], ['m', 1.5, 3.0, [185, 380], [215, 330]], ['m', 3.0, 5.6, [290, 400], [280, 540], [270, 660]]],
    W2: [['m', 0.4, 1.5, [225, 400], [230, 370]], ['m', 1.5, 3.0, [260, 330], [270, 300]], ['m', 3.0, 4.4, [205, 275], [150, 350], [140, 480], [150, 600]], ['m', 4.4, 5.2, [180, 700]], ['m', 5.2, 6.0, [230, 740]]],
    A1: [['m', 1.0, 2.6, [450, 580], [475, 470], [470, 430]], ['m', 2.6, 3.4, [490, 410]], ['m', 3.4, 5.6, [460, 520], [430, 600], [420, 660]]],
    W1: [['m', 1.0, 2.4, [400, 500], [410, 470]], ['m', 2.9, 4.0, [400, 580], [370, 640]], ['m', 4.0, 5.0, [330, 690]], ['m', 5.0, 6.0, [320, 720]]],
    A3: [['m', 0.8, 2.4, [585, 470], [610, 390]], ['m', 2.4, 3.2, [620, 360]], ['m', 3.2, 5.6, [590, 450], [540, 560], [530, 650]]],
    W3: [['m', 0.9, 2.4, [545, 400], [550, 360]], ['m', 2.4, 2.9, [548, 405]], ['m', 2.9, 4.4, [600, 520], [620, 620]], ['m', 4.4, 5.6, [610, 700]]],
    A4: [['m', 1.0, 2.6, [420, 175]], ['m', 2.6, 4.0, [380, 170]]],
    W4: [['m', 3.6, 5.0, [345, 845]], ['m', 5.0, 6.0, [360, 840]]],
  };
  // Ball: [from, to, t0, t1, kind].
  const passes = [
    ['A1', 'A2', 0.9, 1.3, 'Hand pass'], ['A2', 'A1', 1.9, 2.35, 'Hand pass'], ['A1', 'W3', 2.6, 2.85, 'Intercepted'],
    ['W3', 'W1', 3.4, 3.8, 'Hand pass'], ['W1', 'W2', 4.2, 4.6, 'Hand pass'], ['W2', 'W4', 4.95, 5.4, 'To the Catcher'],
  ];
  const DASH = { 'Hand pass': 1, 'To the Catcher': 1, Intercepted: 1 };
  const steps = ['4 v 4, hand pass only: each team has a Catcher in a box',
    'Find open space: make yourself a passing option',
    'One defender tackles, the rest mark: win it back',
    'Turnover: go the other way, hand passing only',
    'Score by hand passing to your Catcher in the box'];
  const lineNo = [2, 3, 3, 3, 3];
  const stepStart = [0, 0.3, 2.6, 2.9, 4.95];
  const notes = [[0.3, 'Pass and move into space'], [1.9, 'Give it back on the run'], [2.6, 'White read the pass and step in'],
    [3.4, 'Spread out: don’t all chase the ball'], [4.2, 'Pass ahead of the runner'], [4.95, 'Only the Catcher goes in the box'], [5.4, 'Score!']];
  const FLASH = [[2.85, 'Turnover!'], [5.4, 'Score!']], DUR = 7.0;

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
    let s = u * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return lerp(pts[i], pts[i + 1], L[i] ? c01(s / L[i]) : 1); s -= L[i]; }
    return pts[pts.length - 1];
  };
  // Runs ease in from a standstill and out to one; a run that carries straight on into the next keeps its speed.
  const flow = (u, inS, outS) => {
    const a = 0.18, ai = inS ? a : 0, ao = outS ? a : 0, n = 1 - ai / 2 - ao / 2;
    if (u < ai) return (u * u) / (2 * ai) / n;
    if (u > 1 - ao) return 1 - ((1 - u) * (1 - u)) / (2 * ao) / n;
    return (u - ai / 2) / n;
  };
  const posAt = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
    const ss = segs[id] || [];
    for (let i = 0; i < ss.length; i++) {
      const [, t0, t1, ...path] = ss[i]; if (t < t0) break;
      const prev = ss[i - 1], next = ss[i + 1];
      const inS = !prev || prev[2] < t0 - 0.01, outS = !next || next[1] > t1 + 0.01;
      p = along([p, ...path.map(([x, y]) => ({ x, y }))], flow(c01((t - t0) / (t1 - t0)), inS, outS));
    }
    return p;
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-45 78 850 850' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    for (const [id, c] of [['h', '#FFD400'], ['hw', '#fff']]) {
      const m = el('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
    }
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    const ln = { stroke: '#fff', 'stroke-width': 3, fill: 'none' };
    el('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, ...ln }, svg);
    el('line', { x1: X0, y1: (Y0 + Y1) / 2, x2: X1, y2: (Y0 + Y1) / 2, stroke: '#ffffff88', 'stroke-width': 3, 'stroke-dasharray': '14 12' }, svg);
    // Catcher boxes: club colour's at the top, white's at the bottom.
    for (const [y, c, txt, ty] of [[Y0, acc, 'Catcher', Y0 + BOX.h + 26], [Y1 - BOX.h, '#f1f4f8', 'Catcher', Y1 - BOX.h - 12]]) {
      el('rect', { x: BOX.x, y, width: BOX.w, height: BOX.h, fill: c, 'fill-opacity': .18, stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, svg);
      const t = el('text', { x: BOX.x + BOX.w + 14, y: ty, 'font-size': 18, 'font-weight': 700, fill: '#ffffffcc', 'font-family': 'DM Sans, sans-serif' }, svg); t.textContent = txt;
    }
    for (const [x, y] of [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1], [X0, (Y0 + Y1) / 2], [X1, (Y0 + Y1) / 2]]) el('path', { d: `M${x - 15},${y + 12} L${x},${y - 18} L${x + 15},${y + 12} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };

    if (opt.still) {
      // Like the old cards: the teams in place, one pass-and-move and the pass in to the Catcher.
      place(0);
      const line = (A, Z, o) => {
        const dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy), a = o.a || 32, z = o.z || 32;
        el('path', { d: `M${A.x + dx / L * a},${A.y + dy / L * a} L${Z.x - dx / L * z},${Z.y - dy / L * z}`, stroke: o.c || '#FFD400', 'stroke-width': o.w || 5.5, 'stroke-dasharray': o.dash, 'marker-end': `url(#${o.c ? 'hw' : 'h'})` }, trails);
      };
      const P = (id) => posAt(id, 0);
      const spot = { x: 190, y: 400 };
      line(P('A2'), spot, { c: '#fff', w: 4.5, dash: '3 11', z: 10 });
      line(P('A1'), spot, { dash: '16 11', z: 26 });
      line(spot, P('A4'), { dash: '16 11', a: 26 });
      el('circle', { cx: spot.x, cy: spot.y, r: 21, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 3, 'stroke-dasharray': '6 5' }, trails);
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': DASH[p[4]] ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      let b = hand(posAt('A1', t)), kind = null;
      passes.forEach(([a, z, t0, t1, k], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(posAt(a, t0)), Z = hand(posAt(z, t1)), u = c01((t - t0) / (t1 - t0));
        const pt = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`);
        b = u < 1 ? pt : hand(posAt(z, t));
        if (t <= t1 + 0.35) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
      });
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y);
      shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9);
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
  return { title: 'Hand Pass Game', sub: '4 v 4: hand pass to your Catcher', code: 'Football',
    phases: [{ n: 1, label: '', sub: '4 v 4: hand pass to your Catcher' }], build, posAt, players };
})();
