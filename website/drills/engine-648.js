(window.DrillEngines = window.DrillEngines || {})['648'] = (() => {

  // Backs & Forwards Drill (Clontarf). Layout from the game's picture: six cones make a box in front of the goal,
  // two numbered lines wait outside the middle cones, defenders (club colour, left) and attackers (white, right).
  // The coach calls numbers; defenders round the cone nearest the goal, attackers the cone furthest away; the
  // coach feeds the attackers. Phase 1: one number, 1 v 1. Phase 2: three numbers, 3 v 3, pass and combine.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 72, X1 = 730, YE = 163;
  const cones = [[174, 233], [162, 499], [160, 765], [590, 233], [600, 499], [600, 765]];
  const players = { C: ['coach', 380, 872, 'C'] };
  [496, 546, 596, 646, 696].forEach((y, i) => { players['L' + (i + 1)] = ['red', 104, y, i + 1]; });
  [499, 449, 399, 349, 299].forEach((y, i) => { players['R' + (i + 1)] = ['white', 652, y, i + 1]; });
  // Defenders round the cone nearest the goal (top left), attackers the cone furthest away (bottom right).
  const nearIn = [[104, 300], [110, 215], [150, 178], [200, 182], [238, 222]];
  const nearOut = [[45, 300], [52, 205], [100, 150], [175, 148], [230, 185]];
  const farIn = [[658, 560], [658, 720], [650, 812], [605, 832], [555, 812]];
  const farOut = [[708, 380], [708, 780], [692, 845], [610, 862], [545, 840]];
  const PT = { x: 380, y: 95 };
  const P1 = {
    segs: {
      L1: [['m', 0.6, 2.6, ...nearIn], ['m', 2.6, 3.8, [330, 380], [450, 460]], ['m', 3.9, 4.5, [520, 470]], ['m', 4.5, 5.6, [480, 440], [430, 380]],
        ['m', 7.2, 9.8, [330, 420], [150, 450], [104, 496]]],
      R1: [['m', 0.6, 2.6, ...farIn], ['m', 2.6, 3.6, [520, 740], [500, 650]], ['m', 3.6, 4.3, [540, 560]], ['m', 4.3, 5.3, [470, 540], [400, 450], [380, 370]],
        ['m', 5.3, 5.8, [372, 340]], ['m', 6.4, 9.6, [420, 290], [560, 330], [560, 450], [600, 600], [652, 590], [652, 499]]],
    },
    passes: [[0, 'C', 'R1', 2.7, 3.5, "Coach's pass"], [0, 'R1', null, 5.35, 6.15, 'Point', PT]],
    call: '1!', pt: 6.15, dur: 10.2,
    steps: ['Coach calls one number: "1!"', 'Defender rounds the cone nearest the goal, attacker the one furthest away',
      'Coach feeds the attacker on the run', '1 v 1: attacker takes on the defender', 'Score on the run', 'Reset: next call'],
    stepStart: [0, 0.6, 2.7, 3.6, 5.3, 6.6], lineNo: [1, 2, 3, 4, 4, 6],
    notes: [[0.6, 'Both 1s sprint out'], [2.7, 'Ball in to the attacker'], [3.6, 'Dummy outside'], [4.3, 'Cut inside past the defender'],
      [5.35, 'Strike on the run'], [6.15, 'Point!'], [6.6, 'Jog back, next call']],
  };
  const P2 = {
    segs: {
      L1: [['m', 0.6, 2.6, ...nearIn], ['m', 2.6, 4.0, [330, 400], [410, 495]], ['m', 5.0, 6.0, [390, 430], [370, 370]], ['m', 7.3, 10.2, [250, 380], [120, 420], [104, 496]]],
      L4: [['m', 0.75, 3.0, [45, 640], ...nearOut], ['m', 3.0, 4.4, [230, 360], [215, 470]], ['m', 5.3, 6.3, [270, 420]], ['m', 7.6, 10.4, [200, 600], [180, 646], [104, 646]]],
      L5: [['m', 1.15, 3.4, [45, 690], ...nearOut], ['m', 3.4, 4.8, [380, 280], [600, 400]], ['m', 5.4, 6.3, [560, 345]], ['m', 7.4, 10.8, [520, 260], [300, 230], [45, 280], [45, 690], [104, 696]]],
      R1: [['m', 0.6, 2.6, ...farIn], ['m', 2.6, 3.9, [520, 740], [490, 640]], ['m', 3.9, 4.6, [460, 560]], ['m', 4.6, 5.3, [370, 540], [340, 460], [340, 420]],
        ['m', 5.3, 6.1, [330, 360], [320, 320]], ['m', 6.1, 6.6, [312, 300]], ['m', 7.5, 10.4, [450, 450], [560, 580], [652, 570], [652, 499]]],
      R4: [['m', 0.75, 3.0, [708, 349], ...farOut], ['m', 3.0, 4.55, [400, 700], [260, 640]], ['m', 4.55, 5.3, [252, 580]], ['m', 7.7, 10.6, [400, 640], [708, 640], [708, 349], [652, 349]]],
      R5: [['m', 1.15, 3.4, [708, 299], ...farOut], ['m', 3.4, 4.8, [600, 700], [590, 560]], ['m', 4.8, 5.9, [560, 440], [500, 370]], ['m', 5.9, 6.5, [480, 340]],
        ['m', 8.4, 10.8, [560, 250], [652, 250], [652, 299]]],
    },
    passes: [[0, 'C', 'R1', 3.1, 3.9, "Coach's pass"], [0, 'R1', 'R4', 4.2, 4.55, 'Hand pass'], [0, 'R4', 'R1', 4.9, 5.3, 'Give and go'],
      [0, 'R1', 'R5', 5.6, 6.0, 'Hand pass'], [0, 'R5', null, 6.15, 6.95, 'Point', PT]],
    call: '1, 4, 5!', pt: 6.95, dur: 11.2,
    steps: ['Coach calls three numbers: "1, 4, 5!"', 'Defenders round the near cone, attackers the far cone',
      'Coach feeds the first attacker', '3 v 3: pass and keep moving', 'Give and go past your defender', 'Work it to the free player and score', 'Reset: next call'],
    stepStart: [0, 0.6, 3.1, 4.2, 4.9, 5.6, 7.3], lineNo: [1, 2, 3, 5, 5, 5, 6],
    notes: [[0.6, 'Three each sprint out'], [3.1, 'Ball in to the first attacker'], [4.2, 'Pass wide and go'], [4.9, 'Give and go: in behind'],
      [5.6, 'Find the free player'], [6.15, 'Strike on the run'], [6.95, 'Point!'], [7.3, 'Jog back, next call']],
  };
  const PH = { 1: P1, 2: P2 };
  const LOFT = { Point: 1, "Coach's pass": 0.6 };
  const DASH = { 'Hand pass': 1, 'Give and go': 1 };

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
  const posAt = (id, t, ph) => {
    let p = { x: players[id][1], y: players[id][2] };
    const ss = PH[ph || 1].segs[id] || [];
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
    svg.setAttribute('viewBox', opt.square ? '-45 70 850 850' : `0 0 ${W} ${H}`);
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
    // Small-sided pitch: endline, small rectangle and goal.
    const ln = { stroke: '#fff', 'stroke-width': 3, fill: 'none' };
    el('path', { d: `M${X0},${H + 20} L${X0},${YE} L${X1},${YE} L${X1},${H + 20}`, ...ln }, svg);
    el('rect', { x: 285, y: YE, width: 190, height: 55, ...ln }, svg);
    // Dashed box between the cones.
    el('rect', { x: 168, y: 233, width: 428, height: 532, fill: 'none', stroke: '#ffffff77', 'stroke-width': 2.5, 'stroke-dasharray': '10 9' }, svg);
    // Goal: net behind the line, crossbar, posts.
    el('rect', { x: 350, y: YE - 26, width: 60, height: 26, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
    el('line', { x1: 350, y1: YE, x2: 410, y2: YE, stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg);
    for (const x of [350, 410]) el('circle', { cx: x, cy: YE, r: 9, fill: '#fff', stroke: '#14181b', 'stroke-width': 3 }, svg);
    // The six cones.
    for (const [x, y] of cones) el('path', { d: `M${x - 17},${y + 14} L${x},${y - 20} L${x + 17},${y + 14} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg);
    // Spare balls beside the coach.
    for (const [x, y] of [[322, 862], [334, 892], [438, 862], [426, 892]]) el('circle', { cx: x, cy: y, r: 10, fill: '#fff', stroke: '#444', 'stroke-width': 2 }, svg);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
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
    const ph = PH[phase] ? +phase : 1, P = PH[ph], passes = P.passes;
    const pos = (id, t) => posAt(id, t, ph);
    const place = (t) => { for (const id in tok) { const p = pos(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const arc = (A, Z, u, bow) => {
      const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy) || 1;
      const C = { x: mx - (dy / L) * bow, y: my + (dx / L) * bow };
      const q = (s) => ({ x: (1 - s) * (1 - s) * A.x + 2 * (1 - s) * s * C.x + s * s * Z.x, y: (1 - s) * (1 - s) * A.y + 2 * (1 - s) * s * C.y + s * s * Z.y });
      let d = `M${A.x},${A.y}`; for (let i = 1; i <= 24; i++) { const p = q((i / 24) * u); d += ` L${p.x},${p.y}`; }
      return { d, at: q(u) };
    };

    if (opt.still) {
      // The phase picture: both groups and the coach, the two runs round the cones, and the ball's path to a score.
      place(0);
      const atk = ph === 1 ? ['R1', 'R2'] : ['L4', 'L3'], def = ph === 1 ? ['L1', 'L2'] : ['R4', 'R3'];
      const run = (id, t0, t1) => {
        let d = ''; for (let i = 0; i <= 80; i++) { const p = pos(id, t0 + (t1 - t0) * i / 80); d += (i ? ' L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }
        el('path', { d, stroke: '#fff', 'stroke-width': 4.5, 'stroke-dasharray': '3 11', 'marker-end': 'url(#hw)' }, trails);
      };
      // Set-up only, no arrows (Ken 2026-12-11): the animation shows the runs and passes.
      // Labels: who attacks and who defends in this phase.
      const tag = (x, y, txt) => {
        const g = el('g', {}, svg), w = txt.length * 11 + 28;
        el('rect', { x: x - w / 2, y: y - 20, width: w, height: 38, rx: 19, fill: '#14181b', opacity: .88 }, g);
        const t = el('text', { x, y: y + 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = txt;
      };
      tag(104, 442, 'Defend'); tag(652, 245, 'Attack');
      return {};
      const call = el('g', {}, svg);
      el('rect', { x: 455, y: 207, width: 150, height: 44, rx: 22, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, call);
      const ct = el('text', { x: 530, y: 237, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, call); ct.textContent = `"${P.call}"`;
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': DASH[p[5]] ? 5 : 6, 'stroke-dasharray': DASH[p[5]] ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const FLASH = [[0.15, P.call], [P.pt, 'Point!']];

    const renderAt = (t) => {
      place(t);
      let b = null, lift = 0, kind = null;
      passes.forEach(([bi, a, z, t0, t1, k, at], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(pos(a, t0)), Z = z ? hand(pos(z, t1)) : at, u = c01((t - t0) / (t1 - t0));
        const lo = LOFT[k] || 0;
        let pt;
        if (lo) { const r = arc(A, Z, u, 26 * lo); pt = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u) * lo; }
        else { pt = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`); }
        const last = i === passes.length - 1;
        if (u < 1) b = pt; else if (!last) b = hand(pos(z, t)); else if (t < t1 + 0.6) b = z ? hand(pos(z, t)) : Z;
        if (t <= t1 + 0.35) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
      });
      // Before the first pass the ball waits in the coach's hands.
      if (!b && t < passes[0][3]) b = hand(pos('C', t));
      if (kind && kind.k !== 'Point') {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      ballG.setAttribute('opacity', b ? 1 : 0);
      if (b) {
        ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 26); ball.setAttribute('r', 13 + lift * 7);
        shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9); shadow.setAttribute('opacity', 0.3 - lift * 0.15);
      }
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 22 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; P.stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; P.notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: P.lineNo[s] };
    };
    return { renderAt, duration: P.dur, steps: P.steps, stepStart: P.stepStart };
  }
  return { title: 'Backs & Forwards Drill', sub: 'Numbers called: 1 v 1, then 3 v 3', code: 'Football',
    phases: [{ n: 1, label: 'Phase 1: 1 v 1', sub: 'One number called: 1 v 1' }, { n: 2, label: 'Phase 2: 3 v 3', sub: 'Three numbers called: 3 v 3' }],
    build, posAt, players };
})();
