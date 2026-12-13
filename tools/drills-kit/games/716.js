// 716 Fill the Field (Clontarf football, from an uploaded session plan 2026-12-13; no picture in the plan).
// A large rectangle split into 6 lanes along its length, 6 v 6, posts at each end. The team in possession keeps a
// player in every lane: stay wide, move into space, make runs. Red attack the top posts, white mark goal side.
const X0 = 70, X1 = 690, Y0 = 200, Y1 = 820, LW = (X1 - X0) / 6, GX = 380;
const lane = (i) => Math.round(X0 + LW * (i + 0.5));
const start = [600, 680, 560, 750, 640, 580];
const red = {
  R1: [[2.4, 4.6, [lane(0), 470], [lane(0), 400]], [4.6, 6.4, [lane(0), 340]]],
  R2: [[0.5, 2.0, [lane(1), 560], [lane(1), 515]], [2.0, 3.6, [lane(1), 430]]],
  R3: [[1.3, 3.0, [lane(2), 470], [lane(2), 420]], [3.0, 5.0, [lane(2), 350]]],
  R4: [[0.2, 0.6, [lane(3), 690]], [0.6, 3.2, [lane(3), 600]], [3.2, 7.4, [lane(3), 450], [lane(3) + 10, 330]], [7.4, 8.6, [lane(3) - 10, 290]]],
  R5: [[3.8, 6.0, [lane(4), 500], [lane(4), 420]], [6.0, 7.6, [lane(4), 360]]],
  R6: [[5.0, 6.4, [lane(5), 450]], [6.4, 7.2, [lane(5), 400]], [7.2, 8.4, [lane(5), 350]]],
};
const players = {}, segs = {};
for (let i = 0; i < 6; i++) {
  const r = 'R' + (i + 1), w = 'W' + (i + 1);
  players[r] = ['red', lane(i), start[i], ''];
  players[w] = ['white', lane(i) + 22, start[i] - 62, ''];
  segs[r] = red[r].map(([t0, t1, ...pts]) => [t0, t1, ...pts.map(([x, y]) => [x, y + 70])]);
  segs[w] = red[r].map(([t0, t1, ...pts]) => [t0 + 0.25, t1 + 0.3, ...pts.map(([x, y]) => [x + 22, y + 8])]);
}
const SPEC = {
  title: 'Fill the Field', sub: 'A player in every lane', code: 'Football',
  view: [0, 140, 760],
  field: [{ rect: [X0, Y0, X1, Y1], solid: true },
    ...[1, 2, 3, 4, 5].map((k) => ({ line: [X0 + LW * k, Y0, X0 + LW * k, Y1] })),
    { line: [GX - 40, Y0, GX + 40, Y0], solid: true }, { line: [GX - 40, Y0 - 30, GX - 40, Y0], solid: true }, { line: [GX + 40, Y0 - 30, GX + 40, Y0], solid: true },
    { line: [GX - 40, Y1, GX + 40, Y1], solid: true }, { line: [GX - 40, Y1, GX - 40, Y1 + 30], solid: true }, { line: [GX + 40, Y1, GX + 40, Y1 + 30], solid: true }],
  discs: [0, 1, 2, 3, 4, 5, 6].flatMap((k) => [[X0 + LW * k, Y0], [X0 + LW * k, Y1]]),
  players, segs,
  balls: [{ at: 'R4', moves: [
    ['R4', 'R2', 0.6, 1.45, 'kick', 'Kick pass'], ['R2', 'R3', 2.0, 2.45, 'hand', ''], ['R3', 'R1', 3.0, 3.85, 'kick', 'Wide'],
    ['R1', 'R5', 4.6, 5.9, 'kick', 'Switch it'], ['R5', 'R6', 6.0, 6.4, 'hand', ''], ['R6', 'R4', 7.2, 7.65, 'hand', 'Inside'],
    ['R4', [GX, Y0 - 20], 8.0, 8.8, 'shot', 'Point!']] }],
  dur: 9.8,
  steps: ['6 v 6: the team with the ball keeps a player in every lane', 'Stay wide and move up your lane into space',
    'Work it across the lanes with hand and kick passes', 'Switch the play to the free lane', 'Make a run through the middle and take the score'],
  stepStart: [0, 0.6, 2.0, 4.6, 7.2],
  lineNo: [1, 2, 3, 4, 5],
  notes: [[0, 'One red player in each lane'], [0.6, 'Kick pass to the lane runner'], [2.0, 'Hand pass inside, kick it wide'],
    [4.6, 'Switch to the far side'], [7.2, 'Runner through the middle'], [8.0, 'Point']],
  flashes: [[8.7, 'Point!']],
};
