(window.DrillEngines = window.DrillEngines || {})['594'] = (() => {

  // Skills Box (CoachSmart library). Eight players, a ball each, facing a wall. 1m: hand pass and overhead catch.
  // 5m: kick against the wall and catch the rebound. 30m: solo out with your back to the wall, turn, kick against the
  // wall on the run and catch the rebound before it lands, still running.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Layout follows the original card (card px * 1.3, shifted). The top line is the wall.
  const PX0 = 50, PX1 = 694, PY0 = 130, PY1 = 751, WALL = PY0;
  const MARKS = [[177, '1m'], [270, '5m'], [589, '30m']];
  const XS = [96, 174, 252, 331, 409, 488, 566, 644], Y0 = 676, BALLY = 632;
  const players = {};
  XS.forEach((x, i) => { players['P' + (i + 1)] = ['red', x, Y0, String(i + 1)]; });
  // Shared track (dy, dx) for everyone, each player a touch behind the one before.
  const TRACK = [[0, 0, Y0], [0.2, 0, Y0], [1.5, 0, 182], [3.9, 0, 182], [4.1, 0, 196], [6.2, 0, 196], [7.0, 0, 272], [9.6, 0, 272],
    [11.4, 6, 520], [12.0, 26, 596], [12.4, 0, 610], [12.8, -18, 570], [13.2, -8, 470], [13.8, 0, 372], [14.3, 22, 330], [14.9, 46, 336]];
  const LAG = 0.04, DUR = 15.6;
  // Ball events (shared times): [t0, t1, kind] wall touches. kind: hp (hand pass), high (throw up, overhead catch), kick, run (kick on the run).
  const TOUCH = [[1.75, 0.16, 0.16, 'hp'], [2.3, 0.16, 0.16, 'hp'], [2.85, 0.16, 0.16, 'hp'], [3.4, 0.16, 0.16, 'hp'],
    [4.25, 0.35, 0.45, 'high'], [5.35, 0.35, 0.45, 'high'],
    [7.25, 0.3, 0.45, 'kick'], [8.4, 0.3, 0.45, 'kick'], [13.2, 0.3, 0.55, 'run']];
  const SOLO = [9.7, 12.6];
  const steps = ['1m from the wall: hand pass and take the rebound', 'Throw it high off the wall, catch it over your head',
    '5m out: kick against the wall, catch the rebound, both feet', 'Back to the wall: solo out to 30m and turn',
    'Run in, kick against the wall on the run', 'Catch it before it lands and keep going'];
  const lineNo = [1, 2, 1, 1, 2, 3];
  const stepStart = [0, 4.1, 6.4, 9.6, 12.4, 13.6];
  const notes = [[0.2, 'Everyone up to the wall'], [1.7, 'Quick hands, both hands'], [4.2, 'Hands up early, catch at the top'], [6.4, 'Step back to 5m'],
    [7.2, 'Right foot, then left'], [9.7, 'Solo out, back to the wall'], [12.2, 'Turn and attack the wall'], [13.2, 'Strike on the run'], [13.8, 'Catch it before it lands']];

  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const track = (t) => {
    const k = TRACK;
    if (t <= k[0][0]) return { dx: k[0][1], y: k[0][2] };
    if (t >= k[k.length - 1][0]) { const z = k[k.length - 1]; return { dx: z[1], y: z[2] }; }
    let i = 0; while (k[i + 1][0] < t) i++;
    const P = (j) => k[Math.max(0, Math.min(k.length - 1, j))];
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), dt = p2[0] - p1[0], u = (t - p1[0]) / dt;
    const still = (a, b) => a[1] === b[1] && a[2] === b[2];
    const m1 = (c) => (still(p1, p2) || still(p0, p1) ? 0 : (p2[c] - p0[c]) / (p2[0] - p0[0]) * dt);
    const m2 = (c) => (still(p1, p2) || still(p2, p3) ? 0 : (p3[c] - p1[c]) / (p3[0] - p1[0]) * dt);
    const h = (c) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1(c) + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2(c); };
    return { dx: h(1), y: h(2) };
  };
  const idx = (id) => Number(id.slice(1)) - 1;
  const posAt = (id, t) => { const i = idx(id), q = track(t - i * LAG); return { x: XS[i] + q.dx, y: q.y }; };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });
  const foot = (p) => ({ x: p.x + 14, y: p.y + 22 });

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-18 60 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: PX0, y: PY0, width: PX1 - PX0, height: PY1 - PY0, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
    // The wall
    el('rect', { x: PX0 - 6, y: WALL - 26, width: PX1 - PX0 + 12, height: 26, fill: '#b8bcc4', stroke: '#14181b', 'stroke-width': 2 }, svg);
    for (let x = PX0 + 30; x < PX1; x += 60) el('line', { x1: x, y1: WALL - 26, x2: x, y2: WALL, stroke: '#9096a0', 'stroke-width': 2 }, svg);
    const tx = (x, y, s, a) => { const e = el('text', { x, y, 'text-anchor': a || 'middle', 'font-size': 22, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg); e.textContent = s; return e; };
    tx(372, WALL - 7, 'Wall').setAttribute('fill', '#14181b');
    for (const [y, s] of MARKS) { el('line', { x1: PX0, y1: y, x2: PX1, y2: y, stroke: '#ffffff88', 'stroke-width': 2, 'stroke-dasharray': '10 10' }, svg); tx(PX1 + 8, y + 7, s, 'start'); }
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: acc, stroke: '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const bEls = XS.map(() => ({ sh: el('ellipse', { rx: 11, ry: 6, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const setBall = (i, at, lift) => { const { b, sh } = bEls[i]; b.setAttribute('cx', at.x); b.setAttribute('cy', at.y - lift * 26); b.setAttribute('r', 12 + lift * 5); sh.setAttribute('cx', at.x + 3); sh.setAttribute('cy', at.y + 9 + lift * 8); };

    if (opt.still) { place(0); XS.forEach((x, i) => setBall(i, { x, y: BALLY }, 0)); return {}; } // set-up only, no arrows

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 790, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 840, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const FLASH = [[1.6, '1m: hand pass'], [4.15, 'Overhead catch'], [7.1, '5m: kick and catch'], [9.7, 'Solo out to 30m'], [13.2, 'Kick on the run, catch it']];

    const renderAt = (t) => {
      place(t);
      XS.forEach((x, i) => {
        const id = 'P' + (i + 1), lt = t - i * LAG, p = posAt(id, t);
        let at = hand(p), lift = 0;
        // Before the first touch the ball sits in front of the player, then they pick it up on the way.
        if (lt < 0.4) at = lerp({ x, y: BALLY }, hand(p), c01(lt / 0.4));
        if (lt >= SOLO[0] && lt < SOLO[1]) { const s = Math.abs(Math.sin((lt - SOLO[0]) * Math.PI * 1.6)); at = lerp(hand(p), foot(p), s); }
        for (const [t0, out, back, k] of TOUCH) {
          if (lt < t0 || lt > t0 + out + back) continue;
          const src = k === 'kick' || k === 'run' ? foot(posAt(id, t0 + i * LAG)) : hand(posAt(id, t0 + i * LAG));
          const wallPt = { x: src.x - 6, y: WALL + 6 }, catchPt = k === 'high' ? { x: p.x + 4, y: p.y - 34 } : hand(posAt(id, t0 + out + back + i * LAG));
          if (lt < t0 + out) { const u = (lt - t0) / out; at = lerp(src, wallPt, u); lift = (k === 'high' ? 1.1 : k === 'hp' ? 0.1 : 0.6) * Math.sin(Math.PI * u); }
          else { const u = (lt - t0 - out) / back; at = lerp(wallPt, catchPt, u); lift = (k === 'high' ? 1.2 : k === 'hp' ? 0.1 : 0.7) * Math.sin(Math.PI * u); }
        }
        setBall(i, at, lift);
      });
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.2) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.2 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 19 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Skills Box', sub: 'A ball each against a wall: 1m, 5m and 30m', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'A ball each against a wall: 1m, 5m and 30m' }], build, posAt, players, dur: DUR };
})();
