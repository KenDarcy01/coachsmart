(window.DrillEngines = window.DrillEngines || {})['708'] = (() => {

  // 4 Goal Game (Dublin camogie). Square pitch with a small goal near each corner, Backs v Forwards 6 v 6, coach on
  // the sideline with the sliotars. Both teams can score in any goal. Backs score: they keep the ball and attack the
  // other end. Forwards score: the coach restarts with the Backs. Play never stops; catches are on the run.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const GOALS = { GTL: [145, 160], GTR: [613, 160], GBL: [145, 798], GBR: [613, 798] };
  const players = {
    F1: ['white', 380, 277, 'F'], F2: ['white', 220, 320, 'F'], F3: ['white', 538, 341, 'F'], F4: ['white', 400, 479, 'F'], F5: ['white', 242, 511, 'F'], F6: ['white', 560, 542, 'F'],
    B1: ['red', 178, 404, 'B'], B2: ['red', 337, 381, 'B'], B3: ['red', 475, 423, 'B'], B4: ['red', 613, 457, 'B'], B5: ['red', 305, 616, 'B'], B6: ['red', 464, 616, 'B'],
    C: ['coach', 28, 560, 'C'],
  };
  const moves = {
    B5: [[0, 1.3, [320, 650], [340, 690]], [1.3, 4, [300, 700], [260, 680]], [8.5, 10.6, [300, 680], [345, 700]], [10.6, 11.6, [300, 730]], [11.6, 13.5, [260, 745]]],
    B6: [[0.6, 2.4, [500, 680], [530, 715]], [2.4, 5, [560, 700], [560, 660]], [5, 13.5, [470, 600], [440, 660]]],
    B4: [[0.5, 2.6, [625, 560], [645, 700]], [2.6, 3.3, [628, 768]], [3.3, 4.4, [615, 660], [570, 530]], [4.4, 8, [585, 430], [630, 380]], [8, 13.5, [640, 470]]],
    B3: [[0, 2, [480, 480]], [2, 4.7, [500, 500], [470, 430]], [4.7, 5.8, [420, 350], [395, 330]], [5.8, 9, [420, 280], [430, 250]], [9, 13.5, [460, 450]]],
    B2: [[0, 2, [330, 420]], [2, 5.8, [320, 360], [300, 290]], [5.8, 6.4, [285, 270]], [6.4, 9, [330, 330]], [9, 13.5, [370, 470]]],
    F1: [[0, 3, [400, 320]], [3, 5.8, [370, 250]], [5.8, 6.3, [345, 240]], [6.3, 7.3, [320, 205], [300, 195]], [7.3, 9, [270, 230]], [9, 13.5, [340, 340]]],
    F2: [[0, 3, [240, 360]], [3, 6, [260, 330]], [6, 7.3, [225, 300]], [7.3, 8.3, [195, 255], [180, 235]], [8.3, 13.5, [230, 300]]],
    F3: [[0, 4, [560, 330]], [4, 8, [500, 280]], [8, 13.5, [540, 340]]],
    F4: [[0, 2, [415, 545]], [2, 5, [420, 590]], [5, 9, [380, 560]], [9, 12, [330, 620]]],
    F5: [[0, 3, [255, 575]], [3, 9, [220, 620]], [9, 12, [215, 690]]],
    F6: [[0, 2.4, [575, 630]], [2.4, 5, [505, 565]], [5, 13.5, [580, 540]]],
    B1: [[0, 8, [160, 460]], [8.4, 9.6, [200, 500], [230, 545]], [9.6, 10.6, [265, 600], [285, 635]], [10.6, 13.5, [250, 560]]],
  };
  const balls = [
    { life: [0, 14], first: 'C', passes: [['C', 'B5', 0.3, 0.9, 'Throw in'], ['B5', 'B6', 1.3, 1.6, 'Hand pass'], ['B6', 'GBR', 2.2, 2.6, 'Strike'],
      ['GBR', 'B4', 2.8, 3.2, 'Backs keep it'], ['B4', 'B3', 4.3, 4.6, 'Hand pass'], ['B3', 'B2', 5.4, 5.7, 'Hand pass'], ['B2', 'F1', 6.1, 6.3, 'Tackle'],
      ['F1', 'F2', 7.0, 7.3, 'Hand pass'], ['F2', 'GTL', 7.8, 8.2, 'Strike'], ['GTL', 'C', 8.3, 8.9, ''], ['C', 'B1', 9.0, 9.6, 'Throw in'],
      ['B1', 'B5', 10.3, 10.6, 'Hand pass'], ['B5', 'GBL', 11.2, 11.6, 'Strike']] },
  ];
  const FLASH = [[2.6, 'Backs score! They keep it'], [6.3, 'Won back!'], [8.2, 'Forwards score! Backs restart'], [11.6, 'Backs score!']], DUR = 13.5;
  const steps = ['The coach throws the sliotar in', 'Both teams can score in any of the four goals',
    'Backs score: they keep the ball and attack a goal at the other end', 'Forwards win it back',
    'Forwards score: the ball restarts with the Backs', 'Play for a set time and keep the score'];
  const lineNo = [1, 2, 3, 2, 4, 5];
  const stepStart = [0, 1.3, 2.6, 5.9, 8.2, 11.2];
  const notes = [[0.2, 'Take it on the run'], [1.3, 'Head up: which goal is open?'], [2.6, 'No stopping: straight back out and go again'],
    [5.9, 'Win it back, then go'], [7.0, 'Quick hands, find the free goal'], [8.2, 'Coach restarts with the Backs'], [10.3, 'Pass and move'], [12.5, '']];

  const LAG = 0.35, shadows = [];
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
    let s = u * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return lerp(pts[i], pts[i + 1], L[i] ? c01(s / L[i]) : 1); s -= L[i]; }
    return pts[pts.length - 1];
  };
  const flow = (u) => { const a = 0.18; if (u < a) return (u * u) / (2 * a) / (1 - a); if (u > 1 - a) return 1 - ((1 - u) * (1 - u)) / (2 * a) / (1 - a); return (u - a / 2) / (1 - a); };
  const base = (id, t) => {
    if (GOALS[id]) return { x: GOALS[id][0], y: GOALS[id][1] };
    let p = { x: players[id][1], y: players[id][2] };
    for (const [t0, t1, ...path] of moves[id] || []) {
      if (t < t0) break;
      p = along([p, ...path.map(([x, y]) => ({ x, y }))], flow(c01((t - t0) / (t1 - t0))));
    }
    return p;
  };
  const posAt = (id, t, depth = 0) => {
    let p = base(id, t);
    if (depth > 2) return p;
    for (const [who, of, dx, dy, t0, t1] of shadows) {
      if (who !== id || t < t0 - 0.01 || t > t1 + 0.6) continue;
      const w = Math.min(t0 === 0 ? 1 : ease(c01((t - t0) / 0.6)), ease(c01((t1 + 0.6 - t) / 0.6)));
      const q = posAt(of, Math.max(0, Math.min(t, t1) - LAG), depth + 1);
      p = lerp(p, { x: q.x + dx, y: q.y + dy }, w);
    }
    return p;
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });
  const hp = (id, t) => (GOALS[id] ? { x: GOALS[id][0], y: GOALS[id][1] + (GOALS[id][1] < 480 ? -8 : 8) } : hand(posAt(id, t)));

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-10 90 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: 61, y: 160, width: 637, height: 638, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
    for (const k in GOALS) {
      const [x, y] = GOALS[k], up = y < 480;
      el('rect', { x: x - 36, y: up ? y - 24 : y, width: 72, height: 24, fill: '#ffffff33', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
      el('line', { x1: x - 36, y1: y, x2: x + 36, y2: y, stroke: '#fff', 'stroke-width': 6 }, svg);
      for (const dx of [-36, 36]) el('circle', { cx: x + dx, cy: y, r: 7, fill: '#fff', stroke: '#14181b', 'stroke-width': 2 }, svg);
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: k === 'red' ? acc : k === 'coach' ? '#14181b' : '#f1f4f8', stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: k === 'white' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };

    if (opt.still) {
      // The game's picture: set-up only, no arrows (Ken 2026-12-11).
      place(0);
      const b = hand(posAt('C', 0));
      el('circle', { cx: b.x, cy: b.y, r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
      return {};
    }

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 64, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 114, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const sh = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = [];
    balls.forEach((bl) => bl.passes.forEach((p) => passEls.push({ p, e: el('path', { stroke: '#FFD400', 'stroke-width': p[4] === 'Strike' ? 6 : 5, 'stroke-dasharray': p[4] === 'Strike' ? null : '14 10', 'marker-end': 'url(#h)', opacity: 0 }, trails) })));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const arcPt = (A, Z, u) => { const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2 - Math.hypot(Z.x - A.x, Z.y - A.y) * 0.18; return { x: (1 - u) * (1 - u) * A.x + 2 * (1 - u) * u * mx + u * u * Z.x, y: (1 - u) * (1 - u) * A.y + 2 * (1 - u) * u * my + u * u * Z.y }; };

    const renderAt = (t) => {
      place(t);
      let kind = null, lift = 0;
      const bl = balls[0];
      let at = hand(posAt(bl.first, t));
      for (const [f, to, t0, t1, k] of bl.passes) {
        if (t < t0) break;
        const A = hp(f, t0), Z = hp(to, t1), u = c01((t - t0) / (t1 - t0));
        if (t < t1) { at = k === 'Throw in' ? arcPt(A, Z, u) : lerp(A, Z, u); if (k === 'Throw in') lift = Math.sin(Math.PI * u); }
        else at = hp(to, t);
        if (t <= t1 + 0.3 && k) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
      }
      ball.setAttribute('cx', at.x); ball.setAttribute('cy', at.y - lift * 30); ball.setAttribute('r', 13 + lift * 6);
      sh.setAttribute('cx', at.x + 3); sh.setAttribute('cy', at.y + 9 + lift * 10);
      for (const { p: [f, to, t0, t1, k], e } of passEls) {
        if (t < t0 || !k) { e.setAttribute('opacity', 0); continue; }
        const A = hp(f, t0), Z = hp(to, t1), u = c01((t - t0) / (t1 - t0));
        let d = `M${A.x},${A.y}`;
        for (let i = 1; i <= 20; i++) { const q = k === 'Throw in' ? arcPt(A, Z, (i / 20) * u) : lerp(A, Z, (i / 20) * u); d += ` L${q.x},${q.y}`; }
        e.setAttribute('d', d);
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.7) / 0.4));
      }
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 19 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: '4 Goal Game', sub: 'Backs v Forwards, score in any of the four goals', code: 'Camogie',
    phases: [{ n: 1, label: '', sub: 'Backs v Forwards, score in any of the four goals' }], build, posAt, players, dur: DUR };
})();
