(window.DrillEngines = window.DrillEngines || {})['649'] = (() => {

  // Tackle Drill Basics (Clontarf football). Laid out as the original card: two columns of four cones and a
  // queue of five at the top left. Each player drops into a tackling stance and backpedals the zigzag
  // (top left, second right, third left, bottom right) facing up the pitch, then turns and sprints back up the
  // outside to the start. The next player goes when the one ahead reaches the second cone, so the line keeps moving.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const LX = 283, RX = 580, ROWS = [228, 427, 625, 822], R = 21;
  const SLOTS = [[257, 265], [226, 231], [226, 185], [199, 148], [172, 111]];
  const BP = [[257, 265], [552, 423], [311, 621], [552, 818]];                       // backpedal zigzag, inside each cone
  const RET = [[552, 818], [655, 795], [692, 700], [692, 200], [640, 118], [420, 96], [250, 100], [214, 150], [257, 265]];
  const BP_V = 150, G = 2.3, S0 = 0.6, N = 5, DUR = 15;

  // Polyline with rounded corners, sampled and measured so players move at an even pace through every turn.
  const curve = (pts, rad) => {
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
      const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(rad, d1 / 2, d2 / 2);
      const p = [b[0] + (a[0] - b[0]) * r / d1, b[1] + (a[1] - b[1]) * r / d1], q = [b[0] + (c[0] - b[0]) * r / d2, b[1] + (c[1] - b[1]) * r / d2];
      for (let s = 0; s <= 12; s++) { const u = s / 12, v = 1 - u; out.push([v * v * p[0] + 2 * v * u * b[0] + u * u * q[0], v * v * p[1] + 2 * v * u * b[1] + u * u * q[1]]); }
    }
    out.push(pts[pts.length - 1]);
    const len = [0]; for (let i = 1; i < out.length; i++) len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
    const at = (d) => {
      d = Math.max(0, Math.min(len[len.length - 1], d)); let i = 1; while (i < len.length - 1 && len[i] < d) i++;
      const u = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
      return { x: out[i - 1][0] + (out[i][0] - out[i - 1][0]) * u, y: out[i - 1][1] + (out[i][1] - out[i - 1][1]) * u };
    };
    return { at, L: len[len.length - 1] };
  };
  const bp = curve(BP, 70), ret = curve(RET, 60);
  const BP_T = bp.L / BP_V, RET_T = 4.1;
  const retEase = (x) => 0.55 * x + 0.45 * (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const e01 = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const startOf = (k, j) => S0 + (k + N * j) * G;
  const ids = ['1', '2', '3', '4', '5'];
  const players = Object.fromEntries(ids.map((id) => [id, ['red']]));
  const slotAt = (f) => { const i = Math.min(N - 2, Math.floor(f)), u = f - i, a = SLOTS[i], b = SLOTS[i + 1]; return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u }; };

  // state: queue (waiting), bp (backpedalling), run (sprinting back)
  const stateAt = (id, t) => {
    const k = +id - 1;
    if (t < startOf(k, 0)) {
      let f = k; for (let j = 0; j < k; j++) f -= e01((t - startOf(j, 0)) / 0.6);
      return { st: 'queue', p: slotAt(Math.max(0, f)) };
    }
    const j = Math.floor((t - startOf(k, 0)) / (N * G)), u = t - startOf(k, j);
    if (u < BP_T) return { st: 'bp', p: bp.at(u * BP_V), u };
    if (u < BP_T + RET_T) { const x = (u - BP_T) / RET_T; return { st: 'run', p: ret.at(retEase(x) * ret.L), u, x }; }
    return { st: 'queue', p: { x: SLOTS[0][0], y: SLOTS[0][1] } };
  };
  const posAt = (id, t) => stateAt(id, t).p;

  const steps = ['Drop into a low tackling stance: chest up, hands up',
    'Backpedal across to the next cone, still facing up the pitch',
    'Quick feet at each cone: drive across with the legs, never stop',
    'Next player goes when the one ahead reaches the second cone',
    'After the last cone, turn and sprint back up the outside',
    'Straight back in at the start: keep the line moving'];
  const stepStart = [0, S0, S0 + 1.2, S0 + G, S0 + BP_T, S0 + N * G];
  const notes = [[0, 'Low, not bent over'], [S0, 'Eyes up the pitch, like facing a ball carrier'], [S0 + 1.2, 'Chop the feet, push off the outside foot'],
    [S0 + G, 'Hands up and ready to check, no grabbing'], [S0 + BP_T, 'Full pace back to the start'], [S0 + N * G, 'Everyone keeps moving'], [DUR - 0.6, '']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '0 80 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    for (const y of ROWS) for (const x of [LX, RX]) {
      el('ellipse', { cx: x + 3, cy: y + 14, rx: 16, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 18} L${x + 15},${y + 13} L${x - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {}, face = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      face[id] = el('path', { d: `M0,${-R - 10} L-7,${-R - 1} L7,${-R - 1} z`, fill: '#fff', opacity: opt.still ? 0 : 1 }, g);
      el('circle', { r: R, fill: acc, stroke: '#fff', 'stroke-width': 3.5 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = id;
      tok[id] = g;
    }
    const place = (t) => {
      for (const id of ids) {
        const s = stateAt(id, t), p = s.p;
        let ang = 180;                                  // waiting: face the cones
        if (s.st === 'bp') ang = 0;                     // backpedalling: face up the pitch
        if (s.st === 'run') { const q = ret.at(retEase(Math.min(1, s.x + 0.02)) * ret.L); ang = Math.atan2(q.x - p.x, -(q.y - p.y)) * 180 / Math.PI; }
        tok[id].setAttribute('transform', `translate(${p.x},${p.y})`);
        face[id].setAttribute('transform', `rotate(${ang})`);
      }
    };
    if (opt.still) { place(0); return {}; }
    // Each player's zigzag draws on behind them as they go, then fades once they sprint back.
    const lines = Object.fromEntries(ids.map((id) => [id, el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '10 8', opacity: 0 }, trails)]));
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 250, y: 880, width: 260, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    kt.textContent = 'Backwards, chest up';

    const renderAt = (t) => {
      place(t);
      for (const id of ids) {
        const s = stateAt(id, t), ln = lines[id];
        if (s.st === 'queue') { ln.setAttribute('opacity', 0); continue; }
        const d = s.st === 'bp' ? s.u * BP_V : bp.L, pts = [];
        for (let x = 0; x <= d; x += 8) { const p = bp.at(x); pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`); }
        const e = bp.at(d); pts.push(`${e.x.toFixed(1)},${e.y.toFixed(1)}`);
        ln.setAttribute('d', 'M' + pts.join(' L'));
        ln.setAttribute('opacity', s.st === 'bp' ? 0.75 : 0.75 * (1 - Math.min(1, (s.u - BP_T) / 1.2)));
      }
      kindG.setAttribute('opacity', t >= S0 && t < DUR - 0.6 ? 1 : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Tackle Drill Basics', sub: 'Backpedal the zigzag in a tackling stance, then sprint back', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Backpedal the zigzag in a tackling stance, then sprint back' }], build, posAt, players, dur: DUR };
})();
