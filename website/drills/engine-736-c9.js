(window.DrillEngines = window.DrillEngines || {})['736'] = (() => {
// Built by tools/drills-kit/build.js from games/736.js (edit there, then rebuild).
// 736 Basic Skills Square (Clontarf Girls 2012 football, Ken's Add Game upload 8, 2027-01-02: hand-drawn square with
// 4 corner cones, 4 middle cones and a group of 3 behind each corner, plus a spoken note).
// Phase 1: solo out to the middle cone in front, round it, back, hand pass to the next player (left, then right).
// Phase 2: solo diagonally across to the far group and hand pass (hand pass, throw to catch over the head, roll).
// Phase 3: kick pass diagonally across and follow the pass; the receiver runs onto it and kicks back to the next player.
// Queues are simulated: the passer always joins the back of a group; receivers run onto every ball (DRILL-RULES).
const K = [[210, 300], [550, 300], [550, 640], [210, 640]];           // TL, TR, BR, BL corner cones
const U = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * Math.SQRT1_2, y * Math.SQRT1_2]); // into the square
const P = U.map(([x, y]) => [-y, x]);                                  // sideways
const at = (k, d, s = 0) => [Math.round(K[k][0] + U[k][0] * d + P[k][0] * s), Math.round(K[k][1] + U[k][1] * d + P[k][1] * s)];
const slot = (k, i) => at(k, -(50 + 50 * i));
const INNER = [0, 1, 2, 3].map((k) => at(k, 160));
const ID = (k, i) => 'ABCD'[k] + i;
const OPP = [2, 3, 0, 1];

function players() {
  const o = {};
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) { const [x, y] = slot(k, i); o[ID(k, i)] = ['red', x, y, '']; }
  return o;
}
const sortSegs = (segs) => { for (const id in segs) segs[id].sort((a, b) => a[0] - b[0]); return segs; };
const add = (segs, id, s) => (segs[id] = segs[id] || []).push(s);

// Phase 1: everyone goes at once, each group on its own cone.
function phase1() {
  const segs = {}, balls = [], PER = 2.3, REPS = 4;
  for (let k = 0; k < 4; k++) {
    const q = [ID(k, 0), ID(k, 1), ID(k, 2)], moves = [];
    for (let r = 0; r < REPS; r++) {
      const t = 0.3 + r * PER, [run, nxt, thd] = q, side = r < 2 ? -1 : 1;
      const I = INNER[k], c = (d, s) => [Math.round(I[0] + U[k][0] * d + P[k][0] * s), Math.round(I[1] + U[k][1] * d + P[k][1] * s)];
      add(segs, run, [t, t + 0.85, c(-30, 0)]);
      add(segs, run, [t + 0.85, t + 1.3, c(0, 26 * side), c(28, 0), c(0, -26 * side)]);
      add(segs, run, [t + 1.3, t + 1.95, at(k, 45, -28 * side)]);
      add(segs, run, [t + 1.95, t + 3.0, at(k, -20, -70 * side), slot(k, 2)]);
      add(segs, nxt, [t + 1.5, t + PER, at(k, 10)]);
      add(segs, thd, [t + 1.6, t + 2.2, slot(k, 1)]);
      moves.push([run, run, t, t + 1.95, 'solo'], [run, nxt, t + 1.95, t + PER, 'hand', k === 0 ? (r < 2 ? 'Left hand' : 'Right hand') : '']);
      q.push(q.shift());
    }
    balls.push({ at: ID(k, 0), moves });
  }
  const dur = 0.3 + REPS * 2.3 + 0.6;
  return {
    n: 1, label: 'Phase 1', sub: 'Solo out and back, hand pass', stillAt: 0, segs: sortSegs(segs), balls, dur,
    steps: ['Front player in every group solos with the left foot out to the middle cone', 'Round the cone, back, hand pass to the next player on the run',
      'Join the back of your group; keep it going', 'Swap: right foot solo, right hand pass'],
    stepStart: [0.3, 1.3, 2.3, 0.3 + 2 * 2.3],
    notes: [[0, '4 groups, one at each corner'], [0.3, 'Solo with the left foot'], [1.2, 'Round the cone'], [2.2, 'Hand pass: next player runs onto it'], [4.9, 'Swap: right foot, right hand']],
    flashes: [[4.9, 'Right side!']],
  };
}

