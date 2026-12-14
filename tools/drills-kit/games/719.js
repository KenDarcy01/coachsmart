// 719 Create Space Game (Clontarf football, from an uploaded games document 2026-12-14).
// 40 m x 20 m pitch, posts and a keeper at each end, four stations of attacker/defender pairs round the pitch,
// ball with an attacker on the 45 (bottom). He runs the ball in; on the signal one pair from each station joins: 4 v 4.
// Red attack the top posts and look to create space down the middle; white track and win it back.
const X0 = 60, X1 = 700, Y0 = 180, Y1 = 880, GX = 380;
const post = (y, d) => [{ line: [GX - 40, y, GX + 40, y], solid: true }, { line: [GX - 40, y + d * 34, GX - 40, y], solid: true }, { line: [GX + 40, y + d * 34, GX + 40, y], solid: true }];
const SPEC = {
  title: 'Create Space Game', sub: '4 v 4: make space down the middle', code: 'Football',
  view: [0, 150, 760],
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }, ...post(Y0, -1), ...post(Y1, 1)],
  discs: [[150, 230], [96, 470], [664, 610], [600, 840], [GX, 800]],
  players: {
    GK1: ['white', GX, Y0 + 34, 'GK'], GK2: ['white', GX, Y1 - 34, 'GK'],
    A: ['red', GX, 750, ''],
    R1: ['red', 200, 240, ''], W1: ['white', 262, 240, ''],
    R2: ['red', 110, 420, ''], W2: ['white', 110, 482, ''],
    R3: ['red', 640, 650, ''], W3: ['white', 640, 588, ''],
    R4: ['red', 520, 820, ''], W4: ['white', 560, 760, ''],
  },
  segs: {
    A: [[0.2, 1.6, [GX, 620]], [1.6, 3.4, [430, 540], [480, 470]], [3.4, 5.6, [520, 400], [540, 330]]],
    R2: [[1.2, 2.4, [200, 500], [250, 560]], [2.4, 4.4, [240, 480], [200, 400]], [4.4, 6.2, [180, 330]]],
    W2: [[1.4, 2.6, [210, 450], [250, 500]], [2.6, 4.6, [240, 430], [210, 360]], [4.6, 6.4, [200, 290]]],
    R3: [[1.2, 3.0, [580, 560], [600, 450]], [3.0, 4.8, [580, 380], [560, 320]], [4.8, 6.4, [580, 290]]],
    W3: [[1.4, 3.2, [560, 500], [570, 400]], [3.2, 5.0, [540, 340], [520, 290]], [5.0, 6.6, [530, 260]]],
    R1: [[1.2, 2.8, [250, 330], [300, 450]], [2.8, 3.6, [330, 470]], [3.6, 5.2, [360, 400], [370, 320]], [5.2, 6.4, [380, 270]]],
    W1: [[1.4, 3.0, [290, 300], [320, 380]], [3.0, 4.6, [340, 360]], [4.6, 6.4, [330, 300], [320, 250]]],
    R4: [[1.2, 3.0, [480, 700], [440, 600]], [3.0, 4.8, [420, 520], [450, 450]], [4.8, 6.2, [470, 400]]],
    W4: [[1.4, 3.2, [500, 680], [470, 580]], [3.2, 5.0, [460, 500], [480, 430]], [5.0, 6.4, [490, 370]]],
    GK1: [[5.0, 5.6, [GX - 18, Y0 + 34]], [5.6, 6.4, [GX, Y0 + 34]]],
  },
  balls: [{ at: 'A', moves: [['A', 'R2', 2.0, 2.6, 'kick', 'Kick it in'], ['R2', 'R1', 3.2, 3.7, 'hand', 'Inside'],
    ['R1', 'A', 4.3, 4.8, 'hand', 'Draw and pop'], ['A', 'R1', 5.0, 5.4, 'hand', 'Back inside'], ['R1', [GX + 6, Y0 + 8], 5.8, 6.3, 'shot', 'Goal']] }],
  dur: 7.2,
  steps: ['Attacker on the 45 runs the ball in or kicks it', 'On the signal one pair from each station joins: 4 v 4', 'Wide men hold the lines and stretch the defence',
    'Give-and-go to open the middle', 'Finish for a goal; a point only after 10 to 15 seconds', 'Turnover: white counter attack the goal on the 45'],
  stepStart: [0, 1.2, 2.0, 3.2, 5.6, 6.5],
  notes: [[0, 'Four stations, ball on the 45'], [1.2, 'One pair from each station'], [2.0, 'Kick it in'], [3.2, 'Inside'], [4.3, 'Give-and-go'], [5.8, 'Goal']],
  flashes: [[6.3, 'Goal!']],
};
