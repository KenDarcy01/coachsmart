// 664 3 v 2 Counter Attack (soccer starter set, no club). Same layout as the original card: goal and keeper at the
// top, 2 defenders, 3 attackers in a line at halfway (1 left, 2 middle, 3 right) and the coach behind with the ball.
// The coach plays it into 2; the attackers use the extra player: 2 to 3, give-and-go back to 2, slide to the free
// player 1, who scores.
const S_ = 0.4, M = (x, y) => [20 + x * S_, 110 + y * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const P = (x, y) => [...M(x, y)];
const SPEC = {
  title: '3 v 2 Counter Attack', sub: '3 attackers, 2 defenders, 10 seconds to score', code: 'Soccer', feet: true,
  view: [0, 110, 760],
  field: [{ line: [...M(0, 300), ...M(1800, 300)], solid: true }],
  goals: [[...M(900, 300), 'up', 188]],
  spare: MP([[960, 1760], [1000, 1780]]),
  players: {
    A1: ['red', ...M(373, 1450), 1], A2: ['red', ...M(900, 1525), 2], A3: ['red', ...M(1425, 1450), 3],
    D1: ['white', ...M(675, 773), 'D'], D2: ['white', ...M(1125, 773), 'D'], GK: ['white', ...M(900, 388), 'GK'], C: ['coach', ...M(900, 1712), 'C'],
  },
  segs: {
    A2: [seg(0.3, 0.8, [900, 1450]), seg(0.8, 2.0, [900, 1150]), seg(2.0, 3.4, [900, 960], [920, 850]), seg(3.4, 3.8, [910, 760]), seg(3.8, 5.8, [940, 620], [980, 540])],
    A3: [seg(0.6, 2.5, [1430, 1200], [1420, 1000]), seg(2.5, 3.0, [1400, 900]), seg(3.0, 5.8, [1380, 720], [1300, 600])],
    A1: [seg(0.6, 4.2, [420, 1150], [470, 830], [520, 660]), seg(4.2, 4.5, [570, 580]), seg(4.5, 5.8, [620, 520], [660, 480])],
    D1: [seg(0.8, 2.0, [700, 950]), seg(2.0, 3.4, [760, 900]), seg(3.4, 3.8, [800, 900]), seg(3.8, 5.8, [700, 760], [640, 640])],
    D2: [seg(1.2, 2.0, [1180, 860]), seg(2.0, 3.0, [1350, 790]), seg(3.0, 4.5, [1180, 720]), seg(4.5, 5.8, [1060, 660])],
    GK: [seg(3.6, 4.5, [840, 410]), seg(4.5, 4.9, [800, 380]), seg(4.9, 5.8, [840, 400])],
  },
  balls: [{ at: 'C', moves: [['C', 'A2', 0.3, 0.8, 'pass', 'Coach plays it in'], ['A2', 'A2', 0.8, 2.0, 'solo'], ['A2', 'A3', 2.0, 2.5, 'pass'], ['A3', 'A3', 2.5, 3.0, 'solo'],
    ['A3', 'A2', 3.0, 3.4, 'pass', 'Give and go'], ['A2', 'A1', 3.8, 4.2, 'pass', 'Find the free player'], ['A1', 'A1', 4.2, 4.5, 'solo'], ['A1', P(730, 250), 4.5, 4.9, 'shot', 'Shoot!']] }],
  dur: 6.0,
  steps: ['3 attackers at halfway, 2 defenders and a keeper in the half', 'The coach plays the ball to the attackers', 'The attackers have 10 seconds to score against the 2 defenders',
    'If the defenders win it, they score by dribbling over halfway', 'Rotate roles after each attack'],
  stepStart: [0, 0.3, 0.8, 5.0, 5.5], lineNo: [1, 2, 3, 4, 5],
  notes: [[0, 'Half a pitch, 30 m wide'], [0.3, 'Attack at speed'], [2.0, 'Draw a defender, then pass'], [3.0, 'Give and go past the defender'], [3.8, 'Find the free player'], [4.5, 'Finish early'], [5.0, 'Next 3 attack']],
  flashes: [[4.9, 'Goal!']],
};
