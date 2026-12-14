// 733 Puck-Out Press: 8 v 6 (Dublin Minor camogie, from Ken's hand-drawn Friday sheet 2026-12-14).
// Forwards (red) set up as if dropping off to stop the long puck-out and invite the short one. The goalkeeper
// pucks short to the full-back line; the forwards press as a unit, close the nearest options and leave the 2
// furthest away free. Backs (white) get 2 extra (8 v 6) and must work it or run it through one of the gates.
// Phase 1: the press wins it, score. Phase 2: the backs find the free player and run it through a gate.
const GX = 380, GY = 170;
const posts = [{ line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true }];
const press = { // forwards squeeze up as a unit on the ball side
  F1: [[1.0, 2.2, [215, 375]]], F2: [[1.0, 2.2, [300, 365]]], F3: [[1.1, 2.3, [460, 410]]],
  F4: [[1.1, 2.3, [195, 560]]], F5: [[1.1, 2.3, [330, 570]]], F6: [[1.2, 2.4, [440, 640]]],
};
const phase1 = {
  n: 1, label: 'Phase 1', sub: 'Press as a unit and win it', stillAt: 0,
  segs: {
    ...press,
    F4: [[1.1, 2.3, [195, 560]], [2.3, 2.7, [185, 485]], [2.7, 3.3, [220, 430]]],
    F2: [[1.0, 2.2, [300, 365]], [2.8, 3.6, [330, 310]], [3.6, 4.2, [350, 290]]],
    D1: [[2.0, 2.6, [200, 360]], [2.8, 3.4, [240, 350]]], D4: [[2.0, 2.6, [190, 470]], [2.7, 3.3, [215, 450]]],
    GK: [[3.9, 4.4, [GX - 10, GY + 28]]],
  },
  balls: [{ at: 'GK', moves: [['GK', 'D1', 0.4, 1.2, 'kick', 'Short puck-out'], ['D1', 'F4', 2.3, 2.7, 'hand', 'Turnover'],
    ['F4', 'F2', 3.0, 3.4, 'hand', ''], ['F2', [GX - 6, GY - 40], 3.9, 4.5, 'shot', 'Point']] }],
  dur: 5.4,
  steps: ['Forwards drop off to stop the long puck-out and invite the short one', 'Goalkeeper pucks short to the full-back line',
    'Forwards press as a unit: close the nearest options, leave the 2 furthest away free', 'Win it back and score'],
  stepStart: [0, 0.4, 1.0, 2.6],
  notes: [[0, 'Drop off: invite the short puck-out'], [1.0, 'Press as a unit'], [2.4, 'Turnover'], [3.9, 'Point']],
  flashes: [[4.5, 'Point!']],
};
const phase2 = {
  n: 2, label: 'Phase 2', sub: 'Backs work it through a gate', stillAt: 0,
  segs: {
    ...press,
    F1: [[1.0, 2.2, [300, 370]], [2.2, 3.2, [420, 360]]],
    F2: [[1.0, 2.2, [400, 375]], [2.2, 3.2, [480, 390]]],
    F6: [[1.2, 2.4, [440, 640]], [3.0, 4.6, [520, 760]]],
    F3: [[1.1, 2.3, [460, 410]], [2.4, 3.6, [540, 440]]],
    D3: [[1.4, 2.2, [590, 360]], [2.2, 3.0, [610, 430]]],
    D6: [[2.2, 3.2, [610, 570]], [3.2, 4.8, [620, 760], [600, 860]]],
  },
  balls: [{ at: 'GK', moves: [['GK', 'D2', 0.4, 1.2, 'kick', 'Short puck-out'], ['D2', 'D3', 1.8, 2.3, 'hand', 'Find the free player'],
    ['D3', 'D6', 2.8, 3.2, 'hand', ''], ['D6', 'D6', 3.2, 4.8, 'solo', 'Run it through the gate']] }],
  dur: 5.6,
  steps: ['Goalkeeper pucks short to the full-back line', 'Forwards press; the backs move it to the free player', 'Work it up the pitch with the spare players',
    'Run it through a gate to score for the backs'],
  stepStart: [0, 1.0, 2.6, 3.2],
  notes: [[0, 'Backs have 2 extra: 8 v 6'], [1.8, 'Find the free player'], [3.2, 'Through the gate']],
  flashes: [[4.8, 'Through the gate!']],
};
const SPEC = {
  title: 'Puck-Out Press: 8 v 6', sub: 'Invite the short puck-out, press as a unit', code: 'Camogie',
  view: [-8, 118, 776], gap: 50,
  field: [{ rect: [40, GY, 720, 900], solid: true }, ...posts],
  gates: [[120, 850, 200, 850], [560, 850, 640, 850]],
  players: {
    GK: ['white', GX, GY + 30, 'GK'],
    D1: ['white', 200, 330, ''], D2: ['white', 380, 330, ''], D3: ['white', 560, 330, ''],
    D4: ['white', 180, 500, ''], D5: ['white', 380, 500, ''], D6: ['white', 580, 500, ''],
    D7: ['white', 280, 640, ''], D8: ['white', 500, 640, ''],
    F1: ['red', 220, 430, ''], F2: ['red', 380, 430, ''], F3: ['red', 560, 430, ''],
    F4: ['red', 180, 720, ''], F5: ['red', 380, 720, ''], F6: ['red', 600, 720, ''],
  },
  phases: [phase1, phase2],
};
