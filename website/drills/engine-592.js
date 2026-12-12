(window.DrillEngines = window.DrillEngines || {})['592'] = (() => {

  // Shooting Game (CoachSmart library, football). Two teams of 4 line up on the end line either side of the goals.
  // On the coach's call the next player weaves out through 4 cones and turns to face the goals; the coach rolls a
  // ball out as they turn the last cone, they pick it up on the run and shoot for a point, then jog back round the
  // outside to the back of their line. Club colour team on the left, white on the right. Nobody stops on the ball.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Layout follows the original card (card px * 1.2, shifted): left side drawn, right side mirrored.
  const MX = 763, mir = ([x, y]) => [MX - x, y];
  const PX0 = 68, PX1 = 695, PY0 = 120, PY1 = 731, GOAL = { x0: 279, x1: 484, y: PY0, h: 26 };
  const CONES = [[255, 227], [255, 306], [255, 386], [255, 466]];
  const SLOTS = [[234, 146], [173, 146], [112, 146]];
  const COACH = [324, 176], PT = [381, 98];
  // Round timing: weave start, then turn, pick-up and shot (s). Player 1 starts at the turn, as on the card.
  const ROUNDS = [], WEAVE = 3.0;
  { let w = -WEAVE + 0.3 - 0.5 + 0.5; for (let r = 0; r < 4; r++) { const T = r === 0 ? 0.8 : w + WEAVE, P = T + 0.5, S = P + 0.4; ROUNDS.push({ W: w, T, P, S }); w = S; } }
  const DUR = ROUNDS[3].S + 1.6;
  const WEAVE_K = [[0, 234, 146], [0.55, 286, 236], [1.15, 205, 306], [1.75, 302, 386], [2.35, 203, 466], [2.75, 245, 528], [3.0, 315, 500]];
  const BACK_K = [[0.4, 318, 385], [0.8, 302, 470], [1.3, 255, 548], [1.9, 140, 522], [2.5, 76, 380], [3.1, 82, 232], [3.6, 112, 146]];

  const players = {}, KF = {}, passes = [];
  const build1 = (team, ids, off, flip) => {
    const P = (p) => (flip ? mir(p) : p);
    const k = {}; ids.forEach((id) => { k[id] = []; });
    const add = (id, t, xy) => { const [x, y] = P(xy); k[id].push([t + off, x, y]); };
    // Player 1 at the bottom, already turned; the rest in line, front first.
    const queue = ids.slice(1);
    add(ids[0], 0 - off, [315, 500]); add(ids[0], ROUNDS[0].T - 0.5, [315, 500]);
    queue.forEach((id, i) => add(id, 0 - off, SLOTS[i]));
    let returning = null;
    ROUNDS.forEach((R, r) => {
      const shooter = r === 0 ? ids[0] : queue.shift();
      if (r > 0) {
        add(shooter, R.W, SLOTS[0]);
        WEAVE_K.slice(1).forEach(([dt, x, y]) => add(shooter, R.W + dt, [x, y]));
        // The line moves up.
        queue.forEach((id, i) => { if (id !== returning) { add(id, R.W + 0.3, SLOTS[i + 1]); add(id, R.W + 1.1, SLOTS[i]); } });
      }
      add(shooter, R.P, [328, 405]); add(shooter, R.S, [338, 350]);
      BACK_K.forEach(([dt, x, y]) => add(shooter, R.S + dt, [x, y]));
      queue.push(shooter); // reaches the back of the line just after the next player has gone
      add(shooter, R.S + 3.65, SLOTS[2]);
      passes.push({ team, life: [R.T - 1.0 + off, R.S + 1.0 + off], from: 'C' + team, to: shooter, t0: R.T - 0.4 + off, t1: R.P + off, k: 'Roll' },
        { team, from: shooter, to: 'PT' + team, t0: R.S + off, t1: R.S + 0.7 + off, k: 'Point' });
      returning = shooter;
    });
    ids.forEach((id) => { k[id].sort((a, b) => a[0] - b[0]); KF[id] = k[id]; });
    const c = P(COACH); KF['C' + team] = [[0, c[0], c[1]]];
    const pt = P(PT); SPOT['PT' + team] = { x: pt[0], y: pt[1] };
  };
  const SPOT = {};
  ['A1', 'A2', 'A3', 'A4'].forEach((id, i) => { players[id] = ['red', 0, 0, String(i + 1)]; });
  ['B5', 'B6', 'B7', 'B8'].forEach((id, i) => { players[id] = ['white', 0, 0, String(i + 5)]; });
  players.CA = ['coach', 0, 0, 'C']; players.CB = ['coach', 0, 0, 'C'];
  build1('A', ['A1', 'A2', 'A3', 'A4'], 0, false);
  build1('B', ['B5', 'B6', 'B7', 'B8'], 0.25, true);
  for (const id in players) { players[id][1] = KF[id][0][1]; players[id][2] = KF[id][0][2]; }

  const steps = ['Two teams of 4 line up on the end line, either side of the goals', 'The coach rolls the ball out as you turn the last cone',
    'Pick it up on the run and shoot for a point', 'Next player weaves out through the cones', 'Jog back round the outside to the back of your line', 'Keep it going: every player weaves, picks up and shoots'];
  const lineNo = [1, 3, 4, 2, 5, 2];
  const stepStart = [0, 0.4, 1.2, 1.8, 3.2, 5.2];
  const notes = [[0.3, 'Ball rolled out in front of 1'], [1.2, 'Pick up without breaking stride'], [1.6, 'Strike on the run'],
    [2.2, 'Weave tight round every cone'], [3.6, 'Jog wide, keep out of the weave'], [5.2, 'Turn the last cone, ball is on its way'],
    [6.0, 'Point, and straight back round'], [9.0, 'Keep the line moving']];

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const posAt = (id, t) => {
    if (SPOT[id]) return SPOT[id];
    const k = KF[id];
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    if (t >= k[k.length - 1][0]) { const z = k[k.length - 1]; return { x: z[1], y: z[2] }; }
    let i = 0; while (k[i + 1][0] < t) i++;
    const P = (j) => k[Math.max(0, Math.min(k.length - 1, j))];
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const dt = p2[0] - p1[0];
    if (dt < 1e-6) return { x: p2[1], y: p2[2] };
    const u = (t - p1[0]) / dt;
    // Hold still where two keyframes are the same spot (the line); otherwise a smooth curve so nobody stops.
    const still = (a, b) => a[1] === b[1] && a[2] === b[2];
    const m1 = (c) => (still(p1, p2) || still(p0, p1) ? 0 : (p2[c] - p0[c]) / Math.max(0.001, p2[0] - p0[0]) * dt);
    const m2 = (c) => (still(p1, p2) || still(p2, p3) ? 0 : (p3[c] - p1[c]) / Math.max(0.001, p3[0] - p1[0]) * dt);
    const h = (c) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1(c) + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2(c); };
    return { x: h(1), y: h(2) };
  };
  const foot = (p) => ({ x: p.x + 16, y: p.y + 20 });
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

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
    // Goals on the end line
    el('rect', { x: GOAL.x0, y: GOAL.y - GOAL.h, width: GOAL.x1 - GOAL.x0, height: GOAL.h, fill: '#ffffff33', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
    el('line', { x1: GOAL.x0, y1: GOAL.y, x2: GOAL.x1, y2: GOAL.y, stroke: '#fff', 'stroke-width': 6 }, svg);
    for (const x of [GOAL.x0, GOAL.x1]) el('circle', { cx: x, cy: GOAL.y, r: 7, fill: '#fff', stroke: '#14181b', 'stroke-width': 2 }, svg);
    const gl = el('text', { x: 381, y: 86, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
    gl.textContent = 'Goals';
    for (const c of [...CONES, ...CONES.map(mir)]) {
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
      el('circle', { r: 25, fill: k === 'red' ? acc : k === 'coach' ? '#14181b' : '#f1f4f8', stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: k === 'white' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };

    if (opt.still) {
      // Set-up only, no arrows (Ken 2026-12-11): a ball at each coach's feet.
      place(0);
      for (const c of ['CA', 'CB']) { const b = foot(posAt(c, 0)); el('circle', { cx: b.x, cy: b.y, r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG); }
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 790, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 840, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const rolls = passes.filter((p) => p.k === 'Roll');
    const bEls = rolls.map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const shots = rolls.map((r) => passes.find((p) => p.k === 'Point' && p.from === r.to && p.t0 > r.t0 && p.t0 < r.t1 + 1));
    const trEls = shots.map(() => el('path', { stroke: '#FFD400', 'stroke-width': 6, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const arcPt = (A, Z, u) => { const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2 - Math.hypot(Z.x - A.x, Z.y - A.y) * 0.25; return { x: (1 - u) * (1 - u) * A.x + 2 * (1 - u) * u * mx + u * u * Z.x, y: (1 - u) * (1 - u) * A.y + 2 * (1 - u) * u * my + u * u * Z.y }; };
    const FLASH = [[0, 'Coach: Go!'], ...shots.filter((s, i) => i % 2 === 0).map((s) => [s.t1, 'Point!'])];

    const renderAt = (t) => {
      place(t);
      rolls.forEach((r, i) => {
        const s = shots[i], { b, sh } = bEls[i], on = t >= r.life[0] && t < s.t1 + 0.25;
        b.setAttribute('opacity', on ? 1 : 0); sh.setAttribute('opacity', on ? .3 : 0);
        let at, lift = 0;
        const A = foot(posAt(r.from, r.t0)), Z = foot(posAt(r.to, r.t1));
        if (t < r.t0) at = A;
        else if (t < r.t1) at = lerp(A, Z, c01((t - r.t0) / (r.t1 - r.t0)));
        else if (t < s.t0) at = hand(posAt(r.to, t));
        else { const S0 = hand(posAt(s.from, s.t0)), u = c01((t - s.t0) / (s.t1 - s.t0)); at = arcPt(S0, posAt(s.to, t), u); lift = Math.sin(Math.PI * u) * 0.6; }
        if (on) { b.setAttribute('cx', at.x); b.setAttribute('cy', at.y - lift * 20); b.setAttribute('r', 13 + lift * 5); sh.setAttribute('cx', at.x + 3); sh.setAttribute('cy', at.y + 9 + lift * 10); }
        const e = trEls[i];
        if (t < s.t0 || t > s.t1 + 0.9) e.setAttribute('opacity', 0);
        else {
          const S0 = hand(posAt(s.from, s.t0)), Zs = posAt(s.to, t), u = c01((t - s.t0) / (s.t1 - s.t0));
          let d = `M${S0.x},${S0.y}`; for (let j = 1; j <= 20; j++) { const q = arcPt(S0, Zs, (j / 20) * u); d += ` L${q.x},${q.y}`; }
          e.setAttribute('d', d); e.setAttribute('opacity', c01(1 - (t - s.t1 - 0.5) / 0.4));
        }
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
  return { title: 'Shooting Game', sub: 'Weave out, pick up on the run, shoot for a point', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Weave out, pick up on the run, shoot for a point' }], build, posAt, players, dur: DUR };
})();