// Phase 2: diagonal pairs (TL-BR, TR-BL) take turns so the middle stays clear.
function phase2() {
  const segs = {}, balls = [], PER = 3.0, REPS = 3, kinds = ['hand', 'throw', 'roll'], labels = ['Hand pass', 'Throw up, catch over the head', 'Roll it along the ground'];
  const q = [0, 1, 2, 3].map((k) => [ID(k, 0), ID(k, 1), ID(k, 2)]);
  const bm = [[], [], [], []];
  for (const [a, b, off] of [[0, 2, 0.3], [1, 3, 1.8]]) {
    for (let r = 0; r < REPS; r++) {
      const t = off + r * PER;
      for (const [from, to] of [[a, b], [b, a]]) {
        const run = q[from][0];
        add(segs, run, [t, t + 2.2, at(to, 70, 30)]);
        add(segs, run, [t + 2.2, t + 3.4, at(to, -10, 75), slot(to, 2)]);
        bm[from].push([run, run, t, t + 2.2, 'solo'], [run, q[to][1], t + 2.2, t + PER, kinds[r], from === a && a === 0 ? labels[r] : '']);
      }
      for (const k of [a, b]) {
        const [, n1, n2] = q[k];
        add(segs, n1, [t + 0.3, t + 0.9, slot(k, 0)]);
        add(segs, n1, [t + 2.3, t + PER, at(k, 12)]);
        add(segs, n2, [t + 0.6, t + 1.2, slot(k, 1)]);
      }
      const ra = q[a].shift(), rb = q[b].shift();
      q[a].push(rb); q[b].push(ra);
    }
  }
  for (let k = 0; k < 4; k++) balls.push({ at: ID(k, 0), moves: bm[k] });
  return {
    n: 2, label: 'Phase 2', sub: 'Solo across the square', stillAt: 0, segs: sortSegs(segs), balls, dur: 1.8 + REPS * 3.0 + 0.6,
    steps: ['Solo diagonally across to the group in the far corner', 'Pass to their front player, who runs onto it and solos back across',
      'Join the back of that group', 'Vary the pass: hand pass, throw up to catch over the head, roll along the ground'],
    stepStart: [0.3, 2.5, 3.0, 3.3],
    notes: [[0, 'Corners take turns so the middle stays clear'], [0.3, 'Solo left foot, then right'], [2.5, 'Hand pass'], [5.5, 'Throw up: catch over the head'], [8.5, 'Roll it: pick it up on the run']],
    flashes: [],
  };
}

