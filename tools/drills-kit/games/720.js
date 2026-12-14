// 720 Attack and Defence Shape Game (Clontarf football, from an uploaded games document 2026-12-14).
// Big pitch, posts and a keeper at each end, cones marking the wide channels. Two even teams: red attack the top
// posts with width and depth (runs of width, swings, a double swing); white press in shape, pass on horizontal
// runs and track vertical runs. One pass away touch tight, two passes away out in front.
const X0 = 50, X1 = 710, Y0 = 170, Y1 = 900, GX = 380;
const post = (y, d) => [{ line: [GX - 40, y, GX + 40, y], solid: true }, { line: [GX - 40, y + d * 34, GX - 40, y], solid: true }, { line: [GX + 40, y + d * 34, GX + 40, y], solid: true }];
const R = { R1: [110, 520], R2: [650, 520], R3: [250, 640], R4: [510, 640], R5: [GX, 740], R6: [GX, 470], R7: [230, 380], R8: [530, 380] };
const players = { GK1: ['white', GX, Y0 + 34, 'GK'], GK2: ['red', GX, Y1 - 34, 'GK'] };
for (const [k, [x, y]] of Object.entries(R)) {
  players[k] = ['red', x, y, ''];
  const w = 'W' + k.slice(1);
  players[w] = ['white', Math.round(x + (GX - x) * 0.18), y - 62, ''];
}
const segs = {
  R5: [[0.2, 1.4, [GX, 690]], [1.4, 2.4, [430, 650]]],
  R4: [[0.6, 1.6, [540, 600]], [1.6, 3.0, [600, 560], [630, 500]]],
  R2: [[1.2, 2.6, [670, 460], [640, 400]], [2.6, 4.2, [560, 330]]],
  R8: [[2.0, 3.4, [470, 400], [420, 450]], [3.4, 4.8, [330, 420], [260, 340]]],
  R6: [[3.0, 4.4, [430, 420], [460, 340]], [4.4, 5.6, [440, 280]]],
  R1: [[2.4, 4.0, [140, 440], [170, 360]], [4.0, 5.6, [220, 290]]],
  R7: [[3.6, 5.0, [300, 330], [350, 290]], [5.0, 6.2, [370, 250]]],
  R3: [[1.0, 2.6, [270, 580]], [2.6, 4.4, [300, 500]]],
};
// White mirror their man goal side, a beat later (track vertical runs, pass on horizontal ones).
for (const [k, ss] of Object.entries(segs)) {
  const w = 'W' + k.slice(1);
  segs[w] = ss.map(([t0, t1, ...pts]) => [t0 + 0.25, t1 + 0.3, ...pts.map(([x, y]) => [Math.round(x + (GX - x) * 0.18), y - 58])]);
}
segs.GK1 = [[5.2, 5.8, [GX + 16, Y0 + 34]], [5.8, 6.6, [GX, Y0 + 34]]];
const SPEC = {
  title: 'Attack and Defence Shape Game', sub: 'Width, depth and pressing in shape', code: 'Football',
  view: [0, 150, 760],
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }, { line: [X0, 535, X1, 535] }, ...post(Y0, -1), ...post(Y1, 1)],
  discs: [[60, 450], [700, 450], [160, 640], [600, 640]],
  players, segs,
  balls: [{ at: 'R5', moves: [['R5', 'R4', 1.4, 1.9, 'hand', 'Work it'], ['R4', 'R2', 2.8, 3.5, 'kick', 'Width'],
    ['R2', 'R8', 4.0, 4.6, 'hand', 'Swing back'], ['R8', 'R7', 4.8, 5.3, 'hand', 'Double swing'], ['R7', [GX - 6, Y0 - 40], 5.6, 6.3, 'shot', 'Point']] }],
  dur: 7.2, gap: 52,
  steps: ['Two even teams; red attack the top posts', 'Attack with depth and width: runs of width with pace', 'Swing it back inside, then a double swing',
    'White press in shape: one pass away touch tight, two passes away out in front', 'Finish the move; coaches stop it to fix body shape and lines'],
  stepStart: [0, 1.4, 4.0, 4.2, 5.6],
  notes: [[0, 'Even teams, cones mark the channels'], [1.4, 'Work it'], [2.8, 'Kick it wide'], [4.0, 'Swing'], [4.8, 'Double swing'], [5.6, 'Point']],
  flashes: [[6.3, 'Point!']],
};
