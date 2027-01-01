// 735 Weave and Shoot (Clontarf Girls 2012 football, Ken's typed upload 2027-01-01, no original picture: drawn from
// the text). 3 cones on the 45 m line 10 m apart with a line behind each; 3 coaches just outside the 21 m opposite the
// cones. Middle passes right, that player loops across in front and passes to the left player weaving across the other
// way, who passes to the middle coach; the middle player runs on for the return and goes for goal past the keeper; the two
// outside players take a ball from their coach on the run and kick points (Ken 2027-01-01: only the middle goes for goal). Everyone runs through
// every catch (DRILL-RULES). 13 px = 1 m.
const GX = 380, GY = 150, L21 = GY + 21 * 13, L45 = GY + 45 * 13;   // 423, 735
const CX = [250, 380, 510];

// One group's run, dt seconds after the start. Every pass is received in front of (further upfield than) the passer;
// the passer then loops round behind the receiver.
function drill(g, dt, y0) {
  const T = (t) => t + dt, L = 'L' + g, M = 'M' + g, R = 'R' + g;
  return {
    [M]: [[T(0.4), T(1.2), [380, 715]], [T(1.2), T(2.4), [350, 690]], [T(2.4), T(3.0), [362, 520]], [T(3.0), T(3.7), [370, 400]], [T(3.7), T(4.4), [382, 320]]],
    [R]: [[T(0.4), T(1.25), [500, 700], [460, 650]], [T(1.25), T(1.6), [430, 630]], [T(1.6), T(2.3), [340, 655], [262, 630]], [T(2.3), T(3.0), [210, 500]],
      [T(3.0), T(3.9), [205, 420], [240, 365]], [T(3.9), T(4.7), [262, 300]]],
    [L]: [[T(0.4), T(1.2), [262, 700]], [T(1.2), T(1.9), [335, 580]], [T(1.9), T(2.5), [440, 548]], [T(2.5), T(3.0), [520, 528], [560, 500]],
      [T(3.0), T(3.9), [562, 420], [522, 350]], [T(3.9), T(4.8), [500, 285]]],
  };
}
function balls(g, dt) {
  const T = (t) => t + dt, L = 'L' + g, M = 'M' + g, R = 'R' + g, last = g === '1' ? 5.6 : 99;
  return [
    { at: M, hideAfter: last, moves: [[M, M, g === '1' ? 0 : 4.2, T(0.9), 'solo'], [M, R, T(0.9), T(1.25), 'hand', g === '1' ? 'Pass right' : ''], [R, L, T(1.6), T(1.9), 'hand', g === '1' ? 'Weave' : ''],
      [L, 'C2', T(2.05), T(2.4), 'hand', g === '1' ? 'To the coach' : ''], ['C2', M, T(2.65), T(3.0), 'hand', g === '1' ? 'Return' : ''], [M, [GX + 28, GY - 4], T(3.8), T(4.15), 'shot', 'Goal']] },
    { at: 'C1', from: g === '1' ? 0 : 4.0, hideAfter: last, moves: [['C1', R, T(3.15), T(3.5), 'hand', ''], [R, [GX - 26, GY - 30], T(4.2), T(4.6), 'kick', 'Point']] },
    { at: 'C3', from: g === '1' ? 0 : 4.0, hideAfter: last, moves: [['C3', L, T(3.2), T(3.55), 'hand', ''], [L, [GX + 26, GY - 30], T(4.5), T(4.9), 'kick', 'Point']] },
  ];
}
// Group 1 jogs back round the outside and joins the back of a different line while group 2 goes.
function joinBack() {
  const d = drill('1', 0, 775);
  d.R1.push([4.8, 5.5, [90, 330]], [5.5, 7.8, [90, 900]], [7.8, 8.6, [CX[1], 900]]);
  d.M1.push([4.6, 5.6, [150, 340]], [5.6, 8.0, [150, 860]], [8.0, 8.5, [CX[0], 860]]);
  d.L1.push([4.9, 5.6, [660, 330]], [5.6, 8.0, [660, 860]], [8.0, 8.5, [CX[2], 860]]);
  return d;
}
const SPEC = {
  title: 'Weave and Shoot', sub: '3-player weave, then everyone shoots', code: 'Football',
  view: [0, 110, 760],
  field: [{ rect: [40, GY, 720, 960], solid: true },
    { line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true },
    { line: [40, L21, 720, L21], solid: true }, { line: [40, L45, 720, L45], solid: true },
    { text: [690, L21 - 10, '21 m'], anchor: 'end' }, { text: [690, L45 - 10, '45 m'], anchor: 'end' }],
  discs: CX.map((x) => [x, L45]),
  players: {
    L1: ['red', CX[0], 775, ''], M1: ['red', CX[1], 775, ''], R1: ['red', CX[2], 775, ''],
    L2: ['red', CX[0], 832, ''], M2: ['red', CX[1], 832, ''], R2: ['red', CX[2], 832, ''],
    C1: ['coach', CX[0], 462, 'C'], C2: ['coach', CX[1], 462, 'C'], C3: ['coach', CX[2], 462, 'C'],
    GK: ['white', GX, 165, 'GK'],
  },
  segs: Object.assign(drill('1', 0, 775), drill('2', 5.0, 775), {
    GK: [[3.6, 4.0, [350, 168]], [5.0, 5.6, [380, 165]], [8.6, 9.0, [350, 168]], [10.0, 10.6, [380, 165]]],
  }, joinBack(), { L2: [[4.2, 5.0, [CX[0], 775]], ...drill('2', 5.0, 775).L2], M2: [[4.2, 5.0, [CX[1], 775]], ...drill('2', 5.0, 775).M2], R2: [[4.2, 5.0, [CX[2], 775]], ...drill('2', 5.0, 775).R2] }),
  balls: [...balls('1', 0), ...balls('2', 5.0)],
  dur: 10.8,
  steps: ['The first three go together; the middle player has the ball',
    'Middle passes right, in front of the runner; the passer loops round behind',
    'The ball goes on to the left player, always received in front of the passer',
    'On the run, as they cross in front of the middle coach, the left player passes to them',
    'The middle player runs on, takes the return and goes for goal past the keeper',
    'The outside players take a ball from their coach on the run and kick a point, off the left and off the right',
    'The next three go straight away; the first three join the back of a different line'],
  stepStart: [0, 0.9, 1.6, 2.05, 2.65, 3.15, 5.0],
  notes: [[0, '3 lines on the 45, coaches outside the 21, a keeper'], [0.9, 'Pass in front of the runner'], [1.25, 'Loop round behind'], [1.6, 'Keep the weave tight'],
    [2.05, 'Pop it to the coach on the way past'], [2.65, 'Middle runs on for the return'], [3.15, 'Outside runners take a ball on the run'], [3.8, 'Middle goes for goal'], [4.2, 'Outside runners kick points'], [5.0, 'Next three go'], [8.8, 'Same again']],
  flashes: [[4.2, 'Goal!'], [4.65, 'Point!'], [4.95, 'Point!'], [9.2, 'Goal!'], [9.65, 'Point!'], [9.95, 'Point!']],
};
