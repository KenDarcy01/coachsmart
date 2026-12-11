(window.DrillEngines = window.DrillEngines || {})['637'] = (() => {

  // Wall Ball - Hurling (Clontarf). Layout from the game's picture: a wall across the top, four channels, each with
  // a cone and three players lined up behind it. The front player strikes the sliotar against the wall; the next
  // player moves forward to catch the rebound and strikes it back; the striker peels off to the back of the line.
  // Channels run a little out of step so the rhythm reads clearly.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const CH = [198, 319, 441, 562], OFF = [0, 0.1, 0.2, 0.3];
  const WALL = { x0: 108, x1: 652, y0: 98, y1: 154 };
  const CONE = 605, SPOT = 535, Q1 = 680, Q2 = 750, Q3 = 820, PER = 1.6, ROT = 4;
  const players = {};
  CH.forEach((x, c) => [Q1, Q2, Q3].forEach((y, i) => { players[`P${c}_${i + 1}`] = ['red', x, y, i + 1]; }));
  // Keyframes per player: [t, x, y]; eased between frames.
  const KF = {}, BALL = [];
  CH.forEach((X, c) => {
    const o = OFF[c], id = (i) => `P${c}_${i + 1}`;
    for (let i = 0; i < 3; i++) KF[id(i)] = [[0, X, [Q1, Q2, Q3][i]]];
    const add = (i, t, x, y) => KF[id(i)].push([t, x, y]);
    // Step up: 1 to the strike spot, the others move up the line.
    add(0, o + 0.1, X, Q1); add(0, o + 0.6, X, SPOT);
    add(1, o + 0.3, X, Q2); add(1, o + 0.9, X, Q1);
    add(2, o + 0.3, X, Q3); add(2, o + 0.9, X, Q2);
    for (let k = 0; k < ROT; k++) {
      const S = o + 0.8 + k * PER, s = k % 3, n = (k + 1) % 3, b = (k + 2) % 3;
      // Striker peels off to the right and jogs to the back of the line.
      add(s, S + 0.1, X, k ? SPOT - 13 : SPOT); add(s, S + 0.5, X + 52, 565); add(s, S + 1.1, X + 52, 725); add(s, S + 1.45, X, Q2);
      // Next player attacks the rebound and catches it on the move.
      add(n, S + 0.25, X, Q1); add(n, S + 1.0, X, SPOT); add(n, S + 1.5, X, SPOT - 13);
      // Back player moves up.
      add(b, S + 0.4, X, Q2); add(b, S + 0.95, X, Q1);
      BALL.push({ c, k, S, X, from: id(s), to: id(n) });
    }
  });
  for (const id in KF) KF[id].sort((a, b) => a[0] - b[0]);
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const posAt = (id, t) => {
    const f = KF[id];
    if (t <= f[0][0]) return { x: f[0][1], y: f[0][2] };
    for (let i = 1; i < f.length; i++) if (t <= f[i][0]) {
      const a = f[i - 1], b = f[i], sp = b[0] - a[0], u = sp > 0 ? c01((t - a[0]) / sp) : 1;
      // Only ease out of / into a standstill: runs that chain into the next keep their speed (receivers never stop).
      const still = (p, q) => Math.hypot(q[1] - p[1], q[2] - p[2]) < 1;
      const inS = !f[i - 2] || still(f[i - 2], a), outS = !f[i + 1] || still(b, f[i + 1]);
      const e = inS && outS ? ease(u) : inS ? u * u : outS ? 1 - (1 - u) * (1 - u) : u;
      return { x: a[1] + (b[1] - a[1]) * e, y: a[2] + (b[2] - a[2]) * e };
    }
    const z = f[f.length - 1]; return { x: z[1], y: z[2] };
  };
  const steps = ['Player 1 strikes the sliotar against the wall', 'Player 2 moves forward to catch the rebound',
    'Player 2 strikes it back against the wall', 'Player 3 collects and strikes: keep the rotation going'];
  const stepStart = [0, 1.05, 2.4, 3.6];
  const lineNo = [1, 2, 2, 4];
  const notes = [[0.8, 'Firm, low strike'], [1.05, 'Attack the ball: catch on the move'], [1.3, 'Striker peels off to the back'], [2.4, 'Strike first time'],
    [3.6, 'Keep the rhythm going'], [5.6, 'Every channel, non-stop']];
  const DUR = 7.0;

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-10 80 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: WALL.x0, y: WALL.y0, width: WALL.x1 - WALL.x0, height: WALL.y1 - WALL.y0, fill: '#46555f', stroke: '#c9d1d6', 'stroke-width': 4 }, svg);
    const wt = el('text', { x: W / 2, y: (WALL.y0 + WALL.y1) / 2 + 9, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, fill: '#fff', 'letter-spacing': 2, 'font-family': 'DM Sans, sans-serif' }, svg); wt.textContent = 'WALL';
    for (const x of CH) el('path', { d: `M${x - 19},${CONE + 16} L${x},${CONE - 22} L${x + 19},${CONE + 16} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 26, ry: 26, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 26, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 25, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    if (opt.still) { place(0); return {}; }

    const balls = CH.map(() => ({ sh: el('ellipse', { rx: 8, ry: 5, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 9, fill: '#fff', stroke: '#222', 'stroke-width': 2 }, ballG) }));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const hit = el('g', { opacity: 0 }, svg);
    const hits = CH.map((x) => el('circle', { cx: x, cy: WALL.y1, r: 10, fill: 'none', stroke: '#FFD400', 'stroke-width': 4, opacity: 0 }, hit));
    hit.setAttribute('opacity', 1);

    const renderAt = (t) => {
      place(t);
      let kind = null;
      CH.forEach((X, c) => {
        const mine = BALL.filter((e) => e.c === c);
        let p = null, lift = 0;
        hits[c].setAttribute('opacity', 0);
        for (const e of mine) {
          const S = e.S;
          if (t < S - 0.6) continue;
          const sp = posAt(e.from, S), A = { x: sp.x + 22, y: sp.y - 20 }, Wp = { x: X + 6, y: WALL.y1 + 6 };
          if (t >= S - 0.6 && t < S) p = { x: posAt(e.from, t).x + 22, y: posAt(e.from, t).y - 20 };
          else if (t < S + 0.4) { const u = (t - S) / 0.4; p = { x: A.x + (Wp.x - A.x) * u, y: A.y + (Wp.y - A.y) * u }; if (c === 0) kind = { k: 'Strike', x: X, y: 420 }; }
          else if (t < S + 1.0) {
            const u = (t - S - 0.4) / 0.6, cp = posAt(e.to, S + 1.0), Z = { x: cp.x + 22, y: cp.y - 20 };
            p = { x: Wp.x + (Z.x - Wp.x) * u, y: Wp.y + (Z.y - Wp.y) * u }; lift = Math.sin(Math.PI * u) * 0.8;
            const hu = (t - S - 0.4) / 0.35; if (hu < 1) { hits[c].setAttribute('opacity', 1 - hu); hits[c].setAttribute('r', 10 + hu * 26); }
            if (c === 0 && u > 0.55) kind = { k: 'Catch', x: X, y: 470 };
          } else { const q = posAt(e.to, t); p = { x: q.x + 22, y: q.y - 20 }; }
        }
        const bb = balls[c];
        if (!p) { const q = posAt(`P${c}_1`, t); p = { x: q.x + 22, y: q.y - 20 }; }
        bb.b.setAttribute('cx', p.x); bb.b.setAttribute('cy', p.y - lift * 30); bb.b.setAttribute('r', 9 + lift * 4);
        bb.sh.setAttribute('cx', p.x + 2); bb.sh.setAttribute('cy', p.y + 8); bb.sh.setAttribute('opacity', 0.3 - lift * 0.15);
      });
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - 75 - w / 2); kindR.setAttribute('y', kind.y - 20); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x - 75); kindT.setAttribute('y', kind.y + 7);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let s = 0; stepStart.forEach((st2, i) => { if (t >= st2) s = i; });
      let n = ''; notes.forEach(([st2, x]) => { if (t >= st2) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Wall Ball - Hurling', sub: 'Strike, catch the rebound, rotate', code: 'Hurling',
    phases: [{ n: 1, label: '', sub: 'Strike, catch the rebound, rotate' }], build, posAt, players };
})();
