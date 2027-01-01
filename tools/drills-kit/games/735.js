// 735 Weave and Shoot (Clontarf Girls 2012 football, Ken's typed upload 2027-01-01, no original picture: drawn from
// the text). 3 cones on the 45 m line 10 m apart with a line behind each; 3 coaches just outside the 21 m opposite the
// cones. Middle passes right, that player loops across in front and passes to the left player weaving across the other
// way, who passes to the middle coach; the middle player runs on for the return and goes for goal past the keeper; the two
// outside players take a ball from their coach on the run and kick points (Ken 2027-01-01: only the middle goes for goal). Everyone runs through
// every catch (DRILL-RULES). 13 px = 1 m.
const GX = 380, GY = 150, L21 = GY + 21 * 13, L45 = GY + 45 * 13;   // 423, 735
const CX = [250, 380, 510];
const SPEC = {
  title: 'Weave and Shoot', sub: '3-player weave, then everyone shoots', code: 'Football',
  view: [0, 60, 760],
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
    B1: ['coach', 300, 96, 'C'], B2: ['coach', 460, 96, 'C'],
  },
  segs: {
    M1: [[0.4, 1.2, [380, 690]], [1.2, 2.4, [370, 612]], [2.4, 3.0, [362, 515]], [3.0, 3.7, [370, 400]], [3.7, 4.4, [382, 320]]],
    R1: [[0.4, 1.3, [495, 705], [458, 662]], [1.3, 2.2, [380, 662], [262, 630]], [2.2, 3.0, [215, 520]],
      [3.0, 3.9, [205, 440], [240, 365]], [3.9, 4.7, [262, 300]]],
    L1: [[0.4, 1.2, [262, 690]], [1.2, 1.9, [330, 590]], [1.9, 2.5, [440, 548]], [2.5, 3.0, [520, 528], [560, 500]],
      [3.0, 3.9, [562, 420], [522, 350]], [3.9, 4.8, [500, 285]]],
    GK: [[3.6, 4.0, [350, 168]], [5.6, 6.3, [380, 165]]],
    L2: [[5.2, 5.9, [CX[0], 775]]], M2: [[5.3, 6.0, [CX[1], 775]]], R2: [[5.4, 6.1, [CX[2], 775]]],
  },
  balls: [
    { at: 'M1', moves: [['M1', 'R1', 0.9, 1.3, 'hand', 'Pass right'], ['R1', 'L1', 1.6, 1.9, 'hand', 'Weave'], ['L1', 'C2', 2.05, 2.4, 'hand', 'To the coach'],
      ['C2', 'M1', 2.6, 2.95, 'hand', 'Return'], ['M1', [GX + 28, GY - 4], 3.8, 4.15, 'shot', 'Goal'],
      [[GX + 28, GY - 4], 'B2', 4.5, 4.8, 'roll', ''], ['B2', 'C2', 5.3, 6.1, 'roll', '']] },
    { at: 'C1', moves: [['C1', 'R1', 3.0, 3.4, 'hand', ''], ['R1', [GX - 26, GY - 30], 4.2, 4.6, 'kick', 'Point'],
      [[GX - 26, GY - 30], 'B1', 4.75, 4.95, 'roll', ''], ['B1', 'C1', 5.5, 6.3, 'roll', '']] },
    { at: 'C3', moves: [['C3', 'L1', 3.2, 3.55, 'hand', ''], ['L1', [GX + 26, GY - 30], 4.5, 4.9, 'kick', 'Point'],
      [[GX + 26, GY - 30], 'B2', 5.0, 5.2, 'roll', ''], ['B2', 'C3', 5.8, 6.6, 'roll', '']] },
  ],
  dur: 7.4,
  steps: ['The first three go together; the middle player has the ball',
    'Middle passes right; that player loops across in front',
    'They pass to the left player weaving across in front',
    'On the run, as they cross the middle coach, the left player passes to them',
    'The middle player runs on, takes the return and goes for goal',
    'The outside players take a ball from their coach on the run and kick a point, off the left and off the right',
    'The coaches behind the goal roll every ball back to the passing coaches',
    'All three join the back of a different line; the next three go'],
  stepStart: [0, 0.9, 1.6, 2.05, 2.6, 4.2, 4.75, 5.6],
  notes: [[0, '3 lines on the 45, coaches outside the 21 and behind the goal'], [0.9, 'Pass in front of the runner'], [1.3, 'Loop round behind'], [1.6, 'Keep the weave tight'],
    [2.05, 'Pop it to the coach on the way past'], [2.6, 'Middle runs on for the return'], [3.0, 'Outside runners take a ball on the run'], [3.8, 'Middle goes for goal'], [4.2, 'Outside runners kick points'], [4.75, 'Coaches behind the goal roll the balls back'], [5.8, 'Change lines, next three go']],
  flashes: [[4.2, 'Goal!'], [4.65, 'Point!'], [4.95, 'Point!']],
};
