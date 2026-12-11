(window.DrillEngines = window.DrillEngines || {})['638'] = (() => {

  // 2 v 2 Transition Game (Clontarf). Layout from the game's picture (700 x 700 space, mapped by M): a grid with a
  // cone at each corner, club colour pairs queued behind the left cones, white pairs behind the right cones, club
  // colour 1 and 2 attacking white 1 and 2 in the middle. When an attack ends (score or turnover) the attackers turn
  // straight round to defend, a new pair comes on from the end line to attack, and the old defenders step out to
  // the back of their queue. Attack, defend, swap out.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const M = (x, y) => ({ x: 380 + (x - 350) * 1.2, y: 470 + (y - 355) * 1.2 });
  const CONES = [[185, 243], [515, 243], [185, 467], [515, 467]];
  const S0 = {
    R1: [243, 253, 1, 'red'], R2: [248, 384, 2, 'red'], R3: [136, 243, 3, 'red'], R5: [83, 243, 5, 'red'], R4: [136, 467, 4, 'red'], R6: [83, 467, 6, 'red'],
    B1: [398, 253, 1, 'white'], B2: [389, 389, 2, 'white'], B3: [563, 243, 3, 'white'], B5: [617, 243, 5, 'white'], B4: [563, 467, 4, 'white'], B6: [617, 467, 6, 'white'],
  };
  const players = {};
  for (const id in S0) players[id] = [S0[id][3], S0[id][0], S0[id][1], S0[id][2]];
  const KF = {};
  for (const id in S0) KF[id] = [[0, S0[id][0], S0[id][1]]];
  const go = (id, t, x, y) => KF[id].push([t, x, y]);
  // Attack 1: club colour 1 and 2 attack the right end line.
  go('R2', 0.3, 248, 384); go('R2', 0.9, 290, 368); go('R2', 1.6, 330, 372); go('R2', 2.1, 380, 372); go('R2', 2.8, 425, 365);
  go('R1', 0.5, 243, 253); go('R1', 0.95, 320, 268); go('R1', 1.3, 345, 268); go('R1', 2.1, 425, 268); go('R1', 2.4, 470, 290); go('R1', 3.0, 505, 325);
  go('B1', 0.5, 398, 253); go('B1', 1.2, 398, 312); go('B1', 1.8, 405, 315); go('B1', 2.6, 440, 330); go('B1', 3.0, 465, 345);
  go('B2', 0.8, 389, 389); go('B2', 1.6, 395, 420); go('B2', 2.3, 430, 418);
  // Transition: club colour turn to defend, white 3 and 4 come on from the end line, white 1 and 2 step out.
  go('R1', 3.3, 500, 320); go('R1', 4.0, 500, 320); go('R1', 4.6, 440, 290); go('R2', 3.2, 425, 365); go('R2', 3.4, 425, 365); go('R2', 4.0, 430, 400);
  go('B3', 3.5, 563, 243); go('B3', 4.0, 495, 240);
  go('B4', 3.0, 563, 467); go('B4', 3.6, 505, 455); go('B4', 4.0, 500, 450);
  go('B5', 3.9, 617, 243); go('B5', 4.5, 563, 243); go('B6', 3.4, 617, 467); go('B6', 4.0, 563, 467);
  go('B1', 3.15, 465, 345); go('B1', 3.5, 430, 250); go('B1', 3.9, 470, 170); go('B1', 4.5, 617, 170); go('B1', 4.9, 617, 243);
  go('B2', 3.1, 430, 418); go('B2', 3.6, 430, 470); go('B2', 4.0, 450, 545); go('B2', 4.6, 617, 545); go('B2', 5.0, 617, 467);
  // Attack 2: white 3 and 4 attack the left end line; club colour 1 wins a turnover.
  go('B3', 4.8, 470, 268); go('B3', 5.2, 400, 266); go('B3', 5.8, 330, 268); go('B3', 6.6, 365, 300);
  go('B4', 4.2, 500, 450); go('B4', 5.0, 450, 445); go('B4', 5.6, 430, 400); go('B4', 6.8, 420, 405);
  go('R1', 4.6, 440, 290); go('R1', 5.0, 410, 300); go('R1', 5.8, 352, 318);
  go('R2', 4.5, 430, 400); go('R2', 5.0, 385, 420); go('R2', 5.6, 380, 420);
  // Transition: white turn to defend, club colour 3 and 4 come on, club colour 1 and 2 step out.
  go('R3', 5.6, 136, 243); go('R3', 6.4, 220, 260); go('R4', 5.8, 136, 467); go('R4', 6.6, 230, 440);
  go('R5', 6.2, 83, 243); go('R5', 6.8, 136, 243); go('R6', 6.2, 83, 467); go('R6', 6.8, 136, 467);
  go('R1', 6.5, 420, 300); go('R1', 7.0, 420, 170); go('R1', 8.0, 83, 170); go('R1', 8.4, 83, 243);
  go('R2', 6.2, 380, 420); go('R2', 6.9, 300, 535); go('R2', 7.7, 83, 535); go('R2', 8.1, 83, 467);
  // Attack 3: club colour 3 and 4 attack right, give and go past white 3, score.
  go('R3', 7.0, 300, 265); go('R3', 7.9, 400, 265); go('R3', 8.25, 455, 285); go('R3', 9.0, 505, 320);
  go('R4', 7.35, 300, 420); go('R4', 7.9, 360, 385); go('R4', 8.6, 430, 365);
  go('B3', 7.4, 375, 320); go('B3', 8.2, 410, 320); go('B3', 9.0, 460, 335);
  go('B4', 7.4, 370, 440); go('B4', 8.6, 440, 420);
  const PASSES = [
    ['R2', 'R1', 0.6, 0.95, 'Hand pass'], ['R1', 'R2', 1.3, 1.6, 'Hand pass'], ['R2', 'R1', 2.05, 2.4, 'Give and go'],
    ['B3', 'B4', 4.6, 4.95, 'Hand pass'], ['B4', 'R1', 5.55, 5.8, 'Turnover'],
    ['R1', 'R3', 6.05, 6.4, 'Ball to the new pair'], ['R3', 'R4', 7.0, 7.35, 'Hand pass'], ['R4', 'R3', 7.9, 8.25, 'Give and go'],
  ];
  const FLASH = [[3.0, 'Score!'], [4.1, 'Transition!'], [5.8, 'Turnover!'], [6.9, 'Transition!'], [9.0, 'Score!']];
  for (const id in KF) KF[id].sort((a, b) => a[0] - b[0]);
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const raw = (id, t) => {
    const f = KF[id];
    if (t <= f[0][0]) return { x: f[0][1], y: f[0][2] };
    for (let i = 1; i < f.length; i++) if (t <= f[i][0]) {
      const a = f[i - 1], b = f[i], sp = b[0] - a[0], u = sp > 0 ? c01((t - a[0]) / sp) : 1;
      const still = (p, q) => Math.hypot(q[1] - p[1], q[2] - p[2]) < 1;
      const inS = !f[i - 2] || still(f[i - 2], a), outS = !f[i + 1] || still(b, f[i + 1]);
      const e = inS && outS ? ease(u) : inS ? u * u : outS ? 1 - (1 - u) * (1 - u) : u;
      return { x: a[1] + (b[1] - a[1]) * e, y: a[2] + (b[2] - a[2]) * e };
    }
    const z = f[f.length - 1]; return { x: z[1], y: z[2] };
  };
  const posAt = (id, t) => { const p = raw(id, t); return M(p.x, p.y); };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });
  const steps = ['Club colour 1 and 2 attack white 1 and 2', 'Give and go to break the line', 'Score: club colour turn straight round to defend',
    'White 3 and 4 come on to attack; white 1 and 2 step out', 'Turnover: white defend, club colour 3 and 4 come on', 'Attack, defend, swap out: keep it going'];
  const stepStart = [0, 1.3, 3.0, 3.4, 5.8, 7.0];
  const lineNo = [1, 1, 2, 3, 2, 5];
  const notes = [[0.3, 'Hand pass and support'], [2.05, 'Give and go in behind'], [3.0, 'Over the end line'], [3.4, 'No rest: switch to defence'],
    [4.6, 'New attackers go at once'], [5.8, 'Win it back'], [6.2, 'Old defenders to the back of the queue'], [7.9, 'Give and go again'], [9.0, '100% effort every phase']];
  const DUR = 10.4;

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '0 90 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    const tl = M(185, 243), br = M(515, 467);
    el('rect', { x: tl.x, y: tl.y, width: br.x - tl.x, height: br.y - tl.y, fill: '#ffffff12', stroke: '#ffffff77', 'stroke-width': 2.5, 'stroke-dasharray': '10 9' }, svg);
    for (const [cx, cy] of CONES) { const { x, y } = M(cx, cy); el('path', { d: `M${x - 18},${y + 15} L${x},${y - 21} L${x + 18},${y + 15} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg); }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const dead = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5, opacity: 0 }, ballG);
    if (opt.still) { place(0); const b = hand(posAt('R2', 0)); ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y); return {}; }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const passEls = PASSES.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      // Ball 1 goes over the line with the score and stays there; white 3 bring their own ball on.
      let p = null, holder = PASSES[0][0], kind = null;
      PASSES.forEach(([a, z, t0, t1, k], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(posAt(a, t0)), Z = hand(posAt(z, t1)), u = c01((t - t0) / (t1 - t0));
        const pt = { x: A.x + (Z.x - A.x) * u, y: A.y + (Z.y - A.y) * u };
        e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`);
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.5) / 0.4));
        if (u < 1) p = pt; else holder = z;
        if (t <= t1 + 0.3 && k !== 'Turnover') kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
      });
      if (!p) p = hand(posAt(holder, t));
      if (t >= 3.0 && t < 4.6 && holder === 'R1') p = hand(posAt('B3', t));
      ball.setAttribute('cx', p.x); ball.setAttribute('cy', p.y);
      const d = t < 3.0 ? null : M(512, 318);
      dead.setAttribute('opacity', d ? c01(1 - (t - 3.6) / 0.6) : 0); if (d) { dead.setAttribute('cx', d.x); dead.setAttribute('cy', d.y); }
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 70); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 43);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.1) { f = Math.min(c01((t - S) / 0.15), c01((S + 1.1 - t) / 0.25)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 21 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st2, i) => { if (t >= st2) s = i; });
      let n = ''; notes.forEach(([st2, x]) => { if (t >= st2) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '2 v 2 Transition Game', sub: 'Attack, defend, swap out', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Attack, defend, swap out' }], build, posAt, players };
})();
