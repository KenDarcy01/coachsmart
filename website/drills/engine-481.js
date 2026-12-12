(window.DrillEngines = window.DrillEngines || {})['481'] = (() => {

  // Guard The North Pole (kids' football, CoachSmart library). Laid out as the original card: a 25m x 25m grid with
  // poles spread through it, 6 v 6 in marking pairs and the coach on the side line with the balls. Green attack:
  // hand pass to each other and score by hand passing or touching the ball off any pole. White defend and try to stop
  // them. After a set time swap roles; the team that scored more while attacking wins.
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

  const m = (x, y) => ({ x: 380 + (x - 283) * 1.3, y: 430 + (y - 208) * 1.42 });
  const POLES = [[98, 133], [236, 120], [370, 140], [160, 200], [285, 217], [411, 228], [125, 307], [273, 318], [419, 320]];
  const A = {
    G1: [[0, 183, 310], [0.6, 190, 300], [1.1, 200, 290], [1.5, 210, 282], [2.5, 190, 285], [3.5, 170, 300], [4.3, 195, 305], [4.7, 180, 292], [5.5, 145, 270], [7, 165, 250], [8.8, 185, 240]],
    G3: [[0, 217, 234], [1.0, 225, 240], [1.85, 250, 252], [2.3, 262, 252], [3.2, 240, 232], [4.5, 215, 200], [5.9, 200, 172], [6.3, 205, 165], [7.5, 230, 165], [8.8, 250, 175]],
    G4: [[0, 348, 266], [1.5, 345, 262], [2.65, 362, 252], [3.05, 388, 242], [3.8, 372, 200], [5, 340, 180], [6.5, 330, 172], [8.8, 330, 192]],
    G2: [[0, 93, 180], [2, 100, 190], [3.5, 105, 218], [5.1, 122, 238], [5.5, 138, 228], [6.5, 150, 200], [8.8, 140, 178]],
    G5: [[0, 298, 81], [2, 292, 88], [4, 300, 98], [6.0, 282, 102], [6.7, 265, 104], [7.0, 258, 104], [8.8, 275, 140]],
    G6: [[0, 443, 104], [2, 438, 118], [3, 444, 165], [5, 455, 140], [7, 425, 108], [8.8, 432, 128]],
  };
  const W0 = { W1: [232, 335], W2: [82, 220], W3: [228, 197], W4: [360, 226], W5: [315, 125], W6: [465, 143] };
  const gids = Object.keys(A).sort(), wids = Object.keys(W0), ids = [...gids, ...wids];
  const players = Object.fromEntries(ids.map((id) => [id, [id[0] === 'G' ? 'red' : 'white']]));
  const kf = Object.fromEntries(gids.map((id) => [id, A[id].map(([t, x, y]) => { const p = m(x, y); return [t, p.x, p.y]; })]));
  const CEN = m(283, 208), PL = POLES.map((p) => m(...p)), DT = 0.05, TMAX = 9;
  const trk = Object.fromEntries(ids.map((id) => [id, []]));
  {
    const pos = Object.fromEntries(wids.map((id) => [id, m(...W0[id])]));
    for (let t = 0; t <= TMAX + 1e-9; t += DT) {
      for (const id of gids) pos[id] = hermite(kf[id], t);
      for (const id of wids) {
        const mk = pos['G' + id[1]], me = pos[id];
        const dx = me.x - mk.x, dy = me.y - mk.y, d = Math.hypot(dx, dy) || 1;
        const tx = mk.x + dx / d * 56 + (CEN.x - mk.x) * 0.06, ty = mk.y + dy / d * 56 + (CEN.y - mk.y) * 0.06;
        let vx = (tx - me.x) * 3, vy = (ty - me.y) * 3;
        for (const o of ids) { if (o === id) continue; const q = pos[o], ex = me.x - q.x, ey = me.y - q.y, e = Math.hypot(ex, ey) || 1; if (e < 60) { vx += ex / e * (60 - e) * 9; vy += ey / e * (60 - e) * 9; } }
        for (const q of PL) { const ex = me.x - q.x, ey = me.y - q.y, e = Math.hypot(ex, ey) || 1; if (e < 34) { vx += ex / e * (34 - e) * 9; vy += ey / e * (34 - e) * 9; } }
        const v = Math.hypot(vx, vy), cap = 230; if (v > cap) { vx *= cap / v; vy *= cap / v; }
        pos[id] = { x: me.x + vx * DT, y: me.y + vy * DT };
      }
      for (const id of ids) trk[id].push([t, pos[id].x, pos[id].y]);
    }
  }
  const posAt = (id, t) => { const k = trk[id], i = Math.max(0, Math.min(k.length - 2, Math.floor(t / DT))), u = Math.max(0, Math.min(1, (t - k[i][0]) / DT)); return { x: k[i][1] + (k[i + 1][1] - k[i][1]) * u, y: k[i][2] + (k[i + 1][2] - k[i][2]) * u }; };
  const C0 = m(290, 384), BALL0 = [m(262, 373), m(318, 373)];
  const POLE = (i) => ({ x: PL[i].x, y: PL[i].y - 30 });
  // [ball, from, to, release, arrive]; to = player id or pole index
  const PASSES = [[0, 'C', 'G1', 0.6, 1.1], [0, 'G1', 'G3', 1.5, 1.85], [0, 'G3', 'G4', 2.3, 2.65], [0, 'G4', 5, 3.05, 3.3],
    [1, 'C', 'G1', 3.9, 4.3], [1, 'G1', 'G2', 4.7, 5.1], [1, 'G2', 'G3', 5.5, 5.9], [1, 'G3', 'G5', 6.3, 6.7], [1, 'G5', 1, 7.0, 7.2]];
  const SC = [3.3, 7.2], DUR = 8.8;
  const at = (who, t, b) => (who === 'C' ? BALL0[b] : typeof who === 'number' ? POLE(who) : handOf(posAt(who, t)));
  const ballAt = (b, t) => {
    const ps = PASSES.filter((p) => p[0] === b);
    if (t < ps[0][3]) return BALL0[b];
    for (let i = 0; i < ps.length; i++) {
      const [, f, to, tr, tc] = ps[i], nx = ps[i + 1];
      if (t < tr) continue;
      if (t < tc) { const u = (t - tr) / (tc - tr); return { ...lerp(at(f, tr, b), at(to, tc, b), u), lob: Math.sin(Math.PI * u) * 0.4 }; }
      if (typeof to === 'number') { const u = Math.min(1, (t - tc) / 0.4), p = PL[to], s = { x: p.x + 22, y: p.y + 16 }; return { ...lerp(POLE(to), s, e01(u)), lob: Math.sin(Math.PI * u) * 0.3 }; }
      if (!nx || t < nx[3]) return handOf(posAt(to, t));
    }
    return BALL0[b];
  };
  const steps = ['Coach plays the ball in to the attackers', 'Hand pass to each other', 'Score by hand passing or touching the ball off a pole', 'White defend: block the passes and guard the poles'];
  const stepStart = [0.6, 1.5, 3.05, 4.7];
  const notes = [[0, '6 v 6, green attack first'], [0.6, 'Move to get free'], [3.3, 'Off the pole: score!'], [3.9, 'Coach plays the next ball straight in'], [7.2, 'Score! Swap roles after 3 minutes']];

  function pole(g, p) {
    el('ellipse', { cx: p.x + 3, cy: p.y + 4, rx: 12, ry: 5, fill: '#000', opacity: .25 }, g);
    el('ellipse', { cx: p.x, cy: p.y, rx: 11, ry: 5, fill: '#8e1b1b' }, g);
    el('rect', { x: p.x - 4, y: p.y - 64, width: 8, height: 64, rx: 3, fill: '#e53935', stroke: '#8e1b1b', 'stroke-width': 1.5 }, g);
  }
  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    const a = m(45, 50), b = m(522, 370);
    el('rect', { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y, fill: 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, g);
    for (const x of [a.x, b.x]) for (const y of [a.y, b.y]) disc(g, x, y);
    PL.forEach((p) => pole(g, p));
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const coach = token(people, 'C', 'C', acc); coach.setAttribute('transform', `translate(${C0.x},${C0.y + 6})`);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, id[0], id[1], acc)]));
    const balls = [ballEl(over), ballEl(over)];
    const place = (t) => { for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } balls.forEach((e, i) => putBall(e, ballAt(i, t))); };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => { place(t); const n = SC.filter((s) => t >= s).length; say(t >= 0.6 ? `Green scores: ${n}` : ''); return caption(steps, stepStart, notes, t); };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Guard The North Pole', sub: 'Hand pass and hit a pole to score', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Hand pass and hit a pole to score' }], build, posAt, players, dur: DUR };
})();
