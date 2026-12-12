// 657 Rondo 4 v 1 (soccer starter set, no club: CoachSmart green v white). Original card: a 10 m square with a cone
// at each corner, one attacker on the middle of each side (1 top, 2 right, 3 bottom, 4 left), the defender in the middle.
// The four keep it on the ground, sliding along their side so every pass is received on the move. The defender
// cuts out the 8th pass and the player who lost it swaps into the middle.
const L = 140, R = 620, T = 240, Bm = 720, C = 380;
const SPEC = {
  title: 'Rondo 4 v 1', sub: 'Keep it away from the defender', code: 'Soccer', feet: true,
  view: [40, 140, 680],
  field: [{ rect: [L, T, R, Bm] }],
  discs: [[L, T], [R, T], [L, Bm], [R, Bm]],
  players: {
    A1: ['red', C, T, 1], A2: ['red', R, 480, 2], A3: ['red', C, Bm, 3], A4: ['red', L, 480, 4],
    D: ['white', C, 480, 'D'],
  },
  segs: {
    A1: [[0.4, 1.6, [450, T]], [1.6, 2.8, [330, T]], [2.8, 4.0, [295, T]], [4.0, 5.4, [430, T]], [5.4, 6.8, [345, T]], [6.8, 8.4, [300, T]], [8.4, 10.4, [C, T]]],
    A2: [[0.4, 1.5, [R, 420]], [1.5, 2.8, [R, 375]], [2.8, 4.2, [R, 525]], [4.2, 5.5, [R, 440]], [5.5, 7.0, [R, 395]], [7.0, 8.5, [R, 500]], [8.5, 10.4, [R, 480]]],
    A3: [[0.4, 1.0, [405, Bm]], [1.0, 2.6, [465, Bm]], [2.6, 4.5, [400, Bm]], [4.5, 5.2, [360, Bm]], [5.2, 7.0, [300, Bm]], [7.0, 8.6, [330, Bm]], [8.6, 10.4, [C, Bm]]],
    A4: [[0.4, 2.0, [L, 430]], [2.0, 3.5, [L, 520]], [3.5, 4.2, [L, 560]], [4.2, 6.0, [L, 500]], [6.0, 7.6, [L, 440]], [7.6, 8.4, [L, 470]], [8.4, 10.2, [250, 420], [C, 470]]],
    D: [[0.4, 1.4, [470, 520]], [1.4, 2.4, [470, 400]], [2.4, 3.4, [320, 380]], [3.4, 4.4, [280, 560]], [4.4, 5.4, [445, 505]], [5.4, 6.4, [480, 400]],
      [6.4, 7.4, [300, 400]], [7.4, 8.3, [225, 588]], [8.3, 10.2, [200, 560], [L, 490]]],
  },
  balls: [{ at: 'A3', moves: [
    ['A3', 'A3', 0.4, 0.8, 'solo'], ['A3', 'A2', 0.8, 1.35, 'pass'], ['A2', 'A1', 1.8, 2.35, 'pass'], ['A1', 'A4', 2.8, 3.4, 'pass'],
    ['A4', 'A3', 3.85, 4.4, 'pass'], ['A3', 'A2', 4.85, 5.4, 'pass'], ['A2', 'A1', 5.85, 6.4, 'pass'], ['A1', 'A4', 6.85, 7.45, 'pass'],
    ['A4', 'D', 7.9, 8.3, 'pass', 'Cut out!'], ['D', 'D', 8.3, 10.2, 'solo']] }],
  dur: 10.8,
  steps: ['4 on the edges keep the ball from the defender in the middle', 'Pass on the ground and slide along your line for an angle',
    'Count passes: 10 in a row scores a point', 'Defender wins it: the player who lost it swaps into the middle'],
  stepStart: [0, 0.8, 2.8, 8.3],
  notes: [[0, '10 m square, one player on each side'], [0.8, 'Pass 1'], [1.8, 'Pass 2: receive on the move'], [2.8, 'Pass 3'], [3.85, 'Pass 4'],
    [4.85, 'Pass 5: open your body to see the next pass'], [5.85, 'Pass 6'], [6.85, 'Pass 7'], [7.9, 'Pass 8...'], [8.3, 'Defender reads it'], [8.8, 'Player 4 goes in the middle']],
  flashes: [[8.3, 'Won it!'], [9.3, 'Swap!']],
};