// Phase 3: kick passing across each diagonal, the two diagonals alternate.
function phase3() {
  const segs = {}, balls = [], KICKS = 5, GAPK = 2.0;
  const q = [0, 1, 2, 3].map((k) => [ID(k, 0), ID(k, 1), ID(k, 2)]);
  for (const [a, b, off] of [[0, 2, 0.8], [1, 3, 1.8]]) {
    const moves = [];
    add(segs, q[a][0], [0.1, off, at(a, 20)]);
    let from = a, to = b;
    for (let i = 0; i < KICKS; i++) {
      const t = off + i * GAPK, kicker = q[from][0], rec = q[to][0];
      const last = i === KICKS - 1;
      // Follow your pass (Ken 2027-01-02, change 9): run across behind the ball and join the back of that group.
      add(segs, kicker, [t, t + 2.9, at(from, 240, 45), at(to, -10, 75), slot(to, 2)]);
      add(segs, rec, [t - 0.2, t + 0.8, at(to, 40)]);
      if (!last) add(segs, rec, [t + 0.8, t + GAPK, at(to, 55, 30), at(to, 22, 8)]);
      else add(segs, rec, [t + 0.8, t + 1.6, at(to, 60, 20)]);
      const [, n1, n2] = q[to];
      add(segs, n1, [t + 0.1, t + 0.7, slot(to, 0)]);
      add(segs, n2, [t + 0.3, t + 0.9, slot(to, 1)]);
      moves.push([kicker, rec, t, t + 0.8, 'kick', a === 0 && i < 2 ? (i === 0 ? 'Left foot' : 'Right foot') : '']);
      if (!last) moves.push([rec, rec, t + 0.8, t + GAPK, 'solo']);
      q[to].push(q[from].shift());
      // the receiver stays at the front of their group as the next kicker
      [from, to] = [to, from];
    }
    balls.push({ at: q[a][0] && ID(a, 0), moves });
  }
  return {
    n: 3, label: 'Phase 3', sub: 'Kick pass across', stillAt: 0, segs: sortSegs(segs), balls, dur: 1.8 + 5 * 2.0 + 0.4,
    steps: ['Kick pass diagonally across to the far group', 'The receiver runs onto the catch and kicks it back', 'Follow your pass: run across and join the back of that group', 'Left foot, then right foot'],
    stepStart: [0.8, 1.6, 2.2, 2.8],
    notes: [[0, 'Kick pass across the diagonals'], [0.8, 'Left foot'], [1.2, 'Follow your pass'], [1.6, 'Run onto the catch'], [2.8, 'Right foot'], [4.0, 'Both diagonals going']],
    flashes: [],
  };
}

const SPEC = {
  title: 'Basic Skills Square', sub: 'Solo, hand pass and kick pass off both sides', code: 'Football',
  view: [0, 150, 760], gap: 50,
  field: [{ rect: [K[0][0], K[0][1], K[2][0], K[2][1]] }],
  discs: [...K, ...INNER],
  players: players(),
  phases: [phase1(), phase2(), phase3()],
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
    for (const [x, y, d, gw] of S.goals || []) {
      const hor = d === 'up' || d === 'down', s = d === 'up' || d === 'left' ? -1 : 1, w = gw || 70, dp = Math.max(24, w * 0.22);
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
      const seam = S.sliotar ? el('path', { fill: 'none', stroke: '#9aa0a6', 'stroke-width': 1.6 }, g) : null;
      const lines = b.moves.map(([, , , , k]) => k === 'solo' ? null : el('path', { stroke: k === 'shot' ? '#FFD400' : '#FFD400', 'stroke-width': k === 'shot' ? 7 : 5, 'stroke-dasharray': k === 'hand' || k === 'throw' || k === 'roll' ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
      return { b, g, sh, c, seam, lines };
    });
    const setBall = (o, p, lift) => {
      const r = (S.sliotar ? 8 : 12) + lift * (S.sliotar ? 5 : 7), cy = p.y - lift * 26;
      o.c.setAttribute('cx', p.x); o.c.setAttribute('cy', cy); o.c.setAttribute('r', r);
      if (o.seam) o.seam.setAttribute('d', `M${p.x - r * .7},${cy - r * .55} Q${p.x},${cy + r * .25} ${p.x + r * .7},${cy - r * .55}`);
      o.sh.setAttribute('cx', p.x + 3); o.sh.setAttribute('cy', p.y + 9); o.sh.setAttribute('opacity', 0.3 - lift * 0.15);
    };
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    const NAMES = { pass: 'Pass', hand: 'Hand pass', kick: S.sliotar ? 'Strike' : 'Kick pass', shot: 'Shot', throw: 'Throw', roll: 'Roll it' };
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
    // still: the set-up picture; a phase can set stillAt (seconds) so each phase's picture differs.
    if (opt.still) { const t0 = S.stillAt || 0; place(t0); knock(t0); renderBalls(t0, true); return {}; }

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
