// 660 1 v 1 to Goal (soccer starter set, no club). Same layout as the original card: a 20 x 15 m area marked by 4
// corner cones, a goal at the top, the defender beside the goal and the attacker at the far end. The defender passes
// to the attacker and steps out; the attacker takes them on and scores; then they swap lines.
const S_ = 0.4, M = (x, y) => [20 + x * S_, 110 + y * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const SPEC = {
  title: '1 v 1 to Goal', sub: 'Defender passes in, attacker beats them and scores', code: 'Soccer', feet: true,
  view: [0, 90, 760],
  field: [],
  cones: MP([[285, 280], [1513, 280], [285, 1710], [1513, 1710]]),
  goals: [[...M(900, 320), 'up', 186]],
  players: { A: ['red', ...M(900, 1630), 'A'], D: ['white', ...M(1185, 405), 'D'] },
  segs: {
    A: [seg(0.3, 0.9, [890, 1500]), seg(0.9, 2.5, [860, 1250], [830, 1120]), seg(2.5, 4.2, [700, 1000], [640, 860], [740, 700]), seg(4.2, 4.6, [790, 640]),
      seg(4.6, 8.4, [950, 560], [1150, 480], [1250, 420])],
    D: [seg(0.3, 0.9, [1170, 470]), seg(0.9, 2.5, [1080, 750], [950, 1000]), seg(2.5, 4.6, [930, 1060], [880, 1000], [830, 820]), seg(4.6, 8.4, [850, 1000], [880, 1350], [900, 1630])],
  },
  balls: [{ at: 'D', hideAfter: 5.2, moves: [['D', 'A', 0.3, 0.9, 'pass', 'Pass in'], ['A', 'A', 0.9, 4.2, 'solo', 'Take them on'], ['A', P(880, 300), 4.2, 4.6, 'shot', 'Shoot!']] }],
  bubbles: [['A', 5.2, 7.6, 'Swap lines'], ['D', 5.2, 7.6, 'Swap lines']],
  dur: 8.8,
  steps: ['Attackers at the far end, defenders beside the goal', 'The defender passes to the attacker and steps out to defend', 'The attacker tries to beat the defender and score',
    'If the defender wins it, they dribble out over the attacker\'s line', 'Swap lines after each go'],
  stepStart: [0, 0.3, 0.9, 4.6, 5.2], lineNo: [1, 2, 3, 4, 5],
  notes: [[0, '20 m x 15 m, goal at one end'], [0.3, 'Pass in and close down fast'], [0.9, 'Attack at speed'], [2.5, 'Change of direction to get past'], [4.2, 'Shoot early'], [5.2, 'Attacker defends next go']],
  flashes: [[4.6, 'Goal!']],
};
