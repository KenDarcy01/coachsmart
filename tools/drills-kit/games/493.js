// 493 Nuts and Squirrels (kids' football/hurling). Old card turned upright: each team has a semi circle full of
// balls (nuts) at the bottom, a line of cones across the middle and a semi circle to aim for up the far end.
// The middle player (squirrel) fetches a nut, brings it back to the middle line and kicks or strikes it to stop in
// the far semi circle: 10 points. Club colour on the left, white on the right.
const LX = 240, RX = 520, PY = 755, MY = 470, TY = 250;
const arcPts = (cx, cy, r, a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const pile = (cx) => [[cx - 30, PY - 5], [cx, PY - 18], [cx + 30, PY - 5], [cx - 18, PY + 22], [cx + 18, PY + 22], [cx, PY + 48]];
const lPile = pile(LX), rPile = pile(RX);
const SPEC = {
  title: 'Nuts and Squirrels', sub: 'Fetch a nut, kick or strike it into the far semi circle', code: 'Football',
  view: [-30, 90, 820],
  field: [{ line: [60, MY, 700, MY] }, { text: [380, MY - 14, 'Middle line'] }],
  discs: [...arcPts(LX, PY, 78, 200, 340, 6), ...arcPts(RX, PY, 78, 200, 340, 6), ...arcPts(LX, TY, 80, 200, 340, 6), ...arcPts(RX, TY, 80, 200, 340, 6), [60, MY], [700, MY], [380, MY]],
  spare: [...lPile.slice(2), ...rPile.slice(2)],
  players: {
    R4: ['red', LX, MY + 40, 4], R1: ['red', LX - 70, PY + 85, 1], R2: ['red', LX, PY + 95, 2], R3: ['red', LX + 70, PY + 85, 3],
    W4: ['white', RX, MY + 40, 4], W1: ['white', RX - 70, PY + 85, 1], W2: ['white', RX, PY + 95, 2], W3: ['white', RX + 70, PY + 85, 3],
  },
  segs: {
    R4: [[0.4, 1.9, [LX - 40, PY - 60]], [1.9, 3.3, [LX - 30, MY + 60], [LX - 10, MY + 30]], [3.6, 5.3, [LX + 40, PY - 60]], [5.3, 6.8, [LX + 20, MY + 60], [LX + 10, MY + 30]], [7.1, 8.6, [LX, MY + 40]]],
    W4: [[0.4, 1.95, [RX + 40, PY - 60]], [1.95, 3.4, [RX + 30, MY + 60], [RX + 10, MY + 30]], [3.7, 5.35, [RX - 40, PY - 60]], [5.35, 6.9, [RX - 20, MY + 60], [RX - 10, MY + 30]], [7.2, 8.6, [RX, MY + 40]]],
  },
  balls: [
    { at: lPile[0], moves: [[lPile[0], 'R4', 1.85, 1.95, 'solo'], ['R4', [LX - 15, TY - 25], 3.3, 4.3, 'kick', 'Kick or strike']] },
    { at: rPile[0], moves: [[rPile[0], 'W4', 1.9, 2.0, 'solo'], ['W4', [RX + 10, TY - 120], 3.4, 4.4, 'kick', 'Too far!']] },
    { at: lPile[1], moves: [[lPile[1], 'R4', 5.25, 5.35, 'solo'], ['R4', [LX + 30, TY - 125], 6.8, 7.8, 'kick', 'Just over']] },
    { at: rPile[1], moves: [[rPile[1], 'W4', 5.3, 5.4, 'solo'], ['W4', [RX - 10, TY - 22], 6.9, 7.9, 'kick', 'In!']] },
  ],
  dur: 9.4,
  steps: ['Each team has a semi circle full of balls (nuts) and a semi circle to aim for', 'One player from each team starts on the middle line',
    'On the call, run and fetch a nut', 'Bring it back to the middle line and kick or strike it', 'Stops in the far semi circle: 10 points', 'Most points when all the nuts are gone wins'],
  stepStart: [0, 0.2, 0.4, 1.9, 4.3, 8.0], lineNo: [1, 2, 3, 4, 5, 6],
  notes: [[0, 'Balls are nuts, players are squirrels'], [0.4, 'Go! Sprint to your nuts'], [1.9, 'Pick it up on the run'], [3.3, 'From the middle line'], [4.3, 'Stops inside: 10 points'],
    [4.5, 'White: too far, no points'], [5.3, 'Fetch the next nut'], [7.8, 'White in this time: 10 points'], [8.0, 'Rotate players on the middle line']],
  flashes: [[0.4, 'Go!'], [4.3, '10 points!'], [7.9, '10 points!']],
};
