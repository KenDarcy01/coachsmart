(window.DrillEngines = window.DrillEngines || {})['454'] = (() => {

  // Pirates Of The Caribbean (kids' football and hurling, CoachSmart library). Laid out as the original card: a grid
  // with its left end pulled into a point, so it is shaped like a ship (bow on the left, stern on the right, starboard
  // along the top, port along the bottom). Eight players, a ball each, move about the middle bouncing the ball. The
  // coach calls a part of the ship and everyone runs there bouncing the ball, then back to the middle for the next call.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const f = (x, y) => [60 + (x - 18) * 1.05, 200 + (y - 95) * 1.05];
  const DISCS = [[185, 95], [335, 92], [490, 92], [640, 95], [640, 195], [640, 315], [640, 450], [490, 452], [335, 452], [185, 450], [78, 362], [18, 270], [78, 185]].map(([x, y]) => f(x, y));
  const START = { 1: [522, 180], 2: [458, 387], 3: [362, 155], 4: [457, 280], 5: [255, 215], 6: [345, 345], 7: [218, 292], 8: [190, 362] };
  const ids = Object.keys(START), R = 21;
  const players = Object.fromEntries(ids.map((id) => [id, ['red']]));
  const HOME = Object.fromEntries(ids.map((id) => [id, f(...START[id])]));
  // Where each player goes on each call (spread out so nobody bumps).
  const spread = (pts) => {                                  // best match of players to spots (least total squared run), so paths don't cross
    let best = null, bestC = 1e18;
    const go = (i, used, perm, c) => {
      if (c >= bestC) return;
      if (i === ids.length) { bestC = c; best = perm.slice(); return; }
      const [hx, hy] = HOME[ids[i]];
      pts.forEach((q, j) => { if (!used[j]) { used[j] = 1; perm.push(j); go(i + 1, used, perm, c + (q[0] - hx) ** 2 + (q[1] - hy) ** 2); perm.pop(); used[j] = 0; } });
    };
    go(0, [], [], 0);
    return Object.fromEntries(ids.map((id, i) => [id, pts[best[i]]]));
  };
  const CALLS = [
    { t: 1.6, name: 'Starboard!', part: 'STARBOARD', to: spread([[540, 252], [470, 252], [400, 252], [610, 252], [330, 252], [260, 252], [190, 252], [120, 268]]) },
    { t: 5.0, name: 'Bow!', part: 'BOW', to: spread([[130, 384], [185, 330], [185, 440], [240, 300], [240, 384], [240, 468], [295, 340], [295, 428]]) },
    { t: 8.4, name: 'Port!', part: 'PORT', to: spread([[600, 528], [530, 528], [460, 528], [390, 528], [320, 528], [250, 528], [180, 528], [130, 500]]) },
    { t: 11.8, name: 'Stern!', part: 'STERN', to: spread([[660, 260], [660, 325], [660, 390], [660, 455], [660, 520], [600, 300], [600, 385], [600, 470]]) },
  ];
  const DUR = 15.4, RUNT = 1.0, HOLD = 0.8, S0 = 0.6;
  const e01 = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const lag = (id) => [0, 0.12, 0.05, 0.2, 0.08, 0.16, 0.24, 0.1][+id - 1];
  const wander = (id, t) => {                                // jogging about the middle in small loops
    const [hx, hy] = HOME[id], k = +id, tt = Math.max(0, t - S0), a = Math.min(1, tt / 0.6);
    return { x: hx + a * 26 * Math.sin(1.3 * tt + k * 1.7), y: hy + a * 20 * Math.sin(0.9 * tt + k * 0.6) * Math.cos(0.5 * tt + k) };
  };
  const posAt = (id, t) => {
    let p = wander(id, t);
    for (const c of CALLS) {
      const u = t - c.t - lag(id);
      const w = u < RUNT + HOLD ? e01(u / RUNT) : 1 - e01((u - RUNT - HOLD) / RUNT);
      if (w > 0) { const [tx, ty] = c.to[id], j = { x: tx + 6 * Math.sin(5 * t + +id), y: ty + 5 * Math.cos(4 * t + +id) }; p = { x: p.x + (j.x - p.x) * w, y: p.y + (j.y - p.y) * w }; }
    }
    return p;
  };
  // Bounce about every four steps: the ball goes down in front and comes back up to the hands.
  const ballAt = (id, t) => {
    const p = posAt(id, t), h = { x: p.x + 15, y: p.y - 13 };
    if (t < S0) return h;
    const per = 0.75, u = ((t - S0 + 0.09 * +id) % per) / 0.28;
    if (u >= 1) return h;
    const q = posAt(id, t + 0.1), dx = q.x - p.x, dy = q.y - p.y, n = Math.hypot(dx, dy) || 1, w = Math.sin(Math.PI * u);
    const g = { x: p.x + 26 * dx / n, y: p.y + 26 * dy / n };
    return { x: h.x + (g.x - h.x) * w, y: h.y + (g.y - h.y) * w, down: w };
  };

  const steps = ['Everyone moves about the middle of the ship, bouncing the ball',
    'The coach calls a part of the ship: run there, bouncing as you go',
    'Back to the middle, keep moving and bouncing',
    'Next call: bow, stern, port or starboard'];
  const stepStart = [S0, CALLS[0].t, CALLS[0].t + RUNT + HOLD, CALLS[1].t];
  const notes = [[0, 'A ball each'], [S0, 'Push the ball into the ground, catch with the hands'], [CALLS[0].t, 'Bounce every four steps, even at full speed'],
    [CALLS[0].t + RUNT + HOLD, 'Look up, find space'], [CALLS[1].t, 'Listen for the call'], [DUR - 0.4, '']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '6 6 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('path', { d: 'M' + DISCS.map(([x, y]) => `${x},${y}`).join(' L') + ' Z', fill: '#fff', 'fill-opacity': .05, stroke: '#ffffff66', 'stroke-width': 2.5, 'stroke-dasharray': '10 8' }, svg);
    for (const [x, y] of DISCS) { el('ellipse', { cx: x + 2, cy: y + 4, rx: 15, ry: 6, fill: '#000', opacity: .2 }, svg); el('ellipse', { cx: x, cy: y, rx: 15, ry: 7, fill: '#e53935', stroke: '#8e1b1b', 'stroke-width': 2 }, svg); }
    const labels = {};
    for (const [k, x, y, rot] of [['BOW', 28, 384, -90], ['STERN', 740, 384, 90], ['STARBOARD', 386, 186, 0], ['PORT', 386, 600, 0]]) {
      const t = el('text', { x, y, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, 'letter-spacing': 2, fill: '#ffffffcc', transform: rot ? `rotate(${rot} ${x} ${y})` : null, 'font-family': 'DM Sans, sans-serif' }, svg);
      t.textContent = k; labels[k] = t;
    }
    const people = el('g', {}, svg), ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {}, balls = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      el('circle', { r: R, fill: acc, stroke: '#fff', 'stroke-width': 3.5 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = id; tok[id] = g;
      balls[id] = el('circle', { r: 10, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    }
    const place = (t) => {
      for (const id of ids) {
        const p = posAt(id, t), b = ballAt(id, t);
        tok[id].setAttribute('transform', `translate(${p.x},${p.y})`);
        balls[id].setAttribute('cx', b.x); balls[id].setAttribute('cy', b.y); balls[id].setAttribute('r', 10 - 2 * (b.down || 0));
      }
    };
    if (opt.still) { place(0); return {}; }
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 230, y: 880, width: 300, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const renderAt = (t) => {
      place(t);
      let call = null; for (const c of CALLS) if (t >= c.t - 0.3 && t < c.t + RUNT + HOLD + 0.4) call = c;
      for (const k in labels) { const on = call && call.part === k; labels[k].setAttribute('fill', on ? '#FFD400' : '#ffffffcc'); labels[k].setAttribute('font-size', on ? 24 : 18); }
      kt.textContent = call ? 'Coach: ' + call.name : (t >= S0 ? 'Bounce and move' : '');
      kindG.setAttribute('opacity', t >= S0 && t < DUR - 0.4 ? 1 : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Pirates Of The Caribbean', sub: 'Run to the part of the ship the coach calls, bouncing the ball', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Run to the part of the ship the coach calls, bouncing the ball' }], build, posAt, players, dur: DUR };
})();
