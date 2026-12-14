// 726 Switch the Play Game (Clontarf football, from Mick Bohan's games document, upload 2026-12-14).
// One goal, the pitch split down the middle by markers, a set of gates at each side of the far end. No shot until the
// play has been switched across the markers by foot or fist pass. Win the ball: take it out through the gates first.
const X0 = 60, X1 = 700, Y0 = 180, Y1 = 880, GX = 380;
const SPEC = {
  title: 'Switch the Play Game', sub: 'Switch it before you shoot', code: 'Football',
  view: [0, 150, 760], gap: 52,
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }, { line: [GX, Y0 + 40, GX, Y1] },
    { line: [GX - 40, Y0, GX + 40, Y0], solid: true }, { line: [GX - 40, Y0 - 34, GX - 40, Y0], solid: true }, { line: [GX + 40, Y0 - 34, GX + 40, Y0], solid: true },
    { text: [150, Y1 - 50, 'Gates'] }, { text: [610, Y1 - 50, 'Gates'] }],
  gates: [[90, Y1 - 20, 200, Y1 - 20], [560, Y1 - 20, 670, Y1 - 20]],
  discs: [[GX, 320], [GX, 460], [GX, 600], [GX, 740]],
  players: {
    GK: ['white', GX, Y0 + 34, 'GK'],
    R1: ['red', 200, 700, ''], R2: ['red', 260, 520, ''], R3: ['red', 150, 420, ''], R4: ['red', 540, 600, ''], R5: ['red', 600, 420, ''],
    W1: ['white', 230, 650, ''], W2: ['white', 290, 470, ''], W3: ['white', 190, 380, ''], W4: ['white', 500, 560, ''], W5: ['white', 560, 380, ''],
  },
  segs: {
    R1: [[0.2, 1.2, [220, 620]]], W1: [[0.4, 1.4, [250, 580]]],
    R2: [[0.6, 1.6, [240, 480]], [1.6, 2.6, [280, 440]]], W2: [[0.8, 1.8, [270, 430]], [1.8, 2.8, [300, 400]]],
    R4: [[1.8, 3.0, [580, 520], [600, 440]], [3.0, 4.2, [560, 360], [520, 320]]], W4: [[2.0, 3.2, [560, 480]], [3.2, 4.4, [540, 400]]],
    R5: [[3.2, 4.2, [520, 360], [470, 300]], [4.2, 5.2, [440, 280]]], W5: [[3.4, 4.4, [500, 330]]],
    GK: [[4.6, 5.2, [GX + 18, Y0 + 34]], [5.2, 6.0, [GX, Y0 + 34]]],
  },
  balls: [{ at: 'R1', moves: [['R1', 'R2', 1.0, 1.4, 'hand', ''], ['R2', 'R4', 2.4, 3.2, 'kick', 'Switch the play'],
    ['R4', 'R5', 4.0, 4.4, 'hand', ''], ['R5', [GX - 4, Y0 - 40], 4.9, 5.5, 'shot', 'Now shoot']] }],
  dur: 6.4,
  steps: ['One goal; the pitch is split down the middle by markers', 'Work the ball on one side', 'Switch the play across the markers with a kick or fist pass', 'Only now can you shoot', 'Win the ball? Take it out through the gates before you attack'],
  stepStart: [0, 1.0, 2.4, 4.0, 5.6],
  notes: [[0, 'Markers split the pitch'], [1.0, 'Work it'], [2.4, 'Switch'], [4.9, 'Shoot']],
  flashes: [[5.5, 'Point!']],
};
