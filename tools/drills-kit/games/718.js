// 718 Goal Getting (Clontarf football, from an uploaded games document 2026-12-14).
// Posts and a keeper at the top; three lines at cones (left wing, two central). Three players attack together,
// unopposed: the left runner feeds the middle, the middle runner changes direction, the others make support and
// decoy runs, and they finish on the run. Phase 2: the ball goes inside and the runners choose the finisher.
const GX = 380, GY = 170;
const posts = [{ line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true }];
const players = {
  L: ['red', 120, 600, ''], L2: ['red', 120, 668, ''],
  M: ['red', 300, 790, ''], M2: ['red', 300, 858, ''],
  R: ['red', 440, 790, ''], R2: ['red', 440, 858, ''],
  GK: ['white', GX, GY + 34, 'GK'],
};
const SPEC = {
  title: 'Goal Getting', sub: 'Attack entries and finishing runs', code: 'Football',
  view: [0, 120, 760],
  field: [{ rect: [40, GY, 720, 900], solid: true }, { line: [40, 330, 720, 330] }, ...posts],
  discs: [[120, 560], [300, 750], [440, 750], [240, 520], [400, 560]],
  players,
  phases: [
    { n: 1, label: 'Phase 1', sub: 'Wide entry, change direction, finish', stillAt: 0,
      segs: {
        L: [[0.2, 1.2, [200, 590]], [1.2, 3.2, [300, 520], [470, 440]], [3.2, 4.8, [520, 360]]],
        M: [[0.5, 1.5, [300, 640]], [1.5, 3.0, [250, 520], [210, 430]], [3.0, 4.4, [250, 330], [300, 290]]],
        R: [[0.9, 2.6, [430, 600], [400, 480]], [2.6, 3.8, [380, 400]], [3.8, 5.0, [360, 300], [330, 260]]],
        GK: [[3.4, 4.2, [GX - 20, GY + 34]], [4.2, 5.0, [GX, GY + 34]]],
        L2: [[5.0, 5.8, [120, 600]]], M2: [[5.0, 5.8, [300, 790]]], R2: [[5.0, 5.8, [440, 790]]],
      },
      balls: [{ at: 'L', moves: [['L', 'M', 1.2, 1.7, 'hand', 'Feed the middle'], ['M', 'R', 3.0, 3.5, 'hand', 'Change direction'],
        ['R', [GX - 4, GY - 40], 4.0, 4.7, 'shot', 'Point on the run']] }],
      dur: 6.0,
      steps: ['Left runner carries in and feeds the middle runner', 'Middle runner changes the direction of the attack', 'Right runner supports, left runner makes the decoy run', 'Pop it to the runner and finish on the run', 'Next three go'],
      stepStart: [0, 1.5, 2.2, 3.0, 5.0],
      notes: [[0, 'Three lines at the cones'], [1.2, 'Feed the middle'], [2.2, 'Width and depth'], [3.0, 'Change direction'], [4.0, 'Point']],
      flashes: [[4.6, 'Point!']] },
    { n: 2, label: 'Phase 2', sub: 'Ball inside, choice of finisher', stillAt: 0,
      segs: {
        L: [[0.2, 1.2, [200, 590]], [1.2, 3.0, [300, 500], [440, 430]], [3.0, 4.2, [410, 330], [390, 250]]],
        M: [[0.5, 1.5, [300, 640]], [1.5, 3.0, [250, 520], [230, 420]], [3.0, 4.4, [220, 330], [230, 280]]],
        R: [[0.9, 2.6, [450, 600], [470, 480]], [2.6, 4.0, [520, 380], [540, 320]]],
        GK: [[3.2, 3.9, [GX + 20, GY + 34]], [3.9, 4.6, [GX + 10, GY + 34]]],
        L2: [[5.0, 5.8, [120, 600]]], M2: [[5.0, 5.8, [300, 790]]], R2: [[5.0, 5.8, [440, 790]]],
      },
      balls: [{ at: 'L', moves: [['L', 'M', 1.2, 1.7, 'hand', 'Feed the middle'], ['M', 'L', 2.6, 3.1, 'hand', 'Ball inside'],
        ['L', [GX - 20, GY - 8], 3.6, 4.1, 'shot', 'Goal']] }],
      dur: 6.0,
      steps: ['Left runner feeds the middle runner', 'Runners split: one inside, one wide', 'Middle runner picks the finisher and plays it inside', 'Inside runner finishes for a goal', 'Work both sides'],
      stepStart: [0, 1.5, 2.6, 3.6, 5.0],
      notes: [[0, 'Same start'], [1.5, 'Split the runs'], [2.6, 'Inside ball'], [3.6, 'Goal']],
      flashes: [[4.1, 'Goal!']] },
  ],
};
