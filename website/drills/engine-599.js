(window.DrillEngines = window.DrillEngines || {})['599'] = (() => {

  // Backs and Forwards (kids' football, CoachSmart library). Six cones make a rectangle in front of the goal.
  // Two teams of 4, numbered 1-4, wait outside the middle cones. The coach calls numbers: the defenders round
  // the cone nearest the goal, the attackers the cone furthest away; the coach plays the ball to the attackers,
  // who pass and work it round to score. Phase 2 swaps roles (mirror image).
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 40, X1 = 720, YE = 110;
  // Six cones in a rectangle in front of the goal: left and right columns, near / middle / far rows.
  const CL = 230, CR = 530, RN = 310, RM = 480, RF = 650;
  const cones = [[CL, RN], [CL, RM], [CL, RF], [CR, RN], [CR, RM], [CR, RF]];
  // Club colour team waits outside the left middle cone, white team outside the right one (as in the old card).
  const players = {
    L1: ['red', 95, 452, 1], L2: ['red', 153, 452, 2], L3: ['red', 95, 510, 3], L4: ['red', 153, 510, 4],
    R3: ['white', 607, 452, 3], R4: ['white', 665, 452, 4], R1: ['white', 607, 510, 1], R2: ['white', 665, 510, 2],
    C: ['coach', 380, 215, 'C'],
  };
  // Defenders round the cone nearest the goal, attackers round the one furthest from it.
  const near = (cx) => [[cx - 60, 380], [cx - 62, 300], [cx - 30, 255], [cx + 15, 248], [cx + 55, 270], [cx + 70, 310]];
  const far = (cx) => [[cx + 62, 590], [cx + 64, 670], [cx + 30, 712], [cx - 15, 716], [cx - 55, 692], [cx - 72, 650]];
  // Phase 1 ("1 and 2!"): club colour 1 and 2 defend, white 1 and 2 attack.
  const segs1 = {
    // Defender 1 steps up to the first attacker, is beaten by the give and go, then tracks back.
    L1: [['m', 0.6, 2.4, [95, 400], ...near(CL).slice(1)], ['m', 2.4, 3.3, [360, 400], [410, 470]], ['m', 3.3, 4.8, [395, 440], [380, 420]], ['m', 7.0, 9.6, [250, 420], [150, 420], [95, 452]]],
    // Defender 2 closes the attacker near goal and is beaten by the second give and go.
    L2: [['m', 1.3, 3.1, [153, 400], ...near(CL)], ['m', 3.1, 4.4, [360, 320], [440, 335]], ['m', 4.7, 5.4, [425, 342]], ['m', 7.35, 9.9, [370, 272], [260, 290], [160, 380], [153, 452]]],
    R1: [['m', 0.6, 2.4, [607, 560], ...far(CR).slice(1)], ['m', 2.4, 3.3, [452, 575], [445, 525]], ['m', 3.3, 4.4, [492, 470], [498, 420], [480, 385]],
      ['m', 4.4, 5.7, [495, 350], [510, 315], [495, 280]], ['m', 5.7, 6.7, [470, 258]], ['m', 7.0, 9.6, [540, 400], [555, 560], [607, 585], [607, 510]]],
    R2: [['m', 1.1, 2.9, [665, 560], ...far(CR)], ['m', 2.9, 4.0, [400, 600], [350, 550], [330, 510]], ['m', 4.0, 5.4, [320, 450], [315, 400], [320, 370]],
      ['m', 5.4, 6.4, [345, 320]], ['m', 7.6, 10.4, [440, 420], [500, 610], [665, 600], [665, 510]]],
  };
  // Spread the layout down the pitch: everything above was laid out on a tighter grid.
  const SY = (y) => Math.round(230 + (y - 215) * 1.3);
  for (const id in players) players[id][2] = SY(players[id][2]);
  for (const c of cones) c[1] = SY(c[1]);
  for (const id in segs1) for (const sg of segs1[id]) for (let i = 3; i < sg.length; i++) sg[i] = [sg[i][0], SY(sg[i][1])];
  const PT = { x: 380, y: 50 };
  const passes1 = [
    [0, 'C', 'R1', 2.0, 2.9, "Coach's pass"], [0, 'R1', 'R2', 3.3, 3.7, 'Hand pass'], [0, 'R2', 'R1', 4.0, 4.45, 'Give and go'],
    [0, 'R1', 'R2', 4.7, 5.1, 'Hand pass'], [0, 'R2', 'R1', 5.35, 5.8, 'Give and go'], [0, 'R1', null, 6.0, 6.8, 'Point', PT],
  ];
  // Phase 2 is the mirror image with roles swapped: white 3 and 4 defend (near right cone), club colour 3 and 4 attack.
  const MID = { L1: 'R4', L2: 'R3', R1: 'L4', R2: 'L3', C: 'C' };
  const mir = (sg) => sg.map(([k, t0, t1, ...path]) => [k, t0, t1, ...path.map(([x, y]) => [W - x, y])]);
  const segs2 = {}; for (const id in segs1) segs2[MID[id]] = mir(segs1[id]);
  const passes2 = passes1.map(([b, a, z, t0, t1, k, at]) => [b, MID[a], z && MID[z], t0, t1, k, at]);
  const PH = {
    1: { segs: segs1, passes: passes1, call: '1 and 2!',
      steps: ['Coach calls "1 and 2!": both teams send those numbers',
        'Defenders round the cone nearest the goal, attackers the one furthest away',
        'Coach plays the ball in to the attackers',
        'Pass and keep moving: no shooting yet',
        'Give and go: pass, sprint past your defender, take it back',
        'Beat them, then shoot',
        'Back to your group: next call'],
      notes: [[0.6, 'White attack, club colour defend'], [2.0, 'Ball in to the first attacker'], [3.3, 'Pass to 2 and go'], [4.0, 'Sprint past the defender: 2 gives it back'],
        [4.7, 'Again: pass and go round the next defender'], [5.35, 'Give and go: in behind'], [6.0, 'Strike on the run'], [6.8, 'Point!'], [7.2, 'Jog back, next pair ready']] },
    2: { segs: segs2, passes: passes2, call: '3 and 4!',
      steps: ['Swap roles: coach calls "3 and 4!"',
        'Defenders round the cone nearest the goal, attackers the one furthest away',
        'Coach plays the ball in to the attackers',
        'Pass and keep moving: no shooting yet',
        'Give and go: pass, sprint past your defender, take it back',
        'Beat them, then shoot',
        'Back to your group: keep rotating'],
      notes: [[0.6, 'Now club colour attack, white defend'], [2.0, 'Ball in to the first attacker'], [3.3, 'Pass to 3 and go'], [4.0, 'Sprint past the defender: 3 gives it back'],
        [4.7, 'Again: pass and go round the next defender'], [5.35, 'Give and go: in behind'], [6.0, 'Strike on the run'], [6.8, 'Point!'], [7.2, 'Jog back, rotate again']] },
  };
  const lineNo = [1, 1, 2, 2, 2, 2, 1];
  const stepStart = [0, 0.6, 2.0, 3.3, 4.0, 6.0, 7.0];
  const DUR = 10.8;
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
    svg.setAttribute('viewBox', opt.square ? '-55 45 870 870' : `0 0 ${W} ${H}`);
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
    el('rect', { x: 320, y: YE, width: 120, height: 50, ...ln }, svg);
    // Goal: net behind the line, crossbar, posts.
    el('rect', { x: 350, y: YE - 26, width: 60, height: 26, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
    el('line', { x1: 350, y1: YE, x2: 410, y2: YE, stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg);
    for (const x of [350, 410]) el('circle', { cx: x, cy: YE, r: 9, fill: '#fff', stroke: '#14181b', 'stroke-width': 3 }, svg);
    // The six cones.
    for (const [x, y] of cones) el('path', { d: `M${x - 17},${y + 14} L${x},${y - 20} L${x + 17},${y + 14} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg);
    // Spare balls beside the coach.
    for (const [x, y] of [[318, 215], [330, 247], [442, 215], [430, 247]]) el('circle', { cx: x, cy: y, r: 10, fill: '#fff', stroke: '#444', 'stroke-width': 2 }, svg);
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
      // Runs: both defenders round the near cone, both attackers round the far cone and on through the moves.
      run(def[0], 0.65, 2.4); run(atk[0], 0.65, 6.0); run(atk[1], 2.9, 5.35);
      const line = (A, Z, o) => {
        const dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy), a = o.a || 30, z = o.z || 30;
        const A2 = { x: A.x + dx / L * a, y: A.y + dy / L * a }, Z2 = { x: Z.x - dx / L * z, y: Z.y - dy / L * z };
        el('path', { d: o.bow ? arc(A2, Z2, 1, o.bow).d : `M${A2.x},${A2.y} L${Z2.x},${Z2.y}`, stroke: '#FFD400', 'stroke-width': o.w || 5.5, 'stroke-dasharray': o.dash, 'marker-end': 'url(#h)' }, trails);
      };
      // Every pass, from where it is played to where it is caught, then the point.
      passes.forEach(([, a, z, t0, t1, k]) => {
        const A = pos(a, t0), Z = z ? pos(z, t1) : PT;
        line(A, Z, { dash: DASH[k] ? '16 11' : null, bow: a === 'C' ? 0 : z ? 0 : (ph === 1 ? -30 : 30), a: a === 'C' ? 30 : 26, z: z ? 26 : 20 });
        if (z && a !== 'C') el('circle', { cx: Z.x, cy: Z.y, r: 21, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 3, 'stroke-dasharray': '6 5' }, trails);
      });
      // Labels: who attacks and who defends in this phase.
      const tag = (x, y, txt) => {
        const g = el('g', {}, svg), w = txt.length * 11 + 28;
        el('rect', { x: x - w / 2, y: y - 20, width: w, height: 38, rx: 19, fill: '#14181b', opacity: .88 }, g);
        const t = el('text', { x, y: y + 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = txt;
      };
      tag(124, 700, ph === 1 ? 'Defend' : 'Attack'); tag(636, 700, ph === 1 ? 'Attack' : 'Defend');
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
    const FLASH = [[0.15, P.call], [6.8, 'Point!']];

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
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; P.notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps: P.steps, stepStart };
  }
  return { title: 'Backs and Forwards', sub: 'Numbers called: attack, defend, then swap', code: 'Football',
    phases: [{ n: 1, label: 'Phase 1', sub: 'White attack, club colour defend' }, { n: 2, label: 'Phase 2: swap', sub: 'Swap roles: club colour attack' }],
    build, posAt, players };
})();
