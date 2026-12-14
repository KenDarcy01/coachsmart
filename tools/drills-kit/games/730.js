// 730 30 Seconds: 2-Ball Carrier (Clontarf football, from Mick Bohan's drills sheet, upload 2026-12-14).
// 10 m square. Player 1 plays and protects two balls while moving towards all 4 sides for 30 seconds; Player 2
// tackles with correct technique (near hand, shoulder, sternum, delay, hip) and is scored on a card.
const X0 = 160, X1 = 600, Y0 = 250, Y1 = 690, MX = 380, MY = 470;
const SPEC = {
  title: '30 Seconds: 2-Ball Carrier', sub: 'Protect both balls, tackle clean', code: 'Football',
  view: [0, 90, 760], gap: 60,
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }],
  cones: [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]],
  players: { P1: ['red', MX, 620, '1'], P2: ['white', 500, 400, '2'] },
  segs: {
    P1: [[0.2, 1.6, [MX, 520], [MX, Y0 + 40]], [1.6, 3.0, [480, 380], [X1 - 40, MY]], [3.0, 4.4, [480, 580], [MX, Y1 - 40]], [4.4, 5.8, [280, 560], [X0 + 40, MY]], [5.8, 6.8, [300, 400]]],
    P2: [[0.5, 1.9, [440, 360], [420, Y0 + 80]], [1.9, 3.3, [470, 420], [X1 - 90, 500]], [3.3, 4.7, [440, 560], [400, Y1 - 90]], [4.7, 6.1, [300, 520], [X0 + 90, 450]], [6.1, 7.0, [340, 420]]],
  },
  balls: [
    { at: 'P1', moves: [['P1', 'P1', 0.2, 6.8, 'solo', 'Play both balls']] },
    { at: [MX + 30, 640], moves: [[[MX + 30, 640], 'P1', 0.1, 0.4, 'hand', ''], ['P1', 'P1', 0.4, 6.8, 'solo', '']] },
  ],
  dur: 7.4,
  steps: ['10 m square: Player 1 has two balls, Player 2 tackles', 'Player 1 moves towards all 4 sides, playing both balls', 'Player 2: near hand, shoulder, sternum, hip; delay and hold up',
    'No trips, tugs, hands on the back or wrong hand', '30 seconds, then swap roles'],
  stepStart: [0, 0.2, 1.6, 3.0, 5.8],
  notes: [[0, '10 m square'], [0.2, 'Protect both balls'], [1.6, 'Side 2'], [3.0, 'Side 3'], [4.4, 'Side 4']],
  flashes: [],
};
