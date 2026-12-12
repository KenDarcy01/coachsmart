(window.DrillEngines = window.DrillEngines || {})['589'] = (() => {

  // Numbers Game (kids' football and hurling, CoachSmart library). Layout from the old card, turned upright:
  // the coach stands with the ball between two start cones, the two teams line up either side, numbered from the
  // middle out, and two far cones sit up the pitch. The coach calls a number; both players sprint out round the
  // outside of their far cone and back down the middle, where the coach throws the ball in to compete for.
  // Round 1 "3!" (club colour win it), round 2 "1!" (white win it). The winner gives it back to the coach on the run.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const LY = 763, CONES = [[300, 761], [460, 761], [300, 170], [460, 170]];
  const players = { C: ['coach', 380, 860, 'C'] };
  [236, 174, 112, 50].forEach((x, i) => { players['W' + (i + 1)] = ['white', x, LY, i + 1]; });
  [524, 586, 648, 710].forEach((x, i) => { players['R' + (i + 1)] = ['red', x, LY, i + 1]; });
  const mx = (pts) => pts.map(([x, y]) => [760 - x, y]);
  // Round the outside of the far cone and back down the middle.
  const loopW = [[262, 210], [248, 148], [270, 110], [312, 106], [340, 138], [350, 200]];
  const segs = {
    W3: [['m', 0.5, 3.5, [140, 640], [215, 420], ...loopW], ['m', 3.5, 4.5, [350, 330], [352, 430]], ['m', 4.5, 5.2, [345, 560]],
      ['m', 5.2, 7.2, [250, 600], [150, 660], [112, 700], [112, LY]]],
    R3: [['m', 0.5, 3.5, ...mx([[140, 640], [215, 420], ...loopW])], ['m', 3.5, 4.5, [410, 330], [406, 430]], ['m', 4.5, 5.2, [400, 580]],
      ['m', 5.2, 7.2, [510, 600], [610, 660], [648, 700], [648, LY]]],
    W1: [['m', 7.8, 10.8, [238, 640], [228, 420], ...loopW], ['m', 10.8, 11.8, [350, 330], [356, 430]], ['m', 11.8, 12.5, [362, 580]],
      ['m', 12.5, 14.3, [300, 670], [236, 700], [236, LY]]],
    R1: [['m', 7.8, 10.8, ...mx([[238, 640], [228, 420], ...loopW])], ['m', 10.8, 11.8, [410, 330], [412, 430]], ['m', 11.8, 12.5, [418, 560]],
      ['m', 12.5, 14.3, [460, 670], [524, 700], [524, LY]]],
  };
  // Ball: [from, to, t0, t1, kind]. Between passes it stays in the holder's hand.
  const balls = [['C', 'R3', 3.45, 4.25, 'Coach throws it in'], ['R3', 'C', 4.95, 5.35, 'Back to the coach'],
    ['C', 'W1', 10.75, 11.55, 'Coach throws it in'], ['W1', 'C', 12.25, 12.65, 'Back to the coach']];
  const DUR = 15.0;
  const steps = ['Two teams in lines, everyone has a number', 'Coach calls a number', 'Both sprint out round the far cone',
    'Coach throws the ball in between them as they turn', 'Compete for it: eyes on the ball', 'Winner gives it back on the run, both jog back'];
  const stepStart = [0, 0.15, 0.5, 3.45, 3.9, 4.95, 7.2, 7.6, 7.8, 10.75, 11.2, 12.25];
  const lineNo = [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6];
  const notes = [[0, 'Numbers from the middle out'], [0.15, '"3!"'], [0.5, 'Round the outside of your cone'], [3.45, 'Ball in as they turn'],
    [3.9, 'Club colour 3 win it at the earliest point'], [4.5, 'White 3 keeps scrapping'], [4.95, 'Give it back on the run'], [5.4, 'Jog back to your line'],
    [7.6, '"1!"'], [7.8, 'Both 1s go'], [10.75, 'Ball in as they turn'], [11.2, 'White 1 wins it this time'], [12.25, 'Give it back on the run'], [12.7, 'Jog back: next call']];
  const FLASHES = [[0.15, '3!'], [7.6, '1!']];

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
    let s = u * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return lerp(pts[i], pts[i + 1], L[i] ? c01(s / L[i]) : 1); s -= L[i]; }
    return pts[pts.length - 1];
  };
  // Ease only out of and into a standstill; runs that carry on keep their speed (nobody stops to take the ball).
  const flow = (u, inS, outS) => {
    const a = 0.18, ai = inS ? a : 0, ao = outS ? a : 0, n = 1 - ai / 2 - ao / 2;
    if (u < ai) return (u * u) / (2 * ai) / n;
    if (u > 1 - ao) return 1 - ((1 - u) * (1 - u)) / (2 * ao) / n;
    return (u - ai / 2) / n;
  };
  // Smooth a path's corners (Chaikin) so the loop round the cone is round.
  const smooth = (pts) => {
    let p = pts;
    for (let r = 0; r < 3; r++) {
      const q = [p[0]];
      for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push(lerp(a, b, .25), lerp(a, b, .75)); }
      q.push(p[p.length - 1]); p = q;
    }
    return p;
  };
  const posAt = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
    const ss = segs[id] || [];
    for (let i = 0; i < ss.length; i++) {
      const [, t0, t1, ...path] = ss[i]; if (t < t0) break;
      const prev = ss[i - 1], next = ss[i + 1];
      const inS = !prev || prev[2] < t0 - 0.01, outS = !next || next[1] > t1 + 0.01;
      const pts = [p, ...path.map(([x, y]) => ({ x, y }))];
      p = along(pts.length > 3 ? smooth(pts) : pts, flow(c01((t - t0) / (t1 - t0)), inS, outS));
    }
    return p;
  };
  const hand = (id, t) => { const p = posAt(id, t); return id === 'C' ? { x: p.x, y: p.y - 40 } : { x: p.x + (players[id][0] === 'red' ? -20 : 20), y: p.y - 20 }; };

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-15 112 790 790' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    for (const [x, y] of CONES) el('path', { d: `M${x - 17},${y + 14} L${x},${y - 20} L${x + 17},${y + 14} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg);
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
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const setBall = (b, lift) => {
      ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 26); ball.setAttribute('r', 13 + lift * 7);
      shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9); shadow.setAttribute('opacity', 0.3 - lift * 0.15);
    };
    if (opt.still) { place(0); setBall(hand('C', 0), 0); return {}; }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const passEls = balls.map(() => el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const renderAt = (t) => {
      place(t);
      let b = hand('C', t), lift = 0, kind = null;
      balls.forEach(([a, z, t0, t1, k], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(a, t0), Z = hand(z, t1), u = c01((t - t0) / (t1 - t0));
        const lo = a === 'C' ? 1 : 0.3;
        const pt = lerp(A, Z, u);
        e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`);
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.15) / 0.3));
        if (u < 1) { b = pt; lift = Math.sin(Math.PI * u) * lo; } else b = hand(z, t);
        if (t <= t1 + 0.3) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
      });
      setBall(b, lift);
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30, kx = Math.max(w / 2 + 10, Math.min(W - w / 2 - 10, kind.x + 140));
        kindR.setAttribute('x', kx - w / 2); kindR.setAttribute('y', kind.y - 20); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kx); kindT.setAttribute('y', kind.y + 7); kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let f = 0, txt = '';
      for (const [S, x] of FLASHES) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 22 + 60; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s: lineNo[s] - 1, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart: [0, 0.15, 0.5, 3.45, 3.9, 4.95] };
  }
  return { title: 'Numbers Game', sub: 'Number called: race out, compete for the ball', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Number called: race out, compete for the ball' }], build, posAt, players };
})();
