(window.DrillEngines = window.DrillEngines || {})['709'] = (() => {

  // Backs v Forwards (Dublin camogie). Half pitch, goal and keeper at the top, two gates of cones on the 65.
  // Backs (club colour) mark goal-side of the Forwards (white), coach behind the 65 with the sliotars.
  // Three balls: Forwards work a point, Backs win one and go out through a gate, Forwards work a goal.
  // Receivers take every ball on the run; play never stops (Ken's drill rules).
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  // Layout follows the original card exactly (card px * 780/700 - 10, + 90).
  // Real half-pitch proportions (Ken 2026-12-13: the old one was far too wide and squat).
  // Layout was drawn to the card at 6.2 px/m across 113 m; heights now stretch to 8.3 px/m so the
  // 705 px width reads as an 85 m pitch: goal line 150, 20 m 316, 45 m 523, 65 m 689.
  const Y = (y) => 150 + (y - 282) * 1.334;
  const PX0 = 27, PX1 = 732, PY0 = Y(282), PY1 = Y(734), LINES = [Y(406), Y(561)], L65 = Y(686);
  const CONES = [138, 226, 520, 621];
  const SPOTS = { PT: [380, 236], GL: [398, 276] };
  const players = {
    GK: ['red', 380, 328, 'GK'],
    B1: ['red', 226, 373, 'B'], B2: ['red', 448, 373, 'B'], B3: ['red', 621, 373, 'B'],
    F1: ['white', 178, 446, 'F'], F2: ['white', 380, 446, 'F'], F3: ['white', 566, 446, 'F'],
    B4: ['red', 226, 502, 'B'], B5: ['red', 423, 502, 'B'], B6: ['red', 621, 502, 'B'],
    F4: ['white', 330, 616, 'F'], F5: ['white', 475, 616, 'F'], F6: ['white', 621, 616, 'F'],
    C: ['coach', 380, 790, 'C'],
  };
  // [t0, t1, ...path]
  const moves = {
    // Ball 1: 5 leads in off the 45 and pops it to 2 coming out; 2 strikes a point. 1 and 3 pull wide to make room.
    F5: [[0.2, 2.5, [465, 595], [445, 570], [425, 545]], [2.5, 3.6, [440, 560]], [3.6, 5.2, [475, 616]],
      [7.4, 8.6, [465, 640]], [8.6, 9.6, [470, 660]], [9.6, 11.0, [475, 616]],
      [11.0, 12.4, [440, 600]], [12.4, 13.6, [420, 575]], [15.0, 16.8, [475, 616]]],
    F2: [[0.9, 3.2, [360, 470], [320, 470], [285, 445], [262, 418]], [3.2, 4.0, [262, 440]], [4.0, 5.6, [380, 446]],
      [12.0, 13.8, [345, 470]], [15.0, 16.8, [380, 446]]],
    F1: [[0.6, 2.6, [150, 470], [120, 500]], [2.6, 5.4, [178, 446]], [11.6, 13.6, [150, 425]], [15.0, 16.8, [178, 446]]],
    F3: [[1.0, 3.2, [600, 430], [640, 420]], [3.2, 5.4, [566, 446]],
      // Ball 3: 3 goes wide, then cuts inside off 6 and finishes.
      [11.6, 12.6, [615, 430]], [12.6, 14.0, [575, 410], [540, 398], [518, 392]], [14.0, 14.8, [505, 420]], [14.8, 16.8, [566, 446]]],
    GK: [[2.8, 3.4, [360, 322]], [3.8, 4.6, [380, 328]], [13.6, 14.1, [404, 316]], [14.6, 15.6, [380, 328]]],
    // Ball 2: 4 comes short, the back reads it and steps in front of 4.
    F4: [[5.6, 6.9, [332, 585], [336, 560]], [6.9, 8.0, [318, 580], [310, 595]], [8.0, 9.4, [335, 625]], [9.4, 11.2, [330, 616]],
      [11.6, 13.6, [300, 580]], [15.0, 16.8, [330, 616]]],
    B4: [[5.6, 6.9, [245, 555], [278, 605]], [6.9, 7.5, [300, 628], [330, 645]], [7.5, 9.0, [355, 680], [345, 700]], [9.0, 11.0, [250, 600], [226, 502]]],
    B5: [[6.4, 7.85, [420, 570], [405, 630]], [7.85, 8.4, [415, 668]], [8.4, 9.6, [400, 700], [400, 690]], [9.6, 11.2, [423, 502]]],
    F6: [[7.4, 8.6, [585, 605], [560, 605]], [8.6, 9.6, [548, 660], [548, 680]], [9.6, 11.0, [600, 650], [621, 616]],
      // Ball 3: 6 leads in and gives it to 3.
      [11.2, 13.4, [610, 580], [590, 545], [570, 515], [560, 505]], [13.4, 14.6, [590, 530]], [14.6, 16.8, [621, 616]]],
    B6: [[7.4, 8.75, [645, 580], [620, 655]], [8.75, 9.4, [590, 700], [578, 745]], [9.4, 10.2, [560, 772], [530, 768]], [10.2, 11.8, [600, 760], [690, 640], [621, 502]]],
    C: [[10.4, 11.0, [372, 786]], [11.0, 11.6, [380, 790]]],
  };
  for (const k in SPOTS) SPOTS[k][1] = Y(SPOTS[k][1]);
  for (const k in players) players[k][2] = Y(players[k][2]);
  for (const k in moves) for (const mv of moves[k]) for (let i = 2; i < mv.length; i++) mv[i][1] = Y(mv[i][1]);
  // Backs mark goal-side of their forward, a beat behind: as the forward moves, the back tucks in between them and the goal.
  const MARK = [['B1', 'F1', 0, 99], ['B2', 'F2', 0, 99], ['B3', 'F3', 0, 99],
    ['B4', 'F4', 0, 5.6], ['B4', 'F4', 11.0, 99], ['B5', 'F5', 0, 6.4], ['B5', 'F5', 11.2, 99], ['B6', 'F6', 0, 7.4], ['B6', 'F6', 11.8, 99]];
  const balls = [
    { life: [0, 4.0], first: 'C', passes: [['C', 'F5', 0.6, 1.7, 'Ball in'], ['F5', 'F2', 2.4, 2.75, 'Hand pass'], ['F2', 'PT', 3.0, 3.7, 'Strike']] },
    { life: [5.2, 11.2], first: 'C', passes: [['C', 'B4', 5.85, 6.9, 'Ball in'], ['B4', 'B5', 7.5, 7.85, 'Hand pass'], ['B5', 'B6', 8.4, 8.75, 'Hand pass'],
      ['B6', 'C', 9.9, 10.6, 'Back to the coach']] },
    { life: [10.6, 14.6], first: 'C', passes: [['C', 'F6', 11.6, 12.6, 'Ball in'], ['F6', 'F3', 13.05, 13.4, 'Hand pass'], ['F3', 'GL', 13.85, 14.2, 'Strike']] },
  ];
  const LOFT = { 'Ball in': 1, 'Back to the coach': 1 };
  const FLASH = [[3.7, 'Point!'], [6.9, 'Backs win it!'], [9.2, 'Through the gate!'], [14.2, 'Goal!']], DUR = 17.2;
  const steps = ['The coach plays the ball in to the Forwards around the 45', 'Forwards take it on the run and work a score',
    'Next ball: the Backs read it and win it', 'Backs work it out through a gate on the 65',
    'Straight back to the coach: next ball in', 'Forwards work a goal'];
  const lineNo = [1, 2, 3, 3, 4, 2];
  const stepStart = [0, 1.7, 5.2, 7.5, 9.6, 12.6];
  const notes = [[0.2, '5 leads in off the 45'], [1.7, 'Take it on the run'], [2.4, 'Pop it to 2 cutting across'], [3.0, 'Strike on the run'], [3.7, 'Point for the Forwards'],
    [5.6, 'Backs mark goal-side'], [6.9, 'The back reads it and steps in front'], [7.5, 'Out of defence: hand pass and move'], [8.9, 'Through the gate: a score for the Backs'],
    [9.9, 'Straight back to the coach'], [11.2, 'Next ball: 6 leads in'], [13.1, '3 spins in off the shoulder'], [14.2, 'Goal!'], [15.0, 'Back into shape, next ball']];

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
    if (SPOTS[id]) return { x: SPOTS[id][0], y: SPOTS[id][1] };
    let p = { x: players[id][1], y: players[id][2] };
    for (const [t0, t1, ...path] of moves[id] || []) {
      if (t < t0) break;
      p = along([p, ...path.map(([x, y]) => ({ x, y }))], flow(c01((t - t0) / (t1 - t0))));
    }
    return p;
  };
  const LAG = 0.12, BLEND = 0.7;
  const posAt = (id, t) => {
    let p = base(id, t);
    for (const [b, f, t0, t1] of MARK) {
      if (b !== id || t < t0 - 0.01 || t > t1 + BLEND) continue;
      const w = Math.min(t0 === 0 ? 1 : ease(c01((t - t0) / BLEND)), ease(c01((t1 + BLEND - t) / BLEND)));
      const q = base(f, Math.max(0, Math.min(t, t1) - LAG));
      const home = { x: players[b][1] - players[f][1], y: players[b][2] - players[f][2] };
      const gx = 380 - q.x, gy = Y(290) - q.y, gl = Math.hypot(gx, gy) || 1;
      const k = c01(Math.hypot(q.x - players[f][1], q.y - players[f][2]) / 60);
      const off = lerp(home, { x: gx / gl * 72, y: gy / gl * 72 }, ease(k));
      p = lerp(p, { x: q.x + off.x, y: q.y + off.y }, w);
    }
    return p;
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });
  const hp = (id, t) => (SPOTS[id] ? { x: SPOTS[id][0], y: SPOTS[id][1] } : hand(posAt(id, t)));

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-10 45 780 780' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: PX0, y: PY0, width: PX1 - PX0, height: PY1 - PY0, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
    for (const y of [...LINES, L65]) el('line', { x1: PX0, y1: y, x2: PX1, y2: y, stroke: '#fff', 'stroke-width': 3 }, svg);
    // Goal at the top
    el('rect', { x: 342, y: PY0 - 24, width: 75, height: 24, fill: '#ffffff33', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
    el('line', { x1: 342, y1: PY0, x2: 417, y2: PY0, stroke: '#fff', 'stroke-width': 6 }, svg);
    for (const x of [342, 417]) el('circle', { cx: x, cy: PY0, r: 7, fill: '#fff', stroke: '#14181b', 'stroke-width': 2 }, svg);
    // Gates on the 65
    for (const x of CONES) el('path', { d: `M${x - 17},${L65 + 6} L${x},${L65 - 26} L${x + 17},${L65 + 6} z`, fill: '#FF7A00', stroke: '#c85a00', 'stroke-width': 2 }, svg);
    for (const x of [182, 570]) { const tx = el('text', { x, y: L65 + 35, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg); tx.textContent = 'Gate'; }
    // Light on the grass only, so the shirts keep their true club colour.
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    const tok = {};
    for (const id in players) {
      if (opt.still && id === 'C') continue; // the card has no coach
      const k = players[id][0], g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: k === 'red' ? acc : k === 'coach' ? '#14181b' : '#f1f4f8', stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const lab = players[id][3];
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': lab.length > 1 ? 20 : 24, 'font-weight': 700, fill: k === 'white' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = lab;
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };

    if (opt.still) { place(0); return {}; } // set-up only, no arrows (Ken 2026-12-11)

    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 64, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 114, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const bEls = balls.map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const passEls = [];
    balls.forEach((bl) => bl.passes.forEach((p) => passEls.push({ p, e: el('path', { stroke: '#FFD400', 'stroke-width': p[4] === 'Strike' ? 6 : 5, 'stroke-dasharray': p[4] === 'Strike' ? null : '14 10', 'marker-end': 'url(#h)', opacity: 0 }, trails) })));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const arcPt = (A, Z, u) => { const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2 - Math.hypot(Z.x - A.x, Z.y - A.y) * 0.18; return { x: (1 - u) * (1 - u) * A.x + 2 * (1 - u) * u * mx + u * u * Z.x, y: (1 - u) * (1 - u) * A.y + 2 * (1 - u) * u * my + u * u * Z.y }; };
    const path = (k, A, Z, u) => (LOFT[k] ? arcPt(A, Z, u) : lerp(A, Z, u));

    const renderAt = (t) => {
      place(t);
      let kind = null;
      balls.forEach((bl, i) => {
        const { b, sh } = bEls[i];
        const on = t >= bl.life[0] && t < bl.life[1];
        b.setAttribute('opacity', on ? 1 : 0); sh.setAttribute('opacity', on ? .3 : 0);
        if (!on) return;
        let at = hand(posAt(bl.first, t)), lift = 0;
        for (const [f, to, t0, t1, k] of bl.passes) {
          if (t < t0) break;
          const A = hp(f, t0), Z = hp(to, t1), u = c01((t - t0) / (t1 - t0));
          if (t < t1) { at = path(k, A, Z, u); if (LOFT[k] || k === 'Strike') lift = Math.sin(Math.PI * u) * (k === 'Strike' ? .6 : 1); }
          else at = hp(to, t);
          if (t <= t1 + 0.3 && k) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        }
        b.setAttribute('cx', at.x); b.setAttribute('cy', at.y - lift * 30); b.setAttribute('r', 13 + lift * 6);
        sh.setAttribute('cx', at.x + 3); sh.setAttribute('cy', at.y + 9 + lift * 10);
      });
      for (const { p: [f, to, t0, t1, k], e } of passEls) {
        if (t < t0 || !k) { e.setAttribute('opacity', 0); continue; }
        const A = hp(f, t0), Z = hp(to, t1), u = c01((t - t0) / (t1 - t0));
        let d = `M${A.x},${A.y}`;
        for (let i = 1; i <= 20; i++) { const q = path(k, A, Z, (i / 20) * u); d += ` L${q.x},${q.y}`; }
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
  return { title: 'Backs v Forwards', sub: 'Forwards score in the goal, Backs score through a gate', code: 'Camogie',
    phases: [{ n: 1, label: '', sub: 'Forwards score in the goal, Backs score through a gate' }], build, posAt, players, dur: DUR };
})();
