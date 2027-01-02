// 736 Basic Skills Square (Clontarf Girls 2012 football, Ken's Add Game upload 8, 2027-01-02: hand-drawn square with
// 4 corner cones, 4 middle cones and a group of 3 behind each corner, plus a spoken note).
// Phase 1: solo out to the middle cone in front, round it, back, hand pass to the next player (left, then right).
// Phase 2: solo diagonally across to the far group and hand pass (hand pass, throw to catch over the head, roll).
// Phase 3: kick pass diagonally across and follow the pass; the receiver runs onto it and kicks back to the next player.
// Queues are simulated: the passer always joins the back of a group; receivers run onto every ball (DRILL-RULES).
const K = [[210, 300], [550, 300], [550, 640], [210, 640]];           // TL, TR, BR, BL corner cones
const U = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * Math.SQRT1_2, y * Math.SQRT1_2]); // into the square
const P = U.map(([x, y]) => [-y, x]);                                  // sideways
const at = (k, d, s = 0) => [Math.round(K[k][0] + U[k][0] * d + P[k][0] * s), Math.round(K[k][1] + U[k][1] * d + P[k][1] * s)];
const slot = (k, i) => at(k, -(50 + 50 * i));
const INNER = [0, 1, 2, 3].map((k) => at(k, 160));
const ID = (k, i) => 'ABCD'[k] + i;
const OPP = [2, 3, 0, 1];

function players() {
  const o = {};
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) { const [x, y] = slot(k, i); o[ID(k, i)] = ['red', x, y, '']; }
  return o;
}
const sortSegs = (segs) => { for (const id in segs) segs[id].sort((a, b) => a[0] - b[0]); return segs; };
const add = (segs, id, s) => (segs[id] = segs[id] || []).push(s);

// Phase 1: everyone goes at once, each group on its own cone.
function phase1() {
  const segs = {}, balls = [], PER = 2.3, REPS = 4;
  for (let k = 0; k < 4; k++) {
    const q = [ID(k, 0), ID(k, 1), ID(k, 2)], moves = [];
    for (let r = 0; r < REPS; r++) {
      const t = 0.3 + r * PER, [run, nxt, thd] = q, side = r < 2 ? -1 : 1;
      const I = INNER[k], c = (d, s) => [Math.round(I[0] + U[k][0] * d + P[k][0] * s), Math.round(I[1] + U[k][1] * d + P[k][1] * s)];
      add(segs, run, [t, t + 0.85, c(-30, 0)]);
      add(segs, run, [t + 0.85, t + 1.3, c(0, 26 * side), c(28, 0), c(0, -26 * side)]);
      add(segs, run, [t + 1.3, t + 1.95, at(k, 45, -28 * side)]);
      add(segs, run, [t + 1.95, t + 3.0, at(k, -20, -70 * side), slot(k, 2)]);
      add(segs, nxt, [t + 1.5, t + PER, at(k, 10)]);
      add(segs, thd, [t + 1.6, t + 2.2, slot(k, 1)]);
      moves.push([run, run, t, t + 1.95, 'solo'], [run, nxt, t + 1.95, t + PER, 'hand', k === 0 ? (r < 2 ? 'Left hand' : 'Right hand') : '']);
      q.push(q.shift());
    }
    balls.push({ at: ID(k, 0), moves });
  }
  const dur = 0.3 + REPS * 2.3 + 0.6;
  return {
    n: 1, label: 'Phase 1', sub: 'Solo out and back, hand pass', stillAt: 0, segs: sortSegs(segs), balls, dur,
    steps: ['Front player in every group solos with the left foot out to the middle cone', 'Round the cone, back, hand pass to the next player on the run',
      'Join the back of your group; keep it going', 'Swap: right foot solo, right hand pass'],
    stepStart: [0.3, 1.3, 2.3, 0.3 + 2 * 2.3],
    notes: [[0, '4 groups, one at each corner'], [0.3, 'Solo with the left foot'], [1.2, 'Round the cone'], [2.2, 'Hand pass: next player runs onto it'], [4.9, 'Swap: right foot, right hand']],
    flashes: [[4.9, 'Right side!']],
  };
}

