// 658 Passing Through Gates (soccer starter set, no club). Same layout as the original card: 5 gates of 2 cones
// spread round the area, two pairs (A-B, C-D). Pairs move round together and score by passing through a gate to each
// other; the receiver runs onto the pass, dribbles on and they find a different gate.
const S_ = 0.4, M = (x, y) => [20 + x * S_, 110 + y * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const SPEC = {
  title: 'Passing Through Gates', sub: 'Pass through a gate to your partner: 1 point', code: 'Soccer', feet: true,
  view: [0, 90, 760],
  field: [{ rect: [...M(40, 20), ...M(1770, 1980)] }],
  cones: MP([[300, 400], [474, 400], [1395, 474], [1566, 474], [840, 1110], [1008, 1110], [246, 1689], [402, 1689], [1350, 1689], [1518, 1689]]),
  players: {
    A: ['red', ...M(183, 768), 'A'], B: ['red', ...M(570, 111), 'B'], C: ['red', ...M(1200, 813), 'C'], D: ['red', ...M(1710, 183), 'D'],
  },
  segs: {
    A: [seg(0.3, 1.0, [300, 680]), seg(1.0, 5.0, [560, 560], [800, 780], [940, 1060], [1000, 1300]), seg(5.0, 7.0, [800, 1400], [540, 1480]), seg(7.0, 9.8, [520, 1300], [640, 1150])],
    B: [seg(0.3, 1.6, [520, 160], [470, 130]), seg(1.6, 4.4, [650, 300], [720, 640], [760, 960]), seg(4.4, 7.6, [560, 1080], [380, 1450], [230, 1900]), seg(7.6, 9.8, [420, 1880], [700, 1800])],
    C: [seg(0.3, 1.4, [1300, 700]), seg(1.4, 6.0, [1250, 1000], [1180, 1350], [1150, 1600], [1250, 1920]), seg(6.0, 9.8, [1150, 1780], [1100, 1550], [1080, 1400])],
    D: [seg(0.3, 2.0, [1700, 250], [1640, 260]), seg(2.0, 5.4, [1700, 700], [1680, 1100], [1600, 1400]), seg(5.4, 9.8, [1700, 1600], [1660, 1880], [1560, 1940])],
  },
  balls: [
    { at: 'A', moves: [['A', 'A', 0.3, 1.0, 'solo'], ['A', 'B', 1.0, 1.6, 'pass', 'Through the gate'], ['B', 'B', 1.6, 4.4, 'solo'], ['B', 'A', 4.4, 5.0, 'pass', 'New gate'],
      ['A', 'A', 5.0, 7.0, 'solo'], ['A', 'B', 7.0, 7.6, 'pass'], ['B', 'B', 7.6, 9.8, 'solo']] },
    { at: 'C', moves: [['C', 'C', 0.3, 1.4, 'solo'], ['C', 'D', 1.4, 2.0, 'pass', 'Through the gate'], ['D', 'D', 2.0, 5.4, 'solo'], ['D', 'C', 5.4, 6.0, 'pass'], ['C', 'C', 6.0, 9.8, 'solo']] },
  ],
  dur: 10.0,
  steps: ['Pairs with a ball each move round the area together', 'Pass through a gate to your partner: 1 point', 'Run onto the pass and dribble on to find another gate',
    'You can\'t use the same gate twice in a row', 'Play for 60 seconds: the pair with the most points wins'],
  stepStart: [0, 1.0, 1.6, 4.4, 7.6], lineNo: [1, 2, 3, 4, 5],
  notes: [[0, 'Gates are 2 cones 1 m apart'], [1.0, 'Pass on the ground through the gate'], [1.6, 'Receive on the move'], [4.4, 'A different gate each time'], [7.6, 'Keep counting your points']],
  flashes: [[1.6, '1 point'], [5.0, '2 points']],
};
