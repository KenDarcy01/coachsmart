(window.DrillEngines = window.DrillEngines || {})['477'] = (() => {

  // Lilipad Bounce (kids' football, CoachSmart library). Laid out as the original card: a 25m x 25m grid full of
  // disc markers (lily pads) and 6 players with a ball each. On the call everyone runs around the grid and bounces
  // the ball on every lily pad they come to, never stopping, trying to hit as many pads as possible before time is up.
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

  const m = (x, y) => ({ x: 380 + (x - 280) * 1.25, y: 430 + (y - 211) * 1.45 });
  const G0 = m(35, 55), G1 = m(525, 368);
  const PADS = [[108, 108], [215, 147], [296, 103], [374, 148], [447, 108], [124, 190], [290, 193], [441, 214], [204, 246], [370, 265], [105, 295], [185, 322], [295, 316], [458, 300]].map(([x, y]) => m(x, y));
  const START = { 1: [70, 256], 2: [165, 118], 3: [358, 220], 4: [368, 333], 5: [250, 284], 6: [390, 105] };
  const ids = Object.keys(START), SP = 175, S0 = 0.7, TEND = 10.5;
  const players = Object.fromEntries(ids.map((id) => [id, ['red']]));
  const at = (pad) => ({ x: pad.x - 15, y: pad.y + 13 });           // hand right over the pad
  const kf = {}, bounces = [];
  {
    const st = Object.fromEntries(ids.map((id) => { const p = m(...START[id]); kf[id] = [[0, p.x, p.y], [S0 - 0.3, p.x, p.y]]; return [id, { t: S0 - 0.3, p, last: [], tgt: -1 }]; }));
    for (;;) {
      const id = ids.slice().sort((a, b) => st[a].t - st[b].t)[0], s = st[id];
      if (s.t > TEND + 1) break;
      const taken = new Set(ids.map((o) => st[o].tgt));
      let bi = -1, bd = 1e9;
      PADS.forEach((p, i) => { if (s.last.includes(i) || taken.has(i)) return; if (ids.some((o) => o !== id && st[o].tgt >= 0 && Math.hypot(PADS[st[o].tgt].x - p.x, PADS[st[o].tgt].y - p.y) < 120)) return; const q = at(p), d = Math.hypot(q.x - s.p.x, q.y - s.p.y); if (d > 60 && d < bd) { bd = d; bi = i; } });
      const q = at(PADS[bi]), t = s.t + bd / SP;
      kf[id].push([t, q.x, q.y]); bounces.push({ id, t, i: bi });
      s.t = t; s.p = q; s.tgt = bi; s.last = [bi, ...s.last].slice(0, 4);
    }
    tidy(kf);
  }
  const posAt = (id, t) => hermite(kf[id], t);
  const ballAt = (id, t) => {
    const p = posAt(id, t), h = handOf(p);
    for (const b of bounces) if (b.id === id && Math.abs(t - b.t) < 0.16) { const w = Math.cos((t - b.t) / 0.16 * Math.PI / 2), pad = PADS[b.i]; return { x: h.x + (pad.x - h.x) * w, y: h.y + (pad.y - h.y) * w, down: w }; }
    return h;
  };
  const DUR = TEND + 0.3;
  const steps = ['Run around the grid with your ball', 'Bounce the ball on every lily pad you reach', 'Keep going: as many pads as you can before time is up'];
  const stepStart = [0, S0, 4.5];
  const notes = [[0, 'A ball each, lots of lily pads'], [S0, 'Heads up, find space'], [4.5, 'Use both hands'], [TEND, 'Time up! Count your bounces']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    el('rect', { x: G0.x, y: G0.y, width: G1.x - G0.x, height: G1.y - G0.y, fill: 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, g);
    for (const x of [G0.x, G1.x]) for (const y of [G0.y, G1.y]) disc(g, x, y);
    const padEls = PADS.map((p) => {
      el('ellipse', { cx: p.x + 2, cy: p.y + 5, rx: 26, ry: 14, fill: '#000', opacity: .2 }, g);
      return el('ellipse', { cx: p.x, cy: p.y, rx: 26, ry: 14, fill: '#2b2f36', stroke: '#e8edf2', 'stroke-width': 3 }, g);
    });
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, 'G', id, acc)]));
    const bEls = Object.fromEntries(ids.map((id) => [id, ballEl(over)]));
    const place = (t) => {
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); putBall(bEls[id], ballAt(id, t)); }
      PADS.forEach((p, i) => { const hit = bounces.some((b) => b.i === i && t >= b.t - 0.05 && t < b.t + 0.3); padEls[i].setAttribute('stroke', hit ? '#FFD400' : '#e8edf2'); });
    };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => { place(t); const n = bounces.filter((b) => b.t <= Math.min(t, TEND)).length; say(t >= S0 ? (t >= TEND ? `Time up! ${n} bounces` : `Bounces: ${n}`) : ''); return caption(steps, stepStart, notes, t); };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Lilipad Bounce', sub: 'Bounce the ball on every lily pad', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Bounce the ball on every lily pad' }], build, posAt, players, dur: DUR };
})();
