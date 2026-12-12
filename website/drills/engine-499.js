(window.DrillEngines = window.DrillEngines || {})['499'] = (() => {
// Built by tools/drills-kit/build.js from games/499.js (edit there, then rebuild).
// 499 Assassin's Creed (kids' football/hurling). Same layout as the old card: a triangular grid split into 3 zones,
// a goal at each corner with 3 or 4 balls beside it. Each team has a keeper, 2 defenders and an assassin who carries
// a ball into another team's zone to shoot, then runs back to their own goal to reload.
const s = 0.72, M = (x, y) => [380 + (x - 590) * s, 545 + (y - 460) * s];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const L = (a, b) => ({ line: [...M(...a), ...M(...b)] });
const SPEC = {
  title: 'Assassin\'s Creed', sub: 'Carry it into their zone, shoot, run home to reload', code: 'Football',
  view: [-28, 175, 806],
  field: [L([120, 180], [1060, 180]), L([110, 250], [330, 505]), L([330, 505], [500, 745]), L([1060, 250], [830, 505]), L([830, 505], [660, 745]),
    L([578, 178], [578, 420]), L([578, 420], [330, 505]), L([578, 420], [830, 505])],
  discs: MP([[340, 178], [578, 178], [828, 178], [212, 355], [330, 505], [440, 640], [970, 350], [830, 505], [728, 640], [578, 420]]),
  goals: [[...M(112, 215), 'left'], [...M(1068, 215), 'right'], [...M(582, 750), 'down']],
  spare: MP([[55, 225], [70, 280], [112, 310], [1100, 235], [1075, 270], [1050, 318], [710, 735], [745, 765], [790, 770]]),
  players: {
    G1: ['red', ...M(178, 212), 1], G2: ['red', ...M(393, 262), 2], G3: ['red', ...M(297, 347), 3], G4: ['red', ...M(431, 347), 4],
    B4: ['white', ...M(998, 213), 4], B2: ['white', ...M(875, 270), 2], B3: ['white', ...M(815, 388), 3], B1: ['white', ...M(722, 300), 1],
    R7: ['grey', ...M(590, 712), 7], R8: ['grey', ...M(485, 540), 8], R6: ['grey', ...M(585, 592), 6], R5: ['grey', ...M(680, 515), 5],
    C: ['coach', ...M(213, 545), 'C'],
  },
  segs: {
    G4: [seg(0.3, 2.6, [520, 320], [640, 300], [740, 300], [800, 285]), seg(2.6, 3.0, [830, 275]), seg(3.0, 5.9, [700, 240], [560, 225], [320, 225], [160, 295]), seg(5.9, 9.6, [240, 260], [330, 230], [440, 225])],
    B2: [seg(0.3, 2.6, [860, 280], [845, 270]), seg(2.6, 9.6, [880, 300], [900, 280])],
    B3: [seg(0.3, 2.6, [800, 350], [790, 330]), seg(2.6, 9.6, [800, 380], [780, 400])],
    B4: [seg(0.3, 2.4, [1000, 225]), seg(2.4, 3.0, [1020, 200]), seg(3.0, 9.6, [1000, 225])],
    B1: [seg(0.8, 3.8, [720, 420], [650, 540], [600, 610]), seg(3.8, 4.2, [610, 590]), seg(4.2, 6.6, [760, 460], [960, 340], [1030, 300]), seg(6.6, 9.6, [900, 330], [800, 340])],
    R8: [seg(0.3, 3.8, [520, 570], [545, 590]), seg(3.8, 9.6, [500, 560], [480, 540])],
    R6: [seg(0.3, 3.8, [570, 620], [585, 640]), seg(3.8, 9.6, [600, 600])],
    R7: [seg(0.3, 3.8, [585, 705]), seg(3.8, 4.2, [592, 700]), seg(4.2, 9.6, [590, 712])],
    R5: [seg(0.3, 4.8, [700, 540], [670, 560], [690, 530]), seg(4.8, 7.4, [560, 470], [460, 400], [400, 335]), seg(7.4, 7.8, [380, 315]), seg(7.8, 9.6, [470, 420], [560, 500])],
    G2: [seg(0.3, 5.8, [400, 280], [380, 300], [420, 300]), seg(5.8, 7.4, [400, 320]), seg(7.4, 9.6, [380, 280])],
    G3: [seg(0.3, 5.8, [300, 330], [320, 360]), seg(5.8, 7.4, [350, 355]), seg(7.4, 9.6, [300, 350])],
    G1: [seg(0.3, 7.2, [190, 230], [180, 215], [195, 235]), seg(7.2, 7.8, [165, 222]), seg(7.8, 9.6, [180, 215])],
  },
  balls: [
    { at: 'G4', hideAfter: 3.6, moves: [['G4', 'G4', 0.3, 2.6, 'solo', 'Green assassin'], ['G4', P(1075, 215), 2.6, 3.0, 'shot', 'Goal!']] },
    { at: 'B1', moves: [['B1', 'B1', 0.8, 3.8, 'solo'], ['B1', 'R7', 3.8, 4.2, 'shot', 'Save!']] },
    { at: 'R5', hideAfter: 8.4, moves: [['R5', 'R5', 4.8, 7.4, 'solo'], ['R5', P(105, 215), 7.4, 7.8, 'shot', 'Goal!']] },
    { at: P(112, 310), from: 5.7, moves: [[P(112, 310), 'G4', 5.7, 5.9, 'solo', 'Reload'], ['G4', 'G4', 5.9, 9.6, 'solo']] },
    { at: P(1050, 318), from: 6.4, moves: [[P(1050, 318), 'B1', 6.4, 6.6, 'solo', 'Reload'], ['B1', 'B1', 6.6, 9.6, 'solo']] },
  ],
  dur: 9.8,
  steps: ['A triangle split into 3 zones, a goal and 3 or 4 balls at each corner', 'Each team: a keeper and 2 defenders who stay in their zone', 'One assassin per team carries a ball into another zone',
    'Shoot from inside their zone: a goal is 1 point', 'Then run back to your own goal to reload', 'Most points after everyone has been the assassin wins'],
  stepStart: [0, 0.3, 0.8, 2.6, 3.0, 8.6], lineNo: [1, 2, 3, 4, 5, 6],
  notes: [[0, 'Defenders stay in their zone'], [0.3, 'Protect your keeper'], [0.8, '2 v 1 against the assassin'], [2.6, 'Must be inside their zone to shoot'], [3.8, 'Keeper saves'],
    [4.8, 'Grey assassin goes'], [5.7, 'Reload: grab a new ball'], [7.8, 'Grey assassin scores'], [8.6, 'Everyone gets a turn']],
  flashes: [[3.0, 'Goal! 1 point'], [7.8, 'Goal! 1 point']],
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
