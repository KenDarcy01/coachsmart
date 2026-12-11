(window.DrillEngines = window.DrillEngines || {})['645'] = (() => {

  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Laid out as on the game's picture (Clontarf, Shooting Circle): start queue bottom right,
  // Player 2 out on the right wing, Player 3 queue at the top, Player 4 out on the left wing,
  // H-posts in the middle. Phase 2 is the mirror image: clockwise, working off the left side.
  // Ken 2026-12-11: receivers never stop to take a pass, so each run is one continuous path.
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  // Eased in over the first 15% and out over the last 15%, steady in between (no stop mid-run).
  const flow = (u) => { const a = 0.15, v = 1 / (1 - a); if (u < a) return v * u * u / (2 * a); if (u > 1 - a) return 1 - v * (1 - u) * (1 - u) / (2 * a); return v * (u - a / 2); };
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const seg = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
    let k = u * tot;
    for (let i = 0; i < seg.length; i++) {
      if (k <= seg[i] || i === seg.length - 1) { const f = seg[i] ? Math.min(1, k / seg[i]) : 1; return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f }; }
      k -= seg[i];
    }
    return { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] };
  };
  // Ken 2026-12-11: continuous flow. A new runner sets off from the start queue just after the
  // runner in front takes the pop pass off the first cone; three loops are shown. Phases 3 and 4
  // use a line of three defenders who take a turn each; Phase 4 also has a goalkeeper.
  const GAP = 3.2, LOOPS = 3;
  const RUN_R = [[449, 706], [478, 620], [510, 545], [530, 478], [540, 425], [535, 370], [518, 318], [492, 268], [450, 215], [415, 178], [392, 150]];
  const RUN_T = [[332, 182], [290, 222], [255, 270], [228, 325], [216, 380], [220, 430], [238, 470], [262, 500], [285, 515]];
  const RUN_T4 = [[332, 182], [290, 222], [255, 270], [228, 325], [216, 380], [220, 430], [240, 455], [270, 470]];
  const slotY = (i) => 706 + 60 * i;
  // Way back to the start queue (slot i) after the ball is picked up, wide of the queue.
  const back = (i) => i === 1 ? [[380, 770], [449, 766]] : i === 2 ? [[372, 800], [395, 830], [449, 826]] : [[365, 820], [390, 892], [449, 886]];
  const steps = ['Hand pass to the wing player, arc round the cone for the pop pass',
    'Hand pass to the front of the top queue, follow your pass',
    'Top player hand passes to the far wing, arcs round for the pop pass',
    'Kick a point at pace',
    'Get the ball and join the back of the start queue'];
  const stepStart = [0.3, 3.3, 3.9, 5.9, 6.7];
  const DSLOT = [[230, 690], [230, 750], [230, 810]];

  function makeConf(phase) {
    const four = phase === 4, defs = phase >= 3;
    const players = { P1: [449, 706, 1], P6: [449, 766, 6], P7: [449, 826, 7], P8: [449, 886, 8],
      P2: [652, 380, 2], P3: [332, 182, 3], P5: [332, 132, 5], P4: [100, 372, 4] };
    if (defs) { players.D1 = [...DSLOT[0], 'D']; players.D2 = [...DSLOT[1], 'D']; players.D3 = [...DSLOT[2], 'D']; }
    if (four) players.K = [367, 640, 'GK'];
    const segs = [], passes = [], trails = [], flashes = [], events = [], notes = [], pickups = [];
    const mv = (id, t0, t1, x, y) => segs.push([id, t0, t1, [[x, y]], 'ease']);
    const run = (id, t0, t1, pts) => segs.push([id, t0, t1, pts.slice(1), 'flow']);
    const startQ = ['P1', 'P6', 'P7', 'P8'], topQ = ['P3', 'P5'], dQ = ['D1', 'D2', 'D3'];
    for (let n = 0; n < LOOPS; n++) {
      const o = n * GAP, R = startQ.shift(), Tp = topQ.shift(), back_i = n + 1;
      // start queue steps up behind the runner
      startQ.forEach((id, i) => mv(id, o + 1.3 + 0.2 * i, o + 1.9 + 0.2 * i, 449, slotY(i)));
      run(R, o + 0.8, o + 4.6, RUN_R);
      mv(R, o + 4.85, o + 5.3, 332, 132);
      mv(topQ[0], o + 4.55, o + 4.9, 332, 182);
      topQ.push(R);
      trails.push([R, o + 0.8, o + 3.4, o + 4.2], [Tp, o + 4.2, o + 6.0, o + 6.8]);
      passes.push([R, 'P2', o + 0.35, o + 0.85, 'Hand pass', n], ['P2', R, o + 2.55, o + 2.85, 'Pop pass', n],
        [R, Tp, o + 3.35, o + 3.8, 'Hand pass', n], [Tp, 'P4', o + 3.9, o + 4.3, 'Hand pass', n], ['P4', Tp, o + 5.2, o + 5.5, 'Pop pass', n]);
      let shot, ret0, retPts, pick;
      if (!four) {
        run(Tp, o + 4.2, o + 6.35, RUN_T);
        shot = o + 6.05; ret0 = o + 6.7; pick = o + 8.0;
        retPts = [[285, 515], [315, 600], [335, 690], [367, 728], ...back(back_i)];
        passes.push([Tp, 'GOAL', shot, shot + 0.45, 'Shot', n]);
        flashes.push(o + 6.5);
      } else {
        run(Tp, o + 4.2, o + 6.2, RUN_T4);
        run(Tp, o + 6.2, o + 6.55, [[270, 470], [242, 500]]);
        run(Tp, o + 6.55, o + 7.2, [[242, 500], [285, 505], [320, 512], [345, 522]]);
        shot = o + 7.15; ret0 = o + 8.0; pick = o + 8.8;
        retPts = [[345, 522], [325, 600], [338, 656], [345, 700], ...back(back_i)];
        passes.push([Tp, 'GOAL', shot, shot + 0.3, 'Shot', n]);
        flashes.push(o + 7.5);
        mv('K', o + 7.1, o + 7.4, 402, 645); mv('K', o + 9.3, o + 9.7, 367, 640);
      }
      run(Tp, ret0, ret0 + 2.7, retPts);
      pickups.push([n, pick, Tp]);
      if (defs) {
        const D = dQ.shift();
        if (four) { mv(D, o + 5.0, o + 5.9, 285, 535); mv(D, o + 6.25, o + 6.6, 228, 565); mv(D, o + 6.75, o + 7.35, 290, 575); mv(D, o + 7.8, o + 8.2, 160, 640); mv(D, o + 8.2, o + 8.7, 160, 800); mv(D, o + 9.2, o + 9.6, ...DSLOT[2]); }
        else { mv(D, o + 5.0, o + 5.95, 250, 565); mv(D, o + 6.6, o + 7.0, 160, 640); mv(D, o + 7.0, o + 7.5, 160, 800); mv(D, o + 7.5, o + 7.9, ...DSLOT[2]); }
        dQ.forEach((id, i) => mv(id, o + 5.4 + 0.2 * i, o + 5.9 + 0.2 * i, ...DSLOT[i]));
        dQ.push(D);
      }
      const ss = four ? [0.3, 3.3, 3.9, 6.15, 8.0] : stepStart;
      ss.forEach((st, i) => events.push([o + st, i]));
      const pt = four ? 'Goal!' : 'Point!';
      const rel = four
        ? [[0.3, 'Crisp hand pass, weighted in front'], [2.4, "Take the pop pass at full pace, don't stop"], [3.3, 'Follow your pass to the top queue'],
          [5.0, 'Next defender comes out live'], [6.15, 'Drop the shoulder: dummy right'], [6.55, 'Go left, past the defender'], [7.0, 'Pick the corner away from the keeper'], [7.5, pt]]
        : [[0.3, 'Crisp hand pass, weighted in front'], [2.4, "Take the pop pass at full pace, don't stop"], [3.3, 'Follow your pass to the top queue'],
          [3.9, 'Arc tight round the wing cone, keep moving'], [5.0, phase === 3 ? 'Shadow defender closes, no tackle' : 'Head up, pick your spot'], [6.5, pt]];
      rel.forEach(([t, x]) => notes.push([o + t, x]));
      if (n === 0) notes.push([2.9, 'Next runner goes: keep it flowing']);
    }
    notes.sort((a, b) => a[0] - b[0]); events.sort((a, b) => a[0] - b[0]);
    const lastEnd = Math.max(...segs.map((s) => s[2]));
    const conf = { goal: { x: 367, y: 664 }, players, cones: [[704, 380], [332, 84], [48, 372]], segs, passes, trails, flashes, events, notes, pickups,
      goalTarget: four ? { x: 338, y: 656 } : null, flashText: four ? 'Goal!' : 'Point!', dur: lastEnd + 1.2,
      shot: four ? 'Shot for goal' : phase === 3 ? 'Point under pressure' : phase === 2 ? 'Point off the left' : 'Point off the right',
      steps: four ? [...steps.slice(0, 3), 'Dummy right, go left past the defender, shoot for goal', steps[4]] : phase === 3 ? [...steps.slice(0, 3), 'Kick a point with the shadow defender closing', steps[4]] : steps,
      stepStart: four ? [0.3, 3.3, 3.9, 6.15, 8.0] : stepStart };
    if (phase !== 2) return conf;
    const mx = (x) => 760 - x;
    const P = {}; for (const id in players) P[id] = [mx(players[id][0]), players[id][1], players[id][2]];
    return { ...conf, players: P, goal: { x: mx(367), y: 664 }, cones: conf.cones.map(([x, y]) => [mx(x), y]),
      segs: segs.map(([id, a, b, pts, e]) => [id, a, b, pts.map(([x, y]) => [mx(x), y]), e]),
      notes: [[0.3, 'Reversed: work off the left side'], ...notes.filter((x) => x[0] > 0.3)] };
  }
  const CONF = { 1: makeConf(1), 2: makeConf(2), 3: makeConf(3), 4: makeConf(4) };

  function build(svg, B, phase, opt) {
  opt = opt || {};
  const C = CONF[phase] || CONF[1], STEPS = C.steps, STEPSTART = C.stepStart, DUR = C.dur,
    GOAL = C.goal, players = C.players, cones = C.cones, passes = C.passes, notes = C.notes;
  // Each player's path: segments in time order, each starting where the last one ended.
  const path = {};
  for (const id in players) {
    let cur = [players[id][0], players[id][1]];
    path[id] = C.segs.filter((s) => s[0] === id).sort((a, b) => a[1] - b[1])
      .map(([, t0, t1, pts, e]) => { const full = [cur, ...pts]; cur = pts[pts.length - 1]; return [t0, t1, full, e]; });
  }
  const posAt = (id, t) => {
    if (id === 'GOAL') return C.goalTarget || { x: GOAL.x, y: GOAL.y + 60 };
    let p = { x: players[id][0], y: players[id][1] };
    for (const [t0, t1, pts, e] of path[id]) if (t >= t0) { const u = c01((t - t0) / (t1 - t0)); p = along(pts, e === 'flow' ? flow(u) : ease(u)); }
    return p;
  };
  svg.innerHTML = '';
  svg.setAttribute('viewBox', opt.square ? '-62 50 884 884' : `0 0 ${W} ${H}`);
  const defs = el('defs', {}, svg);
  const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
  el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .28 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
  const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
  el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
  const mw = el('marker', { id: 'hw', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
  el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#fff' }, mw);
  el('rect', { x: -100, width: W + 200, height: H, fill: '#2E7D32' }, svg);
  for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
  // H-posts, as on the picture
  const gx = GOAL.x, gy = GOAL.y;
  el('rect', { x: gx - 30, y: gy - 12, width: 60, height: 30, fill: '#ffffff30' }, svg);
  for (let i = 1; i < 6; i++) el('line', { x1: gx - 30 + i * 10, y1: gy - 12, x2: gx - 30 + i * 10, y2: gy + 18, stroke: '#ffffff70', 'stroke-width': 1.5 }, svg);
  el('line', { x1: gx - 30, y1: gy + 3, x2: gx + 30, y2: gy + 3, stroke: '#ffffff70', 'stroke-width': 1.5 }, svg);
  el('line', { x1: gx - 30, y1: gy - 12, x2: gx + 30, y2: gy - 12, stroke: '#fff', 'stroke-width': 5 }, svg);
  for (const x of [gx - 30, gx + 30]) el('line', { x1: x, y1: gy - 50, x2: x, y2: gy + 20, stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round' }, svg);
  for (const [x, y] of cones) el('path', { d: `M${x},${y - 18} L${x + 15},${y + 13} L${x - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2 }, svg);
  const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
  const people = el('g', {}, svg);
  const ballG = el('g', {}, svg);
  el('rect', { x: -100, width: W + 200, height: H, fill: 'url(#pg)' }, svg);
  const flash = el('g', { opacity: 0 }, svg);
  el('rect', { x: W / 2 - 120, y: 18, width: 240, height: 80, rx: 40, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
  const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 42, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash); ft.textContent = C.flashText;
  const tok = {}, held = {};
  const mkBall = (p, r) => {
    const g = el('g', {}, p);
    el('ellipse', { cx: 3, cy: 8, rx: r * .85, ry: r * .5, fill: '#000', opacity: .3 }, g);
    el('circle', { r, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, g);
    el('circle', { r: r * .36, fill: '#222' }, g);
    return g;
  };
  for (const id in players) {
    const g = el('g', {}, people);
    el('ellipse', { cx: 3, cy: 7, rx: 27, ry: 27, fill: '#000', opacity: .22 }, g);
    // Club colour v white (Ken 2026-12-11): defenders and keeper are white with a dark outline.
    const opp = id[0] === 'D' || id === 'K';
    el('circle', { r: 27, fill: opp ? '#f1f4f8' : B.accent, stroke: opp ? '#14181b' : '#fff', 'stroke-width': 4.5 }, g);
    const nt = el('text', { y: id === 'K' ? 7 : 9, 'text-anchor': 'middle', 'font-size': id === 'K' ? 19 : 25, 'font-weight': 700, fill: opp ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
    nt.textContent = players[id][2];
    tok[id] = g;
  }
  if (opt.still) {
    // Set-up picture only (Ken 2026-12-11): starting positions, no arrows; the start queue has the balls.
    for (const id in tok) { const p = posAt(id, 0); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
    for (const id of ['P1', 'P6', 'P7', 'P8']) { const p = posAt(id, 0); mkBall(ballG, 12).setAttribute('transform', `translate(${p.x + 46},${p.y - 6})`); }
    flash.setAttribute('opacity', 0);
    return {};
  }
  // Players waiting in the start queue hold a ball each.
  held.P8 = mkBall(ballG, 12);
  const balls = [0, 1, 2].map(() => mkBall(ballG, 14));
  const passEls = passes.map((p) => p[4] === 'Shot'
    ? el('path', { stroke: '#FFD400', 'stroke-width': 7, 'marker-end': 'url(#h)', opacity: 0 }, trails)
    : el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails));
  const runs = C.trails;
  const runEls = runs.map(() => el('path', { stroke: '#fff', 'stroke-width': 4.5, 'marker-end': 'url(#hw)', opacity: 0 }, trails));
  const kindG = el('g', { opacity: 0 }, svg);
  const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
  const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
  const off = (p) => ({ x: p.x + 24, y: p.y - 18 });

  const renderAt = (t) => {
    for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
    for (const id in held) { const p = posAt(id, t); held[id].setAttribute('transform', `translate(${p.x + 26},${p.y - 14})`); }
    let kind = null, kindT0 = -1;
    const bp = balls.map((_, n) => ({ b: off(posAt(passes.find((p) => p[5] === n)[0], t)), bs: 1 }));
    passes.forEach(([a, z, t0, t1, k, n], i) => {
      const e = passEls[i];
      if (t < t0) { e.setAttribute('opacity', 0); return; }
      const A = off(posAt(a, t0)), Z = z === 'GOAL' ? posAt('GOAL') : off(posAt(z, t1)), u = c01((t - t0) / (t1 - t0)), at = lerp(A, Z, ease(u));
      bp[n].b = u < 1 ? at : (z === 'GOAL' ? Z : off(posAt(z, t)));
      if (z === 'GOAL' && u < 1 && !C.goalTarget) bp[n].bs = 1 + 0.7 * Math.sin(Math.PI * u);
      if (t <= t1 + 0.4 && t0 > kindT0) { kindT0 = t0; kind = k === 'Shot' ? { k: C.shot, x: Z.x + (players.P6[0] > GOAL.x ? -150 : 150), y: Z.y + 50 } : { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 }; }
      e.setAttribute('d', `M${A.x},${A.y} L${at.x},${at.y}`);
      e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
    });
    // A shot stays where it lands until the shooter picks it up and carries it back.
    for (const [n, pick, who] of C.pickups) if (t >= pick) bp[n].b = off(posAt(who, t));
    balls.forEach((g, n) => g.setAttribute('transform', `translate(${bp[n].b.x},${bp[n].b.y}) scale(${bp[n].bs})`));
    runs.forEach(([id, t0, t1, t2], i) => {
      const e = runEls[i];
      if (t < t0 + 0.05 || t > t2 + 0.6) { e.setAttribute('opacity', 0); return; }
      const pts = [posAt(id, t0)];
      for (let s = 1; s <= 12; s++) pts.push(posAt(id, t0 + (Math.min(t, t1) - t0) * s / 12));
      e.setAttribute('d', 'M' + pts.map((p) => `${p.x},${p.y}`).join(' L'));
      e.setAttribute('opacity', c01(1 - (t - t2) / 0.5));
    });
    if (kind) {
      kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
      kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
      kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
      kindG.setAttribute('opacity', 1);
    } else kindG.setAttribute('opacity', 0);
    let f = 0; for (const S of C.flashes) if (t >= S && t < S + 1.4) f = Math.min(c01((t - S) / 0.2), c01((S + 1.4 - t) / 0.3));
    flash.setAttribute('opacity', f);
    let s = 0; C.events.forEach(([st, i]) => { if (t >= st) s = i; });
    let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
    return { s, note: n, num: s + 1 };
  };
  return { renderAt, duration: DUR, steps: STEPS, stepStart: STEPSTART };
  }
  return { title: 'Shooting Circle', sub: 'Hand pass, pop pass, score at pace', code: 'Football',
    phases: [{ n: 1, label: 'Phase 1', sub: 'Phase 1 \u00b7 Anticlockwise, point off the right' },
      { n: 2, label: 'Phase 2', sub: 'Phase 2 \u00b7 Clockwise, point off the left' },
      { n: 3, label: 'Phase 3', sub: 'Phase 3 \u00b7 Shadow defender, point off the right' },
      { n: 4, label: 'Phase 4', sub: 'Phase 4 \u00b7 Beat the defender, go for goal' }], build: (svg, B, n, opt) => build(svg, B, n, opt) };
})();
