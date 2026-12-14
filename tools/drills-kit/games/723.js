// 723 Attacking Set Up Game (Clontarf football, from Ken's Kildare Session 9 doc 2026-12-14).
// Half pitch, the defence drops everyone behind the ball round the arc. Attack: two wide men each side, one in the
// middle, the rest round the arc. One player takes a ball off a cone at halfway and sets up the attack: patience,
// in and out passes, hard runs down the wide channels, spot the 1 v 1, score.
const GX = 380, GY = 170;
const posts = [{ line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true }];
const D = [[300, 300], [460, 300], [GX, 380], [250, 440], [510, 440], [GX, 500], [200, 560], [560, 560], [GX, 610]];
const players = { GK: ['white', GX, GY + 34, 'GK'] };
D.forEach(([x, y], i) => { players['D' + i] = ['white', x, y, '']; });
Object.assign(players, {
  WL1: ['red', 90, 330, ''], WL2: ['red', 110, 520, ''], WR1: ['red', 670, 330, ''], WR2: ['red', 650, 520, ''],
  M: ['red', 430, 450, ''], A1: ['red', 250, 690, ''], A2: ['red', GX, 730, ''], A3: ['red', 510, 690, ''],
  S: ['red', 200, 860, ''],
});
const SPEC = {
  title: 'Attacking Set Up Game', sub: 'Breaking down a set-up defence', code: 'Football',
  view: [0, 120, 760],
  field: [{ rect: [40, GY, 720, 900], solid: true }, { line: [40, 330, 720, 330] }, ...posts],
  discs: [[200, 880], [290, 880], [380, 880], [470, 880], [560, 880], [70, 300], [690, 300], [80, 480], [680, 480]],
  players,
  segs: {
    S: [[0.2, 1.6, [210, 760]], [1.6, 3.0, [260, 720], [300, 700]]],
    A1: [[1.0, 1.9, [230, 650]], [1.9, 3.0, [190, 620]]],
    A2: [[1.8, 2.6, [GX, 690]], [2.6, 3.6, [420, 660]]],
    WR2: [[2.4, 3.6, [660, 460], [640, 380]], [3.6, 5.0, [600, 300], [540, 250]]],
    A3: [[2.8, 3.8, [560, 640]], [3.8, 5.0, [610, 560]]],
    M: [[3.6, 4.6, [470, 400]], [4.6, 5.8, [440, 300], [420, 260]]],
    D4: [[3.0, 4.2, [540, 420]], [4.2, 5.2, [560, 360]]], D7: [[3.0, 4.2, [590, 520]], [4.2, 5.4, [600, 440]]],
    D1: [[4.0, 5.0, [490, 290]], [5.0, 6.0, [470, 260]]], D2: [[4.4, 5.6, [420, 340]]],
    GK: [[5.0, 5.6, [GX + 18, GY + 34]], [5.6, 6.4, [GX, GY + 34]]],
  },
  balls: [{ at: 'S', moves: [['S', 'A1', 1.6, 2.0, 'hand', 'Set it up'], ['A1', 'A2', 2.4, 2.9, 'hand', 'Patience'], ['A2', 'A3', 3.0, 3.5, 'hand', ''],
    ['A3', 'WR2', 3.8, 4.4, 'kick', 'In to the wide man'], ['WR2', 'M', 4.8, 5.2, 'hand', 'Out and in'], ['M', [GX - 4, GY - 40], 5.6, 6.2, 'shot', 'Point']] }],
  dur: 7.0,
  steps: ['Defence drops everyone behind the ball; attack sets up wide, middle and round the arc', 'One player takes a ball off a cone and sets up the attack',
    'Be patient: work it across the arc', 'Hard run down the wide channel, in and out passes', 'Spot the 1 v 1 and score; if turned over, react and get 5 back'],
  stepStart: [0, 0.2, 2.4, 3.6, 4.8],
  notes: [[0, 'Defence set up round the arc'], [1.6, 'Set it up'], [2.4, 'Patience'], [3.8, 'Wide channel'], [4.8, 'In and out'], [5.6, 'Point']],
  flashes: [[6.2, 'Point!']],
};
