(window.DrillEngines = window.DrillEngines || {})['706'] = (() => {

  // Circle In, Circle Out (Dublin camogie). 20m circle of cones, small box of 4 cones in the middle. Ten on the
  // outside (club colour) with a sliotar each, six inside (white). The coach calls a skill; this clip shows the hand
  // pass round. Inside players run out to an outside player, take the ball on the run, give it straight back while
  // curving round them, then go back through the middle and out to a different player. Nobody stops.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Layout follows the original card (card px * 780/700 - 10, + 90).
  const CONES = [[269, 199], [529, 199], [79, 357], [734, 409], [21, 610], [681, 661], [230, 820], [482, 820]];
  const BOX = [[380, 396], [269, 509], [488, 509], [380, 640]];
  const C0 = { x: 380, y: 515 };
  // Outside players in order round the circle (clockwise from the top).
  const RING = [[380, 201], [567, 252], [684, 411], [681, 610], [567, 770], [380, 820], [193, 770], [76, 611], [79, 413], [194, 252]];
  const INS = [[320, 448], [441, 448], [380, 511], [320, 574], [441, 574], [380, 598]];
  const players = {};
  RING.forEach(([x, y], i) => { players['O' + i] = ['red', x, y]; });
  INS.forEach(([x, y], i) => { players['I' + i] = ['white', x, y]; });

  // Each inside player: start target, then go out to the player opposite-ish, then the next round, and so on.
  const START = [9, 1, 3, 7, 4, 6], STEP = [5, 6, 4, 5, 6, 4];
  const T0 = [0.2, 0.5, 0.8, 1.1, 1.4, 1.7], TRIPS = 6, DUR = 16.4;
  const KF = {}, passes = [];
  const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  INS.forEach(([x, y], i) => {
    const id = 'I' + i, k = [[0, x, y], [T0[i], x, y]];
    let tgt = START[i], t = T0[i];
    for (let n = 0; n < TRIPS; n++) {
      const [ox, oy] = RING[tgt];
      const [ux, uy] = unit(C0.x - ox, C0.y - oy), px = -uy, py = ux;
      // Arc round the front of the outside player: in on one side, out on the other.
      const a = [ox + ux * 70 + px * 34, oy + uy * 70 + py * 34], b = [ox + ux * 70 - px * 34, oy + uy * 70 - py * 34];
      const tIn = t + 1.25, tOut = tIn + 0.45;
      k.push([tIn, a[0], a[1]], [tOut, b[0], b[1]]);
      passes.push(['O' + tgt, id, tIn - 0.3, tIn], [id, 'O' + tgt, tOut - 0.05, tOut + 0.3]);
      // Back through the middle box, slightly off centre so the runners miss each other.
      const nx = (tgt + STEP[i]) % RING.length, [vx, vy] = unit(RING[nx][0] - C0.x, RING[nx][1] - C0.y);
      k.push([tOut + 0.95, C0.x + vy * 26 * (i % 2 ? 1 : -1), C0.y - vx * 26 * (i % 2 ? 1 : -1)]);
      tgt = nx; t = tOut + 1.95 - 1.25;
      if (n === TRIPS - 1 || t + 1.25 + 0.45 > DUR - 2.2) break;
    }
    k.push([DUR - 0.2, x, y]);
    KF[id] = k;
  });
  passes.sort((p, q) => p[2] - q[2]);
  const FLASH = [[0.1, 'Coach calls: Hand pass!'], [13.6, 'Swap inside and out']];
  const steps = ['Coach calls the skill: hand pass', 'Run out to any outside player and take it on the run',
    'Give it straight back and curve away', 'Back through the middle, out to a different player', 'Swap inside and outside every 60 to 90 seconds'];
  const lineNo = [1, 1, 5, 2, 8];
  const stepStart = [0, 1.4, 2.0, 3.0, 13.6];
  const notes = [[0.3, 'Inside players go'], [1.4, 'Catch on the run'], [2.0, 'Hand pass straight back'], [3.0, 'Through the box, pick a new player'],
    [6.0, 'Heads up: find a free player'], [10.0, 'Keep the pace up'], [13.6, 'Then the coach calls the next skill']];

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const basePos = (id, t) => {
    const k = KF[id];
    if (!k) return { x: players[id][1], y: players[id][2] };
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    if (t >= k[k.length - 1][0]) { const z = k[k.length - 1]; return { x: z[1], y: z[2] }; }
    let i = 0; while (k[i + 1][0] < t) i++;
    const P = (j) => k[Math.max(0, Math.min(k.length - 1, j))];
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const u = (t - p1[0]) / (p2[0] - p1[0]), dt = p2[0] - p1[0];
    const m1 = (c) => (p2[c] - p0[c]) / Math.max(0.001, p2[0] - p0[0]) * dt, m2 = (c) => (p3[c] - p1[c]) / Math.max(0.001, p3[0] - p1[0]) * dt;
    const h = (c) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1(c) + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2(c); };
    return { x: h(1), y: h(2) };
  };
  // Runners cross the middle box from every side: a small push keeps them from running through each other.
  const FPS = 30, NF = Math.ceil(DUR * FPS) + 2, IDS = INS.map((_, i) => 'I' + i), SIM = {};
  IDS.forEach((id) => { SIM[id] = []; });
  {
    const off = IDS.map(() => ({ x: 0, y: 0 }));
    for (let f = 0; f < NF; f++) {
      const t = f / FPS, b = IDS.map((id) => basePos(id, t));
      off.forEach((o) => { o.x *= 0.9; o.y *= 0.9; });
      for (let it = 0; it < 4; it++) for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
        const ax = b[i].x + off[i].x, ay = b[i].y + off[i].y, bx = b[j].x + off[j].x, by = b[j].y + off[j].y;
        let dx = ax - bx, dy = ay - by; const d = Math.hypot(dx, dy);
        if (d >= 66) continue;
        if (d < 0.01) { dx = 1; dy = 0; }
        const k = (66 - d) / 2 * 0.5 / (d || 1);
        off[i].x += dx * k; off[i].y += dy * k; off[j].x -= dx * k; off[j].y -= dy * k;
      }
      IDS.forEach((id, i) => SIM[id].push({ x: b[i].x + off[i].x, y: b[i].y + off[i].y }));
    }
  }
  const posAt = (id, t) => {
    if (!SIM[id]) return basePos(id, t);
    const u = Math.max(0, Math.min(NF - 1.001, t * FPS)), f = Math.floor(u);
    return lerp(SIM[id][f], SIM[id][f + 1], u - f);
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-10 90 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    const lab = el('text', { x: 380, y: 133, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg);
    lab.textContent = '20m';
    for (const [x, y] of [...CONES, ...BOX]) {
      el('ellipse', { cx: x + 3, cy: y + 16, rx: 18, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x - 17},${y + 16} L${x},${y - 20} L${x + 17},${y + 16} z`, fill: '#FF7A00', stroke: '#c85a00', 'stroke-width': 2 }, svg);
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: k === 'red' ? acc : '#f1f4f8', stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    // One sliotar per outside player.
    const owners = RING.map((_, i) => 'O' + i);

    if (opt.still) {
      // The game's picture: set-up only, no arrows (Ken 2026-12-11).
      place(0);
      for (const o of owners) { const b = hand(posAt(o, 0)); el('circle', { cx: b.x, cy: b.y, r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG); }
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 30, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 80, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const bl = owners.map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const passEls = passes.map((p) => ({ p, e: el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '10 8', opacity: 0 }, trails) }));

    const renderAt = (t) => {
      place(t);
      owners.forEach((o, i) => {
        let at = hand(posAt(o, t));
        for (const [f, to, t0, t1] of passes) {
          if (t < t0) break;
          if (f !== o && to !== o) continue;
          const A = hand(posAt(f, t0)), Z = hand(posAt(to, t1));
          at = t < t1 ? lerp(A, Z, c01((t - t0) / (t1 - t0))) : hand(posAt(to, t));
        }
        bl[i].b.setAttribute('cx', at.x); bl[i].b.setAttribute('cy', at.y);
        bl[i].sh.setAttribute('cx', at.x + 3); bl[i].sh.setAttribute('cy', at.y + 9);
      });
      for (const { p: [f, to, t0, t1], e } of passEls) {
        if (t < t0 || t > t1 + 0.8) { e.setAttribute('opacity', 0); continue; }
        const A = hand(posAt(f, t0)), Z = hand(posAt(to, t1)), q = lerp(A, Z, c01((t - t0) / (t1 - t0)));
        e.setAttribute('d', `M${A.x},${A.y} L${q.x},${q.y}`);
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.4) / 0.4));
      }
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.6) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.6 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 19 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Circle In, Circle Out', sub: 'Run out, do the skill on the run, back through the middle', code: 'Camogie',
    phases: [{ n: 1, label: '', sub: 'Run out, do the skill on the run, back through the middle' }], build, posAt, players, dur: DUR };
})();
