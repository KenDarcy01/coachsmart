// 711 React & Compete (Clontarf football, added 2026-12-12). Original card: 3 cones in a triangle, a feeder beside each
// cone (top one above it, bottom two to the left of theirs), A and B side by side in the middle. Any feeder throws a
// high ball in; A and B contest it on the run; a clean catch is dropped at once, a break ends the contest; both race
// round the nearest cone and react to whichever feeder throws next. The retriever (grey, from the text) clears each
// ball back to its feeder. Coordinates: original 800px card mapped by M.
const M = (x, y) => [Math.round(380 + (x - 400) * 0.75), Math.round(480 + (y - 420) * 0.75)];
const TOP = M(434, 265), BL = M(107, 603), BR = M(761, 603);
// Each sprint goes round the cone AND its feeder (they stand 1.5 m apart), the nearest pair to the contest.
const SPEC = {
  title: 'React & Compete', sub: 'Contest the high ball, then react', code: 'Football',
  view: [0, 100, 760],
  cones: [TOP, BL, BR],
  players: {
    F1: ['red', ...M(434, 195), ''], F2: ['red', ...M(38, 603), ''], F3: ['red', ...M(692, 603), ''],
    A: ['red', ...M(400, 480), 'A'], B: ['white', ...M(468, 480), 'B'], R: ['grey', 380, 700, 'R'],
  },
  segs: {
    A: [[0.5, 1.6, [388, 480], [395, 440]], [1.6, 3.4, [450, 400], [470, 330], [450, 262], [362, 262], [342, 330], [362, 400]],
      [3.4, 4.4, [410, 470], [455, 515]], [4.4, 6.2, [580, 560], [690, 555], [718, 617], [690, 680], [580, 680], [545, 640]],
      [6.2, 7.2, [420, 560], [345, 507]], [7.2, 9.2, [179, 560], [69, 555], [41, 617], [69, 680], [179, 680], [214, 640]],
      [9.2, 10.2, [320, 530], [394, 448]], [10.2, 11.0, [370, 480]]],
    B: [[0.5, 1.6, [436, 480], [428, 446]], [1.6, 3.4, [480, 410], [505, 325], [480, 235], [332, 235], [307, 325], [332, 410]],
      [3.4, 4.4, [400, 470], [490, 505]], [4.4, 6.2, [570, 535], [700, 530], [745, 617], [700, 705], [565, 705], [520, 650]],
      [6.2, 7.2, [400, 560], [318, 492]], [7.2, 9.2, [189, 535], [64, 535], [24, 617], [64, 700], [194, 705], [239, 650]],
      [9.2, 10.2, [340, 560], [428, 455]], [10.2, 11.0, [450, 480]]],
    R: [[1.8, 3.0, [390, 560], [382, 478]], [3.0, 3.8, [350, 430]], [3.8, 5.2, [330, 520], [475, 578]], [5.2, 6.0, [540, 560]],
      [6.0, 7.9, [470, 680], [360, 690], [302, 533]], [7.9, 8.7, [240, 600]], [8.7, 10.0, [300, 700], [380, 700]]],
  },
  balls: [
    { at: 'F1', moves: [['F1', 'A', 0.6, 1.6, 'throw', 'High ball'], ['A', [402, 462], 1.7, 1.95, 'roll', ''], ['R', 'R', 3.0, 3.2, 'solo'],
      ['R', 'F1', 3.25, 3.65, 'hand', ''], ['F1', 'A', 9.2, 10.2, 'throw', 'High ball'], ['A', [400, 472], 10.3, 10.55, 'roll', '']] },
    { at: 'F3', moves: [['F3', [472, 515], 3.4, 4.4, 'throw', 'High ball'], [[472, 515], [495, 560], 4.4, 4.7, 'roll', ''], ['R', 'R', 5.2, 5.4, 'solo'],
      ['R', 'F3', 5.4, 5.8, 'hand', '']] },
    { at: 'F2', moves: [['F2', 'B', 6.2, 7.2, 'throw', 'High ball'], ['B', [322, 515], 7.3, 7.55, 'roll', ''], ['R', 'R', 7.9, 8.1, 'solo'],
      ['R', 'F2', 8.1, 8.5, 'hand', '']] },
  ],
  dur: 11.8,
  steps: ['A feeder throws a high ball into the middle for A and B to contest',
    'Catch it clean and drop it straight away; if it breaks, the contest is over',
    'Both sprint round an outside cone while the retriever clears the ball',
    'Any feeder throws the next ball: react to whichever cone it comes from',
    'Feeders talk to each other so the next ball comes in quickly',
    'Rotate feeders, competitors and retriever after a set number of feeds'],
  stepStart: [0, 1.6, 1.8, 3.4, 4.4, 4.6, 6.2, 7.2, 7.4, 8.7, 9.2, 10.2, 10.9],
  lineNo: [1, 2, 3, 4, 2, 3, 4, 2, 3, 5, 4, 2, 6],
  notes: [[0, '3 feeders, A v B in the middle, a retriever'], [0.6, 'Top feeder: high ball'], [1.6, 'A takes it clean: drop it'], [1.8, 'Race round the nearest cone'],
    [3.4, 'Next ball from the right: react'], [4.4, 'It breaks: leave it'], [4.6, 'Round the cone, retriever clears'], [6.2, 'Now from the left'],
    [7.2, 'B wins this one'], [7.4, 'Sprint round the cone'], [8.7, 'Feeders call who throws next'], [9.2, 'Top feeder again'], [10.2, 'A again'], [10.9, 'Swap roles after a set number']],
  flashes: [[1.6, 'Clean catch!'], [4.45, 'Breaks!'], [7.2, 'Clean catch!'], [10.9, 'Rotate']],
};
