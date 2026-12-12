// 666 Heading Pairs (soccer starter set, no club). Same layout as the original card: two pairs, A with the ball on
// one side of a line, B 5 m away on the other. A throws underarm to B's forehead, B steps in and heads it back into
// A's hands. After a few headers they swap roles.
const A1 = [217, 320], A2 = [542, 320], B1 = [217, 644], B2 = [542, 644];
const segs = { A1: [], A2: [], B1: [], B2: [] }, balls = [];
const pair = (a, b, A, B, off, label) => {
  const moves = [];
  for (let i = 0; i < 6; i++) {
    const t = off + 0.4 + i * 1.4, swap = i >= 3, thr = swap ? b : a, hd = swap ? a : b, H = swap ? A : B, dir = swap ? 1 : -1;
    if (i === 3) { moves.push([a, b, t - 0.6, t - 0.1, 'roll', label ? 'Swap' : undefined]); }
    moves.push([thr, hd, t, t + 0.6, 'throw', label && i === 0 ? 'Underarm throw' : undefined]);
    moves.push([hd, thr, t + 0.6, t + 1.05, 'kick', 'Header']);
    segs[hd].push([+(t + 0.25).toFixed(2), +(t + 0.6).toFixed(2), [H[0], H[1] + dir * 26]]);
    segs[hd].push([+(t + 0.6).toFixed(2), +(t + 1.1).toFixed(2), [H[0], H[1]]]);
  }
  moves.forEach((m) => { if (!m[5]) m.length = 5; });
  balls.push({ at: a, moves });
};
pair('A1', 'B1', A1, B1, 0, true);
pair('A2', 'B2', A2, B2, 0.7, false);
const SPEC = {
  title: 'Heading Pairs', sub: 'Throw to the forehead, head it back into the hands', code: 'Soccer', feet: true,
  view: [20, 180, 720],
  field: [{ line: [54, 482, 706, 482] }],
  players: { A1: ['red', ...A1, 'A'], B1: ['red', ...B1, 'B'], A2: ['red', ...A2, 'A'], B2: ['red', ...B2, 'B'] },
  segs, balls,
  dur: 9.4,
  steps: ['Pairs 5 m apart, one ball per pair', 'A throws the ball underarm to B\'s forehead', 'B steps in and heads it back into A\'s hands',
    'Swap after 5 headers', 'Then head it back down to the thrower\'s feet'],
  stepStart: [0, 0.4, 1.0, 4.2, 7.2], lineNo: [1, 2, 3, 4, 5],
  notes: [[0, 'Soft or size 4 balls for younger players'], [0.4, 'Gentle throw'], [1.0, 'Eyes open, mouth closed, use the forehead'], [4.2, 'About 10 headers each, no more'], [7.2, 'Attack the ball']],
  flashes: [],
};
