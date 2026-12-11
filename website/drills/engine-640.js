(window.DrillEngines = window.DrillEngines || {})['640'] = (() => {

  // Tackle Boxes (Clontarf). Layout from the game's picture: two square boxes, each with an attacker (club colour 1)
  // and a defender (white 1) in the middle and four corner players. The attacker shows for the ball, takes the pass
  // and moves it on to another corner (never straight back to the passer) while the defender works hard to tackle.
  // Two balls in play, one per box. In box 2 the defender wins a turnover near the end.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const BX = [{ cx: 380, cy: 280 }, { cx: 380, cy: 670 }], HALF = 104;
  const CORNER = { TL: [-208, -150, 'red', 2], TR: [208, -150, 'red', 3], BL: [-208, 150, 'white', 3], BR: [208, 150, 'white', 2] };
  const players = {};
  BX.forEach((b, i) => {
    players[`A${i}`] = ['red', b.cx - 34, b.cy - 44, 1]; players[`D${i}`] = ['white', b.cx + 6, b.cy + 14, 1];
    for (const k in CORNER) players[`${k}${i}`] = [CORNER[k][2], b.cx + CORNER[k][0], b.cy + CORNER[k][1], CORNER[k][3]];
  });
  const ORDER = [['TL', 'BR', 'TR', 'BL', 'TL', 'TR', 'BL'], ['BL', 'TR', 'BR', 'TL', 'BR', 'BL']];
  const START = [0.3, 1.1], PER = 1.6, CYC = [6, 5], TURN = 4; // box 2, cycle 4: turnover
  // Attacker keyframes and passes per box.
  const KF = {}, PASSES = [[], []], FLASH = [];
  const rs = (b, k, f) => ({ x: b.cx + CORNER[k][0] * f, y: b.cy + CORNER[k][1] * f });
  BX.forEach((b, i) => {
    const A = `A${i}`, o = START[i];
    KF[A] = [[0, players[A][1], players[A][2]]];
    for (let c = 0; c < CYC[i]; c++) {
      const S = o + c * PER, f = ORDER[i][c], r = ORDER[i][c + 1];
      const show = rs(b, f, 0.42), turn = rs(b, r, 0.16);
      if (!c) KF[A].push([S, players[A][1], players[A][2]]);
      KF[A].push([S + 0.8, show.x, show.y], [S + 1.5, turn.x, turn.y]);
      PASSES[i].push([`${f}${i}`, A, S + 0.4, S + 0.8, 'Hand pass']);
      if (i === 1 && c === TURN) {
        PASSES[i].push([A, `D${i}`, S + 1.0, S + 1.05, 'Turnover'], [`D${i}`, `${r}${i}`, S + 1.3, S + 1.65, 'Hand pass']);
        FLASH.push([S + 1.0, 'Turnover!']);
      } else PASSES[i].push([A, `${r}${i}`, S + 1.1, S + 1.45, 'Hand pass']);
    }
  });
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const kf = (f, t) => {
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
  const posAt = (id, t) => {
    const i = +id[id.length - 1], b = BX[i];
    if (id[0] === 'A') return kf(KF[id], t);
    if (id[0] === 'D') {
      // Defender hounds the attacker: chases at up to 400 px/s and keeps tight (about 44 px), closer at the turnover.
      if (!SIM[id]) {
        const out = [], d = { x: players[id][1], y: players[id][2] }, dt = 1 / 60, v = { x: 0.6, y: 0.8 };
        for (let n = 0; n <= DUR * 60 + 60; n++) {
          const tt = n * dt, a = kf(KF[`A${i}`], tt - 0.1), now = kf(KF[`A${i}`], tt);
          let gap = 46;
          if (i === 1) { const S = START[1] + TURN * PER; gap -= 10 * c01((tt - S - 0.6) / 0.3) * c01((S + 1.6 - tt) / 0.3); }
          // Goal-side direction (towards the middle of the box), smoothed so the defender slides round, never through.
          let nx = b.cx - a.x, ny = b.cy - a.y; const L0 = Math.hypot(nx, ny);
          if (L0 > 20) { v.x += (nx / L0 - v.x) * 0.05; v.y += (ny / L0 - v.y) * 0.05; }
          const vl = Math.hypot(v.x, v.y) || 1, T = { x: a.x + v.x / vl * gap, y: a.y + v.y / vl * gap };
          const dx = T.x - d.x, dy = T.y - d.y, L = Math.hypot(dx, dy);
          if (L > 0.5) { const step = Math.min(420 * dt, L); d.x += dx / L * step; d.y += dy / L * step; }
          const ex = d.x - now.x, ey = d.y - now.y, E = Math.hypot(ex, ey), mn = gap - 8;
          if (E < mn) { const ux = E > 0.1 ? ex / E : v.x / vl, uy = E > 0.1 ? ey / E : v.y / vl; d.x = now.x + ux * mn; d.y = now.y + uy * mn; }
          out.push({ x: d.x, y: d.y });
        }
        SIM[id] = out;
      }
      const o = SIM[id]; return o[Math.max(0, Math.min(o.length - 1, Math.round(t * 60)))];
    }
    // Corner players step in a touch to give and take each pass.
    const p = { x: players[id][1], y: players[id][2] };
    let s = 0;
    for (const [a, z, t0, t1] of PASSES[i]) if (a === id || z === id) s = Math.max(s, c01(1 - Math.abs(t - (a === id ? t0 : t1)) / 0.45));
    return { x: p.x + (b.cx - p.x) * 0.08 * s, y: p.y + (b.cy - p.y) * 0.08 * s };
  };
  const SIM = {};
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });
  const steps = ['Attacker shows for the ball from a corner', 'Defender works hard to tackle', 'Move it on to another corner: never back to the passer',
    'Keep showing, keep moving the ball', 'Defender wins it: turnover', 'Work 1 minute, then switch roles and rotate the corners'];
  const stepStart = [0, 0.9, 1.4, 2.0, START[1] + TURN * PER + 1.0, START[1] + TURN * PER + 1.9];
  const lineNo = [1, 3, 2, 1, 3, 4];
  const notes = [[0.3, 'Show to the corner'], [0.9, 'Contact: physical but fair'], [1.4, 'Pass on, not back'], [2.0, 'Box 2 running at the same time'],
    [5.0, 'High intensity'], [START[1] + TURN * PER + 1.0, 'Turnover!'], [START[1] + TURN * PER + 1.9, 'Then swap roles']];
  const DUR = START[1] + TURN * PER + 3.0;

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-15 70 790 790' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    BX.forEach((b, i) => {
      el('rect', { x: b.cx - 156, y: b.cy - HALF, width: 312, height: HALF * 2, fill: '#ffffff1c', stroke: '#fff', 'stroke-width': 3 }, svg);
      const lt = el('text', { x: b.cx, y: b.cy - HALF - 14, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg); lt.textContent = `Box ${i + 1}`;
      for (const [dx, dy] of [[-156, -HALF], [156, -HALF], [-156, HALF], [156, HALF]]) {
        const x = b.cx + dx, y = b.cy + dy;
        el('path', { d: `M${x - 18},${y + 15} L${x},${y - 21} L${x + 18},${y + 15} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg);
      }
    });
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      el('ellipse', { cx: 3, cy: 7, rx: 26, ry: 26, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 26, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 25, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    if (opt.still) { place(0); return {}; }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const balls = BX.map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const passEls = PASSES.map((ps) => ps.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '16 11', 'marker-end': 'url(#h)', opacity: 0 }, trails)));

    const renderAt = (t) => {
      place(t);
      BX.forEach((b, i) => {
        const ps = PASSES[i];
        let p = null, holder = ps[0][0];
        ps.forEach(([a, z, t0, t1, k], j) => {
          const e = passEls[i][j];
          if (t < t0 || k === 'Turnover') { e.setAttribute('opacity', 0); if (t >= t1) holder = z; return; }
          const A = hand(posAt(a, t0)), Z = hand(posAt(z, t1)), u = c01((t - t0) / (t1 - t0));
          const pt = { x: A.x + (Z.x - A.x) * u, y: A.y + (Z.y - A.y) * u };
          e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`);
          e.setAttribute('opacity', c01(1 - (t - t1 - 0.3) / 0.4));
          if (u < 1) p = pt; else holder = z;
        });
        if (!p) p = hand(posAt(holder, t));
        balls[i].b.setAttribute('cx', p.x); balls[i].b.setAttribute('cy', p.y);
        balls[i].sh.setAttribute('cx', p.x + 3); balls[i].sh.setAttribute('cy', p.y + 9);
      });
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 21 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st2, i) => { if (t >= st2) s = i; });
      let n = ''; notes.forEach(([st2, x]) => { if (t >= st2) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Tackle Boxes', sub: 'Show, receive, move it on under pressure', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Show, receive, move it on under pressure' }], build, posAt, players };
})();
