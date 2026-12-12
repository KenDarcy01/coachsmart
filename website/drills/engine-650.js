(window.DrillEngines = window.DrillEngines || {})['650'] = (() => {

  // Wall Ball in Pairs (Clontarf football). Five pairs face a wall in a 20 m grid, laid out as the original card:
  // A on the front spot, B behind and to the right. A kicks against the wall and drops back; B steps up onto the
  // rebound, catches on the move and kicks straight back off the wall for A, who is already stepping up.
  // Each player moves up and down their own lane, so nobody stops and nobody crosses.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const WALL = 186, FRONT = 596, BACK = 718, MID = (FRONT + BACK) / 2, AMP = (BACK - FRONT) / 2;
  const PAIRS = [89, 218, 347, 476, 605], OFF = 65;
  const CYCLE = 1.8, HALF = CYCLE / 2, START = 0.6, DUR = 12.6;
  const lag = (k) => [0, 0.32, 0.12, 0.44, 0.22][k];
  const ids = [], lane = {};
  PAIRS.forEach((x, k) => { ids.push('A' + k, 'B' + k); lane['A' + k] = { x, k, ph: 0 }; lane['B' + k] = { x: x + OFF, k, ph: HALF }; });
  const players = Object.fromEntries(ids.map((id) => [id, ['red']]));
  // A is at the front at t = START + lag; B half a cycle later. Before START everyone holds the set-up.
  const posAt = (id, t) => {
    const L = lane[id], u = Math.max(0, t - START - lag(L.k)) - L.ph;
    const y = t < START + lag(L.k) ? (L.ph ? BACK : FRONT) : MID - AMP * Math.cos((2 * Math.PI * u) / CYCLE);
    return { x: L.x, y };
  };
  const steps = ['A kicks the ball against the wall', 'B steps up and catches the rebound on the move',
    'B kicks it straight back off the wall for A', 'Pass and drop back, step up and catch: keep it going for 2 minutes'];
  const stepStart = [START, START + 0.45, START + 0.9, START + 1.8];
  const notes = [[0, 'A on the front spot, B behind'], [START, 'Strike it true off the wall'], [START + 0.45, 'Never wait for it: meet the ball'],
    [START + 0.9, 'Catch and pass in one movement'], [START + 1.8, 'Passer drops back as the partner steps up'], [DUR - 1.2, '']];
  const c01 = (u) => Math.max(0, Math.min(1, u)), lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const hand = (p) => ({ x: p.x + 18, y: p.y - 20 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '0 110 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: 40, y: 146, width: 680, height: 46, rx: 4, fill: '#455a64', stroke: '#b0bec5', 'stroke-width': 4 }, svg);
    const wt = el('text', { x: 380, y: 179, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 800, fill: '#fff', 'letter-spacing': 2, 'font-family': 'DM Sans, sans-serif' }, svg);
    wt.textContent = 'WALL';
    for (const [x, y] of [[40, 248], [720, 248], [40, 840], [720, 840]]) {
      el('ellipse', { cx: x + 3, cy: y + 18, rx: 20, ry: 6, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 22} L${x + 18},${y + 16} L${x - 18},${y + 16} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      const t = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = id[0];
      tok[id] = g;
    }
    const place = (t) => { for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const balls = PAIRS.map(() => el('circle', { r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG));
    if (opt.still) {
      // The game's picture (Ken 2026-12-11: set-up only, no arrows; the animation shows the movement).
      place(0);
      PAIRS.forEach((x, k) => { const h = hand(posAt('A' + k, 0)); balls[k].setAttribute('cx', h.x); balls[k].setAttribute('cy', h.y); });
      return {};
    }
    const lines = PAIRS.map(() => el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '10 8', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 290, y: 880, width: 180, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    kt.textContent = 'Kick pass';

    const renderAt = (t) => {
      place(t);
      PAIRS.forEach((x, k) => {
        const t0 = START + lag(k), b = balls[k], ln = lines[k];
        if (t < t0) { const h = hand(posAt('A' + k, t)); b.setAttribute('cx', h.x); b.setAttribute('cy', h.y); ln.setAttribute('opacity', 0); return; }
        const n = Math.floor((t - t0) / HALF), s = t - t0 - n * HALF;           // pass n leaves at t0 + n*HALF
        const from = n % 2 ? 'B' + k : 'A' + k, to = n % 2 ? 'A' + k : 'B' + k;
        const A = hand(posAt(from, t0 + n * HALF)), Z = hand(posAt(to, t0 + (n + 1) * HALF)), Wp = { x: (A.x + Z.x) / 2, y: WALL + 10 };
        const u = s / HALF, p = u < 0.5 ? lerp(A, Wp, u * 2) : lerp(Wp, Z, (u - 0.5) * 2);
        b.setAttribute('cx', p.x); b.setAttribute('cy', p.y);
        ln.setAttribute('d', u < 0.5 ? `M${A.x},${A.y} L${p.x},${p.y}` : `M${A.x},${A.y} L${Wp.x},${Wp.y} L${p.x},${p.y}`);
        ln.setAttribute('opacity', 0.75);
      });
      kindG.setAttribute('opacity', t >= START && t < DUR - 1.2 ? 1 : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Wall Ball in Pairs', sub: 'Kick off the wall, partner steps up and catches on the move', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Kick off the wall, partner steps up and catches on the move' }], build, posAt, players, dur: DUR };
})();
