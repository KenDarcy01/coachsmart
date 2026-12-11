(window.DrillEngines = window.DrillEngines || {})['703'] = (() => {

  // Astro 7v7 Roll On/Off (Clontarf football). Two teams of 7 play 7v7 (paired 1v1), coaches in goal at both ends,
  // the third team waits on the sideline. First to 3 scores stays on; the losers roll off and the third team rolls
  // straight on. Layout taken from the game's picture (positions below are in that picture's 800 x 800 space).
  // Club colour attack the top goal and lead 2-1; they work the third score, white roll off, navy roll on and go.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const M = (x, y) => ({ x: 380 + (x - 400) * 0.95, y: 60 + y * 1.08 });
  const A0 = { 1: [400, 505], 2: [203, 520], 3: [597, 520], 4: [367, 360], 5: [203, 117], 6: [400, 135], 7: [597, 117] };
  const B0 = { 1: [400, 565], 2: [203, 580], 3: [597, 580], 4: [432, 360], 5: [203, 175], 6: [400, 192], 7: [597, 175] };
  const C0 = { 1: [57, 762], 2: [110, 762], 3: [163, 762], 4: [216, 762], 5: [269, 762], 6: [322, 762], 7: [375, 762] };
  const players = { K1: ['coach', 400, 70, 'C'], K2: ['coach', 400, 690, 'C'] };
  for (let i = 1; i <= 7; i++) {
    players['A' + i] = ['red', ...A0[i], i]; players['B' + i] = ['white', ...B0[i], i]; players['C' + i] = ['navy', ...C0[i], i];
  }
  // ['m', t0, t1, ...path] runs along a path; ['s', of, dx, dy, t0, t1] marks a player from a fixed offset.
  const segs = {
    A2: [['m', 0.3, 1.7, [215, 470], [250, 420]], ['m', 1.7, 2.6, [250, 400]]],
    A4: [['m', 0.6, 2.2, [330, 330], [290, 320]], ['m', 2.2, 3.4, [270, 320]]],
    A5: [['m', 1.3, 2.9, [200, 200], [195, 255]], ['m', 2.9, 3.8, [220, 240]]],
    A6: [['m', 2.2, 3.5, [390, 200], [400, 230]], ['m', 3.5, 4.5, [395, 200]]],
    A1: [['m', 0.8, 2.8, [420, 420], [440, 330]], ['m', 2.8, 4.0, [445, 300]]],
    A3: [['m', 1.0, 3.0, [575, 450], [560, 380]], ['m', 3.0, 4.2, [555, 350]]],
    A7: [['m', 1.5, 3.3, [580, 180], [560, 230]], ['m', 3.3, 4.4, [545, 215]]],
  };
  // After the score club colour jog back to their spots (white shadow them), then white roll off: across to the
  // right touchline, down it and left along the sideline (first off goes furthest). Navy then roll on from the left.
  const len = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; };
  const mv = (t0, sp, from, ...pts) => ['m', t0, +(t0 + len([from, ...pts]) / sp).toFixed(2), ...pts];
  const TX = 745, SL = 762;
  const OUT = { 3: [[TX, 600]], 1: [[500, 625], [TX, 650]], 2: [[300, 615], [TX, 660]], 4: [[560, 300], [TX, 300]],
    7: [[TX, 190]], 6: [[560, 230], [TX, 240]], 5: [[300, 245], [TX, 255]] };
  const OFFT = { 3: 6.0, 1: 6.2, 2: 6.4, 7: 6.5, 4: 6.75, 6: 6.95, 5: 7.15 }, OFF = {};
  // First to reach the sideline walks furthest along it, so nobody overtakes.
  Object.keys(OFFT).map((i) => [i, OFFT[i] + len([B0[i], ...OUT[i], [TX, 735]]) / 330])
    .sort((a, b) => a[1] - b[1]).forEach(([i], k) => { OFF[i] = 460 + k * 48; });
  // Navy sideline spots are ordered so nobody crosses on the way on.
  const C0x = { 5: 40, 2: 92, 4: 144, 6: 196, 1: 248, 3: 300, 7: 352 };
  for (let i = 1; i <= 7; i++) C0[i] = [C0x[i], SL];
  const CRUN = { 1: [[250, 680], B0[1]], 2: [B0[2]], 3: [[330, 650], B0[3]], 4: [[300, 560], [380, 440], B0[4]], 5: [[120, 500], B0[5]],
    6: [[300, 440], [300, 260], B0[6]], 7: [[470, 750], [520, 470], [520, 300], B0[7]] };
  const CST = { 5: 6.6, 6: 6.6, 7: 6.3, 4: 7.0, 2: 7.0, 1: 7.1, 3: 7.5 };
  for (let i = 1; i <= 7; i++) {
    segs['A' + i] = segs['A' + i] || [];
    segs['A' + i].push(['m', 4.7, 5.7, A0[i]]);
    segs['A' + i].push(['s', 'C' + i, A0[i][0] - B0[i][0], A0[i][1] - B0[i][1], 8.7, 99]);
    const path = [...OUT[i], [TX, 735], [OFF[i], SL]];
    segs['B' + i] = [['s', 'A' + i, B0[i][0] - A0[i][0], B0[i][1] - A0[i][1], 0, 5.9], mv(OFFT[i], 330, B0[i], ...path)];
    segs['C' + i] = [mv(CST[i], 330, C0[i], ...CRUN[i])];
  }
  for (const i of [1, 2, 3, 4, 5, 6, 7]) players['C' + i][1] = C0[i][0], players['C' + i][2] = C0[i][1];
  const D = 0.9;
  segs.C4.push(['m', 8.0 + D, 9.4 + D, [440, 430], [430, 480]]);
  segs.C1.push(['m', 8.6 + D, 10.2 + D, [395, 600], [380, 625]]);
  segs.C2.push(['m', 8.8 + D, 10.4 + D, [230, 620], [270, 640]]);
  segs.C3.push(['m', 8.8 + D, 10.4 + D, [560, 620], [530, 640]]);
  segs.C6.push(['m', 8.3 + D, 9.8 + D, [400, 280], [410, 340]]);
  // Ball: [from, to (or null), t0, t1, kind, at].
  const TOP = { x: 400, y: 20 }, BOT = { x: 400, y: 745 };
  const passes = [
    ['K2', 'A2', 0.4, 1.4, 'Kickout'], ['A2', 'A4', 1.65, 2.0, 'Hand pass'], ['A4', 'A5', 2.3, 2.9, 'Kick pass'],
    ['A5', 'A6', 3.1, 3.45, 'Hand pass'], ['A6', null, 3.65, 4.35, 'Point', TOP],
    ['K1', 'C4', 8.9, 9.9, 'Kickout'], ['C4', 'C1', 10.15, 10.5, 'Hand pass'], ['C1', null, 10.8, 11.5, 'Point', BOT],
  ];
  const LOFT = { Kickout: 1, 'Kick pass': 0.6, Point: 1 };
  const DASH = { 'Hand pass': 1 };
  const steps = ['Two teams play 7v7, coaches in goal; the third team waits on the sideline',
    'First to 3 scores stays on: club colour lead 2-1',
    'Club colour work the third score',
    'Losers roll off, the third team rolls straight on',
    'Fast transition: straight back into it'];
  const lineNo = [2, 4, 4, 6, 6];
  const stepStart = [0, 0.4, 2.3, 4.7, 8.8];
  const notes = [[0.4, 'Kickout: 2 – 1 to club colour'], [1.65, 'Support close: hand pass inside'], [2.3, 'Kick pass to the lead'],
    [3.1, 'Pop it to the runner'], [3.65, 'Strike on the run'], [4.35, '3 – 1: club colour stay on'], [6.0, 'White off, navy on: no waiting'],
    [8.8, 'Coach restarts at once'], [10.15, 'Navy attack straight away'], [11.5, 'Navy 1 – 0']];
  const FLASH = [[4.35, 'Point! 3 – 1'], [6.2, 'Roll off, roll on!'], [11.5, 'Point!']], DUR = 13.0;

  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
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
  // Positions are worked out in picture space, then mapped to the canvas.
  const raw = (id, t) => {
    let p = { x: players[id][1], y: players[id][2] };
    const ss = segs[id] || [];
    for (let i = 0; i < ss.length; i++) {
      const sg = ss[i];
      if (sg[0] === 'm') {
        const [, t0, t1, ...path] = sg; if (t < t0) break;
        const prev = ss[i - 1], next = ss[i + 1];
        const inS = !prev || prev[0] !== 'm' || prev[2] < t0 - 0.01, outS = !next || next[0] !== 'm' || next[1] > t1 + 0.01;
        p = along([p, ...path.map(([x, y]) => ({ x, y }))], flow(c01((t - t0) / (t1 - t0)), inS, outS));
      } else {
        const [, of, dx, dy, t0, t1] = sg; if (t < t0) break;
        const tt = Math.min(t, t1), q = raw(of, tt), tgt = { x: q.x + dx, y: q.y + dy };
        p = t0 === 0 ? tgt : lerp(p, tgt, ease(c01((tt - t0) / 0.6)));
      }
    }
    return p;
  };
  const posAt = (id, t) => { const p = raw(id, t); return M(p.x, p.y); };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 });

  function build(svg, B, phase, opt) {
    svg.innerHTML = '';
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    const tl = M(100, 40), br = M(700, 720), ln = { stroke: '#fff', 'stroke-width': 3, fill: 'none' };
    el('rect', { x: tl.x, y: tl.y, width: br.x - tl.x, height: br.y - tl.y, ...ln }, svg);
    const half = M(0, 380).y;
    el('line', { x1: tl.x, y1: half, x2: br.x, y2: half, stroke: '#ffffff66', 'stroke-width': 3, 'stroke-dasharray': '14 12' }, svg);
    // Goals at both ends: net outside the line, crossbar, posts.
    for (const [y, s] of [[tl.y, -1], [br.y, 1]]) {
      el('rect', { x: 350, y: s < 0 ? y - 26 : y, width: 60, height: 26, fill: '#ffffff22', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
      el('line', { x1: 350, y1: y, x2: 410, y2: y, stroke: '#fff', 'stroke-width': 8, 'stroke-linecap': 'round' }, svg);
      for (const x of [350, 410]) el('circle', { cx: x, cy: y, r: 9, fill: '#fff', stroke: '#14181b', 'stroke-width': 3 }, svg);
    }
    const st = el('text', { x: 24, y: M(0, 725).y + 58, 'font-size': 17, 'font-weight': 700, fill: '#ffffffaa', 'font-family': 'DM Sans, sans-serif' }, svg); st.textContent = 'Sideline';
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      const fill = k === 'red' ? acc : k === 'coach' ? '#14181b' : k === 'navy' ? '#1f3f8f' : '#f1f4f8', ink = k === 'white' ? '#14181b' : '#fff';
      el('ellipse', { cx: 3, cy: 7, rx: 24, ry: 24, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 24, fill, stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 700, fill: ink, 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = players[id][3];
      tok[id] = g;
    }
    const place = (t) => { for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const arc = (A, Z, u, bow) => {
      const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy) || 1;
      const C = { x: mx - (dy / L) * bow, y: my + (dx / L) * bow };
      const q = (s) => ({ x: (1 - s) * (1 - s) * A.x + 2 * (1 - s) * s * C.x + s * s * Z.x, y: (1 - s) * (1 - s) * A.y + 2 * (1 - s) * s * C.y + s * s * Z.y });
      let d = `M${A.x},${A.y}`; for (let i = 1; i <= 24; i++) { const p = q((i / 24) * u); d += ` L${p.x},${p.y}`; }
      return { d, at: q(u) };
    };
    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 72, 'text-anchor': 'middle', 'font-size': 38, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const shadow = el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG);
    const ball = el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const passEls = passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': DASH[p[4]] ? 5 : 6, 'stroke-dasharray': DASH[p[4]] ? '16 11' : null, 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      let b = null, lift = 0, kind = null;
      passes.forEach(([a, z, t0, t1, k, at], i) => {
        const e = passEls[i];
        if (t < t0) { e.setAttribute('opacity', 0); return; }
        const A = hand(posAt(a, t0)), Z = z ? hand(posAt(z, t1)) : M(at.x, at.y), u = c01((t - t0) / (t1 - t0));
        const lo = LOFT[k] || 0;
        let pt;
        if (lo) { const r = arc(A, Z, u, 26 * lo); pt = r.at; e.setAttribute('d', r.d); if (u < 1) lift = Math.sin(Math.PI * u) * lo; }
        else { pt = lerp(A, Z, u); e.setAttribute('d', `M${A.x},${A.y} L${pt.x},${pt.y}`); }
        const nxt = passes[i + 1], chain = nxt && nxt[0] === z;
        if (u < 1) b = pt; else if (chain || (z && t < t1 + 0.6)) b = hand(posAt(z, t)); else if (!z && t < t1 + 0.6) b = Z;
        if (t <= t1 + 0.35) kind = { k, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 };
        e.setAttribute('opacity', c01(1 - (t - t1 - 0.9) / 0.5));
      });
      // Before each restart the ball waits with the coach in goal.
      if (!b && t < passes[0][2]) b = hand(posAt('K2', t));
      if (!b && t >= 7.4 && t < 8.9) b = hand(posAt('K1', t));
      if (kind && kind.k !== 'Point') {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 70); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 43);
        kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      ballG.setAttribute('opacity', b ? 1 : 0);
      if (b) {
        ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y - lift * 26); ball.setAttribute('r', 13 + lift * 7);
        shadow.setAttribute('cx', b.x + 3); shadow.setAttribute('cy', b.y + 9); shadow.setAttribute('opacity', 0.3 - lift * 0.15);
      }
      let f = 0, txt = '';
      for (const [S, x] of FLASH) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 21 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; stepStart.forEach((st2, i) => { if (t >= st2) s = i; });
      let n = ''; notes.forEach(([st2, x]) => { if (t >= st2) n = x; });
      return { s, note: n, num: lineNo[s] };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Astro 7v7 Roll On/Off', sub: 'First to 3 stays on, losers roll off', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'First to 3 stays on, losers roll off' }], build, posAt, players };
})();
