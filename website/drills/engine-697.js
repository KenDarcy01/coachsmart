// Agility Jab and Strike (game 697): three lanes; sprint, backpedal to the diagonal cone, accelerate,
// jab lift on the move, strike on the run, then jog back to the end of the line. Positions from the
// game's own diagram (700 px grid).
(window.DrillEngines = window.DrillEngines || {})['697'] = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const LANES = [0, 142, 285], LAG = [0, 0.1, 0.2];
  const steps = [
    'On the signal, sprint to the cone straight ahead',
    'Backpedal diagonally to the second cone on the right',
    'Accelerate forward out of the turn towards the sliotar',
    'Jab lift the sliotar on the move',
    'Strike on the run towards the posts',
    'Retrieve the sliotar and jog back to the end of the line',
  ];
  const stepStart = [0.6, 1.6, 2.6, 3.25, 3.9, 4.8];
  const notes = [[0.6, ''], [1.6, 'Stay low, fast feet going backwards'], [2.6, 'Drive out of the turn'],
    [3.25, 'Hurley head flat to the ground'], [3.9, 'Follow through, don’t slow before the strike'], [4.8, 'Next player is ready to go']];
  const END = 7.0, DUR = 9.0;
  // Keyframes [t, x, y] for lane 1; other lanes shift right and start a touch later.
  const runner = [[0, 175, 600], [0.6, 175, 600], [1.5, 175, 442], [1.6, 175, 442], [2.5, 230, 490], [2.6, 230, 490],
    [3.3, 245, 380], [3.9, 245, 292], [4.8, 247, 286], [5.3, 265, 330], [6.3, 265, 650], [7.0, 175, 712]];
  const q1 = [[0, 175, 656], [1.0, 175, 656], [1.6, 175, 600]];
  const q2 = [[0, 175, 712], [1.0, 175, 712], [1.6, 175, 656]];
  const trails = [
    { kind: 'run', t0: 0.6, t1: 1.5, pts: [[175, 590], [175, 450]] },
    { kind: 'back', t0: 1.6, t1: 2.5, pts: [[180, 452], [226, 486]] },
    { kind: 'run', t0: 2.6, t1: 3.9, pts: [[245, 478], [245, 300]] },
    { kind: 'strike', t0: 3.95, t1: 4.6, pts: [[248, 282], [350, 62]] },
  ];
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const at = (kf, t) => {
    if (t <= kf[0][0]) return { x: kf[0][1], y: kf[0][2] };
    for (let i = 1; i < kf.length; i++) if (t <= kf[i][0]) {
      const [t0, x0, y0] = kf[i - 1], [t1, x1, y1] = kf[i], u = ease(c01((t - t0) / (t1 - t0 || 1)));
      return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u };
    }
    const l = kf[kf.length - 1]; return { x: l[1], y: l[2] };
  };

  function build(svg, B) {
    svg.innerHTML = '';
    svg.setAttribute('viewBox', '70 18 570 730');
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg697', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .28 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    for (const [k, c] of [['run', '#fff'], ['back', '#fff'], ['strike', '#FFD400']]) {
      const m = el('marker', { id: 'h697' + k, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
    }
    el('rect', { x: 0, y: 0, width: 720, height: 780, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 13; i++) if (i % 2) el('rect', { x: 0, y: i * 60, width: 720, height: 60, fill: '#2a7430' }, svg);
    el('path', { d: 'M117,760 L117,85 L583,85 L583,760', fill: 'none', stroke: '#fff', 'stroke-width': 2.5 }, svg);
    for (const x of [279, 421]) el('line', { x1: x, y1: 85, x2: x, y2: 760, stroke: '#ffffff88', 'stroke-width': 2, 'stroke-dasharray': '9 9' }, svg);
    // Hurling posts: crossbar, uprights, net.
    const g = el('g', { stroke: '#fff', 'stroke-width': 4, fill: 'none' }, svg);
    el('rect', { x: 330, y: 62, width: 40, height: 18, fill: '#ffffff30', 'stroke-width': 1.5 }, g);
    el('line', { x1: 330, y1: 30, x2: 330, y2: 80 }, g); el('line', { x1: 370, y1: 30, x2: 370, y2: 80 }, g);
    el('line', { x1: 330, y1: 62, x2: 370, y2: 62 }, g);
    for (const dx of LANES) for (const [x, y] of [[175, 578], [175, 425], [245, 505]]) {
      const cx = x + dx;
      el('ellipse', { cx: cx + 3, cy: y + 16, rx: 17, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${cx},${y - 19} L${cx + 15},${y + 13} L${cx - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const trailG = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const balls = el('g', {}, svg);
    el('rect', { x: 0, y: 0, width: 720, height: 780, fill: 'url(#pg697)' }, svg);
    const flash = el('g', { opacity: 0 }, svg);
    el('rect', { x: 260, y: 120, width: 180, height: 64, rx: 32, fill: '#FFD400' }, flash);
    const ft = el('text', { x: 350, y: 163, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash); ft.textContent = 'Point!';

    const token = () => {
      const t = el('g', {}, people);
      el('ellipse', { cx: 2, cy: 6, rx: 21, ry: 21, fill: '#000', opacity: .22 }, t);
      el('circle', { r: 21, fill: B.accent, stroke: '#fff', 'stroke-width': 3.5 }, t);
      return t;
    };
    const lanes = LANES.map((dx, i) => {
      const L = { dx, lag: LAG[i], who: [token(), token(), token()] };
      L.tr = trails.map((tr) => el('path', { stroke: tr.kind === 'strike' ? '#FFD400' : '#fff', 'stroke-width': tr.kind === 'strike' ? 4.5 : 3.5, 'stroke-dasharray': tr.kind === 'back' ? '6 7' : 'none', 'marker-end': `url(#h697${tr.kind})`, opacity: 0 }, trailG));
      L.shadow = el('ellipse', { rx: 9, ry: 5, fill: '#000', opacity: .3 }, balls);
      L.ball = el('circle', { r: 10, fill: '#fff', stroke: '#333', 'stroke-width': 2 }, balls);
      L.ball2 = el('circle', { r: 10, cx: 245 + dx, cy: 365, fill: '#fff', stroke: '#333', 'stroke-width': 2, opacity: 0 }, balls);
      return L;
    });

    const renderAt = (T) => {
      for (const L of lanes) {
        const t = T - L.lag, mv = (kf) => at(kf, t), p = [mv(runner), mv(q1), mv(q2)];
        L.who.forEach((w, i) => w.setAttribute('transform', `translate(${p[i].x + L.dx},${p[i].y})`));
        // Sliotar: on the ground, jab lifted into the hand, carried, struck at the posts.
        let b = { x: 245 + L.dx, y: 365 }, lift = 0, show = 1;
        if (t >= 3.25 && t < 3.95) {
          const r = { x: p[0].x + L.dx, y: p[0].y }, u = c01((t - 3.25) / 0.2);
          b = { x: b.x + (r.x + 12 - b.x) * u, y: 365 + (r.y - 16 - 365) * u }; lift = Math.sin(Math.PI * u) * 0.5;
        } else if (t >= 3.95) {
          const u = c01((t - 3.95) / 0.65), s0 = { x: 257 + L.dx, y: 276 }, z = { x: 350, y: 52 };
          b = { x: s0.x + (z.x - s0.x) * u, y: s0.y + (z.y - s0.y) * u }; lift = Math.sin(Math.PI * u) * 0.8; show = u < 1 ? 1 : 0;
        }
        L.ball.setAttribute('cx', b.x);
        L.ball.setAttribute('cy', b.y - lift * 40); L.ball.setAttribute('r', 10 + lift * 6); L.ball.setAttribute('opacity', show);
        L.shadow.setAttribute('cx', +L.ball.getAttribute('cx') + 2); L.shadow.setAttribute('cy', b.y + 7); L.shadow.setAttribute('opacity', show * .3);
        L.ball2.setAttribute('opacity', c01((t - 6.0) / 0.4));
        trails.forEach((tr, i) => {
          const e = L.tr[i], u = c01((t - tr.t0) / (tr.t1 - tr.t0));
          if (u <= 0.02) { e.setAttribute('opacity', 0); return; }
          const [a, z] = tr.pts, eu = tr.kind === 'strike' ? u : ease(u);
          const A = { x: a[0] + L.dx, y: a[1] }, Z = tr.kind === 'strike' ? { x: z[0], y: z[1] } : { x: z[0] + L.dx, y: z[1] };
          e.setAttribute('d', `M${A.x},${A.y} L${A.x + (Z.x - A.x) * eu},${A.y + (Z.y - A.y) * eu}`);
          e.setAttribute('opacity', T > END + 1.0 ? c01(1 - (T - END - 1.0) / 0.6) : 1);
        });
      }
      const f = T >= 4.75 && T < 6.2 ? Math.min(c01((T - 4.75) / 0.2), c01((6.2 - T) / 0.3)) : 0;
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (T >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (T >= st) n = x; });
      return { s, note: n };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Agility Jab and Strike', sub: 'Sprint, backpedal, jab lift and strike', code: 'Hurling · Camogie',
    phases: [{ n: 1, label: '', sub: 'Sprint, backpedal, jab lift and strike' }], build: (svg, B) => build(svg, B) };
})();
