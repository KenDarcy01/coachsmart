(window.DrillEngines = window.DrillEngines || {})['629'] = (() => {

  // Linear Kick Pass Chain (Clontarf football). Four cones in a line 20 m apart, a line of players at each.
  // Ken 2026-12-12: two at each end cone, one on each middle cone. Up: 1 kicks over 2 to 3 and takes cone 2.
  // 2 runs past cone 3 for a pop pass from 3 (who stays on cone 3) and hand passes to the end player, joining that line. 4 catches on the move, loops and kicks long back down to 2: the same
  // pattern runs the other way (the down half is the up half mirrored, y -> 1000 - y).
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const M = (pts) => pts.map(([x, y]) => [x, 1000 - y]);
  const CY = { 1: 860, 2: 620, 3: 380, 4: 140 }, CX = 420, FX = 360;
  const ST = { 1: [FX, 860, -1, 0], 2: [FX, 620, -1, 0], 3: [FX, 380, -1, 0], 4: [FX, 140, -1, 0] };
  const LINE_GAP = 64;
  const slot = (s, i) => ({ x: ST[s][0] + ST[s][2] * LINE_GAP * i, y: ST[s][1] + ST[s][3] * LINE_GAP * i });
  const CONES = { c1: [CX, 860], c2: [CX, 620], c3: [CX, 380], c4: [CX, 140] };
  // Up-half paths (the down half mirrors them).
  const KRUN = [[360, 860], [420, 800]];                                   // first kicker's run-up
  const KPOST = [[420, 800], [425, 750], [400, 700]], KVIA = [];  // kicker follows the kick and takes cone 2
  const RRUN = [[360, 620], [420, 575], [470, 500], [478, 420], [470, 330], [445, 262]];
  const ROUT = [[445, 262], [485, 195], [492, 115], [460, 72]], RVIA = [[200, 72]]; // runner follows to line 4
  const CRUN = [[360, 380], [390, 440]];
  const COUT = [[390, 440], [372, 420], [360, 385]], CVIA = [];  // 3 pops it and drops back to cone 3
  const FRUN = [[360, 140], [395, 205]];
  const FLOOP = [[395, 205], [445, 245], [490, 250], [505, 205], [480, 160], [440, 150], [415, 170], [420, 200]];
  const FLAST = [[395, 205], [440, 240], [478, 215]], FLVIA = [[495, 120], [470, 72], [200, 72]];
  const HALF = 4.0, NH = 6, DUR = (NH - 1) * HALF + 4.6, DT = 1 / 60, JOG = 210, STEP = 170;
  const mir = (h, pts) => (h % 2 ? M(pts) : pts);
  const L = (h, s) => String(h % 2 ? 5 - s : s);

  const turns = [], passes = [];
  let kicker = null;
  for (let h = 0; h < NH; h++) {
    const a = h * HALF;
    if (h === 0) kicker = turns.push({ s: '1', runs: [[0, 0.5, KRUN], [0.5, 1.2, KPOST]], dest: '2', via: KVIA }) - 1;
    const r = turns.push({ s: L(h, 2), runs: [[a + 0.8, a + 2.9, mir(h, RRUN)], [a + 2.9, a + 3.9, mir(h, ROUT)]], dest: L(h, 4), via: mir(h, RVIA) }) - 1;
    const c = turns.push({ s: L(h, 3), runs: [[a + 1.2, a + 1.95, mir(h, CRUN)], [a + 1.95, a + 2.5, mir(h, COUT)]], dest: L(h, 3), via: mir(h, CVIA) }) - 1;
    const last = h === NH - 1;
    const f = turns.push(last
      ? { s: L(h, 4), runs: [[a + 2.5, a + 3.25, mir(h, FRUN)], [a + 3.25, a + 3.9, mir(h, FLAST)]], dest: L(h, 4), via: mir(h, FLVIA) }
      : { s: L(h, 4), runs: [[a + 2.5, a + 3.25, mir(h, FRUN)], [a + 3.25, a + 4.5, mir(h, FLOOP)], [a + 4.5, a + 5.2, mir(h + 1, KPOST)]], dest: L(h + 1, 2), via: mir(h + 1, KVIA) }) - 1;
    passes.push({ from: kicker, to: c, t0: a + 0.5, t1: a + 1.95, k: 'Kick pass' });
    passes.push({ from: c, to: r, t0: a + 1.95, t1: a + 2.15, k: 'Hand pass' });
    passes.push({ from: r, to: f, t0: a + 2.9, t1: a + 3.25, k: 'Hand pass' });
    kicker = f;
  }

  const steps = ['1 kick passes long over the middle to 3',
    '1 follows the kick and takes cone 2',
    '2 lets the ball go over and runs past cone 3',
    '3 catches and pops a hand pass to the runner, then stays on cone 3',
    'The runner hand passes to the end player and joins that line',
    'The end player catches on the move, kicks back over cone 3 and takes cone 3',
    'Same again the other way'];
  const lineNo = [1, 2, 3, 4, 5, 6, null];
  const stepStart = [0, 0.55, 0.8, 1.95, 2.9, 3.25, 4.6];
  const notes = [[0.1, 'Strike it long and true'], [0.55, 'Follow your kick'], [0.8, 'Time the run, don’t arrive early'],
    [1.95, 'Pop it into the runner’s path'], [2.15, 'Take it in stride, never stop'], [2.9, 'Follow your pass to that line'],
    [3.25, 'Catch on the move and loop'], [4.6, 'Now back down the line'], [8.6, 'Keep it flowing, both ways'], [DUR - 1, '']];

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
  for (const s in ST) { q0[s] = []; for (let i = 0; i < (s === '1' || s === '4' ? 2 : 1); i++) { const id = 'P' + s + i; ids.push(id); q0[s].push(id); } }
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
    svg.setAttribute('viewBox', opt.square ? '-60 35 880 880' : `0 0 ${W} ${H}`);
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
    for (const s of [1, 2, 3]) {
      const y0 = CY[s] - 20, y1 = CY[s + 1] + 20, x = 620;
      el('line', { x1: x, y1: y0, x2: x, y2: y1, stroke: '#ffffff88', 'stroke-width': 2.5, 'stroke-dasharray': '8 8' }, svg);
      for (const y of [y0, y1]) el('line', { x1: x - 12, y1: y, x2: x + 12, y2: y, stroke: '#ffffff88', 'stroke-width': 2.5 }, svg);
      const t = el('text', { x: x + 22, y: (y0 + y1) / 2 + 8, 'font-size': 24, 'font-weight': 700, fill: '#ffffffcc', 'font-family': 'DM Sans, sans-serif' }, svg);
      t.textContent = '20 m';
    }
    for (const k in CONES) {
      const [x, y] = CONES[k];
      el('ellipse', { cx: x + 3, cy: y + 18, rx: 20, ry: 6, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 22} L${x + 18},${y + 16} L${x - 18},${y + 16} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    for (const s in ST) {
      const x = 70, y = ST[s][1];
      el('circle', { cx: x, cy: y, r: 20, fill: '#14181b', stroke: '#fff', 'stroke-width': 2.5 }, svg);
      const tx = el('text', { x, y: y + 7, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
      tx.textContent = s;
    }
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
      // The game's picture (Ken 2026-12-11: set-up only, no arrows; the animation shows the movement).
      place(0);
      el('circle', { cx: 380, cy: 842, r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg);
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
  return { title: 'Linear Kick Pass Chain', sub: 'Kick long over the middle, support run, hand pass on, then back the other way', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Kick long over the middle, support run, hand pass on, then back the other way' }], build, posAt, players, dur: DUR };
})();
