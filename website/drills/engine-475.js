(window.DrillEngines = window.DrillEngines || {})['475'] = (() => {

  // Foxes Tails with the ball (kids' football, CoachSmart library). Layout taken from the old card: a square grid
  // with a cone at each corner, ten players spread out, each with a ball. Three taggers (white) chase seven foxes
  // (club colour), each fox with a bib tucked into the back of the shorts as a tail. Everyone soloes and bounces on the
  // move; lose your tail and you go out; the last fox with a tail wins. Movement is a seeded simulation worked out
  // once on load, so every play is the same.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const GX0 = 40, GX1 = 720, GY0 = 140, GY1 = 820;
  // Old card positions (1149 x 864 picture) mapped into the grid.
  const M = (x, y) => [GX0 + (x - 120) / 930 * (GX1 - GX0), GY0 + (y - 127) / 623 * (GY1 - GY0)];
  const START = {
    F1: M(220, 200), F2: M(553, 310), F3: M(287, 380), F4: M(530, 520), F5: M(310, 600), F6: M(915, 397), F7: M(915, 633),
    T1: M(735, 212), T2: M(703, 475), T3: M(667, 657),
  };
  const players = {};
  for (const id in START) players[id] = [id[0] === 'F' ? 'red' : 'white', ...START[id], +id[1]];
  const ids = Object.keys(players), foxes = ids.filter((i) => i[0] === 'F'), tag = ids.filter((i) => i[0] === 'T');
  const GO = 1.0, DT = 1 / 60, SEED = (typeof process !== 'undefined' && process.env.SEED) || 1;
  const OUT = (k) => [90 + k * 105, 905];

  // Seeded random numbers.
  let seed = +((typeof location !== 'undefined' && /seed=(\d+)/.exec(location.search) || [])[1] || SEED);
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const lim = (vx, vy, m) => { const s = Math.hypot(vx, vy); return s > m ? [vx / s * m, vy / s * m] : [vx, vy]; };

  // Simulate.
  const S = {}, st = {};
  for (const id of ids) { S[id] = []; st[id] = { x: START[id][0], y: START[id][1], vx: 0, vy: 0, out: -1, tgt: null, wt: 0, cool: 0, slot: 0 }; }
  const catches = []; // [t, tagger, fox]
  let outCount = 0, win = null, DUR = 30, nextOK = 3.0;
  const GAP = 1.9;
  for (let t = 0; t <= DUR + 1e-6; t += DT) {
    for (const id of ids) { const s = st[id]; S[id].push([s.x, s.y, s.vx, s.vy]); }
    if (t < GO) continue;
    const live = foxes.filter((f) => st[f].out < 0);
    for (const id of ids) {
      const s = st[id];
      let ax = 0, ay = 0, top;
      if (id[0] === 'F' && s.out >= 0) {
        // Jog out to the line below the grid.
        const [ox, oy] = OUT(s.slot), dx = ox - s.x, dy = oy - s.y, d = Math.hypot(dx, dy);
        top = d > 6 ? 130 : 0;
        const [dvx, dvy] = d > 1 ? lim(dx * 4, dy * 4, top) : [0, 0];
        ax = (dvx - s.vx) * 5; ay = (dvy - s.vy) * 5;
      } else if (id[0] === 'F') {
        top = win === id ? 120 : 165;
        // Wander towards a point, run away from close taggers, keep apart, stay inside the grid.
        if (!s.tgt || Math.hypot(s.tgt[0] - s.x, s.tgt[1] - s.y) < 40 || t > s.wt) {
          s.tgt = [GX0 + 60 + rnd() * (GX1 - GX0 - 120), GY0 + 60 + rnd() * (GY1 - GY0 - 120)]; s.wt = t + 1.5 + rnd() * 1.5;
        }
        let dx = s.tgt[0] - s.x, dy = s.tgt[1] - s.y, d = Math.hypot(dx, dy) || 1;
        let wx = dx / d, wy = dy / d;
        for (const k of tag) {
          const o = st[k], ex = s.x - o.x, ey = s.y - o.y, e = Math.hypot(ex, ey) || 1;
          if (e < 210) { const w = (210 - e) / 210 * 2.6; wx += ex / e * w; wy += ey / e * w; }
        }
        for (const k of live) if (k !== id) {
          const o = st[k], ex = s.x - o.x, ey = s.y - o.y, e = Math.hypot(ex, ey) || 1;
          if (e < 100) { const w = (100 - e) / 100 * 2; wx += ex / e * w; wy += ey / e * w; }
        }
        const m = 50;
        if (s.x < GX0 + m) wx += (GX0 + m - s.x) / m * 3; if (s.x > GX1 - m) wx -= (s.x - GX1 + m) / m * 3;
        if (s.y < GY0 + m) wy += (GY0 + m - s.y) / m * 3; if (s.y > GY1 - m) wy -= (s.y - GY1 + m) / m * 3;
        const [dvx, dvy] = lim(wx * top, wy * top, top);
        ax = (dvx - s.vx) * 3.2; ay = (dvy - s.vy) * 3.2;
      } else {
        // Taggers chase the nearest fox that nobody else is after, and ease off for a moment after a grab.
        top = t < s.cool ? 110 : t < nextOK ? 150 : 178;
        const taken = tag.filter((k) => k !== id).map((k) => st[k].chase);
        let best = null, bd = 1e9;
        for (const f of live) { if (win) break; const d = Math.hypot(st[f].x - s.x, st[f].y - s.y) + (taken.includes(f) && live.length > 1 ? 400 : 0); if (d < bd) { bd = d; best = f; } }
        if (!best || win) {
          if (!s.tgt || Math.hypot(s.tgt[0] - s.x, s.tgt[1] - s.y) < 40) s.tgt = [GX0 + 100 + rnd() * (GX1 - GX0 - 200), GY0 + 100 + rnd() * (GY1 - GY0 - 200)];
          best = null;
        }
        s.chase = best;
        const tx = best ? st[best].x + st[best].vx * 0.35 : s.tgt[0], ty = best ? st[best].y + st[best].vy * 0.35 : s.tgt[1];
        let dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy) || 1, wx = dx / d, wy = dy / d;
        for (const k of tag) if (k !== id) {
          const o = st[k], ex = s.x - o.x, ey = s.y - o.y, e = Math.hypot(ex, ey) || 1;
          if (e < 90) { const w = (90 - e) / 90 * 2; wx += ex / e * w; wy += ey / e * w; }
        }
        const [dvx, dvy] = lim(wx * top, wy * top, top);
        ax = (dvx - s.vx) * 3; ay = (dvy - s.vy) * 3;
        if (best && t >= s.cool && t >= nextOK && Math.hypot(st[best].x - s.x, st[best].y - s.y) < 62) {
          st[best].out = t; st[best].slot = outCount++; catches.push([t, id, best]); s.cool = t + 1.4; nextOK = t + GAP;
          const left = foxes.filter((f) => st[f].out < 0);
          if (left.length === 1) { win = left[0]; DUR = Math.min(DUR, t + 3.2); }
        }
      }
      s.vx += ax * DT; s.vy += ay * DT;
      if (top != null) [s.vx, s.vy] = lim(s.vx, s.vy, Math.max(top, 1) * 1.05);
      s.x += s.vx * DT; s.y += s.vy * DT;
    }
    // Nobody runs through anybody: push overlapping players apart.
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = st[ids[i]], b = st[ids[j]], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
      if (d < 56) { const k = (56 - d) / 2 * 0.5; a.x -= dx / d * k; a.y -= dy / d * k; b.x += dx / d * k; b.y += dy / d * k; }
    }
  }
  const sample = (id, t) => {
    const a = S[id], f = Math.max(0, Math.min(a.length - 1.001, t / DT)), i = Math.floor(f), u = f - i, p = a[i], q = a[i + 1] || p;
    return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, p[3] + (q[3] - p[3]) * u];
  };
  const posAt = (id, t) => { const s = sample(id, t); return { x: s[0], y: s[1] }; };
  const caughtAt = (id) => { const c = catches.find((c) => c[2] === id); return c ? c : null; };

  const steps = ['A 25m x 25m grid, a cone at each corner', 'Three taggers, a ball each',
    'Everyone else is a fox: a ball each and a bib tucked in as a tail', 'On the call, everyone moves: solo and bounce',
    'Taggers chase and grab the tails', 'Lose your tail and you are out', 'Last fox with a tail wins'];
  const stepStart = [0, 0.3, 0.6, GO, GO + 1.2, catches.length ? catches[0][0] : 4, catches.length ? catches[catches.length - 1][0] : 12];
  const notes = [[0, 'Grid set, everyone ready'], [GO, 'Go! Heads up, ball under control'], [GO + 1.4, 'Solo, bounce, change direction']];
  catches.forEach(([t, k, f], i) => notes.push([t, i === catches.length - 1 ? `Last tail gone: fox ${players[win][3]} wins!` : `Tagger ${players[k][3]} grabs fox ${players[f][3]}'s tail`]));

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-25 85 810 810' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 300, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 14; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: GX0, y: GY0, width: GX1 - GX0, height: GY1 - GY0, fill: 'none', stroke: '#ffffffcc', 'stroke-width': 4, 'stroke-dasharray': '16 12' }, svg);
    for (const [x, y] of [[GX0, GY0], [GX1, GY0], [GX0, GY1], [GX1, GY1]]) el('path', { d: `M${x - 17},${y + 14} L${x},${y - 20} L${x + 17},${y + 14} Z`, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg);
    if (!opt.still) {
      const ot = el('text', { x: 40, y: 856, 'font-size': 18, 'font-weight': 700, fill: '#ffffffaa', 'font-family': 'DM Sans, sans-serif' }, svg); ot.textContent = 'Out: practise skills here';
    }
    const people = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 300, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      const tail = k === 'red' ? el('g', {}, g) : null;
      if (tail) el('rect', { x: -7, y: 14, width: 14, height: 30, rx: 4, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 2.5 }, tail);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      const bg = el('g', {}, people);
      const bsh = el('ellipse', { rx: 9, ry: 5, fill: '#000', opacity: .3 }, bg);
      const ball = el('circle', { r: 11, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, bg);
      // A loose tail: flies to the tagger's hand, then fades.
      const loose = k === 'red' ? el('rect', { x: -7, y: -15, width: 14, height: 30, rx: 4, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 2.5, opacity: 0 }, people) : null;
      tok[id] = { g, tail, bg, ball, bsh, loose, ang: Math.PI / 2 };
    }
    const place = (t) => {
      for (const id of ids) {
        const s = sample(id, t), T = tok[id], sp = Math.hypot(s[2], s[3]);
        if (sp > 25) { const a = Math.atan2(s[3], s[2]); let d = a - T.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); T.ang += d * (opt.still ? 1 : 0.35); }
        if (opt.still || t < GO + 0.2) T.ang = id[0] === 'F' ? Math.PI / 2 * 0 + (s[0] > W / 2 ? Math.PI : 0) : Math.PI;
        if (id[0] === 'F' && sp < 25 && s[1] > GY1 + 40) T.ang = 0;
        T.g.setAttribute('transform', `translate(${s[0]},${s[1]})`);
        const c = id[0] === 'F' ? caughtAt(id) : null;
        const gone = c && t >= c[0];
        if (T.tail) {
          T.tail.setAttribute('opacity', gone ? 0 : 1);
          const deg = T.ang * 180 / Math.PI + 90 + (opt.still ? 0 : Math.sin(t * 9 + s[0] * .01) * 10 * Math.min(1, sp / 120));
          T.tail.setAttribute('transform', `rotate(${deg})`);
        }
        if (T.loose) {
          if (gone && t < c[0] + 1.4) {
            const tg = sample(c[1], t), u = Math.min(1, (t - c[0]) / 0.25);
            const fx = s[0] + (tg[0] - s[0]) * u, fy = s[1] + (tg[1] - s[1]) * u;
            T.loose.setAttribute('transform', `translate(${fx + 22},${fy - 22}) rotate(25)`);
            T.loose.setAttribute('opacity', Math.max(0, Math.min(1, (c[0] + 1.4 - t) / 0.4)));
          } else T.loose.setAttribute('opacity', 0);
        }
        // Ball: foxes solo and bounce in front of them; taggers carry theirs; out players toe-tap on the spot.
        const fwd = id[0] === 'F' ? 30 : 0, side = id[0] === 'F' ? 0 : 34;
        const bx = s[0] + Math.cos(T.ang) * fwd - Math.sin(T.ang) * side, by = s[1] + Math.sin(T.ang) * fwd + Math.cos(T.ang) * side;
        let h = 0;
        if (!opt.still && t > GO && sp > 40 && id[0] === 'F') h = Math.abs(Math.sin((t + +id[1] * .37) * Math.PI * 1.6)) * (gone ? 0.3 : 1);
        const sx = bx, sy = by;
        T.ball.setAttribute('cx', sx); T.ball.setAttribute('cy', sy - h * 12);
        T.ball.setAttribute('r', 11 + h * 2);
        T.bsh.setAttribute('cx', sx + 2); T.bsh.setAttribute('cy', sy + 6);
      }
    };
    if (opt.still) { place(0); return {}; }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const FLASH = [[GO, 'Go!']];
    catches.forEach(([t], i) => FLASH.push([t, i === catches.length - 1 ? 'Last fox wins!' : 'Tail!']));
    const renderAt = (t) => {
      place(t);
      let f = 0, txt = '';
      for (const [s0, x] of FLASH) if (t >= s0 && t < s0 + 1.1) { f = Math.min(c01((t - s0) / 0.2), c01((s0 + 1.1 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 21 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((x, i) => { if (t >= x) s = i; });
      let n = ''; notes.forEach(([x, y]) => { if (t >= x) n = y; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  const c01 = (u) => Math.max(0, Math.min(1, u));
  return { title: 'Foxes Tails', sub: 'Keep your tail, keep the ball', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Keep your tail, keep the ball' }], build, posAt, players, catches, duration: () => DUR };
})();
