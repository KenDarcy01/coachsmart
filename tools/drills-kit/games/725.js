// 725 Game of 21 (Clontarf football, from Mick Bohan's games document, upload 2026-12-14).
// Oval pitch, one set of posts in the middle, a 20 m semicircle each side. 6 v 6, first to 21 scores. Shoot only from
// outside the 20; players can't cross sides; they may go inside the semicircle on their side to get the ball back.
const CX = 380, CY = 560, RAD = 150;
const posts = [{ line: [CX - 40, CY, CX + 40, CY], solid: true }, { line: [CX - 40, CY - 34, CX - 40, CY + 34], solid: true }, { line: [CX + 40, CY - 34, CX + 40, CY + 34], solid: true }];
const players = {
  R1: ['red', 200, 300, ''], R2: ['red', 380, 250, ''], R3: ['red', 560, 300, ''],
  W1: ['white', 250, 360, ''], W2: ['white', 430, 330, ''], W3: ['white', 520, 370, ''],
  R4: ['red', 200, 820, ''], R5: ['red', 380, 870, ''], R6: ['red', 560, 820, ''],
  W4: ['white', 250, 760, ''], W5: ['white', 330, 790, ''], W6: ['white', 520, 750, ''],
};
const SPEC = {
  title: 'Game of 21', sub: 'First to 21 scores', code: 'Football',
  view: [0, 180, 760], gap: 52,
  field: [{ circle: [CX, CY, 330] }, { circle: [CX, CY, RAD], solid: true }, { line: [40, CY, 720, CY] }, ...posts],
  discs: [[50, CY], [710, CY]],
  players,
  segs: {
    R1: [[0.2, 1.0, [240, 320]], [1.0, 2.0, [300, 330]]], W1: [[0.4, 1.2, [270, 370]], [1.2, 2.2, [320, 380]]],
    R2: [[1.0, 2.0, [420, 300]], [2.0, 2.8, [450, 330]]], W2: [[1.2, 2.2, [440, 350]], [2.2, 3.0, [460, 380]]],
    R3: [[0.6, 1.8, [520, 330]]],
    R5: [[3.4, 4.4, [350, 820]], [4.4, 5.4, [320, 800]]], W5: [[3.6, 4.6, [340, 770]]],
    R4: [[4.0, 5.0, [240, 800]], [5.0, 6.0, [290, 770]]], W4: [[4.2, 5.4, [270, 740]]],
    R6: [[5.6, 6.6, [520, 790]], [6.6, 7.4, [490, 760]]], W6: [[5.8, 6.8, [500, 730]]],
  },
  balls: [{ at: 'R1', moves: [['R1', 'R2', 1.0, 1.4, 'hand', 'Quick release'], ['R2', [CX - 6, CY - 30], 2.2, 2.9, 'shot', 'Shoot from outside the 20'],
    [[CX - 6, CY - 30], 'R5', 2.9, 3.8, 'roll', 'Over to the far side'], ['R5', 'R4', 4.4, 4.8, 'hand', ''], ['R4', 'R6', 5.4, 6.0, 'hand', ''],
    ['R6', [CX + 6, CY + 30], 6.8, 7.4, 'shot', 'Score']] }],
  dur: 8.2,
  steps: ['6 v 6 round one set of posts; first to 21 scores', 'Work it and shoot from outside the 20 m line', 'Players stay on their own side; the ball can go over and back',
    'Go inside your semicircle to get the ball back, but no shooting from there', 'Extra scores for a block or a high catch'],
  stepStart: [0, 1.0, 2.9, 4.4, 6.8],
  notes: [[0, '20 m semicircle each side'], [1.0, 'Quick release'], [2.2, 'Shoot from outside the 20'], [2.9, 'Ball goes over'], [6.8, 'Score']],
  flashes: [[2.9, 'Point!'], [7.4, 'Point!']],
};
