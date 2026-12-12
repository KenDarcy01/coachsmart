// 661 Shooting from the Edge (soccer starter set, no club). Same layout as the original card: penalty area and goal
// with a keeper, a cone each side 10 m outside the box with players 1 (left) and 2 (right), player 3 deeper with the
// balls. 3 passes to 1, 2 runs from the right cone to the edge of the box, 1 passes into the run, 2 shoots first time.
// Then everyone rotates one place.
const S_ = 0.4, M = (x, y) => [20 + x * S_, 120 + y * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const R = (a, b) => ({ rect: [...M(...a), ...M(...b)], solid: true });
const SPEC = {
  title: 'Shooting from the Edge', sub: 'Pass, run onto it at the edge of the box, shoot', code: 'Soccer', feet: true,
  view: [0, 110, 760],
  field: [{ line: [...M(85, 175), ...M(1715, 175)], solid: true }, { line: [...M(345, 175), ...M(345, 877)], solid: true }, { line: [...M(1455, 175), ...M(1455, 877)], solid: true },
    { line: [...M(345, 877), ...M(1455, 877)], solid: true }, { line: [...M(640, 175), ...M(640, 397)], solid: true }, { line: [...M(1158, 175), ...M(1158, 397)], solid: true },
    { line: [...M(640, 397), ...M(1158, 397)], solid: true }],
  cones: MP([[530, 1355], [1270, 1355]]),
  goals: [[...M(900, 175), 'up', 184]],
  spare: MP([[1000, 1690], [1050, 1720]]),
  players: { P1: ['red', ...M(530, 1210), 1], P2: ['red', ...M(1268, 1210), 2], P3: ['red', ...M(900, 1580), 3], GK: ['white', ...M(900, 470), 'GK'] },
  segs: {
    P3: [seg(0.3, 0.5, [900, 1560]), seg(3.2, 6.6, [700, 1450], [560, 1320], [530, 1210])],
    P1: [seg(0.4, 0.9, [560, 1170]), seg(0.9, 1.5, [610, 1130]), seg(3.2, 6.6, [800, 1250], [1100, 1260], [1268, 1210])],
    P2: [seg(0.6, 1.4, [1220, 1100], [1160, 1010]), seg(1.4, 2.1, [1110, 930]), seg(2.1, 2.5, [1080, 880]), seg(2.5, 6.6, [1150, 1000], [1100, 1350], [960, 1560], [900, 1600])],
    GK: [seg(1.6, 2.3, [960, 440]), seg(2.3, 2.6, [1010, 400]), seg(2.6, 6.6, [960, 450], [900, 470])],
  },
  balls: [
    { at: 'P3', hideAfter: 3.2, moves: [['P3', 'P1', 0.3, 0.9, 'pass', 'Pass to 1'], ['P1', 'P1', 0.9, 1.5, 'solo'], ['P1', 'P2', 1.5, 2.1, 'pass', 'Into the run'], ['P2', P(790, 140), 2.1, 2.5, 'shot', 'First time!']] },
    { at: P(1000, 1690), from: 6.2, moves: [[P(1000, 1690), 'P2', 6.2, 6.6, 'solo']] },
  ],
  dur: 7.2,
  steps: ['Players 1 and 2 at the cones outside the box, 3 behind with the balls, a keeper in goal', 'Player 3 passes to Player 1 at the left cone',
    'Player 2 runs from the right cone to the edge of the box', 'Player 1 passes into Player 2\'s run', 'Player 2 shoots first time or after one touch', 'Rotate one place after each shot'],
  stepStart: [0, 0.3, 0.6, 1.5, 2.1, 3.0], lineNo: [1, 2, 3, 4, 5, 6],
  notes: [[0, 'Box and 10 m outside it'], [0.3, 'Firm pass on the ground'], [0.6, 'Time the run'], [1.5, 'Pass in front of the runner'], [2.1, 'Strike across the keeper'], [3.0, '3 to 1, 1 to 2, 2 to 3']],
  flashes: [[2.5, 'Goal!']],
};
