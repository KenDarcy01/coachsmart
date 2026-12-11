(window.DrillEngines = window.DrillEngines || {})['639'] = (() => {

  // 4 Goal Game (Clontarf football). Main grid with a small cone box in each corner: reds own the top-left and
  // bottom-right boxes, whites the top-right and bottom-left. One target player waits in each box; 4 v 4 in the
  // middle. Score by passing to a team-mate in one of your boxes; the box player is released into play with the
  // ball and the passer goes into the box. A turnover hands the ball to the other team, who do the same.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const BOX = { TL: [140, 260], TR: [620, 260], BL: [140, 700], BR: [620, 700] }, BH = 56;
  const players = {
    R1: ['red', 140, 260, 1], R2: ['red', 620, 700, 2], W1: ['white', 620, 260, 1], W2: ['white', 140, 700, 2],
    R3: ['red', 272, 346, 3], W3: ['white', 334, 346, 3], R4: ['red', 384, 460, 4], W4: ['white', 446, 460, 4],
    R5: ['red', 272, 606, 5], W5: ['white', 334, 606, 5], R6: ['red', 384, 692, 6], W6: ['white', 446, 692, 6],
  };
  // Moves: [t0, t1, ...path]. Ken 2026-12-11: play never stops. Every catch is on the run; the box player catches
  // and carries straight on into play, the passer runs straight on into the box; the team keeps scoring until the
  // other team wins it back.
  const moves = {
    R4: [[0, 1.2, [360, 420]], [1.4, 3.0, [400, 470]], [3.0, 5.5, [410, 540]], [5.5, 7.0, [400, 500]], [7.0, 9.5, [380, 560]]],
    W4: [[0.2, 1.4, [420, 410]], [1.4, 3.2, [460, 450]], [3.2, 5.8, [440, 470]], [6.0, 8.5, [490, 440]]],
    // 3 takes the pop pass on the run, kicks it into the top-left box and runs straight on into the box.
    R3: [[0.2, 3.4, [300, 320], [330, 305], [290, 290], [230, 275], [150, 262]], [5.0, 8.0, [165, 240]], [8.0, 10.5, [130, 280]]],
    W3: [[0.2, 2.0, [385, 335], [375, 305]], [2.0, 3.6, [290, 330]], [3.6, 7.5, [260, 430], [270, 520]], [7.5, 10.6, [300, 610], [220, 640], [142, 660]]],
    // 1 moves across the box, catches on the run and carries straight out; pops it to 5 who kicks into the other box.
    R1: [[1.0, 4.6, [118, 282], [160, 308], [220, 375], [275, 430], [320, 470]], [5.0, 7.5, [360, 420]], [7.5, 10.0, [330, 380]]],
    R5: [[1.0, 3.6, [240, 560], [255, 545]], [3.6, 6.6, [330, 565], [420, 610], [500, 680], [600, 715]], [7.5, 10.5, [640, 690]]],
    W5: [[1.0, 4.0, [320, 610]], [4.0, 6.6, [380, 680], [460, 710]], [6.6, 9.5, [480, 730]]],
    R2: [[3.8, 7.4, [640, 725], [630, 680], [590, 630], [540, 570], [480, 530]], [7.6, 10.0, [440, 540]]],
    // Whites win it back: 6 tackles 1 coming out, runs on, pops to 3 who kicks into the bottom-left box.
    W6: [[0.6, 3.0, [530, 620]], [5.3, 6.9, [470, 600], [455, 590]], [7.2, 8.8, [440, 640], [350, 650]], [9.2, 11.0, [330, 600]]],
    R6: [[0.9, 3.0, [470, 640]], [3.0, 6.0, [450, 560], [560, 450]], [7.0, 9.5, [520, 500]]],
    W1: [[2.0, 5.0, [640, 280]], [5.0, 8.0, [600, 240]], [8.0, 11.0, [630, 270]]],
    W2: [[8.4, 11.6, [118, 722], [160, 728], [260, 745], [340, 705]]],
  };
  const balls = [
    { life: [0, 12], first: 'R4', passes: [['R4', 'R3', 0.8, 1.2, 'Hand pass'], ['R3', 'R1', 1.75, 2.55, 'Kick pass'],
      ['R1', 'R5', 3.9, 4.25, 'Hand pass'], ['R5', 'R2', 4.9, 5.6, 'Kick pass'], ['R2', 'W6', 6.9, 7.15, 'Tackle'],
      ['W6', 'W3', 8.2, 8.55, 'Hand pass'], ['W3', 'W2', 9.0, 9.7, 'Kick pass']] },
  ];
  const FLASH = [[2.55, 'Score!'], [5.6, 'Score!'], [7.15, 'Won back!'], [9.7, 'Score!']], DUR = 12.0;
  const steps = ['4 v 4 in the middle, one target player in each box',
    'Kick it in: the box player catches on the run and carries straight out, the passer runs straight in',
    'Play on: reds keep scoring until whites win it back',
    'Whites win it back with a tackle',
    'Whites go for their own boxes: same again'];
  const lineNo = [1, 3, 2, 1, 4];
  const stepStart = [0, 1.75, 3.9, 6.6, 7.3];
  const notes = [[0.2, 'Take it on the run'], [1.75, 'Head up: which box is open?'], [2.0, 'Box player moves across to show for it'],
    [2.6, 'No stopping: out with the ball, straight back into play'], [3.9, 'Keep going: next box'], [6.6, 'Win it back, then go'],
    [7.3, 'Spread out, find the free box'], [9.0, 'Weight it so it can be caught on the run'], [9.8, 'Passer runs on into the box']];

  const LAG = 0.35, shadows = [];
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
