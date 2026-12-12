(window.DrillEngines = window.DrillEngines || {})['630'] = (() => {

  // 8-Cone Kicking Drill (Clontarf football), redone 2026-12-12 to the drill rules. Eight lines round a square (original
  // card layout), two in each. Kick long down a side to the far line; that player steps onto it and pops a hand pass into
  // the space in front of the runner coming across from the next line, who catches and kicks on without stopping.
  // Everyone follows their pass to the back of the line they passed to. 1 -> 2 -> 3 ... 8 -> 1, round and round.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const T9 = (x, y) => [(x - 450) * 0.9 + 380, (y - 450) * 0.9 + 470];
  const RAW = { 1: [322, 188, 0, -1], 8: [180, 262, -1, 0], 6: [578, 188, 0, -1], 7: [720, 262, 1, 0],
    3: [180, 638, -1, 0], 2: [322, 712, 0, 1], 5: [578, 712, 0, 1], 4: [720, 638, 1, 0] };
  const ST = {}, U = {}, F = {};
  for (const s in RAW) { const [x, y, dx, dy] = RAW[s], p = T9(x, y); ST[s] = [p[0], p[1], dx, dy]; U[s] = [dx, dy]; F[s] = p; }
  const LINE_GAP = 62;
  const off = (i) => (i ? 58 + 52 * i : 0);  // the cone sits between the front player and the rest of the line
  const slot = (s, i) => ({ x: ST[s][0] + ST[s][2] * off(i), y: ST[s][1] + ST[s][3] * off(i) });
  const add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
  const perp = (v) => [-v[1], v[0]];
  const CEN = [380, 470];
  const toward = (s, v) => (v[0] * (CEN[0] - F[s][0]) + v[1] * (CEN[1] - F[s][1]) >= 0 ? v : [-v[0], -v[1]]);
  // Cones sit beside each line's front spot (as on the original card).
  const CONE = {}; for (const s in F) CONE[s] = add(F[s], U[s], 60);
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

  const KF = 1.25, HF = 0.32, DT = 1 / 60, JOG = 210, STEP = 160, NP = 24;
  const ORDER = ['1', '2', '3', '4', '5', '6', '7', '8'];
  const sOf = (j) => ORDER[j % 8];
  const PH = { 1: { line: 2 } };
  const tC = [], tR = [];
  for (let j = 0, t = 0.4; j <= NP; j++) {
    const run = sOf(j) % 2 === 1;
    tC.push(t); tR.push(t + (run ? 0.42 : 0.28));
    t = tR[j] + (run ? KF : HF);
  }
  const r1 = (x) => Math.round(x * 100) / 100;
  const TXT = { 1: { steps: ['1 runs onto a hand pass and kicks long down the side to 2',
    '2 steps onto the kick and pops it in front of 3, running across', '3 catches on the run and kicks long across to 4',
    '4 pops to 5, who kicks long up to 6', '6 pops to 7, who kicks across to 8; 8 pops to 1', 'Follow your pass to the back of that line, keep it going'],
    at: [0, r1(tR[1] - 0.2), r1(tC[2]), r1(tR[3] - 0.2), r1(tR[5] - 0.2), r1(tC[8])],
    notes: [[0.1, 'Strike it long and true'], [r1(tR[1] - 0.2), 'Pop it into the space in front, not at the runner'], [r1(tC[2]), 'Catch and kick without breaking stride'],
      [r1(tR[3] - 0.2), 'Follow your pass to the back of that line'], [r1(tR[5] - 0.2), 'Call loudly for the ball'], [r1(tC[8]), 'Every line keeps moving']] } };

  const makeSim = (n) => {
    const cfg = PH[n], turns = [], passes = [], firsts = [];
    let end = 0;
    // Holder j has the ball at station sOf(j). Odd stations (1,3,5,7) are runners: they take a hand pass on the run and
    // kick long. Even stations (2,4,6,8) catch the kick stepping in and pop a hand pass in front of the next runner.
    const holder = [];
    for (let j = 0; j <= NP; j++) {
      const s = sOf(j), nx = sOf(j + 1), run = Number(s) % 2 === 1, S0 = [slot(s, 0).x, slot(s, 0).y];
      const tc = tC[j], tr = tR[j], last = j === NP;
      let runs, C, P;
      if (run) {                                   // runner: across the square onto the pop, kick on the move
        C = add(add(F[s], U[s], -80), toward(s, perp(U[s])), 40); P = add(C, U[s], -48);
        runs = [[Math.max(0, tc - 0.75), tc, [S0, C]], [tc, tr, [C, P]]];
      } else {                                     // kick receiver: step in onto the ball, pop it on
        C = add(F[s], U[s], -14); P = add(C, U[s], -14);
        runs = [[tc - 0.45, tc, [S0, C]], [tc, tr, [C, P]]];
      }
      if (last) runs.push([tr, tr + 0.6, [P, add(P, U[s], run ? -40 : -20)]]);
      const pn = toward(nx, perp(U[nx]));
      const sd = run ? 70 : -70;  // runners go round the inside of the next line, receivers round the outside
      const beside = add(add(F[nx], U[nx], 30), pn, sd);
      const back = add(add(F[nx], U[nx], off(cfg.line - 1) + 30), pn, sd * 1.1);
      const away = add(P, toward(s, U[s]), 0);
      if (!last) runs.push([tr, tr + (run ? 1.5 : 0.9), [P, add(beside, U[nx], -40)]]);
      holder.push(turns.push(last ? { s, runs, dest: null, via: [] } : { s, runs, dest: nx, via: [beside, back], hold: run ? 0.45 : 1.5 }) - 1);
      if (j) passes.push({ b: 0, from: holder[j - 1], to: holder[j], t0: tR[j - 1], t1: tC[j], k: sOf(j - 1) % 2 === 1 ? 'Kick pass' : 'Hand pass' });
      if (last) end = tr + 0.8;
    }
    firsts.push(holder[0]);
    const DUR = end + 0.8;
    // Simulate the lines: a turn takes the line's front player out (the next steps up after a beat), and when the
    // run ends they jog round the side to the back of the next line. Frames are cached so any moment can be shown.
    const ids = [], q0 = {};
    for (const s in ST) { q0[s] = []; for (let i = 0; i < cfg.line; i++) { const id = 'P' + s + i; ids.push(id); q0[s].push(id); } }
    const who = [], frames = [];
    const pos = {}, queues = {}, act = {}, go = {}, hold = {};
    for (const s in ST) { queues[s] = [...q0[s]]; queues[s].forEach((id, i) => (pos[id] = slot(s, i))); }
    const started = new Set();
    const order = turns.map((tn, i) => i).sort((a, b) => turns[a].runs[0][0] - turns[b].runs[0][0]);
    for (let k = 0; k * DT <= DUR + 0.01; k++) {
      const t = k * DT;
      for (const i of order) {
        const tn = turns[i];
        if (started.has(i) || t < tn.runs[0][0]) continue;
        started.add(i); hold[tn.s] = t + (tn.hold || 0.45); const id = queues[tn.s].shift(); who[i] = id; act[id] = tn; delete go[id];
        tn.runs[0][2] = [[pos[id].x, pos[id].y], ...tn.runs[0][2].slice(1)];  // start from where they really are
      }
      for (const id in act) {
        const tn = act[id], lr = tn.runs[tn.runs.length - 1];
        const r = tn.runs.find((r) => t >= r[0] && t <= r[1]) || (t > lr[1] ? null : tn.runs[0]);
        if (r) { const u = c01((t - r[0]) / (r[1] - r[0])); pos[id] = along(r[2], r === tn.runs[0] ? flowIn(u) : u); continue; }
        delete act[id];
        if (tn.dest) { queues[tn.dest].push(id); go[id] = { via: tn.via.map(([x, y]) => ({ x, y })) }; }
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
    const frameAt = (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.round(t / DT)))];
    return { cfg, turns, passes, firsts, who, ids, frameAt, DUR, posAt: (id, t) => frameAt(t)[id] };
  };
  const SIMS = {}, sim = (n) => SIMS[n] || (SIMS[n] = makeSim(n));
  let cur = 1;
  const posAt = (id, t) => sim(cur).posAt(id, t) || { x: -500, y: -500 };
  const players = Object.fromEntries(Object.keys(ST).flatMap((s) => [0, 1].map((i) => ['P' + s + i, ['red']])));
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = ''; cur = phase || 1; const S = sim(cur), frameAt = S.frameAt, ids = Object.keys(players), DUR = S.DUR;
    const T = TXT[1], steps = T.steps, stepStart = T.at, notes = [...T.notes, [DUR - 1, '']];
    svg.setAttribute('viewBox', opt.square ? '-60 30 880 880' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    for (const [id, c] of [['h', '#FFD400'], ['hw', '#fff']]) {
      const m = el('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
    }
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: '#2E7D32' }, svg);
    for (let i = -2; i < 14; i++) if (i % 2) el('rect', { x: -200, y: i * H / 12, width: W + 400, height: H / 12, fill: '#2a7430' }, svg);
    for (const k in CONE) {
      const [x, y] = CONE[k];
      el('ellipse', { cx: x + 3, cy: y + 18, rx: 20, ry: 6, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 22} L${x + 18},${y + 16} L${x - 18},${y + 16} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
      const p = toward(k, perp(U[k])), [lx, ly] = add(add(F[k], p, -48), U[k], 26);
      el('circle', { cx: lx, cy: ly, r: 19, fill: '#14181b', stroke: '#fff', 'stroke-width': 2.5 }, svg);
      const tx = el('text', { x: lx, y: ly + 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
      tx.textContent = k;
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      tok[id] = g;
    }
    const place = (t) => { const f = frameAt(t); for (const id of ids) { const q = f[id]; tok[id].setAttribute('display', q ? '' : 'none'); if (q) tok[id].setAttribute('transform', `translate(${q.x},${q.y})`); } };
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
      for (const cb of [0]) { const h = hand(slot('1', 0)); el('circle', { cx: h.x, cy: h.y, r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg); }
      return {};
    }

        const balls = [0].map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const passEls = S.passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': p.k === 'Kick pass' ? 6 : 5, 'stroke-dasharray': p.k === 'Kick pass' ? null : '12 9', 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const P = (i, t) => S.posAt(S.who[i], t) || frameAt(t)['P10'];

    const renderAt = (t) => {
      place(t);
      const at = S.firsts.map((f) => hand(P(f, t)));
      let kind = null, lift = 0;
      S.passes.forEach((p, i) => {
        const e = passEls[i];
        if (t < p.t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(P(p.from, p.t0)), Z = hand(P(p.to, p.t1)), u = c01((t - p.t0) / (p.t1 - p.t0));
        let pt;
        if (p.k === 'Kick pass') { const r = arc(A, Z, ease(u), -36); pt = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u); }
        else { pt = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`); }
        at[p.b] = u < 1 ? pt : hand(P(p.to, t));
        if (t <= p.t1 + 0.3) kind = { k: p.k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - p.t1 - 0.4) / 0.3));
      });
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2 + 70); kindR.setAttribute('y', kind.y - 30); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x + 70); kindT.setAttribute('y', kind.y - 3);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      at.forEach((b, i) => { balls[i].b.setAttribute('cx', b.x); balls[i].b.setAttribute('cy', b.y - lift * 50); balls[i].b.setAttribute('r', 13 + lift * 7); balls[i].sh.setAttribute('cx', b.x + 3); balls[i].sh.setAttribute('cy', b.y + 9); });
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '8-Cone Kicking Drill', sub: 'Kick pass and hand pass around the square', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Kick pass and hand pass around the square' }], build, posAt, players, get dur() { return sim(1).DUR; }, sim };
})();
