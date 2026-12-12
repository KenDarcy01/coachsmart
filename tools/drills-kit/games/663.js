// 663 Crossing and Finishing (soccer starter set, no club). Same layout as the original card: the penalty area and
// goal with a keeper, a cone out on the left wing with the wide player below it, and two strikers outside the box.
// The wide player dribbles down the wing to the cone and crosses; the strikers attack the near and far post and the
// near-post runner finishes first time.
const S_ = 0.4, M = (x, y) => [20 + x * S_, 110 + y * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const Ln = (a, b) => ({ line: [...M(...a), ...M(...b)], solid: true });
const SPEC = {
  title: 'Crossing and Finishing', sub: 'Wide player crosses, strikers attack near and far post', code: 'Soccer', feet: true,
  view: [0, 90, 760],
  field: [Ln([0, 330], [1800, 330]), Ln([278, 330], [278, 1013]), Ln([1713, 330], [1713, 1013]), Ln([278, 1013], [1713, 1013])],
  cones: MP([[95, 680]]),
  goals: [[...M(995, 330), 'up', 236]],
  spare: MP([[160, 1720], [200, 1740]]),
  players: { W: ['red', ...M(88, 1635), 'W'], S1: ['red', ...M(805, 1490), 'S'], S2: ['red', ...M(1235, 1588), 'S'], GK: ['white', ...M(995, 477), 'GK'] },
  segs: {
    W: [seg(0.3, 2.7, [150, 1300], [200, 900], [210, 740]), seg(2.7, 5.4, [240, 620], [280, 560])],
    S1: [seg(0.9, 3.5, [780, 1150], [760, 800], [800, 560]), seg(3.5, 3.8, [810, 510]), seg(3.8, 5.4, [840, 470])],
    S2: [seg(0.9, 3.6, [1240, 1200], [1220, 800], [1190, 620]), seg(3.6, 5.4, [1150, 540])],
    GK: [seg(2.4, 3.5, [1010, 450]), seg(3.5, 3.8, [960, 420]), seg(3.8, 5.4, [990, 460])],
  },
  balls: [{ at: 'W', moves: [['W', 'W', 0.3, 2.7, 'solo', 'Down the wing'], ['W', 'S1', 2.7, 3.5, 'kick', 'Cross'], ['S1', P(740, 290), 3.5, 3.8, 'shot', 'First time!']] }],
  dur: 5.8,
  steps: ['A wide player on the wing, 2 strikers outside the box, a keeper in goal', 'The wide player dribbles down the wing to the cone',
    'Both strikers attack the box: one to the near post, one to the far post', 'The wide player crosses', 'Finish first time, then the other wing goes'],
  stepStart: [0, 0.3, 0.9, 2.7, 3.5], lineNo: [1, 2, 3, 4, 5],
  notes: [[0, 'Half a pitch'], [0.3, 'Attack the space at speed'], [0.9, 'Time your runs, don\'t arrive too early'], [2.7, 'Cross in front of the keeper'], [3.5, 'Attack the ball'], [4.2, 'Next go from the other wing']],
  flashes: [[3.8, 'Goal!']],
};
