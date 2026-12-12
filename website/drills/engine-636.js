(window.DrillEngines = window.DrillEngines || {})['636'] = (() => {

  // GAA 15 Dynamic Warmup (Clontarf). Laid out as the original card: two channels side by side, each with an inner
  // and an outer line of cones; a line of 6 behind the inner bottom cone of each. Players go up the inside of the
  // channel and come back down the outside to the end of their line. Three phases: running with dynamic stretches,
  // body control (walking lunges, squats), then accelerations with a sharp cut at the top cone.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const MX = (pts, s) => (s === '2' ? pts.map(([x, y]) => [757 - x, y]) : pts);
  const ST = { 1: [319, 592, 0, 1], 2: [438, 592, 0, 1] };
  const LINE_GAP = 60;
  const slot = (s, i) => ({ x: ST[s][0] + ST[s][2] * LINE_GAP * i, y: ST[s][1] + ST[s][3] * LINE_GAP * i });
  const CONES = [[175, 262], [319, 303], [319, 552], [175, 552]];
  const UP = [[319, 592], [292, 545], [290, 330]];
  const TOP = [[290, 330], [292, 292], [262, 256], [218, 262], [205, 298]];
  const CUT = [[290, 330], [286, 300], [205, 290]];                         // phase 3: plant and cut
  const DOWN = [[205, 298], [205, 560]], DOWN3 = [[205, 290], [205, 560]];
  const VIA = [[245, 625]], SIDE = { 1: 245, 2: 512 };  // then down the side to level with their slot
  // Walking lunges: short strides with a beat between them.
  const lunges = (t, dur) => {
    const n = 9, runs = [], seg = dur / n;
    for (let i = 0; i < n; i++) {
      const a = { x: 292 + (290 - 292) * (i / n), y: 545 + (330 - 545) * (i / n) }, b = { y: 545 + (330 - 545) * ((i + 1) / n) };
      const m = a.y + (b.y - a.y) * 0.92;
      runs.push([t + i * seg, t + i * seg + seg * 0.65, [[291, a.y], [291, m]]], [t + i * seg + seg * 0.65, t + (i + 1) * seg, [[291, m], [291, b.y]]]);
    }
    return runs;
  };
  const turns = [];
  const P1 = 0.3, G1 = 1.1, P2 = 8.0, G2 = 1.6, P3 = 21.2, G3 = 1.0, DUR = 31, DT = 1 / 60, JOG = 200, STEP = 170;
  for (const s of ['1', '2']) {
    const o = s === '1' ? 0 : 0.35;
    for (let i = 0; i < 6; i++) {
      const a = P1 + o + i * G1;
      turns.push({ s, runs: [[a, a + 0.4, MX(UP.slice(0, 2), s)], [a + 0.4, a + 2.0, MX(UP.slice(1), s)], [a + 2.0, a + 2.6, MX(TOP, s)], [a + 2.6, a + 4.2, MX(DOWN, s)]], dest: s, via: MX(VIA, s) });
      const b = P2 + o + i * G2;
      const L = lunges(b + 0.4, 4.4).map(([t0, t1, p]) => [t0, t1, MX(p, s)]);
      turns.push({ s, runs: [[b, b + 0.4, MX(UP.slice(0, 2), s)], ...L, [b + 4.8, b + 5.4, MX(TOP, s)], [b + 5.4, b + 7.0, MX(DOWN, s)]], dest: s, via: MX(VIA, s) });
      const c = P3 + o + i * G3;
      turns.push({ s, runs: [[c, c + 0.25, MX(UP.slice(0, 2), s)], [c + 0.25, c + 1.05, MX(UP.slice(1), s)], [c + 1.05, c + 1.45, MX(CUT, s)], [c + 1.45, c + 3.3, MX(DOWN3, s)]], dest: s, via: MX(VIA, s) });
    }
  }
  turns.sort((p, q) => p.runs[0][0] - q.runs[0][0]);
  const steps = ['Phase 1: jog up the inside with dynamic stretches', 'High knees, heel flicks, groin openers, arm circles', 'Jog back down the outside and rejoin your line',
    'Phase 2: body control and strength', 'Walking lunges and squats up the inside, controlled', 'Jog back down the outside',
    'Phase 3: accelerations and cutting', 'Sprint up the inside, plant hard and cut at the top cone', 'Decelerate down the outside and rejoin'];
  const lineNo = [1, 2, 3, 1, 2, 3, 1, 2, 3];
  const stepStart = [0, P1 + 1.0, P1 + 2.6, P2 - 0.6, P2 + 0.8, P2 + 5.4, P3 - 0.6, P3 + 0.3, P3 + 1.45];
  const notes = [[0, 'Two lines of 6, one per channel'], [P1 + 1.0, 'Easy pace, stay tall'], [P1 + 2.6, 'Next goes when the one in front is halfway'],
    [P2 - 0.6, 'Slow and controlled'], [P2 + 0.8, 'Chest up, knee over toes'], [P2 + 5.4, 'Side-plank holds at the cones too'],
    [P3 - 0.6, 'Full effort, then switch off'], [P3 + 0.3, 'Plant on the outside foot'], [P3 + 1.45, 'Slow down under control'], [DUR - 1, '']];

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
  for (const s in ST) { q0[s] = []; for (let i = 0; i < 6; i++) { const id = 'P' + s + i; ids.push(id); q0[s].push(id); } }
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
        if (g && !g.via.length && !g.side) { g.side = 1; g.via.push({ x: SIDE[s], y: slot(s, i).y }); }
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
  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-20 190 800 800' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    const cone = (x, y) => {
      el('ellipse', { cx: x + 3, cy: y + 18, rx: 20, ry: 6, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 22} L${x + 18},${y + 16} L${x - 18},${y + 16} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    };
    for (const s of ['1', '2']) MX(CONES, s).forEach(([x, y]) => cone(x, y));
    const people = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      const t = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = String(+id.slice(2) + 1);
      tok[id] = g;
    }
    const place = (t) => { const f = frameAt(t); for (const id of ids) tok[id].setAttribute('transform', `translate(${f[id].x},${f[id].y})`); };
    if (opt.still) { place(0); return {}; }
    const tag = el('g', { opacity: 0 }, svg);
    const tagR = el('rect', { x: 230, y: 120, width: 300, height: 44, rx: 22, fill: '#14181b', opacity: .9 }, tag);
    const tagT = el('text', { x: 380, y: 150, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, tag);
    const renderAt = (t) => {
      place(t);
      const ph = t < P2 - 0.6 ? 'Phase 1: Running' : t < P3 - 0.6 ? 'Phase 2: Body control' : 'Phase 3: Accelerations';
      tagT.textContent = ph; tag.setAttribute('opacity', t < DUR - 1 ? 1 : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'GAA 15 Dynamic Warmup', sub: 'Up the inside, back down the outside: running, body control, accelerations', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Up the inside, back down the outside: running, body control, accelerations' }], build, posAt, players, dur: DUR };
})();
