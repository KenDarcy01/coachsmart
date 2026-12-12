// 497 Pot The Ball (kids' football/hurling). Old card turned upright: a 25m grid with 6 small goals round the edge
// (like the pockets on a pool table), the coach with the balls at one end. 5 v 5; the coach throws the ball in.
// Score in any goal; once a team has scored in a goal they can't use that goal again.
const s = 0.72, M = (x, y) => [380 + (y - 434) * s, 500 + (x - 590) * s];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const SPEC = {
  title: 'Pot The Ball', sub: 'Score in any goal, but each goal only once', code: 'Football',
  view: [-30, 60, 820],
  field: [{ rect: [M(125, 123)[0], M(125, 123)[1], M(1055, 745)[0], M(1055, 745)[1]] }],
  discs: MP([[125, 123], [1055, 123], [125, 745], [1055, 745], [205, 123], [520, 123], [675, 123], [945, 123], [205, 745], [520, 745], [685, 745], [945, 745], [125, 198], [125, 657], [1055, 198], [1055, 668]]),
  goals: [[...M(367, 123), 'left'], [...M(832, 123), 'left'], [...M(367, 745), 'right'], [...M(832, 745), 'right'], [...M(125, 418), 'up'], [...M(1055, 430), 'down']],
  spare: MP([[20, 610], [20, 650], [55, 640], [55, 680], [20, 690]]),
  players: {
    G1: ['red', ...M(897, 585), 1], G2: ['red', ...M(263, 337), 2], G3: ['red', ...M(607, 187), 3], G4: ['red', ...M(665, 395), 4], G5: ['red', ...M(367, 555), 5],
    W1: ['white', ...M(441, 603), 1], W2: ['white', ...M(413, 320), 2], W3: ['white', ...M(735, 207), 3], W4: ['white', ...M(797, 645), 4], W5: ['white', ...M(820, 382), 5],
    C: ['coach', ...M(72, 560), 'C'],
  },
  segs: {
    G2: [seg(0.3, 0.9, [300, 330]), seg(0.9, 1.5, [360, 322]), seg(1.5, 4.5, [420, 300], [470, 330]), seg(4.5, 8.5, [400, 360], [330, 330])],
    G4: [seg(0.3, 1.9, [600, 410], [540, 425]), seg(1.9, 2.6, [610, 500]), seg(2.6, 8.5, [700, 560], [760, 500], [640, 420], [520, 360])],
    G1: [seg(0.3, 3.0, [860, 560], [800, 600]), seg(3.0, 3.5, [790, 680]), seg(3.5, 8.5, [760, 640], [700, 560], [620, 480])],
    G3: [seg(0.3, 4.0, [640, 240], [700, 300]), seg(4.0, 6.7, [620, 260], [480, 210]), seg(6.7, 8.5, [430, 170])],
    G5: [seg(0.3, 4.0, [450, 560], [560, 600]), seg(4.0, 8.5, [470, 480], [360, 430], [300, 450])],
    W1: [seg(0.3, 3.0, [500, 560], [580, 540]), seg(3.0, 8.5, [660, 600], [600, 480], [520, 420], [470, 400])],
    W2: [seg(0.3, 1.5, [380, 300]), seg(1.5, 4.6, [340, 360], [280, 390]), seg(4.6, 5.2, [300, 380]), seg(5.2, 5.8, [360, 330]), seg(5.8, 8.5, [420, 260], [400, 210])],
    W3: [seg(0.3, 5.0, [700, 260], [620, 240]), seg(5.0, 5.8, [520, 238]), seg(5.8, 6.2, [450, 228]), seg(6.2, 6.7, [405, 178]), seg(6.7, 8.5, [470, 220], [560, 260])],
    W4: [seg(0.3, 3.5, [860, 640], [860, 690]), seg(3.5, 8.5, [800, 620], [720, 560], [680, 500])],
    W5: [seg(0.3, 3.0, [760, 420], [720, 470]), seg(3.0, 8.5, [660, 420], [560, 340], [520, 300])],
  },
  balls: [
    { at: 'C', moves: [['C', 'G2', 0.3, 0.9, 'throw', 'Coach throws it in'], ['G2', 'G4', 1.5, 1.9, 'hand'], ['G4', 'G1', 2.6, 3.0, 'hand'], ['G1', P(832, 752), 3.5, 3.9, 'shot', 'Goal!']] },
    { at: P(55, 680), from: 4.3, moves: [[P(55, 680), 'C', 4.3, 4.5, 'solo'], ['C', 'W2', 4.6, 5.2, 'throw', 'Next ball in'], ['W2', 'W3', 5.8, 6.2, 'hand'], ['W3', P(367, 115), 6.7, 7.1, 'shot', 'Goal!']] },
  ],
  bubbles: [['G1', 4.0, 5.6, 'Green: this goal is used'], ['W3', 7.2, 8.6, 'White: this goal is used']],
  dur: 8.8,
  steps: ['A 25m grid with 6 small goals round the edge, like a pool table', '5 v 5: the coach throws the ball in', 'Pass and move to find a free goal',
    'Score in any goal: 1 point', 'Once your team scores in a goal, you can\'t use it again', 'Every score, the coach throws in another ball'],
  stepStart: [0, 0.3, 1.5, 3.9, 4.0, 4.6], lineNo: [1, 2, 3, 4, 5, 6],
  notes: [[0, 'Like the pockets on a pool table'], [0.3, 'Coach throws it in'], [1.5, 'Hand pass and move'], [3.5, 'Strike on the run'], [4.0, 'That goal is used for green'],
    [4.6, 'Next ball in straight away'], [5.8, 'White break'], [7.1, 'White can\'t use that goal again']],
  flashes: [[3.9, 'Goal! 1 point'], [7.1, 'Goal! 1 point']],
};
