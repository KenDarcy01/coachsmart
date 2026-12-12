(window.DrillEngines = window.DrillEngines || {})['479'] = (() => {

  // Capture The Flag (kids' football, CoachSmart library). Laid out as the original card: green team on its line on
  // the left guarding a flag, white team in its grid on the right behind a line of cones, everyone with a ball.
  // White players solo across to steal the flag and bring it home without being tagged; a tagged player goes back to
  // their own side before trying again. Decoy runs pull the defenders away so a team mate can steal it.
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
  const FLAG = m(195, 200);
  const K = {
    G1: [[0, 35, 343], [1, 35, 343], [3, 70, 330], [5, 55, 320], [8, 75, 330]],
    G2: [[0, 32, 276], [0.9, 32, 276], [2.4, 140, 262], [3.4, 205, 262], [4.1, 228, 292], [5.4, 150, 285], [8, 90, 276]],
    G3: [[0, 33, 213], [1.6, 33, 213], [3.0, 105, 208], [4.0, 150, 222], [5.0, 245, 222], [6.1, 345, 226], [6.6, 375, 228], [8, 300, 222]],
    G4: [[0, 33, 150], [0.8, 33, 150], [2.0, 125, 158], [3.0, 212, 165], [4.4, 150, 140], [8, 95, 150]],
    G5: [[0, 37, 85], [1, 37, 85], [3, 80, 95], [5, 70, 110], [8, 85, 100]],
    W1: [[0, 455, 335], [1, 455, 335], [3, 440, 318], [5, 462, 300], [8, 445, 325]],
    W2: [[0, 443, 268], [0.7, 443, 268], [2.2, 335, 262], [3.1, 268, 262], [3.7, 250, 300], [4.2, 245, 312], [5.4, 360, 300], [6.4, 445, 285], [8, 440, 270]],
    W3: [[0, 453, 200], [1.4, 453, 200], [2.6, 370, 210], [3.6, 270, 205], [4.15, FLAG_X(), 206], [5.0, 290, 214], [6.2, 415, 212], [6.8, 470, 205], [8, 462, 200]],
    W4: [[0, 462, 133], [0.6, 462, 133], [2.0, 335, 150], [3.0, 248, 168], [3.15, 252, 168], [4.8, 420, 140], [5.6, 465, 150], [8, 452, 160]],
    W5: [[0, 442, 70], [1, 442, 70], [3, 455, 90], [5, 440, 100], [8, 452, 85]],
  };
  function FLAG_X() { return 214; }
  const ids = Object.keys(K), players = Object.fromEntries(ids.map((id) => [id, [id[0] === 'G' ? 'red' : 'white']]));
  const kf = Object.fromEntries(ids.map((id) => [id, K[id].map(([t, x, y]) => { const p = m(x, y); return [t, p.x, p.y]; })]));
  tidy(kf);
  const posAt = (id, t) => hermite(kf[id], t);
  const TAG4 = 3.05, TAG2 = 4.15, GRAB = 4.15, HOME = 6.6, DUR = 8.6;
  const ballAt = (id, t) => {
    const p = posAt(id, t), q = posAt(id, t + 0.12), sp = Math.hypot(q.x - p.x, q.y - p.y) / 0.12;
    if (sp < 60) return handOf(p);
    const u = ((t * 1.25 + id.charCodeAt(1) * 0.37) % 1) / 0.3;
    return touch(p, q, u, 26);
  };
  const steps = ['On the call, white players solo across to steal the flag', 'Green defend: tag them before they reach it', 'Tagged? Back to your own side before you go again', 'Steal the flag and get it home untagged'];
  const stepStart = [0.6, 2.0, TAG4, GRAB];
  const notes = [[0, 'Two teams, a ball each'], [0.6, 'Bounce or solo as you run'], [2.0, 'Decoy runs drag the defenders'], [TAG4, 'Tagged!'], [GRAB, 'Flag stolen'], [HOME, 'Home free! White capture the flag']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    pitch(svg, B);
    svg.setAttribute('viewBox', opt.square ? '0 50 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const g = el('g', {}, svg);
    const a = m(55, 50), b = m(500, 375), c = m(410, 50);
    el('rect', { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y, fill: 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, g);
    el('line', { x1: c.x, y1: a.y, x2: c.x, y2: b.y, stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, g);
    for (const [x, y] of [[55, 50], [55, 375], [500, 50], [500, 375], [410, 50], [410, 113], [410, 200], [410, 295], [410, 375]]) { const p = m(x, y); disc(g, p.x, p.y); }
    const flag = el('g', {}, svg);
    el('ellipse', { cx: 3, cy: 30, rx: 14, ry: 5, fill: '#000', opacity: .25 }, flag);
    el('line', { x1: 0, y1: 30, x2: 0, y2: -30, stroke: '#14181b', 'stroke-width': 4, 'stroke-linecap': 'round' }, flag);
    el('path', { d: 'M0,-30 L30,-20 L0,-8 z', fill: '#e53935', stroke: '#8e1b1b', 'stroke-width': 2, 'stroke-linejoin': 'round' }, flag);
    const people = el('g', {}, svg), over = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = Object.fromEntries(ids.map((id) => [id, token(people, id[0], id[1], acc)]));
    const bEls = Object.fromEntries(ids.map((id) => [id, ballEl(over)]));
    over.appendChild(flag);
    const place = (t) => {
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); putBall(bEls[id], ballAt(id, t)); }
      const f = t < GRAB ? FLAG : (() => { const p = posAt('W3', t); return { x: p.x - 14, y: p.y - 8 }; })();
      flag.setAttribute('transform', `translate(${f.x},${f.y})${t < GRAB ? '' : ' scale(.8)'}`);
      const ring = (id, on) => tok[id].body.setAttribute('stroke', on ? '#FFD400' : (id[0] === 'W' ? '#14181b' : '#fff'));
      ring('W4', t >= TAG4 && t < TAG4 + 0.8); ring('W2', t >= TAG2 && t < TAG2 + 0.8);
    };
    if (opt.still) { place(0); return {}; }
    const say = pill(svg);
    const renderAt = (t) => {
      place(t);
      say(t >= HOME ? 'Flag home! White win' : t >= GRAB ? 'Flag stolen, get it home!' : t >= TAG2 ? 'White 2 tagged: back to your side' : t >= TAG4 ? 'White 4 tagged: back to your side' : t >= 0.6 ? 'Go!' : '');
      return caption(steps, stepStart, notes, t);
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Capture The Flag', sub: 'Steal the flag and get it home untagged', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Steal the flag and get it home untagged' }], build, posAt, players, dur: DUR };
})();
