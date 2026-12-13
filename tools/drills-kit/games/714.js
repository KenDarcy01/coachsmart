// 714 Give & Go Shooting (Clontarf football, from an uploaded session plan 2026-12-13). Original card: posts at the
// top, three lanes side by side, each with a cone 30 m out (3, yellow on the card), one further out (1, red) and one
// behind it (2, blue). On the whistle 1 hand passes back to 2 and runs for goal, 2 kicks in to 3, 3 catches and hand
// passes to 1 running in, 1 shoots; first team to score wins. Rotate 1 to 3, 3 to 2, 2 to 1.
const LANES = [[200, 0.2], [380, 0], [560, 0.35]];
const Y3 = 400, Y1 = 640, Y2 = 770, GX = 380, GY = 175;
const players = {}, segs = {}, balls = [], discs = [];
LANES.forEach(([x, d], i) => {
  const k = 'abc'[i];
  players['p1' + k] = ['red', x, Y1, '1'];
  players['p2' + k] = ['red', x, Y2, '2'];
  players['p3' + k] = ['red', x, Y3, '3'];
  discs.push([x - 34, Y1 + 12], [x - 34, Y2 + 12], [x - 34, Y3 + 12]);
  const aim = [GX + (x - GX) * 0.12, GY - 8];
  segs['p1' + k] = [[0.9 + d, 3.5 + d, [x + 22, 590], [x + 34, 480], [x + 24, 430]], [3.5 + d, 4.4 + d, [x + 6, 405], [x, Y3]]];
  segs['p2' + k] = [[0.95 + d, 2.3 + d, [x, 735], [x, 700]], [4.3 + d, 5.4 + d, [x, Y1]]];
  segs['p3' + k] = [[1.9 + d, 2.75 + d, [x - 18, 445], [x - 26, 470]], [2.75 + d, 3.3 + d, [x - 34, 492]],
    [4.4 + d, 6.3 + d, [x - 58, 620], [x - 20, 730], [x, Y2]]];
  balls.push({ at: 'p1' + k, moves: [
    ['p1' + k, 'p2' + k, 0.5 + d, 1.0 + d, 'hand', i === 1 ? 'Hand pass' : ''],
    ['p2' + k, 'p3' + k, 1.55 + d, 2.6 + d, 'kick', i === 1 ? 'Kick in' : ''],
    ['p3' + k, 'p1' + k, 2.75 + d, 3.15 + d, 'hand', i === 1 ? 'Give' : ''],
    ['p1' + k, aim, 3.45 + d, 4.15 + d, 'shot', i === 1 ? 'Shoot!' : ''],
  ] });
});
const SPEC = {
  title: 'Give & Go Shooting', sub: 'Three teams race to score', code: 'Football',
  view: [0, 110, 760],
  field: [{ line: [0, GY + 12, 760, GY + 12], solid: true }, { line: [GX - 40, GY, GX + 40, GY], solid: true },
    { line: [GX - 40, GY - 24, GX - 40, GY + 12], solid: true }, { line: [GX + 40, GY - 24, GX + 40, GY + 12], solid: true },
    { rect: [GX - 70, GY + 12, GX + 70, GY + 62], solid: true }],
  discs, players, segs, balls,
  dur: 7.2,
  steps: ['On the whistle, 1 hand passes back to 2 and sets off for goal', '2 kicks a long ball in to 3',
    '3 comes to meet it, catches on the run and gives it to 1', '1 takes it at pace and shoots: first team to score wins',
    'Rotate: 1 to cone 3, 3 to cone 2, 2 to cone 1'],
  stepStart: [0, 1.55, 2.6, 3.45, 4.4],
  lineNo: [1, 2, 3, 4, 5],
  notes: [[0, 'Three teams of three, one per lane'], [0.5, 'Whistle: 1 gives it back to 2'], [1.55, '2 kicks in to 3'],
    [2.6, '3 catches on the run, gives to 1'], [3.45, '1 shoots on the run'], [4.4, 'Rotate cones, next whistle']],
  flashes: [[4.1, 'First to score wins!']],
};
