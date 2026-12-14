// 721 Reverse Pass Quick Hands (Clontarf football, from Ken's Kildare Session 9 doc 2026-12-14).
// 30 m square, cones 15 m apart, 8 stations: top 2 1 3, bottom 5 4 6, A on the right, B on the left.
// 1 to 2, 2 to A (moving across), A to B, 3 runs in behind B for a reverse pass, 3 to 4. Then the same back.
const X0 = 110, X1 = 650, XM = 380, Y0 = 230, Y1 = 770, YB = 470, YA = 530;
const SPEC = {
  title: 'Reverse Pass Quick Hands', sub: 'Three-man weave with a reverse pass', code: 'Football',
  view: [0, 150, 760],
  field: [{ rect: [X0, Y0, X1, Y1], solid: true }],
  discs: [[X0, Y0], [XM, Y0], [X1, Y0], [X0, Y1], [XM, Y1], [X1, Y1], [X0, YB], [X1, YA]],
  players: {
    P1: ['red', XM, Y0, '1'], P2: ['red', X0, Y0, '2'], P3: ['red', X1, Y0, '3'],
    A: ['red', X1, YA, 'A'], B: ['red', X0, YB, 'B'],
    P4: ['red', XM, Y1, '4'], P5: ['red', X0, Y1, '5'], P6: ['red', X1, Y1, '6'],
  },
  segs: {
    P1: [[0.2, 1.0, [330, 270]], [1.0, 2.6, [200, 260], [X0 + 10, Y0 - 10]]],
    P2: [[0.3, 1.0, [170, 300]], [1.0, 1.6, [240, 340]], [1.6, 3.2, [400, 340], [X1 - 10, YA - 60]]],
    A: [[1.2, 1.9, [560, 520]], [1.9, 2.5, [440, 500]], [2.5, 4.0, [300, 480], [X0 + 20, YB + 40]]],
    B: [[2.2, 2.9, [180, 470]], [2.9, 3.5, [230, 440]], [3.5, 5.0, [X0, Y0 + 70]]],
    P3: [[1.6, 2.6, [560, 300], [420, 380]], [2.6, 3.3, [290, 450], [200, 500]], [3.3, 4.0, [250, 590]], [4.0, 5.2, [XM, 700], [XM - 30, Y1 - 10]]],
    P4: [[3.6, 4.3, [XM, 700]], [4.3, 5.0, [440, 640]], [5.0, 6.0, [560, 560]]],
  },
  balls: [{ at: 'P1', moves: [['P1', 'P2', 0.4, 1.0, 'hand', '1 to 2'], ['P2', 'A', 1.6, 2.1, 'hand', '2 to A'], ['A', 'B', 2.5, 2.9, 'hand', 'A to B'],
    ['B', 'P3', 3.2, 3.5, 'hand', 'Reverse pass'], ['P3', 'P4', 4.0, 4.5, 'hand', '3 to 4']] }],
  dur: 6.4,
  steps: ['1 passes to 2', '2 passes to A, who moves straight across the grid', 'A passes to B', '3 times his run in behind B and takes the reverse pass', '3 passes to 4; 5, 4 and 6 do the same back'],
  stepStart: [0, 1.6, 2.5, 3.2, 4.0],
  notes: [[0, '30 m square, 8 stations'], [0.4, '1 to 2'], [1.6, '2 to A'], [2.5, 'A to B'], [3.2, 'Reverse pass'], [4.0, 'On to 4']],
  flashes: [],
};
