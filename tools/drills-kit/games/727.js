// 727 See the Space Game (Clontarf football, from Mick Bohan's games document, upload 2026-12-14).
// 50 m x 50 m, a set of gates in the middle of each side. Score by carrying the ball through a set of gates, not the
// same gates twice in a row. First to 10. White tackle: deny space, delay, the second tackler dispossesses.
const X0 = 90, X1 = 670, Y0 = 220, Y1 = 800, MX = 380, MY = 510;
const SPEC = {
  title: 'See the Space Game', sub: 'Carry it through a set of gates', code: 'Football',
  view: [0, 130, 760], gap: 52,
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }],
  gates: [[MX - 50, Y0, MX + 50, Y0], [MX - 50, Y1, MX + 50, Y1], [X0, MY - 50, X0, MY + 50], [X1, MY - 50, X1, MY + 50]],
  discs: [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]],
  players: {
    R1: ['red', 300, 640, ''], R2: ['red', 470, 600, ''], R3: ['red', 250, 420, ''], R4: ['red', 520, 400, ''],
    W1: ['white', 340, 590, ''], W2: ['white', 440, 540, ''], W3: ['white', 300, 460, ''], W4: ['white', 470, 430, ''],
  },
  segs: {
    R1: [[0.2, 1.2, [320, 580]]], W1: [[0.4, 1.4, [350, 540]], [1.4, 2.4, [400, 520]]],
    R2: [[0.8, 1.8, [500, 550]], [1.8, 3.0, [560, 520], [610, 500]], [3.0, 3.8, [X1 + 30, MY]]],
    W2: [[1.0, 2.0, [500, 500]], [2.0, 3.2, [560, 470]]],
    W4: [[1.6, 2.6, [540, 460]], [2.6, 3.4, [600, 450]]],
    R4: [[3.6, 4.6, [560, 360]]], R3: [[3.8, 5.0, [300, 330], [MX, 280]], [5.0, 5.8, [MX, Y0 - 30]]],
    W3: [[4.0, 5.0, [330, 380]], [5.0, 5.8, [350, 300]]],
  },
  balls: [{ at: 'R1', moves: [['R1', 'R2', 1.2, 1.6, 'hand', 'Give'], ['R2', 'R2', 1.6, 3.8, 'solo', 'See the space, carry it through'],
    ['R2', 'R4', 3.9, 4.5, 'hand', ''], ['R4', 'R3', 4.6, 5.0, 'hand', 'Not the same gates'], ['R3', 'R3', 5.0, 5.8, 'solo', '']] }],
  dur: 6.6,
  steps: ['50 m square, a set of gates on each side', 'Score by carrying the ball through a set of gates', 'Never the same gates twice in a row: see the space', 'White: deny space, delay, the second tackler dispossesses', 'First team to 10'],
  stepStart: [0, 1.2, 3.9, 4.6, 5.8],
  notes: [[0, 'Four sets of gates'], [1.6, 'Carry it through'], [3.8, 'Score'], [4.6, 'Next gates'], [5.8, 'Score']],
  flashes: [[3.8, 'Score!'], [5.8, 'Score!']],
};
