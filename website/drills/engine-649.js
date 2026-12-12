(window.DrillEngines = window.DrillEngines || {})['649'] = (() => {

  // Tackle Drill Basics (Clontarf football). Laid out as the original card: two columns of four cones and a
  // queue of five at the top left. Each player drops into a tackling stance and backpedals the zigzag
  // (top left, second right, third left, bottom right) facing up the pitch, then turns and sprints back up the
  // outside to the start. The next player goes when the one ahead reaches the second cone, so the line keeps moving.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const LX = 283, RX = 580, ROWS = [228, 427, 625, 822], R = 21;
  const SLOTS = [[257, 265], [226, 231], [226, 185], [199, 148], [172, 111]];
  const BP = [[257, 265], [552, 423], [311, 621], [552, 818]];                       // backpedal zigzag, inside each cone
  const RET = [[552, 818], [655, 795], [692, 700], [692, 200], [640, 118], [420, 96], [250, 100], [214, 150], [257, 265]];
  const BP_V = 150, G = 2.3, S0 = 0.6, N = 5, DUR = 15;

  // Polyline with rounded corners, sampled and measured so players move at an even pace through every turn.
  const curve = (pts, rad) => {
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
      const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(rad, d1 / 2, d2 / 2);
      const p = [b[0] + (a[0] - b[0]) * r / d1, b[1] + (a[1] - b[1]) * r / d1], q = [b[0] + (c[0] - b[0]) * r / d2, b[1] + (c[1] - b[1]) * r / d2];
      for (let s = 0; s <= 12; s++) { const u = s / 12, v = 1 - u; out.push([v * v * p[0] + 2 * v * u * b[0] + u * u * q[0], v * v * p[1] + 2 * v * u * b[1] + u * u * q[1]]); }
    }
    out.push(pts[pts.length - 1]);
    const len = [0]; for (let i = 1; i < out.length; i++) len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
    const at = (d) => {
      d = Math.max(0, Math.min(len[len.length - 1], d)); let i = 1; while (i < len.length - 1 && len[i] < d) i++;
      const u = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
      return { x: out[i - 1][0] + (out[i][0] - out[i - 1][0]) * u, y: out[i - 1][1] + (out[i][1] - out[i - 1][1]) * u };
    };
    return { at, L: len[len.length - 1] };
  };
  const bp = curve(BP, 70), ret = curve(RET, 60);
  const BP_T = bp.L / BP_V, RET_T = 4.1;
  const retEase = (x) => 0.55 * x + 0.45 * (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const e01 = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const startOf = (k, j) => S0 + (k + N * j) * G;
  const ids = ['1', '2', '3', '4', '5'];
  const players = Object.fromEntries(ids.map((id) => [id, ['red']]));
  const slotAt = (f) => { const i = Math.min(N - 2, Math.floor(f)), u = f - i, a = SLOTS[i], b = SLOTS[i + 1]; return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u }; };

  // state: queue (waiting), bp (backpedalling), run (sprinting back)
  const stateAt = (id, t) => {
    const k = +id - 1;
    if (t < startOf(k, 0)) {
      let f = k; for (let j = 0; j < k; j++) f -= e01((t - startOf(j, 0)) / 0.6);
      return { st: 'queue', p: slotAt(Math.max(0, f)) };
    }
    const j = Math.floor((t - startOf(k, 0)) / (N * G)), u = t - startOf(k, j);
    if (u < BP_T) return { st: 'bp', p: bp.at(u * BP_V), u };
    if (u < BP_T + RET_T) { const x = (u - BP_T) / RET_T; return { st: 'run', p: ret.at(retEase(x) * ret.L), u, x }; }
    return { st: 'queue', p: { x: SLOTS[0][0], y: SLOTS[0][1] } };
  };
  const posAt = (id, t) => stateAt(id, t).p;

  const steps = ['Drop into a low tackling stance: chest up, hands up',
    'Backpedal across to the next cone, still facing up the pitch',
    'Quick feet at each cone: drive across with the legs, never stop',
    'Next player goes when the one ahead reaches the second cone',
    'After the last cone, turn and sprint back up the outside',
    'Straight back in at the start: keep the line moving'];
  const stepStart = [0, S0, S0 + 1.2, S0 + G, S0 + BP_T, S0 + N * G];
  const notes = [[0, 'Low, not bent over'], [S0, 'Eyes up the pitch, like facing a ball carrier'], [S0 + 1.2, 'Chop the feet, push off the outside foot'],
    [S0 + G, 'Hands up and ready to check, no grabbing'], [S0 + BP_T, 'Full pace back to the start'], [S0 + N * G, 'Everyone keeps moving'], [DUR - 0.6, '']];

  function build1(svg, B, opt) {
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '0 80 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    for (const y of ROWS) for (const x of [LX, RX]) {
      el('ellipse', { cx: x + 3, cy: y + 14, rx: 16, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 18} L${x + 15},${y + 13} L${x - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {}, face = {};
    for (const id of ids) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      face[id] = el('path', { d: `M0,${-R - 10} L-7,${-R - 1} L7,${-R - 1} z`, fill: '#fff', opacity: opt.still ? 0 : 1 }, g);
      el('circle', { r: R, fill: acc, stroke: '#fff', 'stroke-width': 3.5 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = id;
      tok[id] = g;
    }
    const place = (t) => {
      for (const id of ids) {
        const s = stateAt(id, t), p = s.p;
        let ang = 180;                                  // waiting: face the cones
        if (s.st === 'bp') ang = 0;                     // backpedalling: face up the pitch
        if (s.st === 'run') { const q = ret.at(retEase(Math.min(1, s.x + 0.02)) * ret.L); ang = Math.atan2(q.x - p.x, -(q.y - p.y)) * 180 / Math.PI; }
        tok[id].setAttribute('transform', `translate(${p.x},${p.y})`);
        face[id].setAttribute('transform', `rotate(${ang})`);
      }
    };
    if (opt.still) { place(0); return {}; }
    // Each player's zigzag draws on behind them as they go, then fades once they sprint back.
    const lines = Object.fromEntries(ids.map((id) => [id, el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '10 8', opacity: 0 }, trails)]));
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 250, y: 880, width: 260, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    kt.textContent = 'Backwards, chest up';

    const renderAt = (t) => {
      place(t);
      for (const id of ids) {
        const s = stateAt(id, t), ln = lines[id];
        if (s.st === 'queue') { ln.setAttribute('opacity', 0); continue; }
        const d = s.st === 'bp' ? s.u * BP_V : bp.L, pts = [];
        for (let x = 0; x <= d; x += 8) { const p = bp.at(x); pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`); }
        const e = bp.at(d); pts.push(`${e.x.toFixed(1)},${e.y.toFixed(1)}`);
        ln.setAttribute('d', 'M' + pts.join(' L'));
        ln.setAttribute('opacity', s.st === 'bp' ? 0.75 : 0.75 * (1 - Math.min(1, (s.u - BP_T) / 1.2)));
      }
      kindG.setAttribute('opacity', t >= S0 && t < DUR - 0.6 ? 1 : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  // ---- Phase 2 (Ken 2026-12-12): 1 v 1, no ball, groups of 4. Attackers line up between the two top cones, the defender
  // 2m in front. The defender touches the attacker's chest to start; the attacker must stay inside the grid and get
  // to the bottom cones; the defender shuffles over and back, side to side, and uses the body to stop them; the attacker
  // dips the shoulder to push past. Once you attack you defend: the attacker runs back round the outside to the defender
  // spot, and the defender joins the back of the line.
  const CX = 431, TOP = 228, DEF = [CX, 370], Q = [[CX, 228], [CX, 182], [CX, 136]];
  const REP = 5.3, T0 = 0.6, SIDES = [1, -1, 1], DUR2 = 16;
  const ids2 = ['1', '2', '3', '4'];
  const players2 = Object.fromEntries(ids2.map((id) => [id, ['red']]));
  const kf = Object.fromEntries(ids2.map((id) => [id, []])), col = Object.fromEntries(ids2.map((id) => [id, [[0, 'red']]]));
  const key = (id, t, x, y) => { const k = kf[id], l = k[k.length - 1]; if (l && Math.abs(l[0] - t) < 1e-6) return; k.push([t, x, y]); };
  const reps = [];
  {
    let line = ['1', '2', '3'], d = '4';
    line.forEach((id, i) => key(id, 0, Q[i][0], Q[i][1]));
    key(d, 0, DEF[0], DEF[1]); col[d] = [[0, 'white']];
    SIDES.forEach((s, r) => {
      const T = T0 + r * REP, a = line[0], rest = line.slice(1), X = (dx) => CX + dx * s;
      reps.push({ T, a, d, s, next: rest[0] });
      [[0, CX, TOP], [0.55, CX, 236], [0.9, CX, 262], [1.3, X(-33), 328], [1.7, X(35), 398], [2.1, X(-29), 466], [2.4, X(25), 528],
        [2.75, X(60), 588], [3.2, X(66), 700], [3.55, X(60), 822], [3.8, X(90), 895], [4.15, X(245), 840], [4.6, X(240), 470],
        [4.85, X(209), 360], [5.1, X(99), 355], [5.3, CX, DEF[1]]].forEach(([u, x, y]) => key(a, T + u, x, y));
      [[0, CX, DEF[1]], [0.3, CX, 276], [0.5, CX, 284], [0.9, CX, 330], [1.3, X(-17), 392], [1.7, X(21), 458], [2.1, X(-15), 520],
        [2.4, X(-4), 575], [2.75, X(20), 615], [3.2, X(2), 660], [3.6, X(-40), 640], [4.1, X(-190), 500], [4.6, X(-235), 300],
        [5.0, X(-200), 170], [5.4, X(-91), 118], [5.8, Q[rest.length][0], Q[rest.length][1]]].forEach(([u, x, y]) => key(d, T + u, x, y));
      rest.forEach((id, i) => { key(id, T + 0.9, Q[i + 1][0], Q[i + 1][1]); key(id, T + 1.5, Q[i][0], Q[i][1]); });
      col[a].push([T + 4.6, 'white']); col[d].push([T + 4.6, 'red']);
      line = rest.concat(d); d = a;
    });
  }
  // Hermite through the keyframes; a key next to a hold gets zero speed, so starts and stops are eased.
  const same = (a, b) => a && b && a[1] === b[1] && a[2] === b[2];
  const posAt2 = (id, t) => {
    const k = kf[id];
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    let i = 0; while (i < k.length - 1 && k[i + 1][0] < t) i++;
    if (i >= k.length - 1) return { x: k[k.length - 1][1], y: k[k.length - 1][2] };
    const tan = (j) => { if (j === 0 || j === k.length - 1 || same(k[j - 1], k[j]) || same(k[j], k[j + 1])) return [0, 0];
      const dt = k[j + 1][0] - k[j - 1][0]; return [(k[j + 1][1] - k[j - 1][1]) / dt, (k[j + 1][2] - k[j - 1][2]) / dt]; };
    const A = k[i], B2 = k[i + 1], h = B2[0] - A[0], u = (t - A[0]) / h, m0 = tan(i), m1 = tan(i + 1);
    const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
    return { x: h00 * A[1] + h10 * h * m0[0] + h01 * B2[1] + h11 * h * m1[0], y: h00 * A[2] + h10 * h * m0[1] + h01 * B2[2] + h11 * h * m1[1] };
  };
  const colAt = (id, t) => { let c = 'red'; for (const [s, v] of col[id]) if (t >= s) c = v; return c; };
  const steps2 = ['Attacker on the line between the top cones, defender 2m in front',
    'The defender touches the attacker’s chest to start',
    'The attacker drives for the bottom cones, staying inside the grid',
    'The defender shuffles over and back, side to side, body in the way',
    'The attacker dips the shoulder and pushes past',
    'Attack, then defend: the attacker runs back to the defender spot, the defender joins the line',
    'Next attacker goes: and on it goes'];
  const stepStart2 = [0, T0 + 0.15, T0 + 0.9, T0 + 1.3, T0 + 2.4, T0 + 3.55, T0 + REP];
  const notes2 = [[0, 'Groups of 4 at most, no ball'], [T0 + 0.15, 'A touch, then go'], [T0 + 0.9, 'Stay inside the cones'],
    [T0 + 1.3, 'Low, chest up, hands up, no grabbing'], [T0 + 2.4, 'Get the shoulder low and drive through'], [T0 + 3.55, 'Round the outside, straight in to defend'],
    [T0 + REP, 'Everyone attacks, everyone defends'], [DUR2 - 0.6, '']];
  const pills = [[0.0, 'Chest touch'], [0.9, 'Shuffle, body in the way'], [2.4, 'Shoulder dip']];

  // ---- Phase 3 (Ken 2026-12-12): the same 1 v 1 with the attacker carrying the ball, held in the hand away from the
  // defender. On the way back round the outside the attacker hand passes it to the next attacker, then steps in to defend.
  const steps3 = ['Attacker on the line with the ball, defender 2m in front',
    'The defender touches the attacker\u2019s chest to start',
    'The attacker drives for the bottom cones, staying inside the grid',
    'The defender shuffles over and back, side to side, body in the way',
    'Bounce or solo going past: dip the shoulder and push through',
    'Attack, then defend: run back round the outside, hand pass to the next attacker and step in to defend',
    'Next attacker goes: and on it goes'];
  const notes3 = [[0, 'Groups of 4 at most'], [T0 + 0.15, 'A touch, then go'], [T0 + 0.9, 'Stay inside the cones'],
    [T0 + 1.3, 'Bounce on the way in, body in the way from the defender'], [T0 + 2.4, 'Solo past, ball in the far hand'], [T0 + 3.55, 'Pass it on, straight in to defend'],
    [T0 + REP, 'Everyone attacks, everyone defends'], [DUR2 - 0.6, '']];
  const pills3 = [[0.0, 'Chest touch'], [0.9, 'Drive at the defender'], [1.35, 'Bounce'], [1.9, 'Shuffle, body in the way'], [2.4, 'Shoulder dip'], [2.65, 'Solo past'], [3.1, 'Protect the ball']];
  const TOUCH = [[1.45, 'Bounce'], [2.7, 'Solo']];
  const ballAt = (t) => {
    let r = reps[0], i = 0; reps.forEach((x, j) => { if (t >= x.T) { r = x; i = j; } });
    const hand = (id, tt, side) => { const p = posAt2(id, tt); return { x: p.x + 17 * side, y: p.y - 12 }; };
    const u = t - r.T;
    if (t < r.T || u < 5.05) {
      // Ken 2026-12-12: bounce on the way in, solo going past the defender: ball down to the foot or ground and back.
      const h = hand(r.a, t, r.s), p = posAt2(r.a, t);
      for (const [b0, dx] of TOUCH) { const k = (u - b0) / 0.32; if (k > 0 && k < 1) { const v = Math.sin(Math.PI * k); return { x: h.x + (p.x + 6 * r.s - h.x) * v, y: h.y + (p.y + 30 - h.y) * v, down: v }; } }
      return h;
    }
    const A = hand(r.a, r.T + 5.05, r.s), Z = hand(r.next, r.T + 5.3, (reps[i + 1] || r).s), k = Math.min(1, (u - 5.05) / 0.25);
    if (k < 1) return { x: A.x + (Z.x - A.x) * k, y: A.y + (Z.y - A.y) * k - 18 * Math.sin(Math.PI * k) };
    return hand(r.next, t, (reps[i + 1] || r).s);
  };
  function build2(svg, B, opt, withBall) {
    const ST = withBall ? steps3 : steps2, NT = withBall ? notes3 : notes2, PL = withBall ? pills3 : pills;
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '0 80 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#e61e28';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    for (const y of ROWS) for (const x of [LX, RX]) {
      el('ellipse', { cx: x + 3, cy: y + 14, rx: 16, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 18} L${x + 15},${y + 13} L${x - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const fx = el('g', {}, svg), people = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {}, body = {}, txt = {};
    for (const id of ids2) {
      const g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      body[id] = el('circle', { r: R, 'stroke-width': 3.5 }, g);
      txt[id] = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, 'font-family': 'DM Sans, sans-serif' }, g);
      txt[id].textContent = id;
      tok[id] = g;
    }
    const place = (t) => {
      for (const id of ids2) {
        const p = posAt2(id, t), w = colAt(id, t) === 'white';
        tok[id].setAttribute('transform', `translate(${p.x},${p.y})`);
        body[id].setAttribute('fill', w ? '#f1f4f8' : acc); body[id].setAttribute('stroke', w ? '#14181b' : '#fff');
        txt[id].setAttribute('fill', w ? '#14181b' : '#fff');
      }
    };
    const ball = withBall ? el('circle', { r: 11, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, people) : null;
    const putBall = (t) => { if (ball) { const b = ballAt(t); ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y); ball.setAttribute('r', 11 - 2 * (b.down || 0)); } };
    if (opt.still) { place(0); putBall(0); return {}; }
    const burst = el('g', { opacity: 0 }, fx);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; el('line', { x1: 14 * Math.cos(a), y1: 14 * Math.sin(a), x2: 26 * Math.cos(a), y2: 26 * Math.sin(a), stroke: '#FFD400', 'stroke-width': 4, 'stroke-linecap': 'round' }, burst); }
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 230, y: 880, width: 300, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      let r = null; for (const x of reps) if (t >= x.T) r = x;
      let bo = 0;
      if (r) {
        const u = t - r.T;
        let pl = ''; for (const [st, v] of PL) if (u >= st) pl = v;
        kt.textContent = pl;
        for (const c of [0.3, 2.75]) {
          const v = 1 - Math.abs(u - c) / 0.18;
          if (v > 0) { bo = v; const pa = posAt2(r.a, t), pd = posAt2(r.d, t); burst.setAttribute('transform', `translate(${(pa.x + pd.x) / 2},${(pa.y + pd.y) / 2}) scale(${0.7 + 0.5 * v})`); }
        }
      }
      burst.setAttribute('opacity', bo);
      kindG.setAttribute('opacity', r && t - r.T < 3.55 ? 1 : 0);    // hidden while the attacker runs back under it
      putBall(t);
      let s = 0; stepStart2.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; NT.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR2, steps: ST, stepStart: stepStart2 };
  }

  return { title: 'Tackle Drill Basics', sub: 'Backpedal the zigzag in a tackling stance, then sprint back', code: 'Football',
    phases: [{ n: 1, label: 'Phase 1', sub: 'Phase 1 \u00b7 Backpedal the zigzag' }, { n: 2, label: 'Phase 2', sub: 'Phase 2 \u00b7 1 v 1 tackle, no ball' }, { n: 3, label: 'Phase 3', sub: 'Phase 3 \u00b7 1 v 1 tackle with the ball' }],
    build: (svg, B, phase, opt) => (+phase === 1 ? build1(svg, B, opt || {}) : build2(svg, B, opt || {}, +phase === 3)), posAt, posAt2, players, players2, dur: DUR, dur2: DUR2 };
})();
