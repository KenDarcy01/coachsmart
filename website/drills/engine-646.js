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

  const G = 1.15, F = 0.62, DT = 1 / 60, JOG = 200, STEP = 160;
  const sOf = (i) => String(((i % 5) + 5) % 5 + 1);
  // Phases (Ken 2026-12-12): 1 ball, then a second ball, then three balls at once. Balls are spread evenly round the
  // star (start cone + a fraction of a beat), so every line gets a ball at regular gaps.
  const PH = {
    1: { balls: [[0, 0]], np: 16, line: 3 },
    2: { balls: [[0, 0], [2, 0.5]], np: 11, line: 3 },
    3: { balls: [[0, 0], [2, 1 / 3], [4, 2 / 3]], np: 9, line: 4 },
  };
  const TXT = {
    1: { steps: ['1 hand passes across the star to 2, skipping a cone', '1 follows the pass to the back of line 2',
      '2 steps in off the cone and takes it on the run', '2 hand passes straight on across to 3 and follows it',
      '3 to 4, 4 to 5, 5 back to 1', 'Keep it going round the star'], at: [0, 0.75, 1.0, 1.85, 3.0, 6.45],
      notes: [[0.1, 'Chest-high pass into the space in front'], [0.75, 'Follow your pass'], [1.0, 'Step onto it, never wait'],
        [1.85, 'Catch and give it on the run'], [3.0, 'Next one steps up to the cone'], [6.45, 'Quick hands, keep it moving']] },
    2: { steps: ['Ball 1 starts at cone 1, same as before', 'Ball 2 starts at cone 3, half a beat later',
      'Both go the same way round: 1, 2, 3, 4, 5', 'Same rules: take it on the run, follow your pass', 'Keep both balls moving'],
      at: [0, 1.0, 2.2, 4.0, 8.0],
      notes: [[0.1, 'Two balls, same direction'], [1.0, 'Keep the balls apart'], [2.2, 'Head up, know where both balls are'],
        [4.0, 'Call for it as you step in'], [8.0, 'Step up fast, lines stay busy']] },
    3: { steps: ['Three balls: start at cones 1, 3 and 5', 'Each starts a third of a beat after the one before',
      'All three go the same way round', 'Only pass when your receiver has stepped in', 'Fast hands, keep all three going'],
      at: [0, 0.9, 2.2, 4.0, 7.5],
      notes: [[0.1, 'Three balls, one direction'], [0.9, 'Every line stays busy'], [2.2, 'Eyes up, talk to your receiver'],
        [4.0, 'Ball to chest height, in front of them'], [7.5, 'Sharp and quick, no queues standing still']] },
  };

  const makeSim = (n) => {
    const cfg = PH[n], turns = [], passes = [], firsts = [];
    let end = 0;
    cfg.balls.forEach(([cb, of], bi) => {
      const ob = of * G, rel = (j) => 0.7 + ob + j * G, holder = [];
      for (let j = 0; j <= cfg.np; j++) {
        const s = sOf(cb + j), nx = sOf(cb + j + 1), d = dirTo(s, nx), C = add(CONE[s], U[s], -14);
        const P = add(C, d, 40), side = perp(d);
        const near = add(add(CONE[nx], d, -60), side, 60);
        let pn = perp(U[nx]); if (pn[0] * side[0] + pn[1] * side[1] < 0) pn = [-pn[0], -pn[1]];
        const beside = add(add(CONE[nx], U[nx], 40), pn, 72);
        const back = add(add(CONE[nx], U[nx], 48 + LINE_GAP * (cfg.line - 0.6)), pn, 64);
        const tr = rel(j), tc = j ? rel(j - 1) + F : ob + 0.3, S0 = [slot(s, 0).x, slot(s, 0).y];
        const last = j === cfg.np;
        const runs = last ? [[tc - 0.55, tc, [S0, C]], [tc, tc + 0.7, [C, add(C, d, 60)]]]
          : [[j ? tc - 0.55 : ob, tc, [S0, C]], [tc, tr, [C, P]], [tr, tr + 1.9, [P, near]]];
        holder.push(turns.push(last ? { s, runs, dest: null, via: [] } : { s, runs, dest: nx, via: [beside, back] }) - 1);
        if (j) passes.push({ b: bi, from: holder[j - 1], to: holder[j], t0: rel(j - 1), t1: rel(j - 1) + F });
        if (last) end = Math.max(end, tc + 0.8);
      }
      firsts.push(holder[0]);
    });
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
        started.add(i); hold[tn.s] = t + 0.45; const id = queues[tn.s].shift(); who[i] = id; act[id] = tn; delete go[id];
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
  const players = Object.fromEntries(Object.keys(ST).flatMap((s) => [0, 1, 2, 3].map((i) => ['P' + s + i, ['red']])));
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = ''; cur = phase || 1; const S = sim(cur), frameAt = S.frameAt, ids = Object.keys(players), DUR = S.DUR;
    const T = TXT[cur], steps = T.steps, stepStart = T.at, notes = [...T.notes, [DUR - 1, '']];
    svg.setAttribute('viewBox', opt.square ? (cur === 3 ? '-110 -80 980 980' : '-60 0 880 880') : (cur === 3 ? '-100 -137 960 1213' : `0 0 ${W} ${H}`));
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
      const p = perp(U[k]), lx = x + p[0] * 62 + U[k][0] * 30, ly = y + p[1] * 62 + U[k][1] * 30;
      el('circle', { cx: lx, cy: ly, r: 20, fill: '#14181b', stroke: '#fff', 'stroke-width': 2.5 }, svg);
      const tx = el('text', { x: lx, y: ly + 7, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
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
      for (const [cb] of S.cfg.balls) { const h = hand(slot(sOf(cb), 0)); el('circle', { cx: h.x, cy: h.y, r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg); }
      return {};
    }

    const NB = S.cfg.balls.length;
    const balls = S.cfg.balls.map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const passEls = S.passes.map(() => el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '12 9', 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const P = (i, t) => S.posAt(S.who[i], t) || frameAt(t)['P10'];

    const renderAt = (t) => {
      place(t);
      const at = S.firsts.map((f) => hand(P(f, t)));
      let kind = null;
      S.passes.forEach((p, i) => {
        const e = passEls[i];
        if (t < p.t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(P(p.from, p.t0)), Z = hand(P(p.to, p.t1)), u = c01((t - p.t0) / (p.t1 - p.t0));
        const pt = lerp(A, Z, u);
        e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`);
        at[p.b] = u < 1 ? pt : hand(P(p.to, t));
        if (NB === 1 && t <= p.t1 + 0.3) kind = { k: 'Hand pass', x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - p.t1 - 0.4) / 0.3));
      });
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2 + 70); kindR.setAttribute('y', kind.y - 30); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x + 70); kindT.setAttribute('y', kind.y - 3);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      at.forEach((b, i) => { balls[i].b.setAttribute('cx', b.x); balls[i].b.setAttribute('cy', b.y); balls[i].sh.setAttribute('cx', b.x + 3); balls[i].sh.setAttribute('cy', b.y + 9); });
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Star Drill Handpassing', sub: 'Hand pass across the star, take it on the run, follow your pass', code: 'Football',
    phases: [{ n: 1, label: 'Phase 1', sub: 'Phase 1 \u00b7 One ball round the star' },
      { n: 2, label: 'Phase 2', sub: 'Phase 2 \u00b7 Add a second ball' },
      { n: 3, label: 'Phase 3', sub: 'Phase 3 \u00b7 Three balls at once' }],
    build, posAt, players, get dur() { return sim(cur).DUR; }, sim };
})();
