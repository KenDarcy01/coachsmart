// 732 Win It, Keep It, Deliver to the Corner (Dublin Minor camogie, from Ken's hand-drawn Friday sheets 2026-12-14).
// Phase 1 (sheet 1): 4 v 2 in box A, win it and keep it for 3 passes, long delivery into the corner channel for the
// full forward (1 v 1 with her marker inside). Ken 2026-12-15: only 8 players (+GK optional): once the ball goes in to
// the full forward, 2 forwards and 1 defender LEAVE the box; the forwards drive into the space the full forward left,
// take the return pass and go for goal (3 v 2). Phase 2 uses the same 8: 3 v 2 up top, 2 v 1 left in box A.
// Phase 2 (sheet 2, Ken: "even if the defenders win it they are clearing into a 2 v 1 so we keep the play rolling"):
// scoring zone 3 v 2 near goal, outer box 2 v 1. The defender wins the delivery and clears out; our 2 win it back
// in the 2 v 1 and deliver again; 3 v 2 finish.
const GX = 380, GY = 170;
const posts = [{ line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true }];
const GOAL = [GX + 18, GY - 4];
const base = [{ rect: [40, GY, 720, 900], solid: true }, ...posts];
// Off-pitch parking for phase 2's spare players (top corners are out of the picture crop? no: keep them visible but idle)
const at = (x, y) => [0, 0.02, [x, y]];

const phase1 = {
  n: 1, label: 'Phase 1', sub: 'Win it, keep it, deliver, 3 v 2', stillAt: 0,
  field: [...base, { zone: [200, 600, 560, 830] }, { rect: [200, 600, 560, 830] }, { text: [214, 622, 'A'] }, { text: [96, 262, 'B'] }],
  segs: {
    D1: [[0.6, 1.4, [300, 650]], [1.6, 2.4, [470, 660]], [2.6, 3.4, [500, 760]]],
    D2: [[0.9, 1.8, [450, 700]], [2.0, 2.8, [470, 770]], [3.0, 3.6, [460, 740]], [3.6, 5.2, [440, 560], [400, 430]], [5.2, 6.0, [385, 330]]],
    A2: [[1.0, 1.6, [520, 630]], [1.8, 2.4, [540, 660]], [3.4, 5.0, [460, 520], [330, 420]], [5.0, 5.9, [300, 340], [320, 290]]],
    A4: [[1.8, 2.4, [530, 790]], [2.6, 3.2, [520, 810]], [3.4, 5.2, [520, 600], [480, 450]], [5.2, 6.2, [460, 330], [430, 280]]],
    FF: [[3.1, 4.4, [150, 360], [130, 290]], [4.4, 5.0, [170, 280]]],
    M: [[3.3, 4.6, [170, 330]], [4.6, 5.4, [250, 330]], [5.4, 6.2, [320, 290]]],
    A1: [[3.6, 5.0, [300, 700]]], A3: [[2.4, 3.0, [260, 760]], [3.0, 3.4, [270, 740]], [3.6, 5.0, [330, 780]]],
    GK: [[5.9, 6.5, [GX + 20, GY + 26]]],
  },
  balls: [{ at: 'C', moves: [['C', 'A1', 0.3, 0.9, 'throw', 'Play it in'], ['A1', 'A2', 1.2, 1.6, 'hand', '1'], ['A2', 'A4', 2.0, 2.4, 'hand', '2'], ['A4', 'A3', 2.7, 3.1, 'hand', '3'],
    ['A3', 'FF', 3.4, 4.4, 'kick', 'Long ball into the corner'], ['FF', 'A2', 4.6, 5.0, 'hand', 'Return'], ['A2', 'A4', 5.5, 5.9, 'hand', '3 v 2'], ['A4', GOAL, 6.2, 6.7, 'shot', 'Goal']] }],
  dur: 7.6,
  steps: ['A: play the ball into the 4 v 2', 'A: win it and keep it for 3 passes', 'B: deliver it long into the corner channel; the full forward runs hard into the space',
    '2 forwards and 1 defender leave the box: the forwards drive into the space the full forward left', '3 v 2: return pass, commit the defender, go for goal'],
  stepStart: [0, 1.0, 3.2, 3.5, 4.6],
  notes: [[0, '4 v 2 in box A, 1 v 1 inside'], [1.2, 'Keep it: 3 passes'], [3.4, 'Long into the corner'], [3.6, '2 forwards and 1 defender leave the box'], [4.6, 'Return pass'], [5.5, '3 v 2: go for goal']],
  flashes: [[6.7, 'Goal!']],
};

