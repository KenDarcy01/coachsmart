// 458 Shush! (kids' football/hurling). Old card turned upright: a small-sided pitch with a goal at each end, 6 v 6.
// Normal game, then the coach brings in the Shush rule: no calling for the ball. Call and it's a free to the other side.
const S_ = 1.3, M = (x, y) => [380 - (y - 254) * S_, 480 + (x - 333) * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const SPEC = {
  title: 'Shush!', sub: 'No calling for the ball: look up and find the free player', code: 'Football',
  view: [-20, 80, 800],
  field: [{ rect: [...M(58, 423).slice(0, 1), ...M(58, 423).slice(1), ...M(608, 85)] }],
  discs: MP([[58, 85], [190, 85], [370, 85], [608, 85], [58, 423], [190, 423], [370, 423], [608, 423]]),
  goals: [[...M(58, 254), 'up'], [...M(608, 254), 'down']],
  players: {
    R1: ['red', ...M(233, 165), 1], R2: ['red', ...M(372, 318), 2], R3: ['red', ...M(490, 264), 3], R4: ['red', ...M(173, 314), 4], R5: ['red', ...M(318, 196), 5], R6: ['red', ...M(474, 155), 6],
    W1: ['white', ...M(207, 197), 1], W2: ['white', ...M(366, 270), 2], W3: ['white', ...M(476, 302), 3], W4: ['white', ...M(199, 356), 4], W5: ['white', ...M(357, 170), 5], W6: ['white', ...M(507, 133), 6],
    C: ['coach', ...M(330, 450), 'C'],
  },
  segs: {
    R2: [seg(0.4, 1.0, [340, 330]), seg(1.0, 3.4, [320, 340], [270, 320], [230, 300]), seg(3.4, 7.6, [210, 290], [200, 280])],
    R5: [seg(0.6, 1.4, [290, 215]), seg(1.4, 2.0, [250, 230]), seg(2.0, 4.0, [215, 245], [190, 260]), seg(4.0, 7.6, [200, 250])],
    R1: [seg(0.6, 2.4, [215, 168], [200, 172]), seg(2.4, 3.0, [150, 195]), seg(3.0, 3.7, [105, 228]), seg(3.7, 4.2, [92, 245]), seg(4.2, 7.6, [120, 220], [150, 200])],
    R4: [seg(0.6, 3.0, [160, 305], [150, 295]), seg(3.0, 3.4, [140, 290]), seg(3.4, 4.0, [120, 285]), seg(4.0, 6.4, [150, 320], [180, 345]), seg(6.4, 7.0, [145, 318]), seg(7.0, 7.6, [180, 300])],
    R3: [seg(0.4, 4.4, [420, 240], [330, 250]), seg(4.4, 7.6, [300, 270])],
    R6: [seg(0.4, 4.4, [400, 130], [300, 140]), seg(4.4, 7.6, [260, 150])],
    W1: [seg(0.6, 2.4, [190, 185]), seg(2.4, 4.2, [135, 215], [112, 250]), seg(4.2, 5.2, [80, 258]), seg(5.2, 7.6, [92, 270])],
    W5: [seg(0.4, 2.2, [300, 190], [262, 210]), seg(2.2, 4.0, [232, 238]), seg(4.0, 7.6, [240, 240])],
    W2: [seg(0.4, 3.0, [330, 300], [290, 292]), seg(3.0, 7.6, [270, 300])],
    W4: [seg(0.6, 3.4, [170, 335], [150, 315]), seg(3.4, 4.6, [135, 300]), seg(4.6, 5.6, [120, 335]), seg(5.6, 7.6, [125, 340])],
    W3: [seg(0.4, 4.4, [420, 290], [360, 275]), seg(4.4, 7.6, [330, 290])],
    W6: [seg(0.4, 4.4, [440, 160], [380, 190]), seg(4.4, 7.6, [350, 200])],
  },
  balls: [{ at: 'R2', moves: [['R2', 'R2', 0.4, 1.0, 'solo'], ['R2', 'R5', 1.0, 1.4, 'hand'], ['R5', 'R1', 2.0, 2.4, 'hand'], ['R1', 'R4', 3.0, 3.4, 'hand'],
    ['R4', 'R1', 3.6, 4.0, 'hand', 'Give and go'], ['R1', [M(52, 248)[0], M(52, 248)[1]], 4.15, 4.55, 'shot', 'Goal'],
    [[...M(52, 248)], 'W1', 4.9, 5.2, 'roll', ''], ['W1', [...M(150, 322)], 6.0, 6.4, 'roll', ''], [[...M(150, 322)], 'R4', 6.4, 6.45, 'solo']] }],
  bubbles: [['W4', 5.3, 6.0, 'Here!']],
  dur: 8.0,
  steps: ['6 v 6 small-sided game, a goal at each end', 'Play a normal game trying to score', 'Then the Shush rule: no calling for the ball',
    'Call for it and it is a free to the other team', 'Heads up: pass to the player in the best position'],
  stepStart: [0, 0.4, 1.0, 5.3, 6.5], lineNo: [1, 2, 3, 4, 5],
  notes: [[0, 'Shush! Not a word from anyone'], [1.0, 'Look up, find the free player'], [3.6, 'Give and go'], [4.15, 'Shot on the run'], [4.6, 'Goal!'],
    [4.9, 'White restart'], [5.3, 'White 4 calls for it'], [5.8, 'Free to club colour'], [6.5, 'Club colour take it on the run']],
  flashes: [[0.0, 'Shush!'], [4.6, 'Goal!'], [5.8, 'Free!']],
};
