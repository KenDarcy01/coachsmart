(window.DrillEngines = window.DrillEngines || {})['478'] = (() => {

  // Moving House (kids' football, CoachSmart library). Laid out as the original card: four small grids (houses),
  // two full of balls (furniture) on the left and two empty on the right, and two teams of 3 lined up at a cone
  // beside them. Relay: one player at a time runs to the full house, picks up a ball on the run, carries it into the
  // empty house, runs back round the top (bottom) and tags the next player. First team to move all its furniture wins.
  // ---- shared kit (kids' games): keyframe players, white template, pill and captions ----
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', R = 21;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const e01 = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const tidy = (kf) => { for (const id in kf) { const k = kf[id].sort((a, b) => a[0] - b[0]), out = []; for (const p of k) { const l = out[out.length - 1]; if (l && Math.abs(l[0] - p[0]) < 1e-6) { l[1] = p[1]; l[2] = p[2]; } else out.push(p); } kf[id] = out; } };
  const same = (a, b) => a && b && Math.abs(a[1] - b[1]) < .5 && Math.abs(a[2] - b[2]) < .5;
  const hermite = (k, t) => {
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    let i = 0; while (i < k.length - 1 && k[i + 1][0] < t) i++;
    if (i >= k.length - 1) return { x: k[k.length - 1][1], y: k[k.length - 1][2] };
    const tan = (j) => { if (j === 0 || j === k.length - 1 || same(k[j - 1], k[j]) || same(k[j], k[j + 1])) return [0, 0];
      const dt = k[j + 1][0] - k[j - 1][0]; return [(k[j + 1][1] - k[j - 1][1]) / dt, (k[j + 1][2] - k[j - 1][2]) / dt]; };
    const A = k[i], Z = k[i + 1], h = Z[0] - A[0], u = (t - A[0]) / h, m0 = tan(i), m1 = tan(i + 1);
    const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
    return { x: h00 * A[1] + h10 * h * m0[0] + h01 * Z[1] + h11 * h * m1[0], y: h00 * A[2] + h10 * h * m0[1] + h01 * Z[2] + h11 * h * m1[1] };
  };
  const pitch = (svg, B) => {
    svg.innerHTML = '';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
  };
  const cone = (g, x, y, label) => {
    el('ellipse', { cx: x + 3, cy: y + 14, rx: 17, ry: 5, fill: '#000', opacity: .2 }, g);
    el('path', { d: `M${x},${y - 20} L${x + 17},${y + 13} L${x - 17},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, g);
    if (label) { const t = el('text', { x, y: y + 9, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = label; }
  };
  const disc = (g, x, y, c) => { el('ellipse', { cx: x + 2, cy: y + 4, rx: 15, ry: 6, fill: '#000', opacity: .2 }, g); el('ellipse', { cx: x, cy: y, rx: 15, ry: 7, fill: c || '#e53935', stroke: '#8e1b1b', 'stroke-width': 2 }, g); };
  const label = (g, x, y, s, o) => { const t = el('text', { x, y, 'text-anchor': 'middle', 'font-size': (o && o.size) || 18, 'font-weight': 800, 'letter-spacing': 1.5, fill: (o && o.fill) || '#ffffffcc', transform: o && o.rot ? `rotate(${o.rot} ${x} ${y})` : null, 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = s; return t; };
  // team: 'G' club colour, 'W' white, 'C' coach.
  const token = (g, team, txt, acc) => {
    const t = el('g', {}, g), w = team === 'W', c = team === 'C';
    el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, t);
    const body = el('circle', { r: R, fill: c ? '#14181b' : w ? '#f1f4f8' : acc, stroke: w ? '#14181b' : '#fff', 'stroke-width': 3.5 }, t);
    const s = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, fill: w ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, t);
    s.textContent = c ? 'C' : txt; t.body = body; t.txt = s; return t;
  };
  const ballEl = (g) => el('circle', { r: 10, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, g);
  const putBall = (b, p) => { if (!p) { b.setAttribute('opacity', 0); return; } b.setAttribute('opacity', p.op == null ? 1 : p.op); b.setAttribute('cx', p.x); b.setAttribute('cy', p.y - 24 * (p.lob || 0)); b.setAttribute('r', (10 + 4 * (p.lob || 0)) - 2 * (p.down || 0)); };
  const pill = (svg) => {
    const g = el('g', { opacity: 0 }, svg);
    const r = el('rect', { y: 880, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, g);
    const t = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, g);
    return (s) => { g.setAttribute('opacity', s ? 1 : 0); if (!s) return; t.textContent = s; const w = Math.max(200, s.length * 11.5 + 50); r.setAttribute('x', 380 - w / 2); r.setAttribute('width', w); };
  };
  const caption = (steps, stepStart, notes, t) => {
    let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
    let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
    return { s, note: n, num: s + 1 };
  };
  // Hand position and a bounce/solo touch: ball down in front of the player and back.
  const handOf = (p) => ({ x: p.x + 15, y: p.y - 13 });
  const touch = (p, q, u, d) => { const h = handOf(p); if (u <= 0 || u >= 1) return h; const dx = q.x - p.x, dy = q.y - p.y, n = Math.hypot(dx, dy) || 1, w = Math.sin(Math.PI * u);
    return { x: h.x + (p.x + d * dx / n - h.x) * w, y: h.y + (p.y + d * dy / n - h.y) * w, down: w }; };

  const m = (x, y) => ({ x: 380 + (x - 280) * 1.3, y: 430 + (y - 213) * 1.42 });
  const flip = (p, b) => (b ? [p[0], 426 - p[1]] : p);
  const SL = [[185, 87], [218, 83], [238, 100], [168, 113], [210, 113], [240, 135], [176, 143], [203, 145]];
  const teams = [{ k: 'G', fl: false, sp: 470, t0: 0.6 }, { k: 'W', fl: true, sp: 445, t0: 0.6 }];
  const ids = [], kf = {}, players = {}, balls = [], tags = [];
  for (const T of teams) {
    const P = (x, y) => m(...flip([x, y], T.fl));
    const Q = [P(62, 128), P(46, 100), P(30, 72)], tagAt = P(98, 104);
    const way = [P(470, 38), P(118, 38)];
    const q = [0, 1, 2].map((i) => { const id = T.k + (i + 1); ids.push(id); players[id] = [T.k === 'G' ? 'red' : 'white']; kf[id] = [[0, Q[i].x, Q[i].y]]; return id; });
    const left = SL.map((s, i) => i); let t = T.t0;
    const order = left.slice().sort((a, b) => SL[a][0] - SL[b][0] || SL[a][1] - SL[b][1]);
    for (let n = 0; n < SL.length; n++) {
      const id = q.shift(), cur = hermite(kf[id], t), bi = order[n];
      const pick = P(SL[bi][0] - 8, SL[bi][1] + 6), drop = P(SL[bi][0] + 235 - 8, SL[bi][1] + 6);
      const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      const t1 = t + d(cur, pick) / T.sp, t2 = t1 + d(pick, drop) / T.sp;
      const w0 = way[0], w1 = way[1], t3 = t2 + d(drop, w0) / T.sp, t4 = t3 + d(w0, w1) / T.sp, t5 = t4 + d(w1, tagAt) / T.sp;
      kf[id].push([t, cur.x, cur.y], [t1, pick.x, pick.y], [t2, drop.x, drop.y], [t3, w0.x, w0.y], [t4, w1.x, w1.y], [t5, tagAt.x, tagAt.y]);
      balls.push({ team: T.k, from: P(...SL[bi]), to: P(SL[bi][0] + 235, SL[bi][1]), id, t1, t2 });
      // queue steps up as soon as the runner goes
      q.forEach((o, i) => { const p = hermite(kf[o], t); kf[o].push([t + 0.05, p.x, p.y], [t + 0.6, Q[i].x, Q[i].y]); });
      const back = P(70, 46), tb = t5 + 0.25, tq = tb + 0.35;
      if (n < SL.length - 1) { tags.push([t5, T.k]); kf[id].push([tb, back.x, back.y], [tq, Q[2].x, Q[2].y]); q.push(id); }
      else kf[id].push([t5 + 0.6, tagAt.x - 10, tagAt.y + 8]);
      t = t5;
    }
    T.done = Math.max(...balls.filter((b) => b.team === T.k).map((b) => b.t2));
  }
  tidy(kf);
  const posAt = (id, t) => hermite(kf[id], t);
  const END = Math.min(...teams.map((T) => T.done)), DUR = END + 2;
  const ballAt = (b, t) => (t < b.t1 ? b.from : t < b.t2 ? handOf(posAt(b.id, t)) : b.to);
  const steps = ['Run to the full house and pick up a ball on the run', 'Carry it into the empty house', 'Sprint back round and tag the next player', 'First team to move all its furniture wins'];
  const fb = balls[0];
  const stepStart = [0.6, fb.t1 + 0.1, fb.t2 + 0.1, END];
  const notes = [[0, 'Two teams of 3, a full house each'], [0.6, 'Never stop: pick it up on the run'], [fb.t2 + 0.1, 'Tag the next player, then go to the back'], [END, 'All moved: Green win!']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    for (const [x0, y0, x1, y1] of [[150, 65, 262, 170], [385, 63, 500, 170], [150, 254, 265, 356], [385, 252, 500, 356]]) {
      const a = m(x0, y0), b = m(x1, y1);
      el('rect', { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y, fill: 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '10 8' }, g);
      for (const x of [a.x, b.x]) for (const y of [a.y, b.y]) disc(g, x, y);
    }
    for (const fl of [false, true]) { const c = m(...flip([82, 118], fl)); disc(g, c.x, c.y); }
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, id[0], id[1], acc)]));
    const bEls = balls.map(() => ballEl(over));
    const place = (t) => {
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
      balls.forEach((b, i) => putBall(bEls[i], ballAt(b, t)));
    };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => {
      place(t);
      const n = (k) => balls.filter((b) => b.team === k && Math.min(t, END) >= b.t2).length;
      say(t >= 0.6 ? (t >= END ? `House moved! Green win ${n('G')}-${n('W')}` : `Green ${n('G')}  ·  White ${n('W')}`) : '');
      return caption(steps, stepStart, notes, t);
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Moving House', sub: 'Relay: move the furniture to the new house', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Relay: move the furniture to the new house' }], build, posAt, players, dur: DUR };
})();
