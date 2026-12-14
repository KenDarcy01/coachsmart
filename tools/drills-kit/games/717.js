// 717 3 v 3 Handling Games (Clontarf football, from an uploaded games document 2026-12-14).
// Four 20 m squares, 3 v 3 in each, one ball per square; each square shows one of the four touches:
// 1 high throw high catch, 2 hip pass, 3 bounce pass, 4 hand pass. Everyone keeps moving; white shadow and press.
const X0 = 60, X1 = 700, Y0 = 210, Y1 = 850, MX = (X0 + X1) / 2, MY = (Y0 + Y1) / 2;
const SQ = [[X0, Y0, 'Game 1: High catch'], [MX, Y0, 'Game 2: Hip pass'], [X0, MY, 'Game 3: Bounce pass'], [MX, MY, 'Game 4: Hand pass']];
const KIND = ['throw', 'hand', 'hand', 'hand'], LAB = ['High catch', 'Hip pass', 'Bounce pass', 'Hand pass'];
const R = 92, DUR = 9.6, STEP = 1.2;
const players = {}, segs = {}, balls = [];
const pt = (cx, cy, a) => [Math.round(cx + R * Math.cos(a)), Math.round(cy + R * Math.sin(a))];
SQ.forEach(([sx, sy], s) => {
  const cx = sx + 160, cy = sy + 165, a0 = s * 0.7, w = (s % 2 ? -1 : 1) * 0.55;
  for (let k = 0; k < 3; k++) {
    const id = `R${s}${k}`, wid = `W${s}${k}`, a = a0 + k * 2.094;
    const [x, y] = pt(cx, cy, a);
    players[id] = ['red', x, y, ''];
    const [wx, wy] = pt(cx, cy, a + 0.55 * Math.sign(w));
    players[wid] = ['white', Math.round(cx + (wx - cx) * 0.55), Math.round(cy + (wy - cy) * 0.55), ''];
    segs[id] = []; segs[wid] = [];
    for (let t = 0; t < DUR; t += 1.0) {
      const p = pt(cx, cy, a + w * (t + 1)), q = pt(cx, cy, a + w * (t + 1) + 0.55 * Math.sign(w));
      segs[id].push([t, t + 1.0, p]);
      segs[wid].push([t + 0.15, t + 1.15, [Math.round(cx + (q[0] - cx) * 0.55), Math.round(cy + (q[1] - cy) * 0.55)]]);
    }
  }
  const moves = [];
  let from = 0;
  for (let i = 0, t = 0.4 + s * 0.25; t + 0.7 < DUR - 0.3; i++, t += STEP) {
    const to = (from + 1) % 3;
    moves.push([`R${s}${from}`, `R${s}${to}`, +t.toFixed(2), +(t + 0.7).toFixed(2), KIND[s], i === 0 ? LAB[s] : '']);
    from = to;
  }
  balls.push({ at: `R${s}0`, moves });
});
const SPEC = {
  title: '3 v 3 Handling Games', sub: 'Four squares, four touches', code: 'Football',
  view: [0, 150, 760], gap: 44,
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }, { line: [MX, Y0, MX, Y1] }, { line: [X0, MY, X1, MY] },
    ...SQ.map(([sx, sy, t]) => ({ text: [sx + 160, sy + 26, t] }))],
  discs: [[X0, Y0], [MX, Y0], [X1, Y0], [X0, MY], [MX, MY], [X1, MY], [X0, Y1], [MX, Y1], [X1, Y1]],
  players, segs, balls, dur: DUR,
  steps: ['3 v 3 in each 20 m square, 90 seconds a game', 'Square 1: high throw, high catch', 'Square 2: hip pass; square 3: bounce pass',
    'Square 4: hand pass', 'Receivers run onto every pass; white press and win it back'],
  stepStart: [0, 0.4, 0.65, 1.15, 2.5],
  notes: [[0, 'Four 20 m squares'], [0.4, 'High catch'], [0.65, 'Hip pass'], [0.9, 'Bounce pass'], [1.15, 'Hand pass'], [3, 'Keep moving']],
  flashes: [],
};
