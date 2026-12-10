// Drill animation engine sample: draws a CoachSmart scene (0-1000 grid) as SVG and plays a timeline.
// renderAt(t) is pure (same t, same picture), so the page plays it live and a recorder can grab frames.
(window.DrillEngines = window.DrillEngines || {})['704'] = (() => {
  const W = 892, H = 1106, SX = W / 1000, SY = H / 1000;
  const P = (x, y) => ({ x: x * SX, y: y * SY });
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  // Phase 1 of Diagonal Delivery (game 704), positions from the drawn diagram.
  const scene = {
    lines: [[51.6, 93.1, 948.4, 93.1], [948.4, 93.1, 948.4, 906.9], [948.4, 906.9, 51.6, 906.9], [51.6, 906.9, 51.6, 93.1],
      [51.6, 205.2, 948.4, 205.2], [51.6, 345.4, 948.4, 345.4], [51.6, 457.5, 948.4, 457.5], [51.6, 542.5, 948.4, 542.5],
      [51.6, 654.6, 948.4, 654.6], [51.6, 794.8, 948.4, 794.8]],
    goals: [[500, 73.2], [500, 926.8]],
    queue: [[843.4, 501.8], [843.4, 730.6], [213, 156.4], [143.8, 411.4]],
    players: { GK: [500, 854.4], A: [779.3, 501.8], B: [779.3, 730.6], C: [277.1, 156.4], D: [207.9, 411.4] },
  };
  // Timeline (seconds). step = the how-to-play line it belongs to.
  const steps = [
    'Goalkeeper stick passes out to A',
    'B runs to take the ball off A’s shoulder',
    'A pops the hand pass to B',
    'B strikes the long diagonal delivery to C',
    'C catches and passes to D, the forward',
    'D times the run, takes the pass and scores',
  ];
  const actions = [
    { kind: 'pass', step: 0, t0: 0.8, t1: 2.0, pts: [[500, 854], [764, 520]] },
    { kind: 'run', who: 'B', step: 1, t0: 1.7, t1: 3.5, pts: [[779, 731], [700, 680], [665, 610], [650, 548]] },
    { kind: 'pass', step: 2, t0: 3.5, t1: 4.0, pts: [[770, 505], [668, 540]] },
    { kind: 'pass', step: 3, t0: 4.3, t1: 6.1, pts: [[640, 530], [288, 178]], lofted: true },
    { kind: 'run', who: 'D', step: 5, t0: 5.9, t1: 7.2, pts: [[208, 411], [240, 352], [312, 306]] },
    { kind: 'pass', step: 4, t0: 6.6, t1: 7.2, pts: [[282, 172], [308, 292]] },
    { kind: 'shot', step: 5, t0: 7.35, t1: 7.85, pts: [[318, 292], [494, 96]] },
  ];
  // Phase 2: a defender in each area (home team), same six actions.
  const defenders = { X1: [131, 278], X2: [866, 616] };
  const defActions = [
    { kind: 'def', who: 'X2', t0: 0.7, t1: 1.9, pts: [[866, 616], [845, 580], [818, 562]] },
    { kind: 'def', who: 'X2', t0: 3.0, t1: 3.9, pts: [[818, 562], [775, 590], [735, 600]] },
    { kind: 'def', who: 'X2', t0: 4.1, t1: 4.6, pts: [[735, 600], [702, 592]] },
    { kind: 'def', who: 'X1', t0: 4.6, t1: 5.9, pts: [[131, 278], [160, 296], [182, 304]] },
    { kind: 'def', who: 'X1', t0: 6.0, t1: 7.1, pts: [[182, 304], [218, 292], [248, 278]] },
    { kind: 'def', who: 'X1', t0: 7.35, t1: 7.85, pts: [[248, 278], [262, 250]] },
  ];
  const defNotes = [[0.7, 'Defender closes A down'], [3.0, 'Defender chases the pop pass'], [4.1, 'Defender tries to block the strike'],
    [4.6, 'Second defender drops between C and D'], [6.0, 'Defender goes for C\u2019s pass to D'], [7.35, 'D shoots before the defender gets there']];
  const boxNotes = [[0.7, '2 v 1 in the right box: A and B against one defender'], [3.0, 'Use the spare player: A pops to the free B'],
    [4.1, 'Strike early, before the defender closes'], [4.6, '2 v 1 in the left box: C and D against one defender'],
    [6.0, 'C draws the defender, then gives it to D'], [7.35, 'Shot away inside the time']];
  const zones = [[263, 278, 384, 316], [759, 622, 359, 334]];
  const CLOCK = 12;
  const stepStart = [0.8, 1.7, 3.5, 4.3, 6.35, 7.0];
  const END = 7.85, HOLD = 2.4, DURATION = END + HOLD;

  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  const clamp01 = (u) => Math.max(0, Math.min(1, u));
  // Smooth a run through its points (Chaikin), then measure it so we can move along it at even speed.
  const pathOf = (raw) => {
    let pts = raw.map(([x, y]) => P(x, y));
    if (pts.length > 2) for (let k = 0; k < 3; k++) {
      const n = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        n.push({ x: .75 * pts[i].x + .25 * pts[i + 1].x, y: .75 * pts[i].y + .25 * pts[i + 1].y });
        n.push({ x: .25 * pts[i].x + .75 * pts[i + 1].x, y: .25 * pts[i].y + .75 * pts[i + 1].y });
      }
      n.push(pts[pts.length - 1]); pts = n;
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    return { pts, cum, len: cum[cum.length - 1] };
  };
  const along = (p, u) => {
    const d = u * p.len; let i = 1;
    while (i < p.cum.length - 1 && p.cum[i] < d) i++;
    const a = p.pts[i - 1], b = p.pts[i], seg = (p.cum[i] - p.cum[i - 1]) || 1, f = (d - p.cum[i - 1]) / seg;
    const at = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    return { at, before: [...p.pts.slice(0, i), at] };
  };
  actions.concat(defActions).forEach((a) => (a.path = pathOf(a.pts)));
  // Phase 3 (Ken 2026-12-10): a 2 v 1 rondo in each box for a few seconds, strike across, same again, then the shot.
  const p3Steps = ['Goalkeeper stick passes into the right box', 'A and B keep it 2 v 1 against the defender',
    'After a few seconds, B strikes across to the other box', 'C and D keep it 2 v 1 in the left box', 'After a few seconds, C takes the shot'];
  const p3Start = [0.6, 1.8, 5.0, 6.6, 8.8];
  const p3Notes = [[1.8, 'Pass and move, keep the spare player free'], [3.6, 'The defender chases: pass away from them'],
    [5.0, 'Strike early, before the defender closes'], [6.6, 'Same again in the left box'], [8.8, 'Shot away inside the time']];
  const p3Actions = [
    { kind: 'pass', t0: 0.6, t1: 1.6, pts: [[500, 854], [764, 520]] },
    { kind: 'pass', fade: 1, t0: 2.4, t1: 2.85, pts: [[764, 520], [712, 682]] },
    { kind: 'pass', fade: 1, t0: 3.3, t1: 3.75, pts: [[712, 682], [848, 548]] },
    { kind: 'pass', fade: 1, t0: 4.3, t1: 4.75, pts: [[848, 548], [672, 548]] },
    { kind: 'pass', t0: 5.0, t1: 6.6, pts: [[672, 548], [300, 206]], lofted: true },
    { kind: 'pass', fade: 1, t0: 7.0, t1: 7.45, pts: [[300, 206], [195, 348]] },
    { kind: 'pass', fade: 1, t0: 8.1, t1: 8.55, pts: [[195, 348], [360, 322]] },
    { kind: 'shot', t0: 8.9, t1: 9.4, pts: [[360, 322], [494, 96]] },
    { kind: 'run', fade: 1, who: 'B', t0: 1.6, t1: 2.4, pts: [[779, 731], [740, 715], [700, 700]] },
    { kind: 'run', fade: 1, who: 'A', t0: 2.6, t1: 3.4, pts: [[779, 502], [820, 520], [860, 560]] },
    { kind: 'run', fade: 1, who: 'B', t0: 3.6, t1: 4.4, pts: [[700, 700], [675, 630], [660, 560]] },
    { kind: 'def', fade: 1, who: 'X2', t0: 2.4, t1: 3.2, pts: [[866, 616], [800, 640], [745, 650]] },
    { kind: 'def', fade: 1, who: 'X2', t0: 3.6, t1: 4.3, pts: [[745, 650], [790, 610], [815, 600]] },
    { kind: 'def', fade: 1, who: 'X2', t0: 4.6, t1: 5.2, pts: [[815, 600], [730, 575], [715, 570]] },
    { kind: 'run', fade: 1, who: 'C', t0: 5.6, t1: 6.4, pts: [[277, 156], [290, 185], [305, 210]] },
    { kind: 'run', fade: 1, who: 'D', t0: 6.3, t1: 7.0, pts: [[208, 411], [195, 385], [185, 360]] },
    { kind: 'def', fade: 1, who: 'X1', t0: 6.3, t1: 7.1, pts: [[131, 278], [200, 250], [245, 245]] },
    { kind: 'def', fade: 1, who: 'X1', t0: 7.4, t1: 8.1, pts: [[245, 245], [225, 290], [215, 305]] },
    { kind: 'run', fade: 1, who: 'C', t0: 7.4, t1: 8.2, pts: [[305, 210], [345, 265], [372, 332]] },
    { kind: 'def', fade: 1, who: 'X1', t0: 8.5, t1: 9.1, pts: [[215, 305], [290, 310], [310, 312]] },
  ];
  p3Actions.forEach((a) => (a.path = pathOf(a.pts)));
  const colours = { pass: '#FFD400', run: '#ffffff', shot: '#FFD400', def: '#ff8a80' };

  function build(svg, theme, phase) {
    const p3 = phase === 3;
    const acts = p3 ? p3Actions : phase === 2 ? actions.concat(defActions) : actions;
    const stepsX = p3 ? p3Steps : steps, stepStartX = p3 ? p3Start : stepStart;
    const ENDX = p3 ? 9.4 : END, DURX = ENDX + HOLD;
    const th = Object.assign({ fill: '#71B3E1', ring: '#022E64', text: '#022E64', defFill: '#f1f4f8', defRing: '#14181b' }, theme || {});
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = '';
    const defs = el('defs', {}, svg);
    const grad = el('radialGradient', { id: 'pg', cx: '50%', cy: '35%', r: '60%' }, defs);
    el('stop', { offset: '0', 'stop-color': '#ffffff', 'stop-opacity': '.35' }, grad);
    el('stop', { offset: '1', 'stop-color': '#ffffff', 'stop-opacity': '0' }, grad);
    ['pass', 'run', 'shot', 'def'].forEach((k) => {
      const m = el('marker', { id: 'h-' + k, viewBox: '0 0 10 10', refX: '6', refY: '5', markerWidth: k === 'shot' ? 3.2 : 4, markerHeight: k === 'shot' ? 3.2 : 4, orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: colours[k] }, m);
    });
    // Mown stripes, lines, goals.
    el('rect', { x: 0, y: 0, width: W, height: H, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: 0, y: (i * H) / 12, width: W, height: H / 12, fill: '#2a7430' }, svg);
    for (const [x1, y1, x2, y2] of scene.lines) { const a = P(x1, y1), b = P(x2, y2); el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#fff', 'stroke-width': 2.4, 'stroke-opacity': .9 }, svg); }
    for (const [gx, gy] of scene.goals) {
      const c = P(gx, gy), top = gy < 500, w = 48, d = 26;
      const g = el('g', { stroke: '#fff', 'stroke-width': 3.2, fill: 'none' }, svg);
      el('rect', { x: c.x - w, y: top ? c.y - d / 2 : c.y - d / 2, width: w * 2, height: d, fill: '#ffffff22', 'stroke-width': 1.5 }, g);
      el('line', { x1: c.x - w, y1: c.y - 34, x2: c.x - w, y2: c.y + 34 }, g);
      el('line', { x1: c.x + w, y1: c.y - 34, x2: c.x + w, y2: c.y + 34 }, g);
    }
    if (phase === 3) for (const [zx, zy, zw, zh] of zones) {
      const a = P(zx - zw / 2, zy - zh / 2), b = P(zx + zw / 2, zy + zh / 2);
      el('rect', { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y, rx: 8, fill: '#ffffff1a', stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, svg);
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const badges = el('g', {}, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#pg)', 'pointer-events': 'none' }, svg);
    const clock = el('g', { opacity: phase === 3 ? 1 : 0 }, svg);
    const clockR = el('rect', { x: W - 196, y: 22, width: 120, height: 62, rx: 31, fill: '#14181b', stroke: '#FFD400', 'stroke-width': 3 }, clock);
    const clockT = el('text', { x: W - 116, y: 65, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 800, fill: '#fff', 'font-family': 'inherit' }, clock);
    const flash = el('g', { opacity: 0 }, svg);
    el('rect', { x: W / 2 - 150, y: 210, width: 300, height: 84, rx: 42, fill: '#FFD400' }, flash);
    const ft = el('text', { x: W / 2, y: 266, 'text-anchor': 'middle', 'font-size': 44, 'font-weight': 800, fill: '#14181b', 'font-family': 'inherit' }, flash);
    ft.textContent = 'Score!';

    const token = (x, y, label, ghost, def) => {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: 29, ry: 29, fill: '#000', opacity: .22 }, g);
      el('circle', { cx: 0, cy: 0, r: 29, fill: def ? th.defFill : th.fill, stroke: def ? th.defRing : th.ring, 'stroke-width': 4, opacity: ghost ? .55 : 1 }, g);
      if (label) { const t = el('text', { x: 0, y: 9, 'text-anchor': 'middle', 'font-size': label.length > 1 ? 22 : 27, 'font-weight': 800, fill: th.text, 'font-family': 'inherit' }, g); t.textContent = label; }
      g.setAttribute('transform', `translate(${x},${y})`);
      return g;
    };
    for (const [x, y] of scene.queue) { const p = P(x, y); token(p.x, p.y, '', true); }
    const tok = {};
    for (const k in scene.players) { const p = P(...scene.players[k]); tok[k] = { g: token(p.x, p.y, k), home: p }; }
    if (phase >= 2) for (const k in defenders) { const p = P(...defenders[k]); tok[k] = { g: token(p.x, p.y, '', false, true), home: p }; }
    const ballShadow = el('ellipse', { rx: 10, ry: 6, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#333', 'stroke-width': 2 }, ballG);

    const trailEls = acts.map((a) => el('path', {
      stroke: colours[a.kind], 'stroke-width': a.kind === 'shot' ? 7 : a.kind === 'def' ? 3.5 : 4.5,
      'stroke-dasharray': a.kind === 'pass' ? '14 10' : a.kind === 'def' ? '3 9' : 'none', 'marker-end': `url(#h-${a.kind})`, opacity: 0,
    }, trails));
    const badgeEls = (p3 ? [] : stepsX).map((_, i) => {
      const g = el('g', { opacity: 0 }, badges);
      el('circle', { r: 19, fill: '#14181b', stroke: '#FFD400', 'stroke-width': 3 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 800, fill: '#fff', 'font-family': 'inherit' }, g);
      t.textContent = i + 1;
      return g;
    });
    // Badge spots: beside the start of the first move of each step.
    const badgeAt = [[620, 700], [700, 735], [710, 560], [600, 418], [226, 206], [355, 380]].map(([x, y]) => P(x, y));
    badgeEls.forEach((g, i) => g.setAttribute('transform', `translate(${badgeAt[i].x},${badgeAt[i].y})`));

    const ballHome = P(541, 827);
    function renderAt(t) {
      // Players: runners move along their run, otherwise stay home.
      const pos = {};
      for (const k in tok) pos[k] = { ...tok[k].home };
      for (const a of acts) if (a.who) {
        const u = clamp01((t - a.t0) / (a.t1 - a.t0));
        if (t >= a.t0) pos[a.who] = along(a.path, ease(u)).at;
      }
      for (const k in tok) tok[k].g.setAttribute('transform', `translate(${pos[k].x},${pos[k].y})`);
      // Ball: in flight on the current pass/shot, else with whoever had it last.
      let b = ballHome, lift = 0;
      const ballMoves = acts.filter((a) => !a.who);
      for (const a of ballMoves) {
        if (t < a.t0) break;
        const u = clamp01((t - a.t0) / (a.t1 - a.t0));
        const e = a.kind === 'shot' ? u : ease(u);
        b = along(a.path, e).at;
        if (a.lofted && u < 1) lift = Math.sin(Math.PI * e);
      }
      ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 60);
      ball.setAttribute('r', 13 + lift * 8);
      ballShadow.setAttribute('cx', b.x + 3); ballShadow.setAttribute('cy', b.y + 7);
      ballShadow.setAttribute('opacity', .3 - lift * .15);
      // Trails draw on as each move happens and stay, so the finished picture is the drill card.
      acts.forEach((a, i) => {
        const u = clamp01((t - a.t0) / (a.t1 - a.t0));
        const e = trailEls[i];
        if (u <= 0.02) { e.setAttribute('opacity', 0); return; }
        const pts = along(a.path, a.who ? ease(u) : (a.kind === 'shot' ? u : ease(u))).before;
        e.setAttribute('d', 'M' + pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' L'));
        e.setAttribute('opacity', a.fade ? clamp01(1 - (t - a.t1 - 0.6) / 0.5) : 1);
        e.setAttribute('marker-end', u > .15 && a.kind !== 'def' ? `url(#h-${a.kind})` : '');
      });
      badgeEls.forEach((g, i) => g.setAttribute('opacity', t >= stepStartX[i] ? 1 : 0));
      const f = t > ENDX ? clamp01((t - ENDX) / 0.25) * (t > DURX - 0.4 ? clamp01((DURX - t) / 0.4) : 1) : 0;
      flash.setAttribute('opacity', f);
      flash.setAttribute('transform', `translate(${W / 2},252) scale(${0.85 + 0.15 * f}) translate(${-W / 2},-252)`);
      if (phase === 3) {
        const right = t >= 1.6 && t < 5.0, lft = t >= 6.6 && t < 8.9;
        clock.setAttribute('opacity', right || lft ? 1 : 0);
        const secs = right ? t - 1.6 : t - 6.6;
        const bx = right ? 525 : 278, by = right ? 511 : 412;
        clockR.setAttribute('x', bx); clockR.setAttribute('y', by);
        clockT.setAttribute('x', bx + 60); clockT.setAttribute('y', by + 43);
        clockT.textContent = '\u23F1 ' + Math.max(0, Math.floor(secs)) + 's';
      }
      let s = -1; stepStartX.forEach((st, i) => { if (t >= st) s = i; });
      let note = '';
      const notes = p3 ? p3Notes : defNotes;
      if (phase >= 2) notes.forEach(([st, n]) => { if (t >= st) note = n; });
      return { s, note };
    }
    return { renderAt, duration: DURX, steps: stepsX, stepStart: stepStartX };
  }
  return {
    title: 'Diagonal Delivery', sub: 'Long delivery into space', code: 'Hurling \u00b7 Camogie',
    phases: [{ n: 1, label: 'Phase 1', sub: 'Phase 1 \u00b7 The pattern' }, { n: 2, label: 'Phase 2', sub: 'Phase 2 \u00b7 Add defenders' }, { n: 3, label: 'Phase 3', sub: 'Phase 3 \u00b7 2 v 1 rondos' }],
    build: (svg, b, phase) => build(svg, { fill: b.accent, ring: '#ffffff', text: '#ffffff' }, phase),
  };
})();
