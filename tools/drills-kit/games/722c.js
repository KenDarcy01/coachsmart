// 722c Out of Corner Shooting, CAMOGIE version for the voiceover sample only (Ken 2027-01-02): same movement as 722,
// sliotar instead of a football, strikes instead of kicks. Not a game in the library; used by drills/voice-sample-722c.html.
// Original notes for 722 (Clontarf football, from Ken's Kildare Session 9 doc 2026-12-14):
// Ball kicked into the corner for the inside attacker; two runners come from the middle on angled runs round cones.
// The inside man plays one runner in and runs on to take a ball from a coach and shoot; the runner shoots; the deep
// runner takes a ball from the other coach and shoots. All 3 get a shot. Work both sides.
const GX = 380, GY = 170;
const posts = [{ line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true }];
const SPEC = {
  title: 'Out of Corner Shooting', sub: 'Ball into the corner, three shots', code: 'Camogie', sliotar: true,
  view: [0, 120, 760],
  field: [{ rect: [50, GY, 710, 900], solid: true }, { line: [50, 330, 710, 330] }, ...posts],
  discs: [[200, 600], [330, 620], [280, 400], [500, 400], [600, 560]],
  players: {
    GK: ['white', GX, GY + 34, 'GK'], F: ['red', 140, 860, ''], IA: ['red', 250, 760, ''],
    R1: ['red', 330, 760, ''], R2: ['red', 450, 820, ''],
    C1: ['coach', 280, 370, 'C'], C2: ['coach', 500, 370, 'C'],
  },
  segs: {
    IA: [[0.4, 1.9, [170, 520], [110, 300]], [1.9, 2.8, [170, 250]], [2.8, 3.8, [260, 280], [330, 300]], [3.8, 4.8, [400, 280]]],
    R1: [[0.8, 2.0, [270, 680], [210, 640]], [2.0, 3.0, [200, 520], [230, 420]], [3.0, 4.0, [270, 330], [300, 290]]],
    R2: [[1.4, 2.8, [400, 700], [330, 650]], [2.8, 4.0, [420, 520], [470, 430]], [4.0, 5.2, [500, 340], [480, 300]]],
    GK: [[3.0, 3.6, [GX - 20, GY + 34]], [3.6, 4.4, [GX + 10, GY + 34]], [4.4, 5.6, [GX + 22, GY + 34]]],
  },
  balls: [
    { at: 'F', moves: [['F', 'IA', 0.6, 1.9, 'kick', 'Strike into the corner'], ['IA', 'R1', 2.7, 3.2, 'hand', 'Runner first'], ['R1', [GX - 8, GY - 40], 3.6, 4.2, 'shot', 'Shot 1']] },
    { at: 'C1', moves: [['C1', 'IA', 3.3, 3.8, 'hand', ''], ['IA', [GX + 6, GY - 40], 4.2, 4.8, 'shot', 'Shot 2']] },
    { at: 'C2', moves: [['C2', 'R2', 4.0, 4.5, 'hand', ''], ['R2', [GX + 14, GY - 40], 4.9, 5.5, 'shot', 'Shot 3']] },
  ],
  dur: 6.4,
  steps: ['Sliotar struck into the corner for the inside forward to run onto', 'Two runners come from the middle on angled runs round the cones',
    'The inside forward hand passes to the first runner, who strikes a point', 'The inside forward runs on, takes a sliotar from the coach and shoots', 'The deep runner takes a sliotar from the other coach and shoots; rotate sides'],
  stepStart: [0, 0.8, 2.7, 3.3, 4.0],
  notes: [[0, 'Feeder, inside attacker, two runners'], [0.6, 'Into the corner'], [2.0, 'Angled runs round the cones'], [2.7, 'Runner first'], [3.6, 'Three shots, all on the run']],
  flashes: [[4.2, 'Point!'], [4.8, 'Point!'], [5.5, 'Point!']],
};
