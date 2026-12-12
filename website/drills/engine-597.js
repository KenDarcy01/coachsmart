(window.DrillEngines = window.DrillEngines || {})['597'] = (() => {

  // Xs & Os (CoachSmart library, football and hurling). Laid out as the original card: 4 v 4 in a grid with a cone goal
  // at each end, a noughts and crosses board on the sideline with each team's beanbags in a box above and below it.
  // Hand pass only; a team scores by hand passing through the goal. The scorer races to the sideline, puts one of their
  // beanbags on the board and races back on, so play goes on 4 v 3 meanwhile. First team to 3 in a row wins.
  // Club colour attack the top goal, white the bottom one.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const X0 = 50, X1 = 560, Y0 = 150, Y1 = 720, GL = 175, GR = 415, GC = 295, R = 22;
  const CELL = (c, r) => ({ x: 630 + 40 * c, y: 400 + 40 * r });
  const GBOX = { x: 612, y: 300, w: 116, h: 50 }, WBOX = { x: 612, y: 530, w: 116, h: 50 };
  const DUR = 14.5;
  const players = {
    G1: ['red', 1], G2: ['red', 2], G3: ['red', 3], G4: ['red', 4],
    W1: ['white', 1], W2: ['white', 2], W3: ['white', 3], W4: ['white', 4],
  };
  const ids = Object.keys(players);
  const kf = {
    G2: [[0, 435, 484], [0.6, 435, 484], [1.0, 420, 430], [1.5, 380, 360], [2.2, 345, 290], [2.9, 390, 330], [3.6, 450, 420], [4.3, 470, 520], [5.0, 430, 600], [5.6, 400, 640], [6.1, 380, 610], [6.85, 390, 560], [7.3, 415, 505], [7.6, 430, 465], [8.2, 380, 400], [8.9, 370, 330], [9.6, 380, 280], [10.3, 420, 320], [11, 440, 370], [12, 420, 420], [14.5, 415, 440]],
    G3: [[0, 139, 368], [0.6, 139, 368], [1.0, 160, 345], [1.4, 205, 318], [1.9, 240, 285], [2.4, 235, 255], [3.0, 215, 310], [3.8, 235, 410], [4.6, 200, 470], [5.4, 170, 540], [6.2, 160, 500], [7.0, 150, 430], [8.0, 185, 330], [9.0, 245, 245], [9.4, 275, 205], [9.8, 340, 230], [10.3, 470, 230], [10.85, 570, 280], [11.2, 590, 325], [11.6, 585, 470], [12.1, 560, 430], [12.8, 500, 430], [14.5, 470, 460]],
    G4: [[0, 428, 288], [0.6, 428, 288], [1.2, 400, 255], [1.9, 368, 232], [2.25, 352, 218], [2.6, 338, 205], [2.9, 365, 192], [3.4, 470, 215], [3.9, 570, 285], [4.2, 590, 325], [4.6, 585, 440], [5.0, 555, 470], [5.8, 480, 520], [6.6, 465, 545], [7.3, 490, 470], [7.95, 485, 420], [8.6, 470, 335], [9.2, 455, 280], [9.8, 440, 260], [10.5, 490, 300], [11.5, 480, 360], [12.5, 470, 340], [14.5, 465, 335]],
    G1: [[0, 349, 612], [0.6, 349, 612], [1.5, 330, 545], [2.5, 300, 475], [3.4, 290, 500], [4.3, 300, 560], [5.0, 350, 630], [5.5, 330, 700], [6.0, 300, 748], [6.5, 318, 690], [7.2, 330, 610], [8.0, 305, 510], [8.8, 285, 425], [9.6, 280, 345], [10.4, 270, 390], [11.5, 240, 460], [13, 250, 510], [14.5, 255, 520]],
    W4: [[0, 404, 238], [0.6, 404, 238], [1.2, 390, 210], [1.9, 330, 180], [2.6, 290, 165], [3.0, 285, 145], [3.4, 290, 128], [3.8, 320, 200], [4.4, 350, 300], [5.0, 360, 380], [6.0, 330, 470], [7.6, 330, 470], [8.4, 300, 400], [9.2, 300, 320], [9.9, 280, 170], [10.4, 290, 128], [11, 320, 200], [12.5, 350, 280], [14.5, 355, 300]],
    W2: [[0, 481, 466], [0.6, 481, 466], [1.0, 475, 445], [1.6, 445, 385], [2.3, 410, 330], [3.0, 450, 300], [3.6, 495, 330], [4.15, 480, 385], [4.5, 455, 440], [5.0, 455, 540], [5.5, 470, 600], [6.0, 485, 615], [6.6, 460, 590], [7.2, 450, 560], [8, 520, 470], [8.8, 540, 380], [9.6, 530, 280], [10.4, 545, 340], [11.4, 525, 320], [13, 515, 300], [14.5, 512, 298]],
    W3: [[0, 122, 318], [0.6, 122, 318], [1.1, 135, 290], [1.6, 165, 255], [2.4, 170, 215], [3.0, 130, 320], [3.7, 150, 420], [4.3, 210, 500], [4.85, 230, 560], [5.3, 240, 640], [5.7, 320, 665], [6.2, 440, 722], [6.7, 560, 610], [6.95, 590, 555], [7.4, 585, 480], [7.9, 555, 520], [8.6, 470, 560], [9.4, 380, 470], [10.2, 370, 420], [11.4, 330, 380], [13, 320, 400], [14.5, 318, 405]],
    W1: [[0, 349, 666], [0.6, 349, 666], [1.5, 345, 610], [2.5, 360, 560], [3.4, 370, 580], [4.3, 380, 640], [5.0, 420, 700], [5.6, 470, 700], [6.3, 420, 650], [7, 400, 600], [8, 360, 530], [9, 250, 470], [9.8, 215, 340], [11, 220, 300], [13, 230, 320], [14.5, 230, 325]],
  };
  // Hermite through the keyframes; a key next to a hold gets zero speed, so starts and stops are eased.
  const same = (a, b) => a && b && Math.abs(a[1] - b[1]) < .5 && Math.abs(a[2] - b[2]) < .5;
  const posAt = (id, t) => {
    const k = kf[id];
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    let i = 0; while (i < k.length - 1 && k[i + 1][0] < t) i++;
    if (i >= k.length - 1) return { x: k[k.length - 1][1], y: k[k.length - 1][2] };
    const tan = (j) => { if (j === 0 || j === k.length - 1 || same(k[j - 1], k[j]) || same(k[j], k[j + 1])) return [0, 0];
      const dt = k[j + 1][0] - k[j - 1][0]; return [(k[j + 1][1] - k[j - 1][1]) / dt, (k[j + 1][2] - k[j - 1][2]) / dt]; };
    const A = k[i], Z = k[i + 1], h = Z[0] - A[0], u = (t - A[0]) / h, m0 = tan(i), m1 = tan(i + 1);
    const h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
    return { x: h00 * A[1] + h10 * h * m0[0] + h01 * Z[1] + h11 * h * m1[0], y: h00 * A[2] + h10 * h * m0[1] + h01 * Z[2] + h11 * h * m1[1] };
  };
  const hand = (id, t) => { const p = posAt(id, t); return { x: p.x + 16, y: p.y - 14 }; };
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const TOP = { x: GC + 5, y: Y0 - 38 }, BOT = { x: GC - 5, y: Y1 + 38 };
  // Ball: ['h', holder, t0, t1] | ['p', from, to, t0, t1, kind] | ['g', point, t0, t1] (lying behind a goal).
  const ballSeq = [['h', 'G2', -1, 1.0], ['p', 'G2', 'G3', 1.0, 1.4, 'Hand pass'], ['h', 'G3', 1.4, 1.9], ['p', 'G3', 'G4', 1.9, 2.25, 'Hand pass'],
    ['h', 'G4', 2.25, 2.6], ['s', 'G4', TOP, 2.6, 3.0, 'Score! Through the goal'], ['g', TOP, 3.0, 3.4], ['h', 'W4', 3.4, 3.8], ['p', 'W4', 'W2', 3.8, 4.15, 'Hand pass'],
    ['h', 'W2', 4.15, 4.5], ['p', 'W2', 'W3', 4.5, 4.85, 'Hand pass'], ['h', 'W3', 4.85, 5.3], ['s', 'W3', BOT, 5.3, 5.7, 'Score! Through the goal'], ['g', BOT, 5.7, 6.0],
    ['h', 'G1', 6.0, 6.5], ['p', 'G1', 'G2', 6.5, 6.85, 'Hand pass'], ['h', 'G2', 6.85, 7.6], ['p', 'G2', 'G4', 7.6, 7.95, 'Hand pass'], ['h', 'G4', 7.95, 8.6],
    ['p', 'G4', 'G3', 8.6, 9.0, 'Hand pass'], ['h', 'G3', 9.0, 9.4], ['s', 'G3', TOP, 9.4, 9.8, 'Score! Through the goal'], ['g', TOP, 9.8, 10.4], ['h', 'W4', 10.4, 99]];
  const ballAt = (t) => {
    for (const [m, a, b, c, d, kind] of ballSeq) {
      if (m === 'h') { if (t < c) return hand(a, t); continue; }
      if (m === 'g') { if (t < c) return { ...a }; continue; }
      if (t >= d) continue;
      const A = hand(a, c), v = (t - c) / (d - c), Z = m === 'p' ? hand(b, d) : b;
      return { ...lerp(A, Z, v), kind, line: [A, Z] };
    }
    return null;
  };
  // Beanbags: [team, cell or null, taken by, t pick, t toss]. Cells [col,row]. Green already on TL, white on the top middle.
  const bags = [['G', [0, 0]], ['W', [1, 0]], ['G', [1, 1], 'G4', 4.2, 4.6], ['W', [0, 2], 'W3', 6.95, 7.4], ['G', [2, 2], 'G3', 11.2, 11.6],
    ['G', null], ['G', null], ['W', null], ['W', null], ['W', null]];
  const boxSpot = (team, k) => { const B = team === 'G' ? GBOX : WBOX; return { x: B.x + 22 + 36 * (k % 3) + (k > 2 ? 18 : 0), y: B.y + 14 + 22 * (k > 2) }; };
  const SLOT = [4, 4, 0, 0, 1, 2, 3, 1, 2, 3];          // box spot of each beanbag (the two on the board use spot 4 in the picture)
  const bagAt = (b, i, t) => {
    const [team, cell, who, tp, tt] = b;
    if (!who) return cell ? CELL(...cell) : boxSpot(team, SLOT[i]);
    const home = boxSpot(team, SLOT[i]), to = CELL(...cell);
    if (t < tp) return home;
    if (t < tt) return hand(who, t);
    const v = Math.min(1, (t - tt) / 0.3), A = hand(who, tt), p = lerp(A, to, v);
    return { x: p.x, y: p.y - 22 * Math.sin(Math.PI * v), toss: v < 1 };
  };
  const WIN = 11.95;

  const steps = ['Hand pass only: work it up to the goal',
    'Score by hand passing through the goal',
    'The scorer races to the sideline for a beanbag',
    'Play goes on, 4 v 3 while they are off',
    'Beanbag on the board, then race back on',
    'Same for the other team when they score',
    'Win it back and go again',
    'First team to get 3 in a row wins'];
  const stepStart = [0.6, 2.6, 3.0, 3.4, 4.6, 5.3, 6.0, WIN];
  const notes = [[0, '4 v 4, no goalkeepers'], [0.6, 'Move after every pass'], [2.6, 'Pass it through the cones'], [3.0, 'Sprint there and back'],
    [3.4, 'Use the extra player'], [4.6, 'Quick, the team needs you'], [5.3, 'White attack the bottom goal'], [6.0, 'Pick it up and go quickly'],
    [WIN, 'Three in a row: game over'], [DUR - 0.4, '']];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '10 55 760 760' : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    el('rect', { x: X0, y: Y0, width: X1 - X0, height: Y1 - Y0, stroke: '#fff', 'stroke-width': 3, fill: 'none' }, svg);
    for (const y of [Y0, Y1]) for (const x of [GL, GR]) {
      el('ellipse', { cx: x + 3, cy: y + 14, rx: 17, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 20} L${x + 17},${y + 13} L${x - 17},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    // Sideline: noughts and crosses board with a beanbag box above (club colour) and below (white).
    const txt = (x, y, s) => { const t = el('text', { x, y, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 700, fill: '#ffffffdd', 'font-family': 'DM Sans, sans-serif' }, svg); t.textContent = s; };
    for (const [Bx, lab, ly] of [[GBOX, 'Beanbags', GBOX.y - 10], [WBOX, 'Beanbags', WBOX.y + WBOX.h + 22]]) {
      el('rect', { x: Bx.x, y: Bx.y, width: Bx.w, height: Bx.h, rx: 4, fill: 'none', stroke: '#fff', 'stroke-width': 2.5, 'stroke-dasharray': '8 6' }, svg); txt(670, ly, lab);
    }
    for (const k of [1, 2]) {
      el('line', { x1: 610 + 40 * k, y1: 380, x2: 610 + 40 * k, y2: 500, stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
      el('line', { x1: 610, y1: 380 + 40 * k, x2: 730, y2: 380 + 40 * k, stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
    }
    const winLine = el('line', { x1: 616, y1: 386, x2: 724, y2: 494, stroke: '#e53935', 'stroke-width': 5, 'stroke-dasharray': '10 7', 'stroke-linecap': 'round', opacity: 0 }, svg);
    const bagG = el('g', {}, svg);
    const hex = (fill, stroke) => { const g = el('g', {}, bagG); el('path', { d: 'M-13,0 L-6.5,-11 L6.5,-11 L13,0 L6.5,11 L-6.5,11 Z', fill, stroke, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, g); return g; };
    const bagEls = bags.map(([team]) => hex(team === 'G' ? acc : '#f1f4f8', team === 'G' ? '#fff' : '#14181b'));
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id of ids) {
      const wt = players[id][0] === 'white', g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 6, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
      el('circle', { r: R, fill: wt ? '#f1f4f8' : acc, stroke: wt ? '#14181b' : '#fff', 'stroke-width': 3.5 }, g);
      const t = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, fill: wt ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      t.textContent = players[id][1];
      tok[id] = g;
    }
    const ball = el('circle', { r: 11, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG);
    const place = (t) => {
      for (const id of ids) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
      bags.forEach((b, i) => {
        // The set-up picture shows an empty board with every beanbag in its box.
        const p = opt.still ? boxSpot(b[0], SLOT[i]) : bagAt(b, i, t);
        bagEls[i].setAttribute('transform', `translate(${p.x},${p.y})`);
      });
      const b = ballAt(t); ball.setAttribute('opacity', b ? 1 : 0); if (b) { ball.setAttribute('cx', b.x); ball.setAttribute('cy', b.y); }
    };
    if (opt.still) {
      place(0);
      return {};
    }
    const line = el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '10 8', opacity: 0 }, trails);
    const kindG = el('g', { opacity: 0 }, svg);
    el('rect', { x: 210, y: 880, width: 340, height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kt = el('text', { x: 380, y: 907, 'text-anchor': 'middle', 'font-size': 21, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t);
      const b = ballAt(t);
      if (b && b.line) { const [A] = b.line; line.setAttribute('d', `M${A.x},${A.y} L${b.x},${b.y}`); line.setAttribute('opacity', 0.75); } else line.setAttribute('opacity', 0);
      let kind = b && b.kind;
      bags.forEach((bg, i) => { if (bg[2] && t >= bg[4] && t < bg[4] + 0.6) kind = 'Beanbag on the board'; });
      if (t >= WIN) kind = 'Three in a row!';
      kt.textContent = kind || ''; kindG.setAttribute('opacity', kind ? 1 : 0);
      winLine.setAttribute('opacity', t >= WIN ? Math.min(1, (t - WIN) / 0.3) : 0);
      let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps, stepStart };
  }
  return { title: 'Xs & Os', sub: 'Score through the goal, then put a beanbag on the board', code: 'Football',
    phases: [{ n: 1, label: '', sub: 'Score through the goal, then put a beanbag on the board' }], build, posAt, players, dur: DUR };
})();
