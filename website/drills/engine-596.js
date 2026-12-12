(window.DrillEngines = window.DrillEngines || {})['596'] = (() => {

  // Relay Tunnel (CoachSmart library, football). Laid out as the original card: two teams of 4 in lines at the top,
  // a kick line of cones 15 m out from a wall at the bottom. On the whistle the front player solos down, kicks against
  // the wall before the line, chases in to catch the rebound early, solos back up the outside to the back of the line and
  // rolls the ball through everyone's legs to the front player, who picks it up and goes. Club colour v white race.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 70, X1 = 683, Y0 = 150, Y1 = 750, WALL = 723, LINE = 555, R = 22;
  const SY = [331, 279, 226, 176];                            // line spots, front first; a returner arrives on the back one
  const TEAMS = { A: { x: 291, back: 236, cone: 342, off: 0, sp: 1, side: -1 }, B: { x: 449, back: 509, cone: 402, off: 0.22, sp: 1.05, side: 1 } };
  const S0 = 0.6, DUR = 13.6;
  const players = {};
  for (const tm of ['A', 'B']) for (let i = 1; i <= 4; i++) players[tm + i] = [tm === 'A' ? 'red' : 'white', i];
  const ids = Object.keys(players);
  // A run, relative to the moment the front player picks the ball up (first player: starts on the front spot).
  const run = (T, x, bx, side) => [[0, x, SY[0]],
    [1.55, x, 515], [1.9, x + 15 * side, 590], [2.25, x + 40 * side, 650], [2.5, bx, 600], [3.0, bx, 450], [3.5, bx, 300], [3.95, bx, 170],
    [4.15, bx, 120], [4.4, x, SY[3] - 28], [4.6, x, SY[3]]].map(([u, px, py]) => [T + u, px, py]);
  const kf = Object.fromEntries(ids.map((id) => [id, []]));
  const key = (id, t, x, y) => kf[id].push([t, x, y]);
  const reps = [];
  for (const tm of ['A', 'B']) {
    const C = TEAMS[tm], q = [1, 2, 3, 4].map((i) => tm + i);
    q.forEach((id, i) => key(id, 0, C.x, SY[i]));
    let T = S0 + C.off, first = true;
    while (T < DUR) {
      const a = q.shift(), sp = C.sp;
      const pts = run(0, C.x, C.back, C.side);
      pts.forEach(([u, x, y]) => key(a, T + u * sp, x, y));
      // The rest step down one spot as the runner goes.
      q.forEach((id, i) => { key(id, T + 0.2, C.x, SY[i + 1]); key(id, T + 0.75, C.x, SY[i]); });
      const pick = T + (4.6 + 0.65) * sp;
      reps.push({ tm, a, T, sp, first, next: q[0], pick });
      q.push(a);
      first = false; T = pick;
    }
  }
  for (const id of ids) {                                     // dedupe and sort
    const k = kf[id].sort((a, b) => a[0] - b[0]), out = [];
    for (const p of k) { const l = out[out.length - 1]; if (l && Math.abs(l[0] - p[0]) < 1e-6) { l[1] = p[1]; l[2] = p[2]; } else out.push(p); }
    kf[id] = out;
  }
  const same = (a, b) => a && b && Math.abs(a[1] - b[1]) < .5 && Math.abs(a[2] - b[2]) < .5;
  const posAt = (id, t) => {
    const k = kf[id];
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    let i = 0; while (i < k.length - 1 && k[i + 1][0] < t) i++;
    if (i >= k.length - 1) return { x: k[k.length - 1][1], y: k[k.length - 1][2] };
    const tan = (j) => { if (j === 0 || j === k.length - 1 || same(k[j - 1], k[j]) || same(k[j], k[j + 1])) return [0, 0];
      const dt = k[j + 1][0] - k[j - 1][0]; return [(k[j + 1][1] - k[j - 1][1]) / dt, (k[j + 1][2] - k[j - 1][2]) / dt]; };
    const A = k[i], Z = k[i + 1], h = Z[0] - A[0], u = (t - A[0]) / h, m0 = tan(i), m1 = tan(i + 1);
    const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
    return { x: h00 * A[1] + h10 * h * m0[0] + h01 * Z[1] + h11 * h * m1[0], y: h00 * A[2] + h10 * h * m0[1] + h01 * Z[2] + h11 * h * m1[1] };
  };
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const SOLOS = [0.55, 1.1, 2.8, 3.35, 3.85];
  // Team ball: ['carry'] with solo touches, kick to the wall and back, roll through the legs, picked up.
  const ballAt = (tm, t) => {
    const list = reps.filter((r) => r.tm === tm);
    let r = list[0];
    for (const x of list) if (t >= x.T) r = x;
    const side = TEAMS[tm].side, hand = (id, tt) => { const p = posAt(id, tt); return { x: p.x - 16 * side, y: p.y + 14 }; };
    if (t < r.T) return { ...hand(r.a, t) };
    const u = (t - r.T) / r.sp;
    if (u < 1.55) {
      const h = hand(r.a, t), p = posAt(r.a, t);
      for (const s of SOLOS) { const v = (u - s) / 0.28; if (v > 0 && v < 1) { const w = Math.sin(Math.PI * v); return { x: h.x + (p.x - h.x) * w, y: h.y + (p.y + 30 - h.y) * w, kind: 'Solo' }; } }
      return h;
    }
    const at = (uu) => r.T + uu * r.sp;
    if (u < 2.25) {
      const A = hand(r.a, at(1.55)), Wp = { x: A.x + 6 * side, y: WALL - 4 }, Z = hand(r.a, at(2.25)), v = (u - 1.55) / 0.7;
      return v < 0.45 ? { ...lerp(A, Wp, v / 0.45), kind: 'Kick off the wall', line: [A, Wp] } : { ...lerp(Wp, Z, (v - 0.45) / 0.55), kind: 'Chase in, catch it early', line: [A, Wp] };
    }
    if (u < 4.65) {
      const h = hand(r.a, t), p = posAt(r.a, t);
      for (const s of SOLOS) { const v = (u - s) / 0.28; if (v > 0 && v < 1) { const w = Math.sin(Math.PI * v); return { x: h.x + (p.x - h.x) * w, y: h.y + (p.y - 30 - h.y) * w, kind: 'Solo' }; } }
      return h;
    }
    if (u < 5.25) {
      const x = TEAMS[tm].x, v = (u - 4.65) / 0.6;
      return { x, y: SY[3] + 20 + (SY[0] - 4 - SY[3] - 20) * v, roll: true, kind: 'Roll it through the legs' };
    }
    return hand(r.next, t);
  };

  const steps = ['On the whistle, the front player solos out towards the wall',
    'Kick it against the wall before the line',
    'Chase in and catch it early, never wait for it',
    'Solo back up the outside to the back of your line',
    'Roll it through everyone’s legs to the front player',
    'The front player picks it up and goes: first team round all 4 wins'];
  const stepStart = [S0, S0 + 1.55, S0 + 2.0, S0 + 2.5, S0 + 4.65, S0 + 5.25];
  const notes = [[0, 'Two teams of 4, a ball each team'], [S0, 'Solo or bounce'], [S0 + 1.55, 'Strike it true at the wall'], [S0 + 2.0, 'Run in to meet the ball'],
    [S0 + 2.5, 'Skill first, even under pressure'], [S0 + 4.65, 'Legs wide in the line'], [S0 + 5.25, 'Race on'], [DUR - 0.4, '']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '0 72 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, stroke: '#fff', 'stroke-width': 3, fill: 'none' }, svg);
    el('rect', { x: X0, y: WALL, width: X1 - X0, height: Y1 - WALL, fill: '#455a64', stroke: '#b0bec5', 'stroke-width': 3 }, svg);
    const wt = el('text', { x: (X0 + X1) / 2, y: WALL + 20, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, fill: '#fff', 'letter-spacing': 2, 'font-family': 'DM Sans, sans-serif' }, svg);
    wt.textContent = 'WALL';
    el('line', { x1: 104, y1: LINE, x2: 660, y2: LINE, stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, svg);
    const lt = el('text', { x: 112, y: (LINE + WALL) / 2 + 6, 'font-size': 18, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, svg); lt.textContent = '15m';
    el('line', { x1: 96, y1: LINE + 16, x2: 96, y2: WALL - 6, stroke: '#FFD400', 'stroke-width': 3 }, svg);
    for (const [x, y] of [[104, LINE], [660, LINE], [TEAMS.A.cone, 333], [TEAMS.B.cone, 333]]) {
      el('ellipse', { cx: x + 3, cy: y + 14, rx: 17, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 20} L${x + 17},${y + 13} L${x - 17},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const under = el('g', {}, svg), people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const wtm = players[id][0] === 'white', g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      el('circle', { r: R, fill: wtm ? '#f1f4f8' : acc, stroke: wtm ? '#14181b' : '#fff', 'stroke-width': 3.5 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, fill: wtm ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = players[id][1]; tok[id] = g;
    }
    const balls = {}, lines = {};
    for (const tm of ['A', 'B']) {
      balls[tm] = [el('circle', { r: 11, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, under), el('circle', { r: 11, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, over)];
      lines[tm] = el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '10 8', opacity: 0 }, trails);
    }
    const place = (t) => {
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
      const kinds = [];
      for (const tm of ['A', 'B']) {
        const b = ballAt(tm, t), [u, o] = balls[tm];
        for (const c of [u, o]) { c.setAttribute('cx', b.x); c.setAttribute('cy', b.y); }
        u.setAttribute('opacity', b.roll ? 1 : 0); o.setAttribute('opacity', b.roll ? 0 : 1);
        if (b.line) { lines[tm].setAttribute('d', `M${b.line[0].x},${b.line[0].y} L${b.line[1].x},${b.line[1].y}`); lines[tm].setAttribute('opacity', .7); } else lines[tm].setAttribute('opacity', 0);
        if (b.kind) kinds.push(b.kind);
      }
      return kinds;
    };
    if (opt.still) { place(0); return {}; }
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 200, y: 880, width: 360, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const pri = ['Roll it through the legs', 'Kick off the wall', 'Chase in, catch it early', 'Solo'];
    const renderAt = (t) => {
      const kinds = place(t), k = pri.find((x) => kinds.includes(x));
      kt.textContent = k || ''; kindG.setAttribute('opacity', k ? 1 : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Relay Tunnel', sub: 'Solo out, kick off the wall, race back and roll it through', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Solo out, kick off the wall, race back and roll it through' }], build, posAt, players, dur: DUR };
})();
