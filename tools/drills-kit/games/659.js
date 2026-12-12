// 659 Cone Slalom Dribble (soccer starter set, no club). Same layout as the original card: a start cone and a line
// of 6 cones going away, the group queued beside the start cone. Dribble in and out to the end, turn round the last
// cone, dribble straight back and pass to the next player, who is already moving onto it.
const X = 480, Y0 = 880, GAP = 120, L = 418, R = 542;
const slalom = (t0, dt, from) => {
  const ys = [1, 2, 3, 4, 5, 6].map((i) => Y0 - i * GAP);
  const pts = [[430, 830], [L, ys[0]], [R, ys[1]], [L, ys[2]], [R, ys[3]], [L, ys[4]], [L, ys[5]], [X, ys[5] - 62], [R, ys[5] + 10]];
  const out = []; let t = t0, prev = from;
  const len = pts.reduce((a, p, i) => a + Math.hypot(p[0] - (i ? pts[i - 1][0] : from[0]), p[1] - (i ? pts[i - 1][1] : from[1])), 0);
  pts.forEach((p) => { const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]); const t1 = t + dt * d / len; out.push([+t.toFixed(3), +t1.toFixed(3), p]); t = t1; prev = p; });
  return out;
};
const S1 = slalom(0.3, 5.7, [385, 880]);
const S2 = slalom(9.1, 5.7, [385, 880]);
const SPEC = {
  title: 'Cone Slalom Dribble', sub: 'In and out of the cones, straight back, pass on', code: 'Soccer', feet: true,
  view: [40, 90, 860],
  field: [],
  cones: [[X, Y0], ...[1, 2, 3, 4, 5, 6].map((i) => [X, Y0 - i * GAP])],
  players: { P1: ['red', 385, 880, 1], P2: ['red', 305, 880, 2], P3: ['red', 225, 880, 3] },
  segs: {
    P1: [...S1, [6.0, 9.2, [600, 880]], [9.2, 11.6, [610, 920], [420, 935], [305, 885]]],
    P2: [[0.8, 1.6, [385, 880]], ...S2.filter((s) => s[0] < 12.6)],
    P3: [[1.0, 1.8, [305, 880]], [9.4, 10.4, [385, 880]]],
  },
  balls: [{ at: 'P1', moves: [['P1', 'P1', 0.3, 9.2, 'solo', 'Dribble'], ['P1', 'P2', 9.2, 9.65, 'pass', 'Pass on'], ['P2', 'P2', 9.65, 12.6, 'solo']] }],
  dur: 12.8,
  steps: ['Groups of 3 or 4 behind the start cone, a line of 6 cones 2 m apart', 'First player dribbles in and out of the cones to the end',
    'Turn at the last cone and dribble straight back', 'Pass to the next player, who goes straight away', 'Join the back of your line: a relay against the other groups'],
  stepStart: [0, 0.3, 6.0, 9.1, 9.7],
  notes: [[0, 'One ball per group'], [0.3, 'Little touches, ball close'], [3.0, 'Use both feet'], [6.0, 'Head up, dribble back at speed'], [9.1, 'Next player is already moving'], [9.7, 'Back of the line']],
  flashes: [],
};
