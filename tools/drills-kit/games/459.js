// 459 Space Dodgeball (kids' football). Old card layout: a small circle inside a bigger one. Two passers (white) in
// the inner circle with lots of balls; the evaders (club colour) move around between the circles. Passers hand pass
// at the evaders below the waist; get hit and you swap with the passer. Passers leave the circle only to fetch a ball.
const CX = 380, CY = 490, RI = 175, RO = 330, RM = 252;
const P = (a, r = RM) => [CX + r * Math.cos(a * Math.PI / 180), CY + r * Math.sin(a * Math.PI / 180)];
const arc = (a0, a1, r = RM, n = 6) => Array.from({ length: n }, (_, i) => P(a0 + (a1 - a0) * (i + 1) / n, r));
const SPEC = {
  title: 'Space Dodgeball', sub: 'Dodge the hand pass: get hit and swap', code: 'Football',
  view: [-30, 100, 820],
  field: [{ circle: [CX, CY, RO] }, { circle: [CX, CY, RI] }],
  discs: [0, 45, 90, 135, 180, 225, 270, 315].map((a) => P(a, RO)),
  spare: [[330, 420], [470, 420], [455, 470], [340, 560], [430, 560], [385, 600], [290, 545], [470, 525]],
  players: {
    E1: ['red', ...P(40), 1], E2: ['red', ...P(-20), 2], E3: ['red', ...P(-140), 3], E4: ['red', ...P(-80), 4], E5: ['red', ...P(165), 5], E6: ['red', ...P(105), 6],
    W1: ['white', 385, 530, 1], W2: ['white', 395, 445, 2],
  },
  segs: {
    E1: [[0.4, 5.2, ...arc(40, 70, RM, 4)], [5.2, 5.8, P(55, 280)], [5.8, 9.4, ...arc(55, 20, 260, 4)]],
    E2: [[0.4, 1.6, ...arc(-20, -35, RM, 2)], [1.6, 1.9, P(-48, 270)], [1.9, 9.4, ...arc(-48, -10, 255, 6)]],
    E3: [[0.4, 9.4, ...arc(-140, -110, RM, 3), ...arc(-110, -150, 265, 3)]],
    E4: [[0.4, 9.4, ...arc(-80, -60, 260, 3), ...arc(-60, -85, 250, 3)]],
    E5: [[0.4, 3.0, ...arc(165, 175, RM, 2)], [3.3, 4.4, [290, 470]], [4.4, 4.7, [300, 480]], [4.7, 9.4, [330, 470], [320, 450]]],
    E6: [[0.4, 6.6, ...arc(105, 130, RM, 4)], [7.0, 8.0, [370, 560]], [8.0, 9.4, [400, 540]]],
    W1: [[0.4, 1.4, [370, 560]], [1.9, 3.0, [520, 290], P(-40, RO + 40)], [3.0, 4.4, [480, 380], [430, 520]], [4.4, 6.2, [410, 560], [360, 575]], [7.0, 8.0, ...arc(130, 145, RM, 3)], [8.0, 9.4, ...arc(145, 165, RM, 3)]],
    W2: [[0.4, 2.6, [370, 450], [330, 470]], [3.3, 4.4, P(175, RM)], [4.4, 9.4, ...arc(175, 200, RM, 3), ...arc(200, 185, RM, 2)]],
  },
  balls: [
    { at: 'W1', moves: [['W1', P(-40, RO + 40), 1.5, 2.2, 'hand', 'Missed: dodged it'], [P(-40, RO + 40), 'W1', 3.0, 3.05, 'solo'], ['W1', P(130, RM + 8), 6.2, 6.6, 'hand', 'Hit! Swap']] },
    { at: 'W2', moves: [['W2', P(172, RM + 6), 2.6, 3.0, 'hand', 'Hit below the waist!']] },
    { at: [300, 480], moves: [[[300, 480], 'E5', 4.6, 4.7, 'solo'], ['E5', P(60, 300), 5.4, 5.9, 'hand', 'Jumped it']] },
  ],
  dur: 9.6,
  steps: ['Two circles: passers in the middle with the balls, evaders between the circles', 'Evaders keep moving round',
    'Passers hand pass at the evaders below the waist', 'Hit? Swap places with the passer', 'Passers only leave the circle to fetch a ball'],
  stepStart: [0, 0.4, 1.5, 3.0, 3.4, 5.4, 6.6], lineNo: [1, 2, 3, 4, 5, 3, 4],
  notes: [[0, 'Evaders between the circles'], [0.4, 'Keep moving, watch the passers'], [1.5, 'Below the waist only'], [2.2, 'Dodged!'],
    [3.0, 'Hit: evader 5 swaps with passer 2'], [3.4, 'Passer 1 fetches the ball'], [4.6, 'New passer picks up a ball'], [5.4, 'Jump it!'], [6.6, 'Hit: swap again']],
  flashes: [[3.0, 'Hit! Swap'], [6.6, 'Hit! Swap']],
};
