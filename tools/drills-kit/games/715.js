// 715 1 v 1 Beat Your Marker (Clontarf football, from an uploaded session plan 2026-12-13; the plan had no picture).
// A 15 m x 25 m channel, attackers queue at the bottom, defenders at the top, a coach with balls at the side.
// Phase 1 break past the player, Phase 2 move for a ball the coach plays in, Phase 3 lose your marker (dummy run).
const X0 = 260, X1 = 500, Y0 = 220, Y1 = 780;
const SPEC = {
  title: '1 v 1 Beat Your Marker', sub: 'Break past, move for the ball, lose your marker', code: 'Football',
  view: [0, 100, 760],
  field: [{ rect: [X0, Y0, X1, Y1] }],
  discs: [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1], [X0, 500], [X1, 500]],
  players: {
    A: ['red', 380, 700, 'A'], D: ['white', 380, 330, 'D'], C: ['coach', 590, 470, 'C'],
    A2: ['red', 320, 835, ''], A3: ['red', 440, 835, ''], D2: ['white', 320, 160, ''], D3: ['white', 440, 160, ''],
  },
  phases: [
    { n: 1, label: 'Break past the player', sub: 'Dummy one way, go the other',
      segs: {
        A: [[0.4, 2.1, [380, 560]], [2.1, 2.5, [352, 505]], [2.5, 3.6, [430, 420], [445, 320]], [3.6, 4.4, [430, 200]], [4.4, 5.2, [420, 170]]],
        D: [[0.4, 2.0, [380, 455]], [2.0, 2.6, [356, 470]], [2.6, 3.7, [405, 400], [410, 320]], [3.7, 4.5, [400, 250]]],
      },
      balls: [{ at: 'A', moves: [['A', 'A', 0.4, 4.3, 'solo'], ['A', [420, 205], 4.3, 4.6, 'roll', 'Over the line!']] }],
      dur: 5.6,
      steps: ['The attacker carries the ball at the defender, who comes out to meet her',
        'Sell a dummy one way and break past the other side, ball held tight',
        'The defender stays side on and low, and tries to turn her or win a clean tackle',
        'Carry the ball over the far end line to score'],
      stepStart: [0, 2.1, 2.6, 3.7], lineNo: [1, 2, 3, 4],
      notes: [[0, 'One attacker v one defender'], [2.1, 'Dummy left...'], [2.5, '...go right'], [3.7, 'Over the end line']],
      flashes: [[2.15, 'Dummy!']] },
    { n: 2, label: 'Move for the ball played in', sub: 'Meet it on the run, then go', stillAt: 1.2,
      segs: {
        A: [[0.3, 1.3, [372, 530]], [1.3, 2.3, [345, 430]], [2.3, 3.9, [310, 330], [335, 205]]],
        D: [[0.3, 1.3, [405, 480]], [1.3, 2.3, [390, 445]], [2.3, 3.9, [360, 340], [370, 255]]],
      },
      balls: [{ at: 'C', moves: [['C', 'A', 1.35, 2.3, 'kick', 'Ball in'], ['A', 'A', 2.3, 3.8, 'solo'], ['A', [330, 195], 3.8, 4.1, 'roll', '']] }],
      dur: 5.0,
      steps: ['Attacker and defender set off together up the middle of the channel',
        'The coach plays a ball in: the attacker moves to meet it and takes it on the run',
        'The defender contests it; the attacker wins it, turns and goes for the end line'],
      stepStart: [0, 1.35, 2.3], lineNo: [1, 2, 3],
      notes: [[0, 'Side by side up the channel'], [1.35, 'Coach plays it in'], [2.3, 'Take it on the run and go']],
      flashes: [[2.3, 'Won it!']] },
    { n: 3, label: 'Lose your marker', sub: 'Dummy run, check back, take it on the run', stillAt: 1.95,
      segs: {
        A: [[0.3, 1.2, [380, 565]], [1.2, 2.0, [292, 470]], [2.0, 2.8, [440, 525]], [2.8, 4.2, [468, 410], [440, 205]]],
        D: [[0.3, 1.2, [392, 505]], [1.2, 2.0, [318, 430]], [2.0, 2.9, [360, 470]], [2.9, 4.3, [415, 380], [415, 270]]],
      },
      balls: [{ at: 'C', moves: [['C', 'A', 2.4, 2.9, 'hand', 'Into space'], ['A', 'A', 2.9, 4.1, 'solo'], ['A', [440, 195], 4.1, 4.4, 'roll', '']] }],
      dur: 5.2,
      steps: ['The attacker makes a dummy run one way and pulls the defender with her',
        'She checks back sharply into the space she made and calls for it',
        'The coach plays it in; she takes it on the run and goes for the end line',
        'Swap roles after every go; the next pair steps up'],
      stepStart: [0, 2.0, 2.4, 4.3], lineNo: [1, 2, 3, 4],
      notes: [[0.3, 'Dummy run to the left'], [2.0, 'Check back into the space'], [2.4, 'Ball into her run'], [4.3, 'Next pair']],
      flashes: [[2.0, 'Check back!']] },
  ],
};
