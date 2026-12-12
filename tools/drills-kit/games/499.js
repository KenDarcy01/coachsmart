// 499 Assassin's Creed (kids' football/hurling). Same layout as the old card: a triangular grid split into 3 zones,
// a goal at each corner with 3 or 4 balls beside it. Each team has a keeper, 2 defenders and an assassin who carries
// a ball into another team's zone to shoot, then runs back to their own goal to reload.
const s = 0.72, M = (x, y) => [380 + (x - 590) * s, 545 + (y - 460) * s];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const L = (a, b) => ({ line: [...M(...a), ...M(...b)] });
const SPEC = {
  title: 'Assassin\'s Creed', sub: 'Carry it into their zone, shoot, run home to reload', code: 'Football',
  view: [-28, 175, 806],
  field: [L([120, 180], [1060, 180]), L([110, 250], [330, 505]), L([330, 505], [500, 745]), L([1060, 250], [830, 505]), L([830, 505], [660, 745]),
    L([578, 178], [578, 420]), L([578, 420], [330, 505]), L([578, 420], [830, 505])],
  discs: MP([[340, 178], [578, 178], [828, 178], [212, 355], [330, 505], [440, 640], [970, 350], [830, 505], [728, 640], [578, 420]]),
  goals: [[...M(112, 215), 'left'], [...M(1068, 215), 'right'], [...M(582, 750), 'down']],
  spare: MP([[55, 225], [70, 280], [112, 310], [1100, 235], [1075, 270], [1050, 318], [710, 735], [745, 765], [790, 770]]),
  players: {
    G1: ['red', ...M(178, 212), 1], G2: ['red', ...M(393, 262), 2], G3: ['red', ...M(297, 347), 3], G4: ['red', ...M(431, 347), 4],
    B4: ['white', ...M(998, 213), 4], B2: ['white', ...M(875, 270), 2], B3: ['white', ...M(815, 388), 3], B1: ['white', ...M(722, 300), 1],
    R7: ['grey', ...M(590, 712), 7], R8: ['grey', ...M(485, 540), 8], R6: ['grey', ...M(585, 592), 6], R5: ['grey', ...M(680, 515), 5],
    C: ['coach', ...M(213, 545), 'C'],
  },
  segs: {
    G4: [seg(0.3, 2.6, [520, 320], [640, 300], [740, 300], [800, 285]), seg(2.6, 3.0, [830, 275]), seg(3.0, 5.9, [700, 240], [560, 225], [320, 225], [160, 295]), seg(5.9, 9.6, [240, 260], [330, 230], [440, 225])],
    B2: [seg(0.3, 2.6, [860, 280], [845, 270]), seg(2.6, 9.6, [880, 300], [900, 280])],
    B3: [seg(0.3, 2.6, [800, 350], [790, 330]), seg(2.6, 9.6, [800, 380], [780, 400])],
    B4: [seg(0.3, 2.4, [1000, 225]), seg(2.4, 3.0, [1020, 200]), seg(3.0, 9.6, [1000, 225])],
    B1: [seg(0.8, 3.8, [720, 420], [650, 540], [600, 610]), seg(3.8, 4.2, [610, 590]), seg(4.2, 6.6, [760, 460], [960, 340], [1030, 300]), seg(6.6, 9.6, [900, 330], [800, 340])],
    R8: [seg(0.3, 3.8, [520, 570], [545, 590]), seg(3.8, 9.6, [500, 560], [480, 540])],
    R6: [seg(0.3, 3.8, [570, 620], [585, 640]), seg(3.8, 9.6, [600, 600])],
    R7: [seg(0.3, 3.8, [585, 705]), seg(3.8, 4.2, [592, 700]), seg(4.2, 9.6, [590, 712])],
    R5: [seg(0.3, 4.8, [700, 540], [670, 560], [690, 530]), seg(4.8, 7.4, [560, 470], [460, 400], [400, 335]), seg(7.4, 7.8, [380, 315]), seg(7.8, 9.6, [470, 420], [560, 500])],
    G2: [seg(0.3, 5.8, [400, 280], [380, 300], [420, 300]), seg(5.8, 7.4, [400, 320]), seg(7.4, 9.6, [380, 280])],
    G3: [seg(0.3, 5.8, [300, 330], [320, 360]), seg(5.8, 7.4, [350, 355]), seg(7.4, 9.6, [300, 350])],
    G1: [seg(0.3, 7.2, [190, 230], [180, 215], [195, 235]), seg(7.2, 7.8, [165, 222]), seg(7.8, 9.6, [180, 215])],
  },
  balls: [
    { at: 'G4', hideAfter: 3.6, moves: [['G4', 'G4', 0.3, 2.6, 'solo', 'Green assassin'], ['G4', P(1075, 215), 2.6, 3.0, 'shot', 'Goal!']] },
    { at: 'B1', moves: [['B1', 'B1', 0.8, 3.8, 'solo'], ['B1', 'R7', 3.8, 4.2, 'shot', 'Save!']] },
    { at: 'R5', hideAfter: 8.4, moves: [['R5', 'R5', 4.8, 7.4, 'solo'], ['R5', P(105, 215), 7.4, 7.8, 'shot', 'Goal!']] },
    { at: P(112, 310), from: 5.7, moves: [[P(112, 310), 'G4', 5.7, 5.9, 'solo', 'Reload'], ['G4', 'G4', 5.9, 9.6, 'solo']] },
    { at: P(1050, 318), from: 6.4, moves: [[P(1050, 318), 'B1', 6.4, 6.6, 'solo', 'Reload'], ['B1', 'B1', 6.6, 9.6, 'solo']] },
  ],
  dur: 9.8,
  steps: ['A triangle split into 3 zones, a goal and 3 or 4 balls at each corner', 'Each team: a keeper and 2 defenders who stay in their zone', 'One assassin per team carries a ball into another zone',
    'Shoot from inside their zone: a goal is 1 point', 'Then run back to your own goal to reload', 'Most points after everyone has been the assassin wins'],
  stepStart: [0, 0.3, 0.8, 2.6, 3.0, 8.6], lineNo: [1, 2, 3, 4, 5, 6],
  notes: [[0, 'Defenders stay in their zone'], [0.3, 'Protect your keeper'], [0.8, '2 v 1 against the assassin'], [2.6, 'Must be inside their zone to shoot'], [3.8, 'Keeper saves'],
    [4.8, 'Grey assassin goes'], [5.7, 'Reload: grab a new ball'], [7.8, 'Grey assassin scores'], [8.6, 'Everyone gets a turn']],
  flashes: [[3.0, 'Goal! 1 point'], [7.8, 'Goal! 1 point']],
};
