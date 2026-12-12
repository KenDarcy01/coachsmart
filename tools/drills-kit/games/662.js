// 662 Triangle Passing (soccer starter set, no club). Same layout as the original card: 3 cones in a triangle 10 m
// apart (A bottom left, B top, C bottom right), a group of 4 with 2 at A. Pass A to B to C to A and follow your pass,
// running round the outside of the triangle so you arrive at the next cone just as the ball does.
const S_ = 0.4, M = (x, y) => [20 + x * S_, 100 + y * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const T = 1.8, PASS = 0.7, NP = 6;
const RC = { A: [330, 1640], B: [988, 70], C: [1650, 1640] };           // where a player takes the ball
const PC = { A: [400, 1600], B: [1050, 110], C: [1590, 1600] };          // where they pass from (after a turning touch)
const ROUTE = { A: [[230, 1350], [620, 700], [850, 250]], B: [[1150, 260], [1420, 760], [1760, 1380]], C: [[1350, 1790], [900, 1820], [520, 1790]] };
const NEXT = { A: 'B', B: 'C', C: 'A' };
const cones = ['A', 'B', 'C'];
// touch order with 4 players: P1(A) P3(B) P4(C) P2(A) P1(B) P3(C) P4(A) ...
const order = ['P1', 'P3', 'P4', 'P2'];
const segs = { P1: [], P2: [], P3: [], P4: [] }, moves = [];
for (let k = 0; k <= NP; k++) {
  const who = order[k % 4], c = cones[k % 3], tPass = 0.3 + k * T, tRecv = tPass - (T - PASS);
  if (k > 0) segs[who].push([+tRecv.toFixed(2), +tPass.toFixed(2), M(...PC[c])]);
  if (k < NP) {
    const nxt = order[(k + 1) % 4];
    moves.push([who, nxt, +tPass.toFixed(2), +(tPass + PASS).toFixed(2), 'pass', k === 0 ? 'Pass and follow' : undefined]);
    const arrive = tPass + 3 * T + PASS;                                    // this player's next touch, one cone on
    segs[who].push([+tPass.toFixed(2), +arrive.toFixed(2), ...MP(ROUTE[c]), M(...RC[NEXT[c]])]);
  }
}
// P2 waits behind P1 at A, steps up to take pass 2
segs.P2.unshift([0.3 + 2 * T + PASS - 0.9, 0.3 + 2 * T + PASS, M(...RC.A)]);
segs.P3.unshift([0.3, 0.3 + PASS, M(...RC.B)]);
segs.P4.unshift([0.3 + T, 0.3 + T + PASS, M(...RC.C)]);
moves.forEach((m) => { if (!m[5]) m.length = 5; });
const SPEC = {
  title: 'Triangle Passing', sub: 'Pass and follow your pass', code: 'Soccer', feet: true,
  view: [0, 80, 760],
  field: [],
  cones: MP([[365, 1490], [988, 240], [1612, 1490]]),
  players: { P1: ['red', ...M(365, 1645), 1], P2: ['red', ...M(187, 1645), 2], P3: ['red', ...M(988, 60), 3], P4: ['red', ...M(1612, 1690), 4] },
  segs,
  balls: [{ at: 'P1', moves }],
  dur: 0.3 + NP * T + 0.6,
  steps: ['Groups of 4 to 6 at 3 cones in a triangle, 10 m apart', 'Pass from A to B, then follow your pass', 'B receives, turns and passes to C, then follows',
    'C passes back to A and follows', 'Keep the ball moving; change direction after 2 minutes'],
  stepStart: [0, 0.3, 0.3 + T, 0.3 + 2 * T, 0.3 + 3 * T],
  notes: [[0, 'One ball per group'], [0.3, 'Pass on the ground to the cone'], [0.3 + T, 'Open up to receive, turn and pass'], [0.3 + 2 * T, 'Run round the outside'],
    [0.3 + 3 * T, 'Arrive as the ball arrives']],
  flashes: [],
};
