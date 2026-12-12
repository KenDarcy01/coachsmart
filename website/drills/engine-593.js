(window.DrillEngines = window.DrillEngines || {})['593'] = (() => {

  // Shooting Relay (CoachSmart library, football). Two teams of 4 race. A ball per player waits on the goal line.
  // Player 1 sprints in, picks up a ball, solos back out and hand passes to 2, who runs onto it and shoots.
  // The shooter follows the shot in, picks up the next ball and solos it out for the next player, and so on until
  // everyone has shot. Runners never stop: the pass is taken on the run, the passer jogs round to the back of the line.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Layout follows the original card (card px * 1.2, shifted): Team 1 drawn, Team 2 mirrored.
  const MX = 753, mir = ([x, y]) => [MX - x, y];
  const PX0 = 40, PX1 = 713, PY0 = 120, PY1 = 708, GOAL = { x0: 264, x1: 489, h: 26 };
  const CONE = [236, 570], SLOTS = [[288, 566], [288, 614], [288, 662]], START1 = [186, 570];
  const BALLX = [237, 268, 300, 331], BALLY = 162;
  const NET = [[318, 132], [336, 108], [300, 112], [322, 120]];
  // Cycle c: runner picks up ball c, solos out, hand passes; the next player takes it on the run and shoots.
  const CYC = [];
  { let pick = 1.8; for (let c = 0; c < 4; c++) { const pass = pick + 1.5, recv = pass + 0.3, shoot = recv + 0.3; CYC.push({ pick, pass, recv, shoot, land: shoot + 0.6 }); pick = shoot + 1.5; } }
  const DUR = CYC[3].land + 1.6;

  const players = {}, KF = {}, BALLS = [];
  const team = (T, ids, off, flip) => {
    const P = (p) => (flip ? mir(p) : p), k = {};
    ids.forEach((id) => { k[id] = []; });
    const add = (id, t, xy) => { const [x, y] = P(xy); k[id].push([t + off, x, y]); };
    add(ids[0], -off, START1); add(ids[0], 0.3, START1);
    const queue = ids.slice(1);
    queue.forEach((id, i) => add(id, -off, SLOTS[i]));
    // Player 1's sprint in, up the outside.
    add(ids[0], 0.9, [174, 455]); add(ids[0], 1.4, [190, 320]);
    let runner = ids[0];
    CYC.forEach((C, c) => {
      const shooter = queue.shift();
      const px = BALLX[c];
      add(runner, C.pick, [px, 196]);
      // Solo back out and hand pass.
      add(runner, C.pick + 0.6, [283, 290]); add(runner, C.pick + 1.1, [284, 390]); add(runner, C.pass, [286, 452]);
      // Round to the back of the line.
      if (c < 3) { add(runner, C.pass + 0.5, [228, 505]); add(runner, C.pass + 1.0, [172, 572]); add(runner, C.pass + 1.5, [182, 660]); add(runner, C.pass + 2.0, [238, 700]); add(runner, C.pass + 2.45, SLOTS[2]); }
      else { add(runner, C.pass + 0.6, [228, 505]); add(runner, C.pass + 1.2, [200, 560]); }
      // The line moves up as the next player goes.
      add(shooter, C.pass - 0.8, SLOTS[0]);
      queue.forEach((id, i) => { if (k[id].length && k[id][k[id].length - 1][0] < C.pass - 0.6 + off) { add(id, C.pass - 0.6, SLOTS[i + 1]); add(id, C.pass + 0.2, SLOTS[i]); } });
      add(shooter, C.pass - 0.35, [312, 515]); add(shooter, C.recv, [338, 458]); add(shooter, C.shoot, [348, 410]);
      // Follow the shot in for the next ball.
      if (c < 3) add(shooter, C.shoot + 0.7, [340, 300]);
      else { add(shooter, C.shoot + 0.6, [352, 340]); add(shooter, C.shoot + 1.4, [330, 300]); }
      if (c < 3) queue.push(runner);
      BALLS.push({ T, spot: P([px, BALLY]), net: P(NET[c]), runner, shooter, C, off });
      runner = shooter;
    });
    ids.forEach((id) => { k[id].sort((a, b) => a[0] - b[0]); KF[id] = k[id]; });
  };
  ['A1', 'A2', 'A3', 'A4'].forEach((id, i) => { players[id] = ['red', 0, 0, String(i + 1)]; });
  ['B1', 'B2', 'B3', 'B4'].forEach((id, i) => { players[id] = ['white', 0, 0, String(i + 1)]; });
  team('A', ['A1', 'A2', 'A3', 'A4'], 0, false);
  team('B', ['B1', 'B2', 'B3', 'B4'], 0.3, true);
  for (const id in players) { players[id][1] = KF[id][0][1]; players[id][2] = KF[id][0][2]; }

  const steps = ['On the call, player 1 sprints in and picks up a ball', 'Solo it back out and hand pass to player 2', 'Player 2 runs onto it and shoots',
    'Follow your shot in, pick up the next ball and solo it out', 'Passer jogs round to the back of the line', 'Keep going until everyone has had a shot'];
  const lineNo = [1, 2, 3, 4, 2, 5];
  const stepStart = [0, CYC[0].pick, CYC[0].pass, CYC[0].land, CYC[1].pick - 0.5, CYC[2].pick];
  const notes = [[0.3, 'Sprint up the outside'], [CYC[0].pick, 'Scoop it up, no stopping'], [CYC[0].pass, 'Take it on the run'], [CYC[0].shoot, 'Shoot first time'],
    [CYC[0].land, 'Follow it in'], [CYC[1].pass, 'Pass, then jog round the outside'], [CYC[2].pick, 'First team with everyone shot wins'], [CYC[3].land, '']];

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const posAt = (id, t) => {
    const k = KF[id];
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    if (t >= k[k.length - 1][0]) { const z = k[k.length - 1]; return { x: z[1], y: z[2] }; }
    let i = 0; while (k[i + 1][0] < t) i++;
    const P = (j) => k[Math.max(0, Math.min(k.length - 1, j))];
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const dt = p2[0] - p1[0];
    if (dt < 1e-6) return { x: p2[1], y: p2[2] };
    const u = (t - p1[0]) / dt;
    const still = (a, b) => a[1] === b[1] && a[2] === b[2];
    const m1 = (c) => (still(p1, p2) || still(p0, p1) ? 0 : (p2[c] - p0[c]) / Math.max(0.001, p2[0] - p0[0]) * dt);
    const m2 = (c) => (still(p1, p2) || still(p2, p3) ? 0 : (p3[c] - p1[c]) / Math.max(0.001, p3[0] - p1[0]) * dt);
    const h = (c) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1(c) + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2(c); };
    return { x: h(1), y: h(2) };
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-14 40 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: PX0, y: PY0, width: PX1 - PX0, height: PY1 - PY0, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
    el('rect', { x: GOAL.x0, y: PY0 - GOAL.h, width: GOAL.x1 - GOAL.x0, height: GOAL.h, fill: '#ffffff33', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
    el('line', { x1: GOAL.x0, y1: PY0, x2: GOAL.x1, y2: PY0, stroke: '#fff', 'stroke-width': 6 }, svg);
    for (const x of [GOAL.x0, GOAL.x1]) el('circle', { cx: x, cy: PY0, r: 7, fill: '#fff', stroke: '#14181b', 'stroke-width': 2 }, svg);
    const tx = (x, y, s, size) => { const e = el('text', { x, y, 'text-anchor': 'middle', 'font-size': size || 22, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg); e.textContent = s; };
    tx(376, 86, 'Goals'); tx(122, 750, 'Team 1', 24); tx(MX - 122, 750, 'Team 2', 24);
    for (const c of [CONE, mir(CONE)]) {
      const [x, y] = c;
      el('ellipse', { cx: x + 3, cy: y + 16, rx: 18, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x - 17},${y + 16} L${x},${y - 20} L${x + 17},${y + 16} z`, fill: '#FF7A00', stroke: '#c85a00', 'stroke-width': 2 }, svg);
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
    const setBall = (i, at, lift) => { const { b, sh } = bEls[i]; b.setAttribute('cx', at.x); b.setAttribute('cy', at.y - lift * 24); b.setAttribute('r', 13 + lift * 5); sh.setAttribute('cx', at.x + 3); sh.setAttribute('cy', at.y + 9 + lift * 8); };
    const restAll = () => BALLS.forEach((bl, i) => setBall(i, { x: bl.spot[0], y: bl.spot[1] }, 0));

    if (opt.still) { place(0); restAll(); return {}; } // set-up only, no arrows (Ken 2026-12-11)

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 790, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 840, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const trEls = BALLS.map(() => el('path', { stroke: '#FFD400', 'stroke-width': 6, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const FLASH = [[0, 'Coach: Go!'], ...CYC.slice(0, 3).map((C) => [C.land, 'Goal!']), [CYC[3].land, 'Everyone has shot!']];

    const renderAt = (t) => {
      place(t);
      BALLS.forEach((bl, i) => {
        const { C, off, runner, shooter } = bl, pick = C.pick + off, pass = C.pass + off, recv = C.recv + off, shoot = C.shoot + off, land = C.land + off;
        let at, lift = 0;
        if (t < pick) at = { x: bl.spot[0], y: bl.spot[1] };
        else if (t < pass) { const p = hand(posAt(runner, t)); const s = Math.abs(Math.sin((t - pick) * Math.PI * 2.2)); at = { x: p.x, y: p.y + s * 14 }; } // solo
        else if (t < recv) at = lerp(hand(posAt(runner, pass)), hand(posAt(shooter, recv)), c01((t - pass) / (recv - pass)));
        else if (t < shoot) at = hand(posAt(shooter, t));
        else { const A = hand(posAt(shooter, shoot)), Z = { x: bl.net[0], y: bl.net[1] }, u = c01((t - shoot) / (land - shoot)); at = lerp(A, Z, u); lift = Math.sin(Math.PI * u) * 0.5; }
        setBall(i, at, lift);
        const e = trEls[i];
        if (t < shoot || t > land + 0.9) e.setAttribute('opacity', 0);
        else { const A = hand(posAt(shooter, shoot)), q = lerp(A, { x: bl.net[0], y: bl.net[1] }, c01((t - shoot) / (land - shoot))); e.setAttribute('d', `M${A.x},${A.y} L${q.x},${q.y}`); e.setAttribute('opacity', c01(1 - (t - land - 0.5) / 0.4)); }
      });
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.1) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.1 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 19 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Shooting Relay', sub: 'Pick up, solo out, pass, shoot: a relay race', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Pick up, solo out, pass, shoot: a relay race' }], build, posAt, players, dur: DUR };
})();
