// 735 Weave and Shoot (Clontarf Girls 2012 football, Ken's typed upload 2027-01-01, no original picture: drawn from
// the text). 3 cones on the 45 m line 10 m apart with a line behind each; 3 coaches just outside the 21 m opposite the
// cones. Middle passes right, that player loops across in front and passes to the left player weaving across the other
// way, who passes to the middle coach; the middle player runs on for the return and goes for goal; the two outside
// players take a ball from their coach on the run and shoot off the left and off the right. Everyone runs through
// every catch (DRILL-RULES). 13 px = 1 m.
const GX = 380, GY = 150, L21 = GY + 21 * 13, L45 = GY + 45 * 13;   // 423, 735
const CX = [250, 380, 510];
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
  },
  segs: {
    M1: [[0.4, 1.2, [380, 690]], [1.2, 2.6, [372, 590]], [2.6, 3.6, [358, 515]], [3.6, 4.3, [370, 415]], [4.3, 5.2, [385, 320]]],
    R1: [[0.4, 1.3, [495, 705], [458, 662]], [1.3, 2.0, [400, 622], [330, 596]], [2.0, 2.8, [260, 545]], [2.8, 3.6, [205, 495]],
      [3.6, 4.6, [200, 420], [240, 345]], [4.6, 5.4, [262, 285]]],
    L1: [[0.4, 1.2, [262, 690]], [1.2, 1.9, [300, 605]], [1.9, 2.5, [398, 562], [425, 555]], [2.5, 3.0, [520, 528]], [3.0, 3.8, [560, 495]],
      [3.8, 4.8, [562, 420], [522, 345]], [4.8, 5.6, [500, 285]]],
    L2: [[5.3, 6.0, [CX[0], 775]]], M2: [[5.4, 6.1, [CX[1], 775]]], R2: [[5.5, 6.2, [CX[2], 775]]],
  },
  balls: [
    { at: 'M1', moves: [['M1', 'R1', 0.9, 1.3, 'hand', 'Pass right'], ['R1', 'L1', 1.95, 2.3, 'hand', 'Weave'], ['L1', 'C2', 2.6, 3.0, 'hand', 'To the coach'],
      ['C2', 'M1', 3.2, 3.6, 'hand', 'Return'], ['M1', [GX + 6, GY - 6], 4.3, 4.7, 'shot', 'Goal']] },
    { at: 'C1', moves: [['C1', 'R1', 3.2, 3.6, 'hand', ''], ['R1', [GX - 22, GY - 6], 4.6, 5.0, 'shot', 'Off the left']] },
    { at: 'C3', moves: [['C3', 'L1', 3.4, 3.8, 'hand', ''], ['L1', [GX + 24, GY - 6], 4.8, 5.2, 'shot', 'Off the right']] },
  ],
  dur: 6.8,
  steps: ['The first three go together; the middle player has the ball',
    'Middle passes right; that player loops across in front',
    'They pass to the left player weaving across in front',
    'The left player passes to the middle coach',
    'The middle player runs on, takes the return and goes for goal',
    'The outside players take a ball from their coach and shoot, off the left and off the right',
    'All three join the back of a different line; the next three go'],
  stepStart: [0, 0.9, 1.95, 2.6, 3.2, 4.6, 5.3],
  notes: [[0, '3 lines on the 45, coaches outside the 21'], [0.9, 'Pass in front of the runner'], [1.3, 'Loop across in front'], [1.95, 'Keep the weave tight'],
    [2.6, 'Pop it to the middle coach'], [3.2, 'Middle runs on for the return'], [3.6, 'Outside runners take a ball on the run'], [4.3, 'Pick a corner'], [5.3, 'Change lines, next three go']],
  flashes: [[4.75, 'Goal!']],
};
