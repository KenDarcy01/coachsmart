// 496 What A Strike (kids' football/hurling). Old card turned upright: a big circle of cones with a goal at each end
// and 2 cones inside each goal. 3 v 3; the coach throws the ball in. A goal is 1 point, hitting a cone is 3 points.
// Every score, the coach throws in another ball.
const S_ = 1.5, M = (x, y) => [380 - (y - 245) * S_, 480 + (x - 330) * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const ring = Array.from({ length: 10 }, (_, i) => { const a = (i * 36 + 18) * Math.PI / 180; return [380 + 322 * Math.cos(a), 480 + 322 * Math.sin(a)]; });
const SPEC = {
  title: 'What A Strike', sub: 'Goal 1 point, hit a cone in the goal 3 points', code: 'Football',
  view: [-30, 90, 820],
  field: [{ circle: [380, 480, 322] }],
  discs: ring,
  goals: [[...M(108, 255), 'up'], [...M(552, 255), 'down']],
  cones: MP([[118, 240], [118, 270], [542, 240], [542, 270]]),
  spare: MP([[150, 470], [135, 470], [120, 470]]),
  players: {
    R1: ['red', ...M(430, 152), 1], R2: ['red', ...M(450, 243), 2], R3: ['red', ...M(378, 355), 3],
    W1: ['white', ...M(238, 300), 1], W2: ['white', ...M(240, 185), 2], W3: ['white', ...M(335, 120), 3],
    C: ['coach', ...M(165, 450), 'C'],
  },
  segs: {
    R2: [seg(0.3, 0.9, [400, 250]), seg(0.9, 1.5, [360, 262]), seg(1.5, 4.8, [330, 280], [300, 260]), seg(4.8, 8.5, [350, 250], [420, 240])],
    R1: [seg(0.3, 1.9, [370, 160], [330, 172]), seg(1.9, 2.6, [272, 192]), seg(2.6, 8.5, [250, 210], [300, 200], [380, 190], [440, 210])],
    R3: [seg(0.3, 2.6, [300, 330], [245, 305]), seg(2.6, 3.0, [220, 292]), seg(3.0, 3.5, [190, 278]), seg(3.5, 8.5, [180, 300], [260, 330], [380, 310], [450, 285])],
    W1: [seg(0.3, 3.5, [250, 320], [205, 310]), seg(3.5, 5.4, [230, 330], [262, 332]), seg(5.4, 5.8, [300, 320]), seg(5.8, 8.5, [380, 300], [430, 290])],
    W2: [seg(0.3, 2.6, [270, 185], [240, 200]), seg(2.6, 8.5, [230, 230], [300, 210], [400, 200], [470, 215])],
    W3: [seg(0.3, 3.5, [320, 160], [290, 205]), seg(3.5, 6.2, [320, 230], [382, 245]), seg(6.2, 6.8, [445, 250]), seg(6.8, 8.5, [480, 250])],
  },
  balls: [
    { at: 'C', moves: [['C', 'R2', 0.3, 0.9, 'throw', 'Coach throws it in'], ['R2', 'R1', 1.5, 1.9, 'hand'], ['R1', 'R3', 2.6, 3.0, 'hand'], ['R3', [...M(118, 270)], 3.5, 3.9, 'shot', 'Strike!']] },
    { at: [...M(150, 470)], from: 4.6, moves: [[[...M(150, 470)], 'C', 4.6, 4.7, 'solo'], ['C', 'W1', 4.8, 5.4, 'throw', 'Next ball in'], ['W1', 'W3', 5.8, 6.2, 'hand'], ['W3', [...M(560, 250)], 6.8, 7.2, 'shot', 'Strike!']] },
  ],
  knocks: [[1, 3.9, null]],
  dur: 8.6,
  steps: ['A big circle with a goal at each end, 2 cones in each goal', '3 v 3: the coach throws the ball in', 'Pass and move to set up a strike',
    'Goal: 1 point; hit a cone: 3 points', 'Every score, the coach throws in another ball', 'Play for a set time or until a team hits all their cones'],
  stepStart: [0, 0.3, 1.5, 3.9, 4.8, 7.2], lineNo: [1, 2, 3, 4, 5, 4],
  notes: [[0, 'Never more than 3 v 3'], [0.3, 'Coach throws it in'], [1.5, 'Hand pass and move'], [3.5, 'Strike on the run'], [3.9, 'Cone down: 3 points'],
    [4.8, 'Next ball in straight away'], [5.8, 'White break'], [6.8, 'Strike'], [7.2, 'Goal: 1 point']],
  flashes: [[3.9, '3 points!'], [7.2, 'Goal! 1 point']],
};
