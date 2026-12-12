// Diagonal Delivery (game 704, Dublin, shared with Clontarf 2026-12-12): the movements of the final Dublin video (v4, Ken 2026-12-11):
// every catch, pass and strike on the run, shadow tacklers in phase 2, 2 v 1 rondos in phase 3, points not goals.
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
    'B runs past to take the ball off A’s shoulder',
    'A pops the hand pass to B',
    'B strikes the long diagonal delivery to C',
    'C catches on the run and passes to D, the forward',
    'D takes it at pace and strikes the point on the run',
  ];
  // Ken 2026-12-11: nobody stops to receive. Runs carry on through each catch and every pass or
  // strike is made on the run; passes go from where the passer is to where the receiver is.
  const actions = [
    { kind: 'pass', step: 0, from: 'GK', to: 'A', t0: 0.8, t1: 1.9 },
    { kind: 'run', who: 'A', t0: 1.1, t1: 3.4, pts: [[779, 502], [770, 482], [758, 460], [750, 440]] },
    { kind: 'run', who: 'B', step: 1, t0: 1.7, t1: 4.9, pts: [[779, 731], [735, 680], [712, 620], [700, 560], [688, 505], [680, 470]] },
    { kind: 'pass', step: 2, from: 'A', to: 'B', t0: 2.75, t1: 3.15 },
    { kind: 'pass', step: 3, from: 'B', to: 'C', t0: 3.75, t1: 5.35, lofted: true },
    { kind: 'run', who: 'C', t0: 4.3, t1: 6.9, pts: [[277, 156], [286, 188], [300, 218], [296, 240], [270, 252]] },
    { kind: 'run', who: 'D', step: 5, t0: 5.0, t1: 7.9, pts: [[208, 411], [240, 385], [285, 360], [330, 330], [365, 300], [392, 270]] },
    { kind: 'pass', step: 4, from: 'C', to: 'D', t0: 5.85, t1: 6.25 },
    { kind: 'shot', step: 5, from: 'D', at: [500, 48], t0: 6.75, t1: 7.45, lofted: true },
  ];
  // Phase 2: a defender in each area (home team), same six actions.
  const defenders = { X1: [131, 278], X2: [866, 616] };
  // Phase 2 (Ken 2026-12-11): shadow tacklers. They track the ball carrier, stay goal side and
  // put pressure on, but never make the tackle.
  const defActions = [
    { kind: 'def', who: 'X2', t0: 0.7, t1: 2.0, pts: [[866, 616], [850, 590], [836, 572]] },
    { kind: 'def', who: 'X2', t0: 2.5, t1: 3.4, pts: [[836, 572], [810, 610], [785, 640]] },
    { kind: 'def', who: 'X2', t0: 3.5, t1: 4.3, pts: [[785, 640], [770, 600], [760, 565]] },
    { kind: 'def', who: 'X1', t0: 4.6, t1: 6.0, pts: [[131, 278], [170, 230], [215, 195]] },
    { kind: 'def', who: 'X1', t0: 6.0, t1: 7.2, pts: [[215, 195], [280, 190], [330, 195]] },
  ];
  const defNotes = [[0.7, 'Shadow tackler tracks A: pressure, no tackle'], [2.5, 'Shadow tackler follows the pop pass to B'], [3.6, 'Strike on the run, before the shadow closes'],
    [4.6, 'Second shadow tackler drops in on C and D'], [6.0, 'Shadow tackler stays goal side of D'], [6.75, 'D strikes the point on the run']];
  const boxNotes = [];
  const zones = [[263, 278, 384, 316], [759, 622, 359, 334]];
  const CLOCK = 12;
  const stepStart = [0.8, 1.7, 2.75, 3.75, 5.35, 6.25];
  const END = 7.45, HOLD = 2.4, DURATION = END + HOLD;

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
  actions.concat(defActions).forEach((a) => { if (a.pts) a.path = pathOf(a.pts); });
  // Phase 3 (Ken 2026-12-10): a 2 v 1 rondo in each box for a few seconds, strike across, same again, then the shot.
  const p3Steps = ['Goalkeeper stick passes into the right box', 'A and B keep it 2 v 1: jink, dummy, pass and move',
    'B strikes the diagonal across to the left box', 'C and D keep it 2 v 1: sidestep past the defender', 'C strikes the point'];
  const p3Start = [0.6, 1.6, 5.3, 6.9, 10.2];
  const p3Notes = [[1.6, 'Jink to shift the defender, then give it'], [2.9, 'Dummy: sell the pass, keep it, go'], [3.9, 'Spare player: move into space, show for it'],
    [5.3, 'Strike early, before the defender closes'], [6.9, 'Same again in the left box'], [8.2, 'Sidestep and go, never stand still'], [10.2, 'Over the bar for a point']];
  const p3Actions = [
    // Right box (about 3.7 s of 2 v 1): A and B never stop; jink, dummy and pass on the move.
    { kind: 'pass', from: 'GK', to: 'A', t0: 0.6, t1: 1.6 },
    { kind: 'run', fade: 1, who: 'A', t0: 0.9, t1: 5.6, pts: [[779, 502], [762, 520], [742, 528], [770, 552], [835, 560], [880, 602], [900, 645], [870, 680]] },
    { kind: 'run', fade: 1, who: 'B', t0: 1.5, t1: 6.0, pts: [[779, 731], [722, 705], [690, 662], [662, 642], [690, 612], [722, 600], [690, 575], [662, 548], [640, 512], [628, 470]] },
    { kind: 'pass', fade: 1, from: 'A', to: 'B', t0: 2.45, t1: 2.85 },
    { kind: 'pass', fade: 1, from: 'B', to: 'A', t0: 3.65, t1: 4.05 },
    { kind: 'pass', fade: 1, from: 'A', to: 'B', t0: 4.7, t1: 5.1 },
    { kind: 'def', fade: 1, who: 'X2', t0: 1.4, t1: 2.3, pts: [[866, 616], [845, 600], [830, 590]] },
    { kind: 'def', fade: 1, who: 'X2', t0: 2.5, t1: 3.4, pts: [[830, 590], [790, 625], [760, 640]] },
    { kind: 'def', fade: 1, who: 'X2', t0: 3.6, t1: 4.5, pts: [[760, 640], [790, 628], [812, 612]] },
    { kind: 'def', fade: 1, who: 'X2', t0: 4.7, t1: 5.5, pts: [[812, 612], [770, 612], [740, 610]] },
    { kind: 'pass', from: 'B', to: 'C', t0: 5.3, t1: 6.9, lofted: true },
    // Left box (about 3.4 s of 2 v 1), then the point struck on the run.
    { kind: 'run', fade: 1, who: 'C', t0: 5.7, t1: 10.9, pts: [[277, 156], [288, 184], [305, 212], [342, 228], [322, 265], [378, 296], [402, 340], [425, 302], [400, 262], [388, 230]] },
    { kind: 'run', fade: 1, who: 'D', t0: 6.8, t1: 9.9, pts: [[208, 411], [180, 372], [168, 332], [128, 300], [176, 272], [205, 250]] },
    { kind: 'pass', fade: 1, from: 'C', to: 'D', t0: 7.7, t1: 8.15 },
    { kind: 'pass', fade: 1, from: 'D', to: 'C', t0: 8.95, t1: 9.4 },
    { kind: 'def', fade: 1, who: 'X1', t0: 6.4, t1: 7.4, pts: [[131, 278], [200, 262], [262, 255]] },
    { kind: 'def', fade: 1, who: 'X1', t0: 7.8, t1: 8.6, pts: [[262, 255], [245, 290], [232, 312]] },
    { kind: 'def', fade: 1, who: 'X1', t0: 9.0, t1: 9.9, pts: [[232, 312], [290, 340], [322, 350]] },
    { kind: 'shot', from: 'C', at: [500, 48], t0: 10.25, t1: 10.95, lofted: true },
  ];
  p3Actions.forEach((a) => { if (a.pts) a.path = pathOf(a.pts); });
  const colours = { pass: '#FFD400', run: '#ffffff', shot: '#FFD400', def: '#ff8a80' };

  function build(svg, theme, phase) {
    const p3 = phase === 3;
    const acts = p3 ? p3Actions : phase === 2 ? actions.concat(defActions) : actions;
    const stepsX = p3 ? p3Steps : steps, stepStartX = p3 ? p3Start : stepStart;
    const ENDX = p3 ? 10.95 : END, DURX = ENDX + HOLD;
    const th = Object.assign({ fill: '#71B3E1', ring: '#022E64', text: '#022E64' }, theme || {});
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
    ft.textContent = 'Point!';

    const token = (x, y, label, ghost, def) => {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: 29, ry: 29, fill: '#000', opacity: .22 }, g);
      // Club colour v white (Ken 2026-12-11): opposition white with a dark ring, no faded team tokens.
      el('circle', { cx: 0, cy: 0, r: 29, fill: def ? '#f1f4f8' : th.fill, stroke: def ? '#14181b' : th.ring, 'stroke-width': 4 }, g);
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
    const badgeAt = [[620, 700], [745, 770], [705, 520], [590, 470], [235, 250], [330, 352]].map(([x, y]) => P(x, y));
    badgeEls.forEach((g, i) => g.setAttribute('transform', `translate(${badgeAt[i].x},${badgeAt[i].y})`));

    const ballHome = P(541, 827);
    // Runs keep an even pace: eased only at the very start and end (15%), never mid-run.
    const flow = (u) => { const k = 0.15, v = 1 / (1 - k); if (u < k) return v * u * u / (2 * k); if (u > 1 - k) return 1 - v * (1 - u) * (1 - u) / (2 * k); return v * (u - k / 2); };
    const runs = acts.filter((a) => a.who);
    const posAt = (k, t) => {
      let p = { ...tok[k].home };
      for (const a of runs) if (a.who === k && t >= a.t0) p = along(a.path, flow(clamp01((t - a.t0) / (a.t1 - a.t0)))).at;
      return p;
    };
    const hand = (p) => ({ x: p.x + 16, y: p.y - 12 });
    const passPts = (a) => {
      if (!a.from) return a.path;
      const A = hand(posAt(a.from, a.t0)), Z = a.to ? hand(posAt(a.to, a.t1)) : P(...a.at);
      return { pts: [A, Z], cum: [0, Math.hypot(Z.x - A.x, Z.y - A.y)], len: Math.hypot(Z.x - A.x, Z.y - A.y) || 1 };
    };
    function renderAt(t) {
      const pos = {};
      for (const k in tok) pos[k] = posAt(k, t);
      for (const k in tok) tok[k].g.setAttribute('transform', `translate(${pos[k].x},${pos[k].y})`);
      // Ball: in flight on the current pass/shot, else in the hands of whoever caught it last.
      let b = ballHome, lift = 0;
      const ballMoves = acts.filter((a) => !a.who);
      for (const a of ballMoves) {
        if (t < a.t0) break;
        const u = clamp01((t - a.t0) / (a.t1 - a.t0));
        const e = a.kind === 'shot' ? u : ease(u);
        if (u < 1 || !a.to) b = along(passPts(a), e).at; else b = hand(pos[a.to]);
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
        const pts = along(a.who ? a.path : passPts(a), a.who ? flow(u) : (a.kind === 'shot' ? u : ease(u))).before;
        e.setAttribute('d', 'M' + pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' L'));
        e.setAttribute('opacity', a.fade ? clamp01(1 - (t - a.t1 - 0.6) / 0.5) : 1);
        e.setAttribute('marker-end', u > .15 && a.kind !== 'def' ? `url(#h-${a.kind})` : '');
      });
      badgeEls.forEach((g, i) => g.setAttribute('opacity', t >= stepStartX[i] ? 1 : 0));
      const f = t > ENDX ? clamp01((t - ENDX) / 0.25) * (t > DURX - 0.4 ? clamp01((DURX - t) / 0.4) : 1) : 0;
      flash.setAttribute('opacity', f);
      flash.setAttribute('transform', `translate(${W / 2},252) scale(${0.85 + 0.15 * f}) translate(${-W / 2},-252)`);
      if (phase === 3) {
        const right = t >= 1.6 && t < 5.3, lft = t >= 6.9 && t < 10.25;
        clock.setAttribute('opacity', right || lft ? 1 : 0);
        const secs = right ? t - 1.6 : t - 6.9;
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
    title: 'Diagonal Delivery', sub: 'Long delivery into space', code: 'Hurling · Camogie',
    phases: [{ n: 1, label: 'Phase 1', sub: 'Phase 1 · The pattern' }, { n: 2, label: 'Phase 2', sub: 'Phase 2 · Shadow tacklers' }, { n: 3, label: 'Phase 3', sub: 'Phase 3 · 2 v 1 rondos' }],
    // opt.still: the set-up picture (t = 0, no arrows), for the per-club phase pictures.
    build: (svg, b, phase, opt) => { const r = build(svg, { fill: b.accent, ring: '#ffffff', text: '#ffffff' }, phase); if (opt && opt.still) r.renderAt(0); return r; },
  };
})();
