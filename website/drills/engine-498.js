(window.DrillEngines = window.DrillEngines || {})['498'] = (() => {
// Built by tools/drills-kit/build.js from games/498.js (edit there, then rebuild).
// 498 Infiltrate (kids' football/hurling). Old card turned upright: two 10x15m grids 15m apart, one team in each,
// coach in the middle at the side. Teams hand pass in their own grid; the coach calls a number and that player from
// each team runs to the other grid to win the ball inside 20 seconds (1 point).
const s = 0.64, M = (x, y) => [380 + (y - 441) * s, 500 + (x - 577) * s];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const R = (a, b) => ({ rect: [M(a[0], a[1])[0], M(a[0], a[1])[1], M(b[0], b[1])[0], M(b[0], b[1])[1]] });
const SPEC = {
  title: 'Infiltrate', sub: 'Number called: run in and win the other team\'s ball', code: 'Football',
  view: [-30, 60, 820],
  field: [R([48, 110], [313, 772]), R([845, 110], [1105, 772])],
  discs: MP([[48, 110], [48, 325], [48, 512], [48, 772], [313, 110], [313, 218], [313, 412], [313, 635], [313, 772],
    [845, 110], [845, 230], [845, 412], [845, 648], [845, 772], [1105, 110], [1105, 322], [1105, 518], [1105, 772]]),
  spare: MP([[520, 40]]),
  players: {
    G1: ['red', ...M(148, 717), 1], G2: ['red', ...M(112, 480), 2], G3: ['red', ...M(200, 283), 3], G4: ['red', ...M(92, 240), 4], G5: ['red', ...M(242, 548), 5], G6: ['red', ...M(253, 412), 6],
    B1: ['white', ...M(1038, 665), 1], B2: ['white', ...M(932, 515), 2], B3: ['white', ...M(1063, 410), 3], B4: ['white', ...M(1055, 183), 4], B5: ['white', ...M(922, 248), 5], B6: ['white', ...M(907, 700), 6],
    C: ['coach', ...M(581, 50), 'C'],
  },
  segs: {
    G3: [seg(0.3, 2.3, [240, 250], [285, 280]), seg(2.3, 5.9, [577, 300], [800, 360], [915, 400]), seg(5.9, 8.8, [700, 430], [520, 450], [330, 470], [270, 470])],
    G6: [seg(0.3, 0.8, [240, 380]), seg(0.8, 1.4, [262, 330]), seg(1.4, 6.0, [250, 500], [280, 440], [270, 380]), seg(6.0, 6.4, [250, 330]), seg(6.4, 7.2, [200, 280]), seg(7.2, 8.8, [230, 350], [260, 420])],
    G2: [seg(0.3, 1.8, [120, 450], [140, 400]), seg(1.8, 2.4, [160, 350]), seg(2.4, 5.2, [120, 290], [90, 360], [100, 420]), seg(5.2, 6.0, [140, 470]), seg(6.0, 8.8, [190, 560], [140, 640], [110, 560])],
    G5: [seg(0.3, 2.8, [270, 600], [230, 620]), seg(2.8, 3.6, [200, 660]), seg(3.6, 8.8, [260, 600], [270, 520], [220, 560])],
    G1: [seg(0.3, 4.0, [100, 700], [90, 650], [110, 600]), seg(4.0, 4.8, [150, 560]), seg(4.8, 8.8, [200, 700], [250, 660], [180, 700])],
    G4: [seg(0.3, 7.2, [130, 200], [220, 190], [260, 230], [180, 260], [110, 230]), seg(7.2, 7.6, [130, 190]), seg(7.6, 8.8, [200, 170], [260, 210])],
    B2: [seg(0.3, 4.4, [900, 580], [960, 600], [1000, 520]), seg(4.4, 5.0, [960, 480]), seg(5.0, 5.6, [930, 450]), seg(5.6, 8.8, [960, 520], [1000, 600])],
    B5: [seg(0.3, 0.9, [900, 280]), seg(0.9, 1.5, [920, 240]), seg(1.5, 5.6, [980, 300], [960, 250], [900, 230]), seg(5.6, 7.3, [880, 290]), seg(7.3, 8.8, [900, 340], [940, 300])],
    B4: [seg(0.3, 1.9, [1020, 220], [1000, 230]), seg(1.9, 2.6, [990, 330]), seg(2.6, 8.8, [1040, 300], [1060, 220], [1020, 180])],
    B1: [seg(0.3, 3.1, [1070, 620], [1060, 560]), seg(3.1, 3.6, [1040, 620]), seg(3.6, 8.8, [1060, 700], [1020, 720], [1060, 640])],
    B6: [seg(0.3, 4.0, [880, 680], [870, 640], [890, 690]), seg(4.0, 4.6, [920, 720]), seg(4.6, 8.8, [880, 660], [870, 600])],
    B3: [seg(0.3, 2.3, [1040, 440], [1060, 400]), seg(2.3, 5.6, [860, 540], [577, 570], [330, 500]), seg(5.6, 8.8, [450, 560], [700, 580], [880, 520])],
  },
  balls: [
    { at: 'G3', moves: [['G3', 'G6', 0.4, 0.8, 'hand', 'Hand pass'], ['G6', 'G2', 1.4, 1.8, 'hand'], ['G2', 'G5', 2.4, 2.8, 'hand'], ['G5', 'G1', 3.6, 4.0, 'hand'],
      ['G1', 'G2', 4.8, 5.2, 'hand'], ['G2', 'G6', 6.0, 6.4, 'hand'], ['G6', 'G4', 7.2, 7.6, 'hand']] },
    { at: 'B2', hideAfter: 8.9, moves: [['B2', 'B5', 0.5, 0.9, 'hand'], ['B5', 'B4', 1.5, 1.9, 'hand'], ['B4', 'B1', 2.6, 3.1, 'hand'], ['B1', 'B6', 3.6, 4.0, 'hand'],
      ['B6', 'B2', 4.6, 5.0, 'hand'], ['B2', 'G3', 5.6, 5.9, 'hand', 'Won it!'], ['G3', 'G3', 5.9, 8.8, 'solo']] },
    { at: P(520, 40), from: 6.5, moves: [[P(520, 40), 'B5', 6.6, 7.3, 'roll', 'New ball']] },
  ],
  bubbles: [['C', 2.0, 3.4, 'Number 3!']],
  dur: 9.0,
  steps: ['Two grids 15m apart, one team in each, a ball each', 'Hand pass and move inside your own grid', 'The coach calls a number: "Number 3!"',
    'Both number 3s run in to the other grid', 'Win the other team\'s ball inside 20 seconds: 1 point', 'Back to your own grid; the coach rolls in a new ball'],
  stepStart: [0, 0.3, 2.0, 2.4, 5.6, 6.5], lineNo: [1, 2, 3, 4, 5, 6],
  notes: [[0, 'Keep the ball moving'], [0.3, 'Pass and move'], [2.0, 'Listen for your number'], [2.4, 'Sprint across'], [5.9, 'Green number 3 wins it'], [6.5, 'Next number']],
  flashes: [[5.9, 'Won it! 1 point']],
};

const KIT = (S0) => {
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    const L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); tot += d; }
    let s = u * tot;
    for (let i = 0; i < L.length; i++) { if (s <= L[i] || i === L.length - 1) return lerp(pts[i], pts[i + 1], L[i] ? c01(s / L[i]) : 1); s -= L[i]; }
    return pts[pts.length - 1];
  };
  const flow = (u, inS, outS) => {
    const a = 0.18, ai = inS ? a : 0, ao = outS ? a : 0, n = 1 - ai / 2 - ao / 2;
    if (u < ai) return (u * u) / (2 * ai) / n;
    if (u > 1 - ao) return 1 - ((1 - u) * (1 - u)) / (2 * ao) / n;
    return (u - ai / 2) / n;
  };
  const smooth = (pts) => {
    let p = pts;
    for (let r = 0; r < 3; r++) {
      const q = [p[0]];
      for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push(lerp(a, b, .25), lerp(a, b, .75)); }
      q.push(p[p.length - 1]); p = q;
    }
    return p;
  };
  const phases = S0.phases || [{ n: 1, label: '', sub: S0.sub }];
  const specOf = (ph) => { const P = phases.find((p) => p.n === +ph) || phases[0]; return Object.assign({}, S0, P); };
  const players = S0.players;
  const basePos = (id, t, ph) => {
    const S = specOf(ph || 1);
    let p = { x: players[id][1], y: players[id][2] };
    const ss = (S.segs || {})[id] || [];
    for (let i = 0; i < ss.length; i++) {
      const [t0, t1, ...path] = ss[i]; if (t < t0) break;
      const prev = ss[i - 1], next = ss[i + 1];
      const inS = !prev || prev[1] < t0 - 0.01, outS = !next || next[0] > t1 + 0.01;
      const pts = [p, ...path.map(([x, y]) => ({ x, y }))];
      p = along(pts.length > 3 ? smooth(pts) : pts, flow(c01((t - t0) / (t1 - t0)), inS, outS));
    }
    return p;
  };
  // Nobody runs through anybody: work out once per phase a smooth nudge that keeps every pair of players apart.
  const FPS = 30, GAP = S0.gap || 56, NUDGE = {};
  const nudges = (ph) => {
    if (NUDGE[ph]) return NUDGE[ph];
    const S = specOf(ph), ids = Object.keys(players), N = Math.ceil((S.dur || 10) * FPS) + 2;
    const B = ids.map((id) => Array.from({ length: N }, (_, f) => basePos(id, f / FPS, ph)));
    const O = ids.map(() => Array.from({ length: N }, () => ({ x: 0, y: 0 })));
    const fixed = ids.map((id) => players[id][0] === 'coach' && !(S.segs || {})[id]);
    for (let it = 0; it < 40; it++) {
      let moved = false;
      for (let f = 0; f < N; f++) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        const a = { x: B[i][f].x + O[i][f].x, y: B[i][f].y + O[i][f].y }, b = { x: B[j][f].x + O[j][f].x, y: B[j][f].y + O[j][f].y };
        let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d >= GAP) continue;
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const k = (GAP - d) * 0.6, wi = fixed[i] ? 0 : fixed[j] ? 1 : 0.5, wj = 1 - wi;
        O[i][f].x -= dx / d * k * wi; O[i][f].y -= dy / d * k * wi; O[j][f].x += dx / d * k * wj; O[j][f].y += dy / d * k * wj; moved = true;
      }
      // Smooth each nudge over time so players drift round each other instead of jumping.
      for (const o of O) {
        const c = o.map((v) => ({ ...v }));
        for (let f = 0; f < N; f++) { let sx = 0, sy = 0, n = 0; for (let k = -6; k <= 6; k++) { const g = Math.max(0, Math.min(N - 1, f + k)); sx += c[g].x; sy += c[g].y; n++; } o[f].x = sx / n; o[f].y = sy / n; }
      }
      if (!moved) break;
    }
    NUDGE[ph] = { ids, O, N };
    return NUDGE[ph];
  };
  const posAt = (id, t, ph) => {
    ph = ph || 1;
    const p = basePos(id, t, ph);
    if (S0.noNudge) return p;
    const { ids, O, N } = nudges(ph), i = ids.indexOf(id), f = Math.max(0, Math.min(N - 1.001, t * FPS)), k = Math.floor(f), u = f - k;
    return { x: p.x + O[i][k].x + (O[i][k + 1].x - O[i][k].x) * u, y: p.y + O[i][k].y + (O[i][k + 1].y - O[i][k].y) * u };
  };

  function build(svg, B, phase, opt) {
    opt = opt || {};
    const S = specOf(phase);
    svg.innerHTML = '';
    const v = S.view || [0, 100, 760];
    svg.setAttribute('viewBox', opt.square ? `${v[0]} ${v[1]} ${v[2]} ${v[2]}` : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    for (const [id, c] of [['h', '#FFD400'], ['hw', '#fff']]) {
      const m = el('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }, m);
    }
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: '#2E7D32' }, svg);
    for (let i = -2; i < 15; i++) if (i % 2) el('rect', { x: -200, y: i * H / 12, width: W + 400, height: H / 12, fill: '#2a7430' }, svg);
    const ln = { stroke: '#ffffffcc', 'stroke-width': 4, fill: 'none', 'stroke-dasharray': '16 12' };
    for (const f of S.field || []) {
      if (f.rect) { const [x0, y0, x1, y1] = f.rect; el('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, ...ln, ...(f.solid ? { 'stroke-dasharray': null, stroke: '#fff', 'stroke-width': 3 } : {}) }, svg); }
      if (f.circle) { const [cx, cy, r] = f.circle; el('circle', { cx, cy, r, ...ln }, svg); }
      if (f.line) { const [x0, y0, x1, y1] = f.line; el('line', { x1: x0, y1: y0, x2: x1, y2: y1, ...ln, ...(f.solid ? { 'stroke-dasharray': null, stroke: '#fff', 'stroke-width': 3 } : {}) }, svg); }
      if (f.zone) { const [x0, y0, x1, y1] = f.zone; el('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: f.fill || '#ffffff18', stroke: 'none' }, svg); }
      if (f.text) { const [x, y, txt] = f.text; const t = el('text', { x, y, 'text-anchor': f.anchor || 'middle', 'font-size': f.size || 18, 'font-weight': 700, fill: '#ffffffaa', 'font-family': 'DM Sans, sans-serif' }, svg); t.textContent = txt; }
    }
    for (const [x, y] of S.discs || []) { el('ellipse', { cx: x, cy: y, rx: 15, ry: 9, fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, svg); }
    for (const [x0, y0, x1, y1] of S.gates || []) for (const [x, y] of [[x0, y0], [x1, y1]]) { el('circle', { cx: x, cy: y, r: 9, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, svg); }
    for (const [x, y, d] of S.goals || []) {
      const hor = d === 'up' || d === 'down', s = d === 'up' || d === 'left' ? -1 : 1, w = 70, dp = 24;
      if (hor) { el('rect', { x: x - w / 2, y: s < 0 ? y - dp : y, width: w, height: dp, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 2 }, svg); el('line', { x1: x - w / 2, y1: y, x2: x + w / 2, y2: y, stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg); }
      else { el('rect', { x: s < 0 ? x - dp : x, y: y - w / 2, width: dp, height: w, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 2 }, svg); el('line', { x1: x, y1: y - w / 2, x2: x, y2: y + w / 2, stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg); }
    }
    const coneEls = (S.cones || []).map(([x, y]) => {
      const g = el('g', { transform: `translate(${x},${y})` }, svg), inner = el('g', {}, g);
      el('path', { d: 'M-15,13 L0,-22 L15,13 Z', fill: '#FF8A00', stroke: '#14181b', 'stroke-width': 2.5 }, inner);
      el('path', { d: 'M-7.5,-5 L7.5,-5 L9.6,0 L-9.6,0 Z', fill: '#fff' }, inner);
      return inner;
    });
    const spareEls = (S.spare || []).map(([x, y]) => el('circle', { cx: x, cy: y, r: 11, fill: '#fff', stroke: '#444', 'stroke-width': 2.5 }, svg));
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballLayer = el('g', {}, svg);
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: 'url(#pg)', 'pointer-events': 'none' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : k === 'coach' ? '#14181b' : k === 'grey' ? '#6b7280' : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const pos = (id, t) => posAt(id, t, phase);
    const hand = (id, t) => { const p = pos(id, t); return players[id][0] === 'coach' ? { x: p.x, y: p.y - 38 } : S.feet ? { x: p.x + 16, y: p.y + 24 } : { x: p.x + 20, y: p.y - 18 }; };
    const pt = (x, t) => (typeof x === 'string' ? hand(x, t) : { x: x[0], y: x[1] });
    const place = (t) => { for (const id in tok) { const p = pos(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const knock = (t) => coneEls.forEach((c, i) => {
      let r = 0;
      for (const [ci, t0, t1] of S.knocks || []) if (ci === i && t >= t0 && (t1 == null || t < t1)) r = 90 * c01((t - t0) / 0.25) * (t1 != null ? c01((t1 - t) / 0.25) : 1);
      c.setAttribute('transform', `rotate(${r})`); c.setAttribute('opacity', 1 - r / 90 * 0.35);
    });
    const BL = (S.balls || []).map((b) => {
      const g = el('g', {}, ballLayer);
      const sh = el('ellipse', { rx: 11, ry: 6, fill: '#000', opacity: .3 }, g);
      const c = el('circle', { r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, g);
      const lines = b.moves.map(([, , , , k]) => k === 'solo' ? null : el('path', { stroke: k === 'shot' ? '#FFD400' : '#FFD400', 'stroke-width': k === 'shot' ? 7 : 5, 'stroke-dasharray': k === 'hand' || k === 'throw' || k === 'roll' ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
      return { b, g, sh, c, lines };
    });
    const setBall = (o, p, lift) => {
      o.c.setAttribute('cx', p.x); o.c.setAttribute('cy', p.y - lift * 26); o.c.setAttribute('r', 12 + lift * 7);
      o.sh.setAttribute('cx', p.x + 3); o.sh.setAttribute('cy', p.y + 9); o.sh.setAttribute('opacity', 0.3 - lift * 0.15);
    };
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const NAMES = { pass: 'Pass', hand: 'Hand pass', kick: 'Kick pass', shot: 'Shot', throw: 'Throw', roll: 'Roll it' };
    const renderBalls = (t, still) => {
      let kind = null;
      for (const o of BL) {
        let p = pt(o.b.at, 0), lift = 0, vis = true;
        o.b.moves.forEach(([a, z, t0, t1, k, lab], i) => {
          const e = o.lines[i];
          if (t < t0) { if (e) e.setAttribute('opacity', 0); return; }
          const A = pt(a, t0), Z = pt(z, t1), u = c01((t - t0) / (t1 - t0));
          if (k === 'solo') { p = u < 1 ? (typeof z === 'string' ? hand(z, t) : lerp(A, Z, u)) : pt(z, t); lift = 0; return; }
          const lo = k === 'kick' || k === 'throw' ? 1 : k === 'shot' ? 0.5 : k === 'roll' || k === 'pass' ? 0 : 0.3;
          const q = lerp(A, Z, u);
          e.setAttribute('d', `M${A.x},${A.y} L${q.x},${q.y}`);
          e.setAttribute('opacity', still ? 0 : c01(1 - (t - t1 - 0.25) / 0.35));
          if (u < 1) { p = q; lift = Math.sin(Math.PI * u) * lo; } else { p = pt(z, t); lift = 0; }
          if (t <= t1 + 0.3 && k !== 'roll' && (lab !== '' )) kind = { k: lab || NAMES[k], x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
          if (u >= 1 && o.b.hideAfter != null && t >= o.b.hideAfter) vis = false;
        });
        if (o.b.from != null && t < o.b.from) vis = false;
        o.g.setAttribute('opacity', vis ? 1 : 0);
        setBall(o, p, lift);
      }
      return kind;
    };
    if (opt.still) { place(0); knock(0); renderBalls(0, true); return {}; }

    const bubbles = (S.bubbles || []).map(([id, t0, t1, txt]) => {
      const g = el('g', { opacity: 0 }, svg), w = txt.length * 13 + 30;
      el('rect', { x: -w / 2, y: -86, width: w, height: 42, rx: 21, fill: '#fff', stroke: '#14181b', 'stroke-width': 3 }, g);
      el('path', { d: 'M-8,-46 L0,-32 L8,-46 Z', fill: '#fff', stroke: '#14181b', 'stroke-width': 3 }, g);
      el('rect', { x: -9, y: -48, width: 18, height: 5, fill: '#fff' }, g);
      const t = el('text', { y: -58, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = txt;
      return { g, id, t0, t1 };
    });
    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const renderAt = (t) => {
      place(t); knock(t);
      for (const b of bubbles) { const p = pos(b.id, t); b.g.setAttribute('transform', `translate(${p.x},${p.y})`); b.g.setAttribute('opacity', t >= b.t0 && t < b.t1 ? Math.min(c01((t - b.t0) / 0.15), c01((b.t1 - t) / 0.2)) : 0); }
      const kind = renderBalls(t, false);
      if (kind && kind.k) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30, kx = Math.max(w / 2 + 10, Math.min(W - w / 2 - 10, kind.x));
        kindR.setAttribute('x', kx - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kx); kindT.setAttribute('y', kind.y - 45); kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let f = 0, txt = '';
      for (const [s0, x] of S.flashes || []) if (t >= s0 && t < s0 + 1.2) { f = Math.min(c01((t - s0) / 0.2), c01((s0 + 1.2 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 22 + 60; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; S.stepStart.forEach((x, i) => { if (t >= x) s = i; });
      let n = ''; (S.notes || []).forEach(([x, y]) => { if (t >= x) n = y; });
      const line = S.lineNo ? S.lineNo[s] : s + 1;
      return { s: line - 1, note: n, num: line };
    };
    const firstOf = S.steps.map((_, i) => { const k = (S.lineNo || S.steps.map((_, j) => j + 1)).indexOf(i + 1); return k >= 0 ? S.stepStart[k] : 0; });
    return { renderAt, duration: S.dur, steps: S.steps, stepStart: firstOf };
  }
  return { title: S0.title, sub: S0.sub, code: S0.code || 'Football', phases: phases.map((p) => ({ n: p.n, label: p.label || '', sub: p.sub || S0.sub })), build, posAt, players };
};

return KIT(SPEC);
})();