const phase2 = {
  n: 2, label: 'Phase 2', sub: 'Keep it rolling: clear into the 2 v 1', stillAt: 0.05,
  field: [...base, { zone: [120, 230, 640, 470] }, { rect: [120, 230, 640, 470] }, { text: [580, 254, '3 v 2'] },
    { zone: [230, 640, 530, 850] }, { rect: [230, 640, 530, 850] }, { text: [244, 664, '2 v 1'] }],
  segs: {
    FF: [at(250, 400), [0.6, 1.5, [220, 330]], [1.5, 2.2, [250, 360]], [4.0, 5.2, [300, 330], [330, 300]], [5.2, 6.2, [350, 300]]], GK: [[5.9, 6.5, [GX - 16, GY + 26]]],
    A2: [at(380, 420), [0.8, 1.6, [420, 380]], [4.2, 5.1, [470, 330]], [5.1, 6.0, [450, 290]]],
    A4: [at(520, 400), [3.8, 5.1, [520, 330], [480, 280]], [5.1, 5.8, [440, 300]]],
    M: [at(240, 320), [0.6, 1.5, [210, 300]], [1.8, 2.6, [240, 340]], [4.0, 5.3, [320, 290]], [5.3, 6.0, [320, 270]]],
    D2: [at(440, 330), [4.2, 5.3, [460, 300]], [5.3, 6.0, [410, 270]]],
    A1: [at(300, 720), [2.6, 3.2, [330, 760]], [3.4, 4.0, [360, 700]], [4.0, 4.4, [370, 690]]],
    A3: [at(460, 760), [2.2, 3.0, [420, 780]], [3.0, 3.5, [400, 760]]],
    D1: [at(380, 800), [2.3, 3.1, [400, 790]], [3.3, 4.1, [370, 730]]],
  },
  balls: [{ at: [320, 702], moves: [['A1', [215, 300], 0.5, 1.5, 'kick', 'Long ball in'], [[215, 300], 'M', 1.5, 1.6, 'solo', 'Defender wins it'],
    ['M', 'A3', 1.9, 3.0, 'kick', 'Clears into the 2 v 1'], ['A3', 'A1', 3.4, 3.8, 'hand', 'Win it back'], ['A1', 'A4', 4.1, 5.1, 'kick', 'Deliver again'],
    ['A4', 'FF', 5.5, 5.9, 'hand', '3 v 2'], ['FF', GOAL, 6.2, 6.7, 'shot', 'Goal']] }],
  dur: 7.6,
  steps: ['Scoring zone: 3 v 2 near goal; outer box: 2 v 1', 'Long ball into the scoring zone; this time the defender wins it',
    'The defender clears out into the 2 v 1 box', 'Our 2 win it back and deliver again: play never stops', 'Attack the space, 3 v 2, go for goal'],
  stepStart: [0, 0.5, 1.9, 3.0, 5.2],
  notes: [[0, '3 v 2 and 2 v 1'], [1.5, 'Defender wins it'], [2.0, 'Clear into the 2 v 1'], [3.2, 'Win it back'], [4.1, 'Deliver again']],
  flashes: [[6.7, 'Goal!']],
};

const SPEC = {
  title: 'Win It, Keep It, Deliver to the Corner', sub: 'Long delivery, attack the space, 3 v 2', code: 'Camogie',
  view: [-8, 118, 776], gap: 50,
  field: base,
  discs: [[110, 280]],
  players: {
    GK: ['white', GX, GY + 30, 'GK'], C: ['coach', 380, 870, 'C'],
    A1: ['red', 240, 650, ''], A2: ['red', 500, 640, ''], A3: ['red', 250, 790, ''], A4: ['red', 510, 800, ''],
    D1: ['white', 330, 700, ''], D2: ['white', 430, 740, ''],
    FF: ['red', 190, 440, 'FF'], M: ['white', 200, 410, ''],
  },
  phases: [phase1, phase2],
};
