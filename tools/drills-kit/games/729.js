// 729 3 Zones to Win (Clontarf football, from Mick Bohan's games document, upload 2026-12-14).
// Pitch in 3 zones with posts at each end. 6 passes in a row (kick or hand) to move on to the next zone; score in the
// last zone. A turnover starts the count again.
const X0 = 160, X1 = 600, Y0 = 170, Y1 = 890, Z = (Y1 - Y0) / 3, GX = 380;
const post = (y, d) => [{ line: [GX - 36, y, GX + 36, y], solid: true }, { line: [GX - 36, y + d * 30, GX - 36, y], solid: true }, { line: [GX + 36, y + d * 30, GX + 36, y], solid: true }];
const SPEC = {
  title: '3 Zones to Win', sub: '6 passes to move up a zone', code: 'Football',
  view: [0, 150, 760], gap: 50,
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }, { line: [X0, Y0 + Z, X1, Y0 + Z], solid: true }, { line: [X0, Y0 + 2 * Z, X1, Y0 + 2 * Z], solid: true },
    { text: [X0 - 40, Y0 + Z / 2, 'Z1'] }, { text: [X0 - 40, Y0 + 1.5 * Z, 'Z2'] }, { text: [X0 - 40, Y0 + 2.5 * Z, 'Z3'] }, ...post(Y0, -1), ...post(Y1, 1)],
  discs: [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]],
  players: {
    GK: ['white', GX, Y0 + 30, 'GK'],
    R1: ['red', 240, 800, ''], R2: ['red', 520, 790, ''], R3: ['red', 380, 700, ''],
    W1: ['white', 290, 760, ''], W2: ['white', 470, 740, ''], W3: ['white', 400, 650, ''],
  },
  segs: {
    R1: [[0.2, 1.2, [270, 750]], [1.2, 2.4, [230, 690]], [2.4, 3.6, [260, 560]], [3.6, 4.8, [300, 430]], [4.8, 6.0, [330, 330]]],
    R2: [[0.6, 1.8, [500, 720]], [1.8, 3.0, [540, 680]], [3.0, 4.2, [510, 560]], [4.2, 5.6, [470, 420]], [5.6, 6.6, [440, 330]]],
    R3: [[1.0, 2.2, [400, 760]], [2.2, 3.4, [360, 660]], [3.4, 4.6, [390, 510]], [4.6, 5.8, [380, 400]]],
    W1: [[0.4, 1.6, [300, 710]], [1.6, 2.8, [270, 640]], [2.8, 4.0, [300, 520]], [4.0, 5.2, [330, 400]], [5.2, 6.4, [350, 300]]],
    W2: [[0.8, 2.0, [470, 690]], [2.0, 3.2, [500, 630]], [3.2, 4.4, [470, 520]], [4.4, 5.8, [440, 390]]],
    W3: [[1.2, 2.4, [410, 710]], [2.4, 3.6, [390, 600]], [3.6, 4.8, [410, 470]], [4.8, 6.0, [400, 370]]],
  },
  balls: [{ at: 'R1', moves: [['R1', 'R3', 0.8, 1.2, 'hand', '1'], ['R3', 'R2', 1.6, 2.0, 'hand', '2'], ['R2', 'R1', 2.3, 2.9, 'kick', '3'],
    ['R1', 'R3', 3.2, 3.6, 'hand', '4'], ['R3', 'R2', 4.0, 4.4, 'hand', '5'], ['R2', 'R1', 4.7, 5.2, 'hand', '6: next zone'], ['R1', [GX, Y0 - 34], 6.0, 6.6, 'shot', 'Score']] }],
  dur: 7.4,
  steps: ['Pitch in 3 zones, posts at each end', 'String 6 passes together: kick or hand pass', 'Only 6 in a row lets you move on to the next zone', 'Score in the last zone', 'A turnover starts the count again for the other team'],
  stepStart: [0, 0.8, 4.7, 6.0, 6.8],
  notes: [[0, '3 zones'], [0.8, 'Count the passes'], [4.7, '6: move on'], [6.0, 'Score']],
  flashes: [[6.6, 'Point!']],
};
