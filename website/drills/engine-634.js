(window.DrillEngines = window.DrillEngines || {})['634'] = (() => {

  // 4 Corner Diagonal Kicking Drill (Clontarf football). Four corner lines, each with a station cone beside the
  // line and a turning cone further in. 1 loops round its turning cone and kicks diagonally to 2, who loops round
  // theirs to catch on the move, solos across to 3 and hand passes to 3 coming round their cone. 3 kicks
  // diagonally to 4, who solos across to 1. Kickers follow the kick to the back of that line, runners join the
  // line they hand passed to. The bottom half is the top half mirrored (y -> 940 - y).
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const M = (pts) => pts.map(([x, y]) => [x, 940 - y]);
  // Station: front spot, which way the line runs out.
  const ST = { 1: [112, 300, -1, 0], 4: [648, 300, 1, 0], 3: [112, 640, -1, 0], 2: [648, 640, 1, 0] };
  const LINE_GAP = 64;
  const slot = (s, i) => ({ x: ST[s][0] + ST[s][2] * LINE_GAP * i, y: ST[s][1] + ST[s][3] * LINE_GAP * i });
  const CONES = { s1: [158, 300], s4: [602, 300], s3: [158, 640], s2: [602, 640], t1: [270, 195], t4: [490, 195], t3: [270, 745], t2: [490, 745] };
  // Kicker's loop over the turning cone, the runner's loop under theirs to the catch, then the solo across.
  const KLOOP = [[112, 300], [138, 235], [185, 175], [255, 140], [310, 165], [330, 215], [345, 262], [355, 300]];
  const RLOOP = [[648, 640], [648, 712], [610, 780], [535, 805], [472, 780], [452, 735], [462, 688]];
  const RSOLO = [[462, 688], [400, 684], [330, 690], [255, 690]];
  const KVIA = [[560, 500], [735, 598]];
  const RVIA = [[180, 726], [62, 694]];
  const CATCH = { x: 462, y: 688 };
  const T = 5.8, HALF = 2.9, LOOPS = 3, DUR = 20.4, DT = 1 / 60, JOG = 210, STEP = 170;

  // Turns: a line's front player takes their runs, then heads (via waypoints) to the back of another line.
  const turns = [], passes = [];
  for (let c = 0; c <= LOOPS; c++) {
    const a = c * T, b = a + HALF;
    const k1 = turns.push({ s: '1', runs: [[a, a + 1.6, KLOOP]], dest: c < LOOPS ? '2' : null, via: KVIA }) - 1;
    if (c === LOOPS) {
      if (c > 0) passes[passes.length - 1].to = k1;
      break;
    }
    if (c > 0) passes[passes.length - 1].to = k1;
    const r2 = turns.push({ s: '2', runs: [[a + 0.9, a + 2.85, RLOOP], [a + 2.85, a + 3.75, RSOLO]], dest: '3', via: RVIA }) - 1;
    const k3 = turns.push({ s: '3', runs: [[b, b + 1.6, M(KLOOP)]], dest: '4', via: M(KVIA) }) - 1;
    const r4 = turns.push({ s: '4', runs: [[b + 0.9, b + 2.85, M(RLOOP)], [b + 2.85, b + 3.75, M(RSOLO)]], dest: '1', via: M(RVIA) }) - 1;
    passes.push({ from: k1, to: r2, t0: a + 1.45, t1: a + 2.85, k: 'Kick pass' });
    passes.push({ from: r2, to: k3, t0: a + 3.55, t1: a + 3.9, k: 'Hand pass' });
    passes.push({ from: k3, to: r4, t0: b + 1.45, t1: b + 2.85, k: 'Kick pass' });
    passes.push({ from: r4, to: null, t0: b + 3.55, t1: b + 3.9, k: 'Hand pass' });
  }

  const steps = ['1 loops round the cone and kicks diagonally to 2',
    '2 times the run round their cone and catches on the move',
    '2 solos across and hand passes to 3 coming round the cone',
    '3 kicks diagonally to 4, who catches on the move',
    '4 solos across and hand passes to 1: keep it moving',
    'Follow your pass to the back of that line'];
  const lineNo = [1, 2, 3, 4, 5, null];
  const stepStart = [0, 2.3, 2.95, 4.3, 5.75, 11.6];
  const notes = [[0.2, 'Loop round the cone at pace'], [1.45, 'Kick it ahead into the runner’s path'], [2.3, 'Meet it at full pace'],
    [2.95, 'Eyes up on the solo'], [3.55, 'Pop it in front of the runner'], [4.35, 'Kicker follows the kick to that line'],
    [5.75, 'Runner joins the line they passed to'], [11.6, 'Catch it into the body, keep moving'], [17.4, '']];

  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
    let d = u * tot, i = 0;
    while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; }
    const f = L[i] ? Math.min(1, d / L[i]) : 0;
    return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f };
  };
  // Loops start from a standstill; the solo carries on at the speed of the catch.
  const flowIn = (u) => { const a = 0.25; return u < a ? (u * u) / (2 * a) / (1 - a / 2) : (u - a / 2) / (1 - a / 2); };

  // Simulate: two players per line, a turn takes the line's front player out (the next steps up), and when their
  // runs end they jog to the back of the next line. Frames are cached so any moment can be shown.
  const ids = [], q0 = {};
  for (const s in ST) { q0[s] = []; for (let i = 0; i < 2; i++) { const id = 'P' + s + i; ids.push(id); q0[s].push(id); } }
  const players = Object.fromEntries(ids.map((id) => [id, ['red']]));
  const who = [], frames = [];
  {
    const pos = {}, queues = {}, act = {}, go = {}, hold = {};
    for (const s in ST) { queues[s] = [...q0[s]]; queues[s].forEach((id, i) => (pos[id] = slot(s, i))); }
    const started = new Set();
    for (let k = 0; k * DT <= DUR + 0.01; k++) {
      const t = k * DT;
      turns.forEach((tn, i) => {
        if (started.has(i) || t < tn.runs[0][0]) return;
        started.add(i); hold[tn.s] = t + 0.5; const id = queues[tn.s].shift(); who[i] = id; act[id] = tn; delete go[id];
      });
      for (const id in act) {
        const tn = act[id], last = tn.runs[tn.runs.length - 1];
        const r = tn.runs.find((r) => t >= r[0] && t <= r[1]) || (t > last[1] ? null : tn.runs[0]);
        if (r) {
          const u = c01((t - r[0]) / (r[1] - r[0]));
          const p = along(r[2], r === tn.runs[0] ? flowIn(u) : u); pos[id] = p; continue;
        }
        delete act[id];
        if (tn.dest) { queues[tn.dest].push(id); go[id] = { dest: tn.dest, via: tn.via.map(([x, y]) => ({ x, y })) }; }
      }
      for (const s in ST) queues[s].forEach((id, i) => {
        const g = go[id]; let tg = slot(s, t < (hold[s] || 0) ? i + 1 : i);
        if (g && g.via.length) tg = g.via[0];
        const d = Math.hypot(tg.x - pos[id].x, tg.y - pos[id].y), v = (i === 0 && !g && d < LINE_GAP * 1.5 ? STEP : JOG) * DT;
        if (d > 0.5) pos[id] = d <= v ? tg : lerp(pos[id], tg, v / d);
        else if (g) { if (g.via.length) g.via.shift(); else delete go[id]; }
      });
      frames.push(Object.fromEntries(ids.map((id) => [id, { ...pos[id] }])));
    }
  }
  const frameAt = (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.round(t / DT)))];
  const posAt = (id, t) => frameAt(t)[id];
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-10 66 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    for (const [id, c] of [['h', '#FFD400'], ['hw', '#fff']]) {
      const m = el('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
    }
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: 158, y: 195, width: 444, height: 550, fill: 'none', stroke: '#ffffff44', 'stroke-width': 2.5, 'stroke-dasharray': '10 12' }, svg);
    for (const k in CONES) {
      const [x, y] = CONES[k];
      el('ellipse', { cx: x + 3, cy: y + 18, rx: 20, ry: 6, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 22} L${x + 18},${y + 16} L${x - 18},${y + 16} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    for (const s in ST) {
      const x = ST[s][0], y = ST[s][1] < 470 ? 358 : 582;
      el('circle', { cx: x, cy: y, r: 20, fill: '#14181b', stroke: '#fff', 'stroke-width': 2.5 }, svg);
      const tx = el('text', { x, y: y + 7, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
      tx.textContent = s;
    }
    for (const [x, y] of [[40, 462], [64, 470], [44, 486]]) el('circle', { cx: x, cy: y, r: 10, fill: '#fff', stroke: '#444', 'stroke-width': 2 }, svg);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      tok[id] = g;
    }
    const place = (t) => { const f = frameAt(t); for (const id of ids) tok[id].setAttribute('transform', `translate(${f[id].x},${f[id].y})`); };
    const arc = (A, Z, u, bow) => {
      const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy) || 1;
      const C = { x: mx - (dy / L) * bow, y: my + (dx / L) * bow };
      const q = (s) => ({ x: (1 - s) * (1 - s) * A.x + 2 * (1 - s) * s * C.x + s * s * Z.x, y: (1 - s) * (1 - s) * A.y + 2 * (1 - s) * s * C.y + s * s * Z.y });
      let d = `M${A.x},${A.y}`; for (let i = 1; i <= 24; i++) { const p = q((i / 24) * u); d += ` L${p.x},${p.y}`; }
      return { d, at: q(u) };
    };
    const pathD = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
    const smooth = (pts) => {
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; d += ` Q${pts[i][0]},${pts[i][1]} ${mx},${my}`; }
      const z = pts[pts.length - 1]; return d + ` L${z[0]},${z[1]}`;
    };

    if (opt.still) {
      // The game's picture (Ken 2026-12-11: no arrows, the animation shows the movement): lines, cones, ball with 1.
      place(0);
      el('circle', { cx: 132, cy: 282, r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg);
      return {};
    }

    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': p.k === 'Hand pass' ? 5 : 6, 'stroke-dasharray': p.k === 'Hand pass' ? '12 9' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      let b = hand(posAt(who[0] || 'P10', t)), lift = 0, kind = null;
      passes.forEach((p, i) => {
        const e = passEls[i];
        if (t < p.t0 || p.to == null) { e.setAttribute('opacity', 0); return; }
        const A = hand(posAt(who[p.from], p.t0)), Z = hand(posAt(who[p.to], p.t1)), u = c01((t - p.t0) / (p.t1 - p.t0));
        let pt;
        if (p.k === 'Kick pass') { const r = arc(A, Z, ease(u), -40); pt = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u); }
        else { pt = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`); }
        b = u < 1 ? pt : hand(posAt(who[p.to], t));
        if (t <= p.t1 + 0.3) kind = { k: p.k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - p.t1 - 0.6) / 0.4));
      });
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2 + 70); kindR.setAttribute('y', kind.y - 30); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x + 70); kindT.setAttribute('y', kind.y - 3);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 60); ball.setAttribute('r', 13 + lift * 8);
      shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9); shadow.setAttribute('opacity', 0.3 - lift * 0.15);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '4 Corner Diagonal Kicking Drill', sub: 'Loop, kick diagonally, catch on the move, solo and hand pass', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Loop, kick diagonally, catch on the move, solo and hand pass' }], build, posAt, players, dur: DUR };
})();
