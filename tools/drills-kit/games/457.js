// 457 Knock The Cone (kids' football/hurling). Old card turned upright: a grid with tall cones scattered inside,
// 4 v 4. Club colour have the ball: touch the ball on a cone to knock it; no kicking. White win it back: a cone goes
// back up. Coordinates are in the old card's (650 wide) space and mapped by M.
const S_ = 1.38, M = (x, y) => [380 - (y - 251.5) * S_, 480 + (x - 329) * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const SPEC = {
  title: 'Knock The Cone', sub: 'Touch the ball on a cone to knock it', code: 'Football',
  view: [-20, 80, 800],
  field: [{ rect: [...M(58, 435), ...M(600, 68)].reduce((a, v, i) => (a[i] = v, a), []) }],
  discs: MP([[58, 68], [600, 68], [58, 435], [600, 435]]),
  cones: MP([[300, 110], [500, 125], [173, 160], [390, 190], [115, 228], [533, 218], [300, 290], [172, 313], [485, 323], [350, 368], [145, 382]]),
  players: {
    R1: ['red', ...M(397, 275), 1], R2: ['red', ...M(572, 320), 2], R3: ['red', ...M(240, 238), 3], R4: ['red', ...M(326, 410), 4],
    W1: ['white', ...M(251, 195), 1], W2: ['white', ...M(436, 243), 2], W3: ['white', ...M(557, 283), 3], W4: ['white', ...M(287, 400), 4],
  },
  segs: {
    R1: [seg(0.4, 1.4, [420, 300], [440, 335]), seg(1.4, 3.2, [470, 360], [440, 395], [400, 360]), seg(3.2, 6.3, [420, 300], [460, 250], [455, 205]), seg(6.3, 9.6, [420, 160], [330, 140], [250, 120])],
    R2: [seg(0.4, 1.8, [560, 330], [530, 300]), seg(1.8, 2.6, [535, 245]), seg(2.6, 3.4, [510, 180], [470, 160]), seg(3.4, 6.0, [420, 120], [360, 100], [300, 90]), seg(6.0, 9.6, [230, 105], [160, 130], [120, 160])],
    R3: [seg(0.4, 2.0, [220, 260], [210, 300]), seg(2.0, 4.2, [240, 310], [300, 270]), seg(4.2, 6.0, [280, 220], [230, 180]), seg(6.0, 9.6, [180, 220], [200, 300], [260, 360])],
    R4: [seg(0.4, 2.4, [350, 400], [370, 380]), seg(2.4, 3.4, [380, 330]), seg(3.4, 4.9, [350, 285], [330, 245]), seg(4.9, 5.5, [372, 205]), seg(5.5, 9.6, [330, 160], [270, 150], [220, 200], [210, 270])],
    W1: [seg(0.4, 2.0, [270, 210], [280, 250]), seg(2.0, 4.6, [300, 300], [290, 280]), seg(4.6, 6.4, [320, 230], [350, 180]), seg(6.4, 7.7, [410, 150]), seg(7.7, 9.6, [470, 170], [510, 220])],
    W2: [seg(0.4, 2.6, [460, 270], [480, 300]), seg(2.6, 5.9, [470, 260], [445, 240]), seg(5.9, 6.3, [450, 222]), seg(6.3, 7.1, [430, 260]), seg(7.1, 9.6, [400, 320], [360, 360], [330, 380])],
    W3: [seg(0.4, 2.6, [550, 270], [548, 230]), seg(2.6, 6.8, [520, 190], [500, 230], [520, 300]), seg(6.8, 7.3, [510, 330]), seg(7.3, 9.6, [470, 370], [420, 400])],
    W4: [seg(0.4, 3.4, [300, 380], [340, 360]), seg(3.4, 7.7, [310, 330], [280, 340], [330, 370], [380, 400]), seg(7.7, 8.1, [400, 390]), seg(8.1, 9.6, [440, 370], [480, 340])],
  },
  balls: [{ at: 'R1', moves: [['R1', 'R1', 0.4, 1.4, 'solo'], ['R1', 'R2', 1.4, 1.8, 'hand'], ['R2', 'R2', 1.8, 2.6, 'solo'], ['R2', 'R4', 2.95, 3.4, 'hand'],
    ['R4', 'R3', 3.75, 4.2, 'hand'], ['R3', 'R4', 4.45, 4.9, 'hand', 'Give and go'], ['R4', 'W2', 5.85, 6.3, 'hand', 'Intercepted!'],
    ['W2', 'W3', 6.85, 7.3, 'hand'], ['W3', 'W4', 7.65, 8.1, 'hand']] }],
  knocks: [[5, 2.6, 6.5], [3, 5.5, null]],
  dur: 9.8,
  steps: ['4 v 4 in a grid, lots of tall cones scattered inside', 'Club colour have the ball: pass and move, no kicking',
    'Touch the ball on a cone to knock it down', 'White win it back: a cone goes back up', 'Swap roles after the set time'],
  stepStart: [0, 0.4, 2.6, 6.3, 8.8], lineNo: [1, 2, 3, 4, 5],
  notes: [[0, 'Everyone on the move'], [1.4, 'Hand pass to the runner'], [2.6, 'Ball on the cone: down!'], [3.0, 'Keep it moving'], [4.45, 'Give and go'], [5.5, 'Another one down'],
    [5.85, 'White read the pass'], [6.3, 'Won back: a cone goes back up'], [6.85, 'White keep it away'], [8.8, '3 minutes up: swap']],
  flashes: [[2.6, 'Cone down!'], [5.5, 'Cone down!'], [6.3, 'Won back!']],
};
