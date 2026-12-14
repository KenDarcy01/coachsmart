// 731 Point Shooting: 18-Shot Challenge (Clontarf football, from Mick Bohan's drills sheet, upload 2026-12-14).
// Posts, a feeder beside the goal, cones in a V at 14, 21, 28 and 35 m. Phase 1 2-ball challenge, Phase 2 dummy,
// accelerate, shoot, Phase 3 angled delivery with 3 seconds to score. 6 shots each, a score out of 18.
const GX = 380, GY = 170;
const posts = [{ line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true }];
const L = (m) => GY + m * 15;
const V = { c14: [GX, L(14)], l21: [300, L(21)], r21: [460, L(21)], l28: [230, L(28)], r28: [530, L(28)], l35: [160, L(35)], r35: [600, L(35)] };
const SPEC = {
  title: 'Point Shooting: 18-Shot Challenge', sub: 'Three ways to shoot, 6 shots each', code: 'Football',
  view: [0, 110, 760], gap: 50,
  field: [{ rect: [40, GY, 720, 900], solid: true }, ...posts, ...[14, 21, 28, 35].map((m) => ({ line: [40, L(m), 720, L(m)] })),
    ...[14, 21, 28, 35].map((m) => ({ text: [690, L(m) - 10, m + ' m'] }))],
  discs: Object.values(V),
  players: { F: ['coach', 230, GY + 30, 'F'], P1: ['red', GX, L(14) + 40, '1'], P2: ['grey', 110, 840, '2'], P3: ['grey', 650, 840, '3'] },
  phases: [
    { n: 1, label: 'Phase 1', sub: '2-ball challenge', stillAt: 0,
      segs: { P1: [[1.0, 2.2, [330, 330], [V.l21[0] - 10, V.l21[1] - 20]], [2.2, 2.8, [290, 470]], [3.2, 4.4, [V.r21[0] + 10, V.r21[1] - 20]], [4.4, 5.0, [480, 470]], [5.2, 6.4, [GX, L(14) + 40]]] },
      balls: [{ at: 'F', moves: [['F', 'P1', 0.3, 0.9, 'throw', '2 balls from the feeder'], ['P1', 'P1', 0.9, 2.3, 'solo', ''], ['P1', [GX - 10, GY - 40], 2.4, 3.1, 'shot', 'Left 21 m: left foot']] },
        { at: [250, GY + 50], moves: [[[250, GY + 50], 'P1', 0.4, 1.0, 'throw', ''], ['P1', 'P1', 1.0, 4.5, 'solo', ''], ['P1', [GX + 10, GY - 40], 4.6, 5.3, 'shot', 'Right 21 m: right foot']] }],
      dur: 7.0,
      steps: ['Player 1 gets 2 balls from the feeder', 'Run to the left 21 m cone, shoot off the left foot', 'Then the right 21 m cone, shoot off the right foot', 'Back to the start; repeat at 28 m and 35 m'],
      stepStart: [0, 1.0, 3.2, 5.2],
      notes: [[0, 'Cones at 14, 21, 28 and 35 m'], [0.3, '2 balls'], [2.4, 'Left foot'], [4.6, 'Right foot']],
      flashes: [[3.1, 'Point!'], [5.3, 'Point!']] },
    { n: 2, label: 'Phase 2', sub: 'Dummy, accelerate, shoot', stillAt: 0,
      segs: { P1: [[0.2, 1.2, [GX, L(28)]], [1.4, 2.0, [GX - 50, L(26)]], [2.0, 2.6, [GX + 30, L(23)]], [2.6, 3.4, [GX + 60, L(20)]], [4.0, 5.4, [GX, L(14) + 40]]] },
      balls: [{ at: 'F', moves: [['F', 'P1', 0.8, 1.5, 'kick', 'Ball from the feeder'], ['P1', 'P1', 1.5, 2.9, 'solo', 'Dummy left, accelerate'], ['P1', [GX + 6, GY - 40], 3.0, 3.7, 'shot', 'Right foot']] }],
      dur: 5.8,
      steps: ['Feeder plays the ball to Player 1 between the 14 m and 35 m lines', 'Dummy left and accelerate', 'Shoot off the right foot', 'Repeat with the left; 3 times each side'],
      stepStart: [0, 1.5, 3.0, 4.0],
      notes: [[0.8, 'Ball in'], [1.5, 'Dummy'], [3.0, 'Shoot']],
      flashes: [[3.7, 'Point!']] },
    { n: 3, label: 'Phase 3', sub: 'Angled delivery: 3 seconds', stillAt: 0,
      segs: { P1: [[0.4, 1.6, [300, L(21)], [250, L(26)]], [1.6, 2.6, [280, L(24)]], [3.6, 5.0, [GX, L(14) + 40]]],
        P2: [[0.2, 1.0, [140, 780]], [1.0, 1.8, [160, 740]]] },
      balls: [{ at: 'P2', moves: [['P2', 'P1', 0.8, 1.6, 'kick', 'Angled ball in'], ['P1', [GX - 6, GY - 40], 2.2, 2.9, 'shot', 'Score within 3 seconds']] }],
      dur: 5.6,
      steps: ['Player 2 (or 3) delivers the ball in at an angle', 'Player 1 runs out from 14 m to receive', 'Shoot for a score within 3 seconds', 'Both sides, right and left foot'],
      stepStart: [0, 0.4, 2.2, 3.6],
      notes: [[0.8, 'Angled delivery'], [1.6, 'Run out to meet it'], [2.2, '3 seconds']],
      flashes: [[2.9, 'Point!']] },
  ],
};