// Phase 2: diagonal pairs (TL-BR, TR-BL) take turns so the middle stays clear.
function phase2() {
  const segs = {}, balls = [], PER = 3.0, REPS = 3, kinds = ['hand', 'throw', 'roll'], labels = ['Hand pass', 'Throw up, catch over the head', 'Roll it along the ground'];
  const q = [0, 1, 2, 3].map((k) => [ID(k, 0), ID(k, 1), ID(k, 2)]);
  const bm = [[], [], [], []];
  for (const [a, b, off] of [[0, 2, 0.3], [1, 3, 1.8]]) {
    for (let r = 0; r < REPS; r++) {
      const t = off + r * PER;
      for (const [from, to] of [[a, b], [b, a]]) {
        const run = q[from][0];
        add(segs, run, [t, t + 2.2, at(to, 70, 30)]);
        add(segs, run, [t + 2.2, t + 3.4, at(to, -10, 75), slot(to, 2)]);
        bm[from].push([run, run, t, t + 2.2, 'solo'], [run, q[to][1], t + 2.2, t + PER, kinds[r], from === a && a === 0 ? labels[r] : '']);
      }
      for (const k of [a, b]) {
        const [, n1, n2] = q[k];
        add(segs, n1, [t + 0.3, t + 0.9, slot(k, 0)]);
        add(segs, n1, [t + 2.3, t + PER, at(k, 12)]);
        add(segs, n2, [t + 0.6, t + 1.2, slot(k, 1)]);
      }
      const ra = q[a].shift(), rb = q[b].shift();
      q[a].push(rb); q[b].push(ra);
    }
  }
  for (let k = 0; k < 4; k++) balls.push({ at: ID(k, 0), moves: bm[k] });
  return {
    n: 2, label: 'Phase 2', sub: 'Solo across the square', stillAt: 0, segs: sortSegs(segs), balls, dur: 1.8 + REPS * 3.0 + 0.6,
    steps: ['Solo diagonally across to the group in the far corner', 'Pass to their front player, who runs onto it and solos back across',
      'Join the back of that group', 'Vary the pass: hand pass, throw up to catch over the head, roll along the ground'],
    stepStart: [0.3, 2.5, 3.0, 3.3],
    notes: [[0, 'Corners take turns so the middle stays clear'], [0.3, 'Solo left foot, then right'], [2.5, 'Hand pass'], [5.5, 'Throw up: catch over the head'], [8.5, 'Roll it: pick it up on the run']],
    flashes: [],
  };
}

// Phase 3: kick passing across each diagonal, the two diagonals alternate.
function phase3() {
  const segs = {}, balls = [], KICKS = 5, GAPK = 2.0;
  const q = [0, 1, 2, 3].map((k) => [ID(k, 0), ID(k, 1), ID(k, 2)]);
  for (const [a, b, off] of [[0, 2, 0.8], [1, 3, 1.8]]) {
    const moves = [];
    add(segs, q[a][0], [0.1, off, at(a, 20)]);
    let from = a, to = b;
    for (let i = 0; i < KICKS; i++) {
      const t = off + i * GAPK, kicker = q[from][0], rec = q[to][0];
      const last = i === KICKS - 1;
      // Follow your pass (Ken 2027-01-02, change 9): run across behind the ball and join the back of that group.
      add(segs, kicker, [t, t + 2.9, at(from, 240, 45), at(to, -10, 75), slot(to, 2)]);
      add(segs, rec, [t - 0.2, t + 0.8, at(to, 40)]);
      if (!last) add(segs, rec, [t + 0.8, t + GAPK, at(to, 55, 30), at(to, 22, 8)]);
      else add(segs, rec, [t + 0.8, t + 1.6, at(to, 60, 20)]);
      const [, n1, n2] = q[to];
      add(segs, n1, [t + 0.1, t + 0.7, slot(to, 0)]);
      add(segs, n2, [t + 0.3, t + 0.9, slot(to, 1)]);
      moves.push([kicker, rec, t, t + 0.8, 'kick', a === 0 && i < 2 ? (i === 0 ? 'Left foot' : 'Right foot') : '']);
      if (!last) moves.push([rec, rec, t + 0.8, t + GAPK, 'solo']);
      q[to].push(q[from].shift());
      // the receiver stays at the front of their group as the next kicker
      [from, to] = [to, from];
    }
    balls.push({ at: q[a][0] && ID(a, 0), moves });
  }
  return {
    n: 3, label: 'Phase 3', sub: 'Kick pass across', stillAt: 0, segs: sortSegs(segs), balls, dur: 1.8 + 5 * 2.0 + 0.4,
    steps: ['Kick pass diagonally across to the far group', 'The receiver runs onto the catch and kicks it back', 'Follow your pass: run across and join the back of that group', 'Left foot, then right foot'],
    stepStart: [0.8, 1.6, 2.2, 2.8],
    notes: [[0, 'Kick pass across the diagonals'], [0.8, 'Left foot'], [1.2, 'Follow your pass'], [1.6, 'Run onto the catch'], [2.8, 'Right foot'], [4.0, 'Both diagonals going']],
    flashes: [],
  };
}

const SPEC = {
  title: 'Basic Skills Square', sub: 'Solo, hand pass and kick pass off both sides', code: 'Football',
  view: [0, 150, 760], gap: 50,
  field: [{ rect: [K[0][0], K[0][1], K[2][0], K[2][1]] }],
  discs: [...K, ...INNER],
  players: players(),
  phases: [phase1(), phase2(), phase3()],
};
