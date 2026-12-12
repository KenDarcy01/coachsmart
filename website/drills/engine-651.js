(window.DrillEngines = window.DrillEngines || {})['651'] = (() => {

  // Basic Agility Station (Clontarf). Laid out as the original card: a 20 m grid with a cone at each corner and two
  // channels, each with a line of 5, three cones in a zig zag and a coach at the finish. The front player weaves
  // through the cones with fast feet, sprints to the coach, then jogs back round the outside to the end of the line.
  // The next player goes as the one in front finishes, so the line keeps moving.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const DY = 281;
  const S = (pts, k) => pts.map(([x, y]) => [x, y + (k === '2' ? DY : 0)]);
  const ST = { 1: [371, 352, -1, 0], 2: [371, 352 + DY, -1, 0] };
  const LINE_GAP = 65;
  const slot = (s, i) => ({ x: ST[s][0] + ST[s][2] * LINE_GAP * i, y: ST[s][1] + ST[s][3] * LINE_GAP * i });
  const ZIG = [[462, 286], [544, 417], [627, 286]];
  const COACH = [702, 352];
  const CORNERS = [[58, 161], [719, 161], [58, 862], [719, 862]];
  const WEAVE = [[371, 352], [420, 345], [462, 335], [500, 352], [544, 372], [585, 352], [627, 335], [645, 338]];
  const RET = { 1: [[672, 300], [660, 232], [420, 212], [60, 240]], 2: [[672, 685], [660, 752], [420, 772], [60, 745]] };
  const GO = 2.0, RUN = 1.6, DUR = 18, DT = 1 / 60, JOG = 210, STEP = 190;
  const turns = [];
  for (const s of ['1', '2']) for (let t = s === '1' ? 0.4 : 1.05; t < DUR - 4.5; t += GO)
    turns.push({ s, runs: [[t, t + RUN, S(WEAVE, s)]], dest: s, via: RET[s] });
  const passes = [];
  const steps = ['On the coach’s call, the first player goes', 'Fast feet through the cones', 'Sprint past the last cone to the coach',
    'Jog back round the outside to the end of the line', 'Next player goes as the one in front finishes'];
  const lineNo = [1, 2, 3, 4, 5];
  const stepStart = [0.4, 0.8, 1.5, 2.1, 2.9];
  const notes = [[0, 'Two channels, 5 in each line'], [0.4, 'Explode off the first step'], [0.8, 'Low, short, quick steps'],
    [1.5, 'Accelerate hard to the finish'], [2.1, 'Jog, don’t walk'], [2.9, 'Keep the lines moving'], [DUR - 1, '']];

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
  for (const s in ST) { q0[s] = []; for (let i = 0; i < 5; i++) { const id = 'P' + s + i; ids.push(id); q0[s].push(id); } }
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
    svg.setAttribute('viewBox', opt.square ? '-15 120 790 790' : `0 0 ${W} ${H}`);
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
    CORNERS.forEach(([x, y]) => cone(x, y));
    for (const s of ['1', '2']) S(ZIG, s).forEach(([x, y]) => cone(x, y));
    const people = el('g', {}, svg);
    for (const s of ['1', '2']) {
      const [x, y] = S([COACH], s)[0], g = el('g', { transform: `translate(${x},${y})` }, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: '#14181b', stroke: '#fff', 'stroke-width': 4 }, g);
      const t = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = 'C';
    }
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      tok[id] = g;
    }
    const place = (t) => { const f = frameAt(t); for (const id of ids) tok[id].setAttribute('transform', `translate(${f[id].x},${f[id].y})`); };
    if (opt.still) { place(0); return {}; }
    const renderAt = (t) => {
      place(t);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Basic Agility Station', sub: 'Fast feet through the cones, sprint to the coach, jog back', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Fast feet through the cones, sprint to the coach, jog back' }], build, posAt, players, dur: DUR };
})();
