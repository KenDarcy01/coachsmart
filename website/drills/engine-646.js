(window.DrillEngines = window.DrillEngines || {})['646'] = (() => {

  // Star Drill Handpassing (Clontarf football). Five cones in a star (original card layout), a line of 3 at each.
  // The ball goes 1 -> 2 -> 3 -> 4 -> 5 -> 1, every pass across the star (skipping a cone). The front player steps
  // in off their cone, takes the pass on the run, hand passes straight on, then follows the pass to the back of that line.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const CX0 = 380, CY0 = 470, R = 190;
  const ANG = { 1: -90, 2: 126, 3: -18, 4: 198, 5: 54 };
  const U = {}, CONE = {};
  for (const s in ANG) { const a = ANG[s] * Math.PI / 180; U[s] = [Math.cos(a), Math.sin(a)]; CONE[s] = [CX0 + R * U[s][0], CY0 + R * U[s][1]]; }
  const ST = {}; for (const s in ANG) ST[s] = [CONE[s][0] + U[s][0] * 48, CONE[s][1] + U[s][1] * 48, U[s][0], U[s][1]];
  const LINE_GAP = 64;
  const slot = (s, i) => ({ x: ST[s][0] + ST[s][2] * LINE_GAP * i, y: ST[s][1] + ST[s][3] * LINE_GAP * i });
  const nxt = (s) => String(s % 5 + 1);
  const add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
  const dirTo = (a, b) => { const dx = CONE[b][0] - CONE[a][0], dy = CONE[b][1] - CONE[a][1], L = Math.hypot(dx, dy); return [dx / L, dy / L]; };
  const perp = (v) => [-v[1], v[0]];
  const G = 1.15, F = 0.62, NP = 16, DT = 1 / 60, JOG = 200, STEP = 160;
  // Pass i (0..NP-1) leaves cone s(i) at i*G + 0.7 and is caught at cone s(i+1) F later.
  const sOf = (i) => String(i % 5 + 1), rel = (i) => 0.7 + i * G;
  const turns = [], passes = [];
  const holder = [];
  for (let i = 0; i <= NP; i++) {
    const s = sOf(i), n = nxt(s), d = dirTo(s, n), C = add(CONE[s], U[s], -14);
    const P = add(C, d, 40);                          // released on the run, just past the cone
    const side = perp(d);
    const near = add(add(CONE[n], dirTo(s, n), -60), side, 60);   // follow the pass, keep off the ball's line
    let pn = perp(U[n]); if (pn[0] * side[0] + pn[1] * side[1] < 0) pn = [-pn[0], -pn[1]];
    const beside = add(add(CONE[n], U[n], 40), pn, 72);
    const back = add(add(CONE[n], U[n], 48 + LINE_GAP * 3.2), pn, 60);       // round the side to the back of that line
    const tr = rel(i), tc = i ? rel(i - 1) + F : 0.3;
    const S0 = [slot(s, 0).x, slot(s, 0).y];
    let runs;
    if (i === NP) runs = [[tc - 0.55, tc, [S0, C]], [tc, tc + 0.7, [C, add(C, d, 60)]]];
    else runs = [[i ? tc - 0.55 : 0, i ? tc : 0.3, [S0, C]], [i ? tc : 0.3, tr, [C, P]], [tr, tr + 1.9, [P, near]]];
    holder.push(turns.push(i === NP ? { s, runs, dest: null, via: [] } : { s, runs, dest: n, via: [beside, back] }) - 1);
    if (i) passes.push({ from: holder[i - 1], to: holder[i], t0: rel(i - 1), t1: rel(i - 1) + F, k: 'Hand pass' });
  }
  const DUR = rel(NP - 1) + F + 1.6;

  const steps = ['1 hand passes across the star to 2, skipping a cone',
    '1 follows the pass to the back of line 2',
    '2 steps in off the cone and takes it on the run',
    '2 hand passes straight on across to 3 and follows it',
    '3 to 4, 4 to 5, 5 back to 1',
    'Keep it going round the star'];
  const lineNo = [1, 2, 3, 4, 5, null];
  const stepStart = [0, 0.75, 1.0, rel(1), rel(2), rel(5)];
  const notes = [[0.1, 'Chest-high pass into the space in front'], [0.75, 'Follow your pass'], [1.0, 'Step onto it, never wait'],
    [rel(1), 'Catch and give it on the run'], [rel(2), 'Next one steps up to the cone'], [rel(5), 'Quick hands, keep it moving'], [DUR - 1, '']];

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

  // Simulate: three per line, a turn takes the line's front player out (the next steps up), and when the run ends
  // they jog round the side to the back of the next line. Frames are cached so any moment can be shown.
  const ids = [], q0 = {};
  for (const s in ST) { q0[s] = []; for (let i = 0; i < 3; i++) { const id = 'P' + s + i; ids.push(id); q0[s].push(id); } }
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
        tn.runs[0][2] = [[pos[id].x, pos[id].y], ...tn.runs[0][2].slice(1)];  // start from where they really are
      });
      for (const id in act) {
        const tn = act[id], last = tn.runs[tn.runs.length - 1];
        const r = tn.runs.find((r) => t >= r[0] && t <= r[1]) || (t > last[1] ? null : tn.runs[0]);
        if (r) { const u = c01((t - r[0]) / (r[1] - r[0])); pos[id] = along(r[2], r === tn.runs[0] ? flowIn(u) : u); continue; }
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
    svg.setAttribute('viewBox', opt.square ? '-60 0 880 880' : `0 0 ${W} ${H}`);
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
    for (const k in CONE) {
      const [x, y] = CONE[k];
      el('ellipse', { cx: x + 3, cy: y + 18, rx: 20, ry: 6, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 22} L${x + 18},${y + 16} L${x - 18},${y + 16} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
      const p = perp(U[k]), lx = x + p[0] * 62 + U[k][0] * 30, ly = y + p[1] * 62 + U[k][1] * 30;
      el('circle', { cx: lx, cy: ly, r: 20, fill: '#14181b', stroke: '#fff', 'stroke-width': 2.5 }, svg);
      const tx = el('text', { x: lx, y: ly + 7, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
      tx.textContent = k;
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
      { const h = hand(slot('1', 0)); el('circle', { cx: h.x, cy: h.y, r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg); }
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
        if (false) { const r = arc(A, Z, ease(u), -40); pt = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u); }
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
  return { title: 'Star Drill Handpassing', sub: 'Hand pass across the star, take it on the run, follow your pass', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Hand pass across the star, take it on the run, follow your pass' }], build, posAt, players, dur: DUR };
})();
