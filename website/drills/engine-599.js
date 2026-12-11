(window.DrillEngines = window.DrillEngines || {})['599'] = (() => {

  // Backs and Forwards (kids' football, CoachSmart library). Two teams of 4 numbered 1-4 in lines either side
  // of the coach. The coach calls one or two numbers; those players race out round their team's cone and play
  // it out: attackers (club colour) must pass before they shoot, defenders (white) push up to stop them.
  // Round 1: "1 and 3!" - pass, return pass, point. Round 2: "2 and 4!" - the defender pushes right up and wins it.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 40, X1 = 720, YE = 110;
  const CONE_A = { x: 190, y: 610 }, CONE_D = { x: 570, y: 610 };
  const players = {
    A1: ['red', 255, 885, 1], A2: ['red', 197, 885, 2], A3: ['red', 139, 885, 3], A4: ['red', 81, 885, 4],
    D1: ['white', 505, 885, 1], D2: ['white', 563, 885, 2], D3: ['white', 621, 885, 3], D4: ['white', 679, 885, 4],
    C: ['coach', 380, 790, 'C'],
  };
  // Round the cone: out on the outside, over the top, back down the inside, then away into play.
  const loopA = [];
  for (let a = 160; a <= 380; a += 20) loopA.push([Math.round(CONE_A.x + 52 * Math.cos(a * Math.PI / 180)), Math.round(CONE_A.y + 52 * Math.sin(a * Math.PI / 180))]);
  const loopD = loopA.map(([x, y]) => [W - x, y]);
  const segs = {
    // Round 1: 1 and 3.
    A1: [['m', 0.7, 2.7, [255, 780], ...loopA, [300, 520]], ['m', 2.7, 5.0, [325, 420], [345, 330], [352, 300]], ['m', 5.2, 7.6, [300, 520], [262, 760], [255, 885]]],
    A3: [['m', 1.35, 3.2, [139, 780], ...loopA, [255, 520]], ['m', 3.2, 4.6, [205, 420], [215, 330]], ['m', 5.2, 7.8, [150, 520], [139, 760], [139, 885]]],
    D1: [['m', 1.0, 3.0, [505, 780], ...loopD, [470, 520]], ['m', 3.0, 4.7, [430, 400], [415, 300]], ['m', 5.3, 7.7, [470, 520], [505, 760], [505, 885]]],
    D3: [['m', 1.75, 3.6, [621, 780], ...loopD, [520, 500]], ['m', 3.6, 4.9, [490, 430], [470, 400]], ['m', 5.3, 8.0, [570, 560], [621, 760], [621, 885]]],
    // Round 2: 2 and 4.
    A2: [['m', 8.9, 10.9, [197, 780], ...loopA, [300, 520]], ['m', 10.9, 12.2, [320, 440], [312, 400]], ['m', 13.6, 16.0, [262, 600], [205, 760], [197, 885]]],
    A4: [['m', 9.45, 11.4, [81, 780], ...loopA, [262, 520]], ['m', 11.4, 12.6, [220, 440], [195, 370]], ['m', 13.6, 16.2, [120, 600], [81, 760], [81, 885]]],
    D2: [['m', 9.0, 10.8, [563, 780], ...loopD, [460, 520]], ['m', 10.8, 11.6, [375, 440]], ['m', 11.6, 12.8, [372, 490], [360, 560]], ['m', 13.7, 16.0, [470, 640], [563, 760], [563, 885]]],
    D4: [['m', 9.4, 11.2, [679, 780], ...loopD, [470, 520]], ['m', 11.2, 12.9, [470, 440], [400, 330], [270, 320]], ['m', 13.7, 16.4, [420, 560], [650, 720], [679, 885]]],
  };
  // Ball: [ball, from, to (or null), t0, t1, kind, at]. Each round has its own ball from the coach.
  const PT = { x: 380, y: 50 };
  const passes = [
    [0, 'C', 'A1', 2.0, 2.9, "Coach's pass"], [0, 'A1', 'A3', 3.2, 3.6, 'Hand pass'], [0, 'A3', 'A1', 3.85, 4.25, 'Return pass'], [0, 'A1', null, 4.45, 5.3, 'Point', PT],
    [1, 'C', 'A2', 10.2, 11.1, "Coach's pass"], [1, 'A2', 'D2', 11.5, 11.75, 'Turnover'], [1, 'D2', 'C', 12.1, 13.1, 'Back to the coach'],
  ];
  const LOFT = { Point: 1, "Coach's pass": 0.6, 'Back to the coach': 0.7 };
  const DASH = { 'Hand pass': 1, 'Return pass': 1, Turnover: 1 };
  const steps = ['Coach calls "1 and 3!": they race out round their cone',
    'Attackers must pass before they shoot: pass, go again for the return',
    'Shoot once the ball has been passed',
    'Coach calls "2 and 4!": next players race out',
    "Defenders push right up on the attackers, don't wait",
    'Win it back and give it to the coach'];
  const lineNo = [1, 2, 2, 1, 3, 3];
  const stepStart = [0, 2.9, 4.3, 8.4, 11.0, 11.75];
  const notes = [[0.7, 'Round your own cone, then into play'], [2.0, 'Coach feeds the first one out'], [3.2, 'Hand pass to 3, keep running'],
    [3.85, 'Pass and go again: 3 gives it back'], [4.45, 'Strike on the run'], [5.3, 'Point!'], [5.6, 'Back to your line'],
    [8.9, 'Same again: round the cone'], [10.2, 'Coach feeds 2'], [10.8, 'Defender 2 pushes up, no waiting'], [11.5, 'Tackle: ball won!'],
    [12.1, 'Kick it back to the coach'], [13.6, 'Back to your line: next call']];
  const FLASH = [[0.15, '1 and 3!'], [5.3, 'Point!'], [8.5, '2 and 4!'], [11.75, 'Turnover!']], DUR = 16.6;

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
    let s = u * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return lerp(pts[i], pts[i + 1], L[i] ? c01(s / L[i]) : 1); s -= L[i]; }
    return pts[pts.length - 1];
  };
  // Runs ease in from a standstill and out to one; a run that carries straight on into the next keeps its speed.
  const flow = (u, inS, outS) => {
    const a = 0.18, ai = inS ? a : 0, ao = outS ? a : 0, n = 1 - ai / 2 - ao / 2;
    if (u < ai) return (u * u) / (2 * ai) / n;
    if (u > 1 - ao) return 1 - ((1 - u) * (1 - u)) / (2 * ao) / n;
    return (u - ai / 2) / n;
  };
  const posAt = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
    const ss = segs[id] || [];
    for (let i = 0; i < ss.length; i++) {
      const [, t0, t1, ...path] = ss[i]; if (t < t0) break;
      const prev = ss[i - 1], next = ss[i + 1];
      const inS = !prev || prev[2] < t0 - 0.01, outS = !next || next[1] > t1 + 0.01;
      p = along([p, ...path.map(([x, y]) => ({ x, y }))], flow(c01((t - t0) / (t1 - t0)), inS, outS));
    }
    return p;
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-55 45 870 870' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    for (const [id, c] of [['h', '#FFD400'], ['hw', '#fff']]) {
      const m = el('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
    }
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    // Small-sided pitch: endline, small rectangle, 13m line with arc, a dashed line where the teams wait.
    const ln = { stroke: '#fff', 'stroke-width': 3, fill: 'none' };
    el('path', { d: `M${X0},${H + 20} L${X0},${YE} L${X1},${YE} L${X1},${H + 20}`, ...ln }, svg);
    el('rect', { x: 320, y: YE, width: 120, height: 50, ...ln }, svg);
    el('line', { x1: X0, y1: 290, x2: X1, y2: 290, ...ln }, svg);
    el('path', { d: 'M300,290 A80,80 0 0 0 460,290', ...ln }, svg);
    el('line', { x1: X0, y1: 835, x2: X1, y2: 835, stroke: '#ffffff88', 'stroke-width': 3, 'stroke-dasharray': '14 12' }, svg);
    const tl = el('text', { x: X0 + 10, y: 282, 'font-size': 18, 'font-weight': 700, fill: '#ffffff88', 'font-family': 'DM Sans, sans-serif' }, svg); tl.textContent = '13m';
    // Goal: net behind the line, crossbar, posts.
    el('rect', { x: 350, y: YE - 26, width: 60, height: 26, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
    el('line', { x1: 350, y1: YE, x2: 410, y2: YE, stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg);
    for (const x of [350, 410]) el('circle', { cx: x, cy: YE, r: 9, fill: '#fff', stroke: '#14181b', 'stroke-width': 3 }, svg);
    // Each team's cone, with a label.
    for (const [c, txt] of [[CONE_A, 'Attackers'], [CONE_D, 'Defenders']]) {
      el('path', { d: `M${c.x - 17},${c.y + 14} L${c.x},${c.y - 20} L${c.x + 17},${c.y + 14} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg);
      const t = el('text', { x: c.x, y: c.y + 42, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 700, fill: '#ffffffcc', 'font-family': 'DM Sans, sans-serif' }, svg); t.textContent = txt;
    }
    // Spare balls beside the coach.
    for (const [x, y] of [[342, 845], [366, 858], [394, 858], [418, 845]]) el('circle', { cx: x, cy: y, r: 10, fill: '#fff', stroke: '#444', 'stroke-width': 2 }, svg);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : k === 'coach' ? '#14181b' : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const arc = (A, Z, u, bow) => {
      const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy) || 1;
      const C = { x: mx - (dy / L) * bow, y: my + (dx / L) * bow };
      const q = (s) => ({ x: (1 - s) * (1 - s) * A.x + 2 * (1 - s) * s * C.x + s * s * Z.x, y: (1 - s) * (1 - s) * A.y + 2 * (1 - s) * s * C.y + s * s * Z.y });
      let d = `M${A.x},${A.y}`; for (let i = 1; i <= 24; i++) { const p = q((i / 24) * u); d += ` L${p.x},${p.y}`; }
      return { d, at: q(u) };
    };

    if (opt.still) {
      // The game's picture: both lines and the coach, round 1's runs round the cones and the ball's path.
      place(0);
      const run = (id, t0, t1, z) => {
        let d = ''; for (let i = 0; i <= 60; i++) { const p = posAt(id, t0 + (t1 - t0) * i / 60); d += (i ? ' L' : 'M') + p.x + ',' + p.y; }
        el('path', { d, stroke: '#fff', 'stroke-width': 4.5, 'stroke-dasharray': z ? '2 10' : null, 'marker-end': 'url(#hw)', opacity: .95 }, trails);
      };
      const line = (A, Z, o) => {
        const dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy), a = o.a || 30, z = o.z || 30;
        const A2 = { x: A.x + dx / L * a, y: A.y + dy / L * a }, Z2 = { x: Z.x - dx / L * z, y: Z.y - dy / L * z };
        el('path', { d: o.bow ? arc(A2, Z2, 1, o.bow).d : `M${A2.x},${A2.y} L${Z2.x},${Z2.y}`, stroke: '#FFD400', 'stroke-width': o.w || 5.5, 'stroke-dasharray': o.dash, 'marker-end': 'url(#h)' }, trails);
      };
      run('A1', 0.9, 4.4); run('D1', 1.2, 4.6);
      const c1 = posAt('A1', 2.9), c3 = posAt('A3', 3.6), c1b = posAt('A1', 4.25);
      line(posAt('C', 0), c1, { bow: -40, z: 24 });
      line(c1, c3, { dash: '16 11', a: 26, z: 24 }); line(c3, c1b, { dash: '16 11', a: 24, z: 26 });
      line(c1b, PT, { bow: 30, a: 30, z: 20 });
      for (const q of [c1, c3, c1b]) el('circle', { cx: q.x, cy: q.y, r: 21, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 3, 'stroke-dasharray': '6 5' }, trails);
      const call = el('g', {}, svg);
      el('rect', { x: 400, y: 712, width: 150, height: 44, rx: 22, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, call);
      const ct = el('text', { x: 475, y: 742, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, call); ct.textContent = '"1 and 3!"';
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': DASH[p[5]] ? 5 : 6, 'stroke-dasharray': DASH[p[5]] ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      let b = null, lift = 0, kind = null;
      passes.forEach(([bi, a, z, t0, t1, k, at], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(posAt(a, t0)), Z = z ? hand(posAt(z, t1)) : at, u = c01((t - t0) / (t1 - t0));
        const lo = LOFT[k] || 0;
        let pt;
        if (lo) { const r = arc(A, Z, u, 26 * lo); pt = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u) * lo; }
        else { pt = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`); }
        const last = !passes.slice(i + 1).some((q) => q[0] === bi);
        if (u < 1) b = pt; else if (!last) b = hand(posAt(z, t)); else if (t < t1 + 0.6) b = z ? hand(posAt(z, t)) : Z;
        if (t <= t1 + 0.35 && k !== 'Turnover') kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', k === 'Turnover' ? 0 : c01(1 - (t - t1 - 0.9) / 0.5));
      });
      // Before a round's first pass, the ball waits in the coach's hands.
      if (!b) for (const bi of [0, 1]) {
        const f = passes.find((q) => q[0] === bi);
        const prevEnd = Math.max(-1, ...passes.filter((q) => q[0] === bi - 1).map((q) => q[4] + 0.6));
        if (t >= prevEnd && t < f[3] && t >= f[3] - 1.6) b = hand(posAt(f[1], t));
      }
      if (kind && kind.k !== 'Point') {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      ballG.setAttribute('opacity', b ? 1 : 0);
      if (b) {
        ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 26); ball.setAttribute('r', 13 + lift * 7);
        shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9); shadow.setAttribute('opacity', 0.3 - lift * 0.15);
      }
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 22 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Backs and Forwards', sub: 'Numbers called: race out, pass, then shoot', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Numbers called: race out, pass, then shoot' }], build, posAt, players };
})();
