// Agility Jab and Strike (game 697): three lanes; sprint, backpedal to the diagonal cone, accelerate,
// jab lift on the move, strike on the run. Phase 2 (Ken 2026-12-10): a defender in front of each lane
// after the jab lift; beat them off either side and score; attacker and defender then swap.
// Positions from the game's own diagram (700 px grid).
(window.DrillEngines = window.DrillEngines || {})['697'] = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const LANES = [0, 142, 285], LAG = [0, 0.1, 0.2], SIDE = [-1, 1, 1];
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const at = (kf, t) => {
    if (t <= kf[0][0]) return { x: kf[0][1], y: kf[0][2] };
    for (let i = 1; i < kf.length; i++) if (t <= kf[i][0]) {
      const [t0, x0, y0] = kf[i - 1], [t1, x1, y1] = kf[i], u = ease(c01((t - t0) / (t1 - t0 || 1)));
      return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u };
    }
    const l = kf[kf.length - 1]; return { x: l[1], y: l[2] };
  };
  const start = [[0, 175, 600], [0.6, 175, 600], [1.5, 175, 442], [1.6, 175, 442], [2.5, 230, 490], [2.6, 230, 490], [3.3, 245, 380]];
  const q1 = [[0, 175, 656], [1.0, 175, 656], [1.6, 175, 600]];
  const q2 = [[0, 175, 712], [1.0, 175, 712], [1.6, 175, 656]];
  const back = (t, x, y) => [[t, x, y], [t + 0.5, 265, 330], [t + 1.5, 265, 650], [t + 2.1, 175, 712]];

  const P1 = {
    steps: ['On the signal, sprint to the cone straight ahead', 'Backpedal diagonally to the second cone on the right',
      'Accelerate forward out of the turn towards the sliotar', 'Jab lift the sliotar on the move',
      'Strike on the run towards the posts', 'Retrieve the sliotar and jog back to the end of the line'],
    stepStart: [0.6, 1.6, 2.6, 3.25, 3.9, 4.8],
    notes: [[0.6, ''], [1.6, 'Stay low, fast feet going backwards'], [2.6, 'Drive out of the turn'],
      [3.25, 'Hurley head flat to the ground'], [3.9, 'Follow through, don’t slow before the strike'], [4.8, 'Next player is ready to go']],
    END: 7.0, DUR: 9.0, strikeT: 3.95, flashT: 4.75,
    runner: () => [...start, [3.9, 245, 292], ...back(4.8, 247, 286)],
    defender: null, strikeFrom: () => ({ x: 257, y: 276 }),
    trails: () => [
      { kind: 'run', t0: 0.6, t1: 1.5, pts: [[175, 590], [175, 450]] },
      { kind: 'back', t0: 1.6, t1: 2.5, pts: [[180, 452], [226, 486]] },
      { kind: 'run', t0: 2.6, t1: 3.9, pts: [[245, 478], [245, 300]] },
      { kind: 'strike', t0: 3.95, t1: 4.6, pts: [[248, 282], [350, 62]] },
    ],
  };
  const P2 = {
    steps: ['Same start: sprint, backpedal, drive to the sliotar', 'Jab lift on the move', 'Beat the defender off either side',
      'Strike on the run and score', 'Swap: the attacker defends next, the defender joins the line'],
    stepStart: [0.6, 3.25, 3.55, 4.2, 5.0],
    notes: [[0.6, 'A defender waits in front of each lane'], [3.25, 'Hurley head flat to the ground'], [3.55, 'Sell the dummy one way, go the other'],
      [4.2, 'Strike before the defender recovers'], [5.0, '3 attackers, 3 defenders: everyone gets a go']],
    END: 7.3, DUR: 9.4, strikeT: 4.25, flashT: 4.95, swapA: 5.35, swapD: 6.7,
    runner: (s) => [...start, [3.6, 245, 352], [3.95, 245 + s * 48, 306], [4.2, 245 + s * 42, 268], [4.7, 245 + s * 34, 250],
      [5.0, 245 + s * 34, 250], [5.6, 245, 240]],
    defender: (s) => [[0, 245, 240], [3.2, 245, 240], [3.6, 245, 290], [3.95, 245 - s * 16, 300], [4.4, 245 - s * 6, 286],
      ...back(5.0, 245 - s * 6, 286)],
    strikeFrom: (s) => ({ x: 245 + s * 42 + 12, y: 256 }),
    trails: (s) => [
      { kind: 'run', t0: 0.6, t1: 1.5, pts: [[175, 590], [175, 450]] },
      { kind: 'back', t0: 1.6, t1: 2.5, pts: [[180, 452], [226, 486]] },
      { kind: 'run', t0: 2.6, t1: 4.2, pts: [[245, 478], [245, 352], [245 + s * 48, 306], [245 + s * 42, 276]] },
      { kind: 'strike', t0: 4.25, t1: 4.9, pts: [[245 + s * 42 + 6, 264], [350, 62]] },
    ],
  };

  const pathAt = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
    let d = u * tot; const out = [pts[0]];
    for (let i = 0; i < L.length; i++) {
      if (d >= L[i]) { out.push(pts[i + 1]); d -= L[i]; continue; }
      const f = d / L[i]; out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]); break;
    }
    return out;
  };

  function build(svg, B, phase) {
    const P = phase === 2 ? P2 : P1;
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

    // A token is drawn in both kits; the swap crossfades attacker (club colour) and defender (bib white).
    const token = () => {
      const t = el('g', {}, people);
      el('ellipse', { cx: 2, cy: 6, rx: 21, ry: 21, fill: '#000', opacity: .22 }, t);
      const a = el('circle', { r: 21, fill: B.accent, stroke: '#fff', 'stroke-width': 3.5 }, t);
      const d = el('circle', { r: 21, fill: '#f1f4f8', stroke: '#14181b', 'stroke-width': 3.5, opacity: 0 }, t);
      return { g: t, kit: (def) => { d.setAttribute('opacity', def); a.setAttribute('opacity', 1 - def); } };
    };
    const lanes = LANES.map((dx, i) => {
      const s = SIDE[i], L = { dx, s, lag: LAG[i], run: P.runner(s), def: P.defender ? P.defender(s) : null, tr: P.trails(s) };
      L.who = [token(), token(), token()];
      if (L.def) L.who.push(token());
      L.trEls = L.tr.map((tr) => el('path', { stroke: tr.kind === 'strike' ? '#FFD400' : '#fff', 'stroke-width': tr.kind === 'strike' ? 4.5 : 3.5, 'stroke-dasharray': tr.kind === 'back' ? '6 7' : 'none', 'marker-end': `url(#h697${tr.kind})`, opacity: 0 }, trailG));
      L.shadow = el('ellipse', { rx: 9, ry: 5, fill: '#000', opacity: .3 }, balls);
      L.ball = el('circle', { r: 10, fill: '#fff', stroke: '#333', 'stroke-width': 2 }, balls);
      L.ball2 = el('circle', { r: 10, cx: 245 + dx, cy: 365, fill: '#fff', stroke: '#333', 'stroke-width': 2, opacity: 0 }, balls);
      return L;
    });

    const renderAt = (T) => {
      for (const L of lanes) {
        const t = T - L.lag, kfs = [L.run, q1, q2, ...(L.def ? [L.def] : [])];
        const p = kfs.map((kf) => at(kf, t));
        L.who.forEach((w, i) => w.g.setAttribute('transform', `translate(${p[i].x + L.dx},${p[i].y})`));
        if (L.def) { L.who[0].kit(c01((t - P.swapA) / 0.3)); L.who[3].kit(1 - c01((t - P.swapD) / 0.3)); }
        let b = { x: 245 + L.dx, y: 365 }, lift = 0, show = 1;
        if (t >= 3.25 && t < P.strikeT) {
          const r = { x: p[0].x + L.dx, y: p[0].y }, u = c01((t - 3.25) / 0.2);
          b = { x: b.x + (r.x + 12 - b.x) * u, y: 365 + (r.y - 16 - 365) * u }; lift = Math.sin(Math.PI * u) * 0.5;
        } else if (t >= P.strikeT) {
          const u = c01((t - P.strikeT) / 0.65), f = P.strikeFrom(L.s), s0 = { x: f.x + L.dx, y: f.y }, z = { x: 350, y: 52 };
          b = { x: s0.x + (z.x - s0.x) * u, y: s0.y + (z.y - s0.y) * u }; lift = Math.sin(Math.PI * u) * 0.8; show = u < 1 ? 1 : 0;
        }
        L.ball.setAttribute('cx', b.x); L.ball.setAttribute('cy', b.y - lift * 40);
        L.ball.setAttribute('r', 10 + lift * 6); L.ball.setAttribute('opacity', show);
        L.shadow.setAttribute('cx', b.x + 2); L.shadow.setAttribute('cy', b.y + 7); L.shadow.setAttribute('opacity', show * .3);
        L.ball2.setAttribute('opacity', c01((t - P.END + 1.0) / 0.4));
        L.tr.forEach((tr, i) => {
          const e = L.trEls[i], u = c01((t - tr.t0) / (tr.t1 - tr.t0));
          if (u <= 0.02) { e.setAttribute('opacity', 0); return; }
          const pts = tr.kind === 'strike' ? tr.pts.map(([x, y], k) => (k ? [x, y] : [x + L.dx, y])) : tr.pts.map(([x, y]) => [x + L.dx, y]);
          const part = pathAt(pts, tr.kind === 'strike' ? u : ease(u));
          e.setAttribute('d', 'M' + part.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L'));
          e.setAttribute('opacity', T > P.END + 1.0 ? c01(1 - (T - P.END - 1.0) / 0.6) : 1);
        });
      }
      const f = T >= P.flashT && T < P.flashT + 1.45 ? Math.min(c01((T - P.flashT) / 0.2), c01((P.flashT + 1.45 - T) / 0.3)) : 0;
      flash.setAttribute('opacity', f);
      let s = 0; P.stepStart.forEach((st, i) => { if (T >= st) s = i; });
      let n = ''; P.notes.forEach(([st, x]) => { if (T >= st) n = x; });
      return { s, note: n };
    };
    return { renderAt, duration: P.DUR, steps: P.steps, stepStart: P.stepStart };
  }
  return { title: 'Agility Jab and Strike', sub: 'Sprint, backpedal, jab lift and strike', code: 'Hurling · Camogie',
    phases: [{ n: 1, label: 'Phase 1', sub: 'Phase 1 · Sprint, jab lift, strike' }, { n: 2, label: 'Phase 2', sub: 'Phase 2 · Beat the defender' }],
    build: (svg, B, phase) => build(svg, B, phase) };
})();
