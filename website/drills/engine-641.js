(window.DrillEngines = window.DrillEngines || {})['641'] = (() => {

  // Shooting Drill (Clontarf). Layout from the game's picture (700 x 700 space, mapped by M): goals bottom left,
  // a line at the bottom-left cone with the balls (6, 7, 8), a line at the bottom-right cone (4, 5), a line at the
  // top-right cone (2, 3) with 1 leading out, and a coach/defender (C) moving side to side in the middle.
  // 6 solos across and hand passes to 4; 4 kicks up to 1 leading out; 1 takes it on the move, turns, beats the
  // coach and shoots. Everyone rotates: 6 to the right line, 4 to the top line, 1 back to the start line.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const M = (x, y) => ({ x: 380 + (x - 350) * 1.4, y: 60 + y * 1.3 });
  const CONES = [[300, 470], [490, 470], [490, 180]];
  const GOAL = { x0: 160, x1: 270, bar: 450, top: 388, net: 500 };
  const P0 = { 1: [370, 210], 2: [490, 85], 3: [490, 135], 4: [490, 513], 5: [490, 560], 6: [300, 513], 7: [300, 560], 8: [300, 607], C: [350, 310] };
  const players = {};
  for (const k in P0) players[k === 'C' ? 'C' : 'P' + k] = [k === 'C' ? 'coach' : 'red', ...P0[k], k];
  const KF = {};
  for (const id in players) KF[id] = [[0, players[id][1], players[id][2]]];
  const go = (id, t, x, y) => KF[id].push([t, x, y]);
  const PASSES = [], FLASH = [];
  // One repetition starting at T.
  const rep = (T, s, f, lead, leadFrom, sNext, fNext, ball) => {
    // s solos across from the bottom-left cone and hand passes to f.
    go(s, T, 300, 513); go(s, T + 0.7, 370, 503); go(s, T + 1.35, 425, 500);
    PASSES.push([s, f, T + 1.35, T + 1.65, 'Hand pass', ball]);
    go(s, T + 1.9, 445, 560); go(s, T + 2.5, 470, 605); go(s, T + 3.0, 490, 560);
    // f moves onto it, then kicks up to the leader.
    go(f, T + 0.9, 490, 513); go(f, T + 1.65, 490, 455); go(f, T + 2.1, 492, 425);
    PASSES.push([f, lead, T + 2.15, T + 3.05, 'Kick pass', ball]);
    go(f, T + 2.6, 540, 380); go(f, T + 3.6, 555, 200); go(f, T + 4.6, 548, 85);
    // The leader drifts back towards the cone, then leads out and takes it on the move.
    go(lead, T + 0.4, ...leadFrom); go(lead, T + 1.6, 455, 200); go(lead, T + 3.05, 470, 300);
    // Turns, beats the coach and shoots.
    go(lead, T + 3.6, 425, 240); go(lead, T + 4.2, 345, 245); go(lead, T + 4.6, 300, 290);
    PASSES.push([lead, null, T + 4.65, T + 5.2, 'Shot', ball]);
    FLASH.push([T + 5.2, 'Goal!']);
    go(lead, T + 5.0, 285, 315);
    // Retrieves the ball from the net and jogs to the back of the start line.
    go(lead, T + 5.8, 240, 405); go(lead, T + 6.4, 125, 440); go(lead, T + 7.0, 130, 570); go(lead, T + 7.6, 230, 645); go(lead, T + 8.0, 300, 607);
    // Coach slides across to close the shooter, then resets.
    go('C', T + 3.1, 335, 310); go('C', T + 3.7, 415, 310); go('C', T + 4.3, 385, 330); go('C', T + 5.2, 355, 310);
    // Lines move up.
    go(sNext[0], T + 0.6, 300, 560); go(sNext[0], T + 1.2, 300, 513);
    if (sNext[1]) { go(sNext[1], T + 0.8, 300, 607); go(sNext[1], T + 1.4, 300, 560); }
    if (fNext) { go(fNext, T + 1.2, 490, 560); go(fNext, T + 1.8, 490, 513); }
  };
  rep(0.3, 'P6', 'P4', 'P1', [370, 210], ['P7', 'P8'], 'P5', 0);
  // Coach sways while waiting.
  KF.C.push([1.3, 390, 310], [2.4, 320, 310]);
  // Rep 2: 7 solos to 5, 3 leads from the top line; 2 moves down, 4 slots in behind.
  rep(6.6, 'P7', 'P5', 'P3', [455, 165], ['P8'], 'P6', 1);
  go('P1', 8.9, 300, 607); go('P1', 9.5, 300, 560);
  go('P2', 7.2, 490, 85); go('P2', 7.8, 490, 135); go('P4', 7.4, 548, 85); go('P4', 8.0, 490, 85);
  KF.C.push([7.6, 390, 310], [8.7, 320, 310]);
  for (const id in KF) KF[id].sort((a, b) => a[0] - b[0]);
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const raw = (id, t) => {
    const f = KF[id];
    if (t <= f[0][0]) return { x: f[0][1], y: f[0][2] };
    for (let i = 1; i < f.length; i++) if (t <= f[i][0]) {
      const a = f[i - 1], b = f[i], sp = b[0] - a[0];
      // Moves that run straight into the next keep their speed; only standstills ease.
      const u = sp > 0 ? c01((t - a[0]) / sp) : 1, still = (p, q) => q && Math.hypot(q[1] - p[1], q[2] - p[2]) < 1;
      const inS = !f[i - 2] || still(f[i - 2], a), outS = !f[i + 1] || still(b, f[i + 1]);
      const e = inS && outS ? ease(u) : inS ? u * u : outS ? 1 - (1 - u) * (1 - u) : u;
      return { x: a[1] + (b[1] - a[1]) * e, y: a[2] + (b[2] - a[2]) * e };
    }
    const z = f[f.length - 1]; return { x: z[1], y: z[2] };
  };
  const posAt = (id, t) => { const p = raw(id, t); return M(p.x, p.y); };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });
  const steps = ['6 solos across and hand passes to 4', '4 kicks up to 1, leading out from the top cone', '1 takes it on the move and turns for goal',
    '1 beats the coach and shoots', 'Rotate: 6 to the right line, 4 to the top, 1 to the start line', 'Next go straight away'];
  const stepStart = [0, 1.9, 3.35, 3.9, 5.3, 6.6];
  const lineNo = [1, 2, 3, 4, 5, 5];
  const notes = [[0.3, 'Solo, head up'], [1.35, 'Hand pass to 4 on the move'], [2.15, 'Kick to the lead'], [3.35, 'Catch on the run, turn'],
    [3.7, 'Coach slides across'], [4.65, 'Shoot on the move'], [5.2, 'Goal!'], [5.6, 'Get your ball, back of the line'], [6.6, '7 goes, 3 leads']];
  const DUR = 13.2;

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-35 131 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    // Goal: net under the bar, posts up.
    const g0 = M(GOAL.x0, GOAL.bar), g1 = M(GOAL.x1, GOAL.net), gt = M(GOAL.x0, GOAL.top);
    const net = el('g', { stroke: '#ffffff66', 'stroke-width': 1.5 }, svg);
    el('rect', { x: g0.x, y: g0.y, width: g1.x - g0.x, height: g1.y - g0.y, fill: '#ffffff18' }, net);
    for (let x = g0.x; x <= g1.x; x += 16) el('line', { x1: x, y1: g0.y, x2: x, y2: g1.y }, net);
    for (let y = g0.y; y <= g1.y; y += 14) el('line', { x1: g0.x, y1: y, x2: g1.x, y2: y }, net);
    for (const x of [g0.x, g1.x]) el('line', { x1: x, y1: gt.y, x2: x, y2: g1.y, stroke: '#fff', 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);
    el('line', { x1: g0.x, y1: g0.y, x2: g1.x, y2: g0.y, stroke: '#fff', 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);
    for (const [cx, cy] of CONES) { const { x, y } = M(cx, cy); el('path', { d: `M${x - 19},${y + 16} L${x},${y - 22} L${x + 19},${y + 16} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg); }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : '#14181b';
      el('ellipse', { cx: 3, cy: 7, rx: 27, ry: 27, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 27, fill, stroke: '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 9, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    if (opt.still) {
      place(0);
      // Balls start with the line at the bottom-left cone.
      const b = hand(posAt('P6', 0));
      el('circle', { cx: b.x + 18, cy: b.y + 18, r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg);
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const balls = [0, 1].map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const passEls = PASSES.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': p[4] === 'Hand pass' ? 5 : 6, 'stroke-dasharray': p[4] === 'Hand pass' ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const arc = (A, Z, u, bow) => {
      const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy) || 1;
      const C = { x: mx - (dy / L) * bow, y: my + (dx / L) * bow };
      const q = (s) => ({ x: (1 - s) * (1 - s) * A.x + 2 * (1 - s) * s * C.x + s * s * Z.x, y: (1 - s) * (1 - s) * A.y + 2 * (1 - s) * s * C.y + s * s * Z.y });
      let d = `M${A.x},${A.y}`; for (let i = 1; i <= 24; i++) { const p = q((i / 24) * u); d += ` L${p.x},${p.y}`; }
      return { d, at: q(u) };
    };
    const NET = M(222, 470);

    const renderAt = (t) => {
      place(t);
      let kind = null;
      [0, 1].forEach((bi) => {
        const ps = PASSES.filter((p) => p[5] === bi);
        let p = null, lift = 0, holder = ps[0][0], scored = null;
        ps.forEach(([a, z, t0, t1, k]) => {
          const e = passEls[PASSES.findIndex((q) => q[0] === a && q[2] === t0)];
          if (t < t0) { e.setAttribute('opacity', 0); return; }
          const A = hand(posAt(a, t0)), Z = z ? hand(posAt(z, t1)) : NET, u = c01((t - t0) / (t1 - t0));
          let pt;
          if (k === 'Kick pass') { const r = arc(A, Z, u, -40); pt = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u); }
          else { pt = { x: A.x + (Z.x - A.x) * u, y: A.y + (Z.y - A.y) * u }; e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`); }
          e.setAttribute('opacity', c01(1 - (t - t1 - 0.6) / 0.4));
          if (u < 1) p = pt; else if (z) holder = z; else scored = { at: Z, by: a, t1 };
          if (t <= t1 + 0.3 && k !== 'Shot') kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        });
        if (!p && scored) {
          // Ball sits in the net until the shooter picks it up (about 0.8 s later), then goes with them.
          const pick = scored.t1 + 0.8; p = t < pick ? scored.at : hand(posAt(scored.by, t));
        }
        if (!p) p = hand(posAt(holder, t));
        balls[bi].b.setAttribute('cx', p.x); balls[bi].b.setAttribute('cy', p.y - lift * 30); balls[bi].b.setAttribute('r', 13 + lift * 6);
        balls[bi].sh.setAttribute('cx', p.x + 3); balls[bi].sh.setAttribute('cy', p.y + 9); balls[bi].sh.setAttribute('opacity', 0.3 - lift * 0.15);
      });
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 70); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 43);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 21 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st2, i) => { if (t >= st2) s = i; });
      let n = ''; notes.forEach(([st2, x]) => { if (t >= st2) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Shooting Drill', sub: 'Solo, hand pass, kick in, beat the coach, shoot', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Solo, hand pass, kick in, beat the coach, shoot' }], build, posAt, players };
})();
