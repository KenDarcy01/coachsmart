// 494 Numbers (kids' football/hurling). Old card turned upright: a channel out from the goal; defenders wait on the
// end line either side of the goal, attackers and the coach (with the balls) 35m out. The coach calls a number:
// that many defenders come out and that many attackers carry the ball in and try to score.
const M = (x, y) => [380 + (y - 245) * 1.2, 235 + (553 - x) * 1.2];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const SPEC = {
  title: 'Numbers', sub: 'Number called: attackers carry it in, defenders come out', code: 'Football',
  view: [-30, 100, 820],
  field: [{ rect: [M(548, 50)[0], M(548, 50)[1], M(88, 445)[0], M(88, 445)[1]] }],
  discs: MP([[548, 50], [548, 120], [548, 400], [548, 445], [88, 50], [88, 445], [320, 50], [320, 445]]),
  goals: [[...M(553, 258), 'up']],
  spare: MP([[20, 220], [20, 250], [35, 205]]),
  players: {
    A1: ['red', ...M(40, 328), 1], A2: ['red', ...M(72, 358), 2], A3: ['red', ...M(37, 147), 3], A4: ['red', ...M(66, 105), 4],
    D1: ['white', ...M(573, 340), 1], D2: ['white', ...M(618, 370), 2], D3: ['white', ...M(578, 165), 3], D4: ['white', ...M(612, 140), 4],
    C: ['coach', ...M(49, 233), 'C'],
  },
  segs: {
    A1: [seg(0.3, 0.8, [70, 322]), seg(0.8, 2.0, [250, 310]), seg(2.0, 3.0, [320, 300]), seg(5.0, 7.6, [150, 320], [40, 328])],
    A3: [seg(0.3, 2.4, [240, 170], [300, 182]), seg(2.4, 3.0, [372, 205]), seg(3.0, 3.8, [430, 215]), seg(5.0, 7.6, [200, 160], [37, 147])],
    A2: [seg(0.3, 3.4, [200, 400], [330, 392], [372, 370]), seg(3.4, 4.0, [450, 332]), seg(4.0, 4.6, [490, 310]), seg(5.0, 7.6, [300, 380], [72, 358])],
    D1: [seg(0.3, 2.2, [520, 330], [420, 320]), seg(2.2, 3.0, [350, 298]), seg(3.0, 4.6, [400, 280]), seg(5.0, 7.6, [573, 340])],
    D3: [seg(0.3, 2.6, [520, 175], [430, 195]), seg(2.6, 3.2, [400, 210]), seg(3.2, 4.6, [440, 240]), seg(5.0, 7.6, [578, 165])],
    D2: [seg(0.3, 2.8, [560, 380], [470, 392]), seg(2.8, 3.6, [440, 368]), seg(3.6, 4.6, [470, 330]), seg(5.0, 7.6, [618, 370])],
  },
  balls: [{ at: 'C', moves: [['C', 'A1', 0.35, 0.8, 'hand', 'Ball in'], ['A1', 'A1', 0.8, 2.0, 'solo'], ['A1', 'A3', 2.0, 2.4, 'hand'], ['A3', 'A2', 3.0, 3.4, 'hand', 'Switch it'],
    ['A2', [...M(556, 262)], 4.0, 4.4, 'shot', 'Goal'], [[...M(556, 262)], [...M(556, 262)], 4.4, 4.5, 'solo']] }],
  dur: 8.0,
  steps: ['A channel out from the goal: defenders on the end line, attackers and coach 35m out', 'Coach calls a number: "3!"',
    'That many attackers carry the ball in and try to score', 'The same number of defenders come out to stop them', 'Score: 1 point to the attackers; turnover: 1 point to the defenders', 'Swap attackers and defenders after a few turns'],
  stepStart: [0, 0.1, 0.4, 1.4, 4.4, 5.6], lineNo: [1, 2, 3, 4, 5, 6],
  notes: [[0, 'Defenders either side of the goal'], [0.1, '"3!"'], [0.4, 'Ball in to the first attacker'], [2.0, 'Hand pass before the defender gets there'], [3.0, 'Switch it to the free player'],
    [4.0, 'Shot on the run'], [4.4, 'Goal: 1 point'], [5.0, 'Jog back, next call']],
  flashes: [[0.1, '3!'], [4.4, 'Goal! 1 point']],
};
