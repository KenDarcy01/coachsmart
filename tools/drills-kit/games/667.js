// 667 4 Goal Game (soccer starter set, no club). Same layout as the original card: a 30 x 30 m area with a small cone
// goal at each corner, green (bottom half) attack the 2 goals at the top, white attack the 2 at the bottom.
// Green build it up, white crowd the left goal, so green switch play and dribble through the free right goal.
// After a score the other team restarts from their own end line.
const S_ = 0.4, M = (x, y) => [20 + x * S_, 100 + y * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const SPEC = {
  title: '4 Goal Game', sub: 'Two goals to attack, two to defend', code: 'Soccer', feet: true,
  view: [0, 100, 760],
  field: [{ rect: [...M(130, 220), ...M(1670, 1575)] }, { line: [...M(130, 900), ...M(1670, 900)] }],
  cones: MP([[222, 220], [403, 220], [1383, 220], [1577, 220], [222, 1575], [416, 1575], [1383, 1575], [1577, 1575]]),
  players: {
    R1: ['red', ...M(513, 1170), 1], R2: ['red', ...M(1145, 1092), 2], R3: ['red', ...M(860, 1403), 3],
    W1: ['white', ...M(707, 745), 1], W2: ['white', ...M(1145, 667), 2], W3: ['white', ...M(403, 822), 3],
  },
  segs: {
    R3: [seg(0.3, 0.5, [870, 1380]), seg(0.5, 5.0, [900, 1100], [950, 800], [1000, 600]), seg(5.0, 9.0, [950, 800], [850, 1150])],
    R2: [seg(0.3, 0.8, [1120, 1010]), seg(0.8, 1.4, [1090, 950]), seg(1.4, 3.6, [1250, 820], [1400, 620]), seg(3.6, 5.0, [1460, 400], [1480, 150]), seg(5.0, 9.0, [1400, 500], [1250, 1000])],
    R1: [seg(0.3, 1.9, [520, 1000]), seg(1.9, 3.0, [500, 850], [480, 700]), seg(3.0, 5.0, [520, 560], [600, 450]), seg(5.0, 9.0, [550, 800], [500, 1150])],
    W3: [seg(0.8, 3.0, [420, 700], [430, 580]), seg(3.0, 5.0, [500, 480]), seg(5.0, 9.0, [450, 600], [420, 900])],
    W1: [seg(1.0, 3.0, [800, 850], [760, 760]), seg(3.0, 5.0, [1000, 600], [1150, 450]), seg(5.0, 5.9, [950, 200]), seg(5.9, 6.4, [900, 260]), seg(6.4, 9.0, [850, 700], [760, 1100])],
    W2: [seg(0.8, 1.6, [1140, 900]), seg(1.6, 3.6, [1220, 780], [1260, 700]), seg(3.6, 5.0, [1380, 420]), seg(5.0, 6.4, [1200, 300], [1100, 320]), seg(6.4, 9.0, [1150, 800], [1250, 1200])],
  },
  balls: [
    { at: 'R3', hideAfter: 5.6, moves: [['R3', 'R2', 0.3, 0.8, 'pass'], ['R2', 'R2', 0.8, 1.4, 'solo'], ['R2', 'R1', 1.4, 1.9, 'pass'], ['R1', 'R1', 1.9, 3.0, 'solo'],
      ['R1', 'R2', 3.0, 3.6, 'pass', 'Switch play'], ['R2', 'R2', 3.6, 5.0, 'solo', 'Through the goal']] },
    { at: P(900, 160), from: 5.6, moves: [[P(900, 160), 'W1', 5.6, 5.9, 'solo', 'Restart'], ['W1', 'W2', 5.9, 6.4, 'pass'], ['W2', 'W2', 6.4, 9.0, 'solo']] },
  ],
  dur: 9.2,
  steps: ['Two teams, a small goal (2 cones 2 m apart) in each corner', 'Attack the 2 goals at the far end, defend the 2 at your end', 'Score by passing or dribbling through either goal',
    'No goalkeepers', 'After a score, the other team restarts from their own end line'],
  stepStart: [0, 0.3, 3.0, 4.2, 5.4], lineNo: [1, 2, 3, 4, 5],
  notes: [[0, '30 m x 30 m'], [0.3, 'Pass and move'], [3.0, 'One goal is crowded: switch to the other'], [5.0, 'Goal!'], [5.6, 'White restart from their end line']],
  flashes: [[5.0, 'Goal!']],
};
