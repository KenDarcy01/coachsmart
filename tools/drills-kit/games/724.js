// 724 30 Metre Pass Game (Clontarf football, from Mick Bohan's games document, upload 2026-12-14).
// 8 v 8 on a big pitch. A score is a 30 m kick pass caught clean. Hand pass and carry to work into position;
// receivers get away from their marker. White mark goal side and try to win it.
const X0 = 50, X1 = 710, Y0 = 170, Y1 = 900;
const R = { R1: [150, 780], R2: [300, 720], R3: [460, 760], R4: [620, 700], R5: [200, 520], R6: [400, 560], R7: [580, 460], R8: [330, 330] };
const players = {};
for (const [k, [x, y]] of Object.entries(R)) { players[k] = ['red', x, y, '']; players['W' + k.slice(1)] = ['white', x + 40, y - 46, '']; }
const segs = {
  R2: [[0.2, 1.2, [320, 660]], [1.2, 2.2, [360, 620]]],
  R6: [[0.8, 1.8, [440, 600]], [1.8, 2.8, [470, 580]]],
  R8: [[1.6, 2.6, [260, 380]], [2.6, 3.6, [200, 300]], [3.6, 4.6, [170, 260]]],
  R5: [[1.6, 2.6, [240, 470]], [2.6, 4.0, [300, 420]]],
  R7: [[3.8, 4.8, [560, 380]], [4.8, 6.0, [600, 300]], [6.0, 7.0, [620, 260]]],
  R1: [[3.6, 4.6, [180, 640]], [4.6, 5.6, [230, 520]]],
};
for (const [k, ss] of Object.entries(segs)) segs['W' + k.slice(1)] = ss.map(([t0, t1, ...p]) => [t0 + 0.3, t1 + 0.35, ...p.map(([x, y]) => [x + 40, y - 40])]);
const SPEC = {
  title: '30 Metre Pass Game', sub: 'Score with a 30 m pass caught clean', code: 'Football',
  view: [0, 150, 760], gap: 50,
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }],
  discs: [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]],
  players, segs,
  balls: [{ at: 'R2', moves: [['R2', 'R6', 1.2, 1.6, 'hand', 'Work it'], ['R6', 'R8', 2.6, 3.5, 'kick', '30 m pass'],
    ['R8', 'R5', 3.9, 4.3, 'hand', ''], ['R5', 'R7', 4.3, 5.2, 'kick', '30 m pass']] }],
  dur: 6.6,
  steps: ['8 v 8: a score is a 30 m kick pass caught clean', 'Hand pass and carry to work into position', 'Receivers get away from their marker into space', 'Kick it long; catch it clean to score', 'Play to a set score or a time limit'],
  stepStart: [0, 1.2, 1.6, 2.6, 5.2],
  notes: [[0, '8 v 8'], [1.2, 'Work it'], [2.6, '30 m pass'], [3.5, 'Caught clean: score'], [4.3, 'Again']],
  flashes: [[3.5, 'Score!'], [5.2, 'Score!']],
};
