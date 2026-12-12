// 495 Operation (kids' football/hurling). Old card turned upright: a 25m grid with two small squares (hospitals),
// a doctor in each. Club colour carry a ball each, bouncing and soloing; white (taggers) throw their ball at their
// legs. A tagged player is a patient: ball over the head, call for an operation, until a doctor leaves the hospital
// and touches them. Hit a doctor below the knee and the game is over.
const S_ = 1.28, M = (x, y) => [380 - (y - 256) * S_, 480 + (x - 348) * S_];
const MP = (pts) => pts.map(([x, y]) => M(x, y));
const seg = (t0, t1, ...pts) => [t0, t1, ...MP(pts)];
const box = (x0, y0, x1, y1) => { const a = M(x0, y1), b = M(x1, y0); return [a[0], a[1], b[0], b[1]]; };
const SPEC = {
  title: 'Operation', sub: 'Tag the legs; doctors save the patients', code: 'Football',
  view: [-30, 90, 820],
  field: [{ rect: box(56, 57, 641, 455) }, { rect: box(150, 120, 260, 208) }, { rect: box(437, 288, 556, 368) }, { text: [497, 394, 'Hospital'] }, { text: [288, 773, 'Hospital'] }],
  discs: MP([[56, 57], [641, 57], [56, 455], [641, 455], [150, 120], [260, 120], [150, 208], [260, 208], [437, 288], [556, 288], [437, 368], [556, 368]]),
  players: {
    R1: ['red', ...M(203, 160), 1], R2: ['red', ...M(502, 333), 2], R3: ['red', ...M(156, 300), 3], R4: ['red', ...M(508, 203), 4], R5: ['red', ...M(331, 405), 5], R6: ['red', ...M(373, 155), 6],
    W1: ['white', ...M(156, 372), 1], W2: ['white', ...M(311, 100), 2], W3: ['white', ...M(571, 160), 3], W4: ['white', ...M(359, 308), 4],
  },
  segs: {
    R3: [seg(0.3, 2.4, [200, 330], [250, 345]), seg(3.8, 9.6, [300, 385], [380, 420], [420, 385])],
    R1: [seg(2.8, 3.8, [230, 250], [236, 322]), seg(3.8, 5.0, [215, 230], [205, 165])],
    W4: [seg(0.3, 2.0, [330, 315], [318, 322]), seg(2.0, 3.4, [300, 360], [272, 362]), seg(3.4, 9.6, [330, 300], [380, 250], [330, 200])],
    W1: [seg(0.3, 4.2, [180, 400], [140, 330], [130, 250]), seg(4.6, 6.2, [180, 130], [215, 105])],
    R4: [seg(0.3, 6.4, [450, 150], [420, 210], [470, 250]), seg(7.6, 9.6, [430, 285], [380, 250])],
    W3: [seg(0.3, 6.0, [560, 230], [530, 290], [535, 255]), seg(6.4, 7.8, [520, 240], [470, 232])],
    R2: [seg(6.6, 7.6, [500, 300], [490, 272]), seg(7.6, 8.4, [500, 300])],
    W2: [seg(0.3, 8.0, [360, 150], [420, 175], [430, 240], [440, 300])],
    R6: [seg(0.3, 9.6, [320, 200], [290, 260], [340, 235], [390, 190])],
    R5: [seg(0.3, 9.6, [380, 420], [420, 400], [380, 360], [320, 400])],
  },
  balls: [
    ...['R1', 'R2', 'R5', 'R6'].map((id) => ({ at: id, moves: [] })),
    { at: 'R3', moves: [] }, { at: 'R4', moves: [] },
    { at: 'W4', moves: [['W4', [...M(262, 360)], 2.0, 2.4, 'throw', 'Hit on the legs!'], [[...M(262, 360)], 'W4', 3.35, 3.45, 'solo']] },
    { at: 'W1', moves: [['W1', [...M(215, 105)], 4.2, 4.7, 'throw', 'Missed the doctor'], [[...M(215, 105)], 'W1', 6.15, 6.25, 'solo']] },
    { at: 'W3', moves: [['W3', [...M(470, 262)], 6.0, 6.4, 'throw', 'Hit!'], [[...M(470, 262)], 'W3', 7.75, 7.85, 'solo']] },
    { at: 'W2', moves: [['W2', [...M(500, 312)], 8.0, 8.4, 'throw', 'Below the knee!']] },
  ],
  bubbles: [['R3', 2.5, 3.8, 'Operation!'], ['R4', 6.5, 7.6, 'Operation!']],
  dur: 10.0,
  steps: ['25m grid with 2 small squares (hospitals), a doctor in each', 'Club colour carry a ball each, bouncing and soloing', 'White tag them by throwing their ball at the legs',
    'Tagged: ball over your head and call for an operation', 'A doctor leaves the hospital and touches you to save you', 'Hit a doctor below the knee and the game is over'],
  stepStart: [0, 0.3, 2.0, 2.5, 2.8, 8.0], lineNo: [1, 2, 3, 4, 5, 6],
  notes: [[0, 'Everyone has a ball'], [0.3, 'Bounce and solo, keep moving'], [2.0, 'Throw at the legs'], [2.5, 'Patient: ball up, call for help'], [2.8, 'Doctor out'],
    [3.8, 'Touched: saved!'], [4.2, 'Doctor races back'], [6.0, 'Another patient'], [7.6, 'Saved again'], [8.0, 'Doctor out of the hospital'], [8.4, 'Doctor hit: taggers win']],
  flashes: [[2.4, 'Hit!'], [3.8, 'Saved!'], [7.6, 'Saved!'], [8.4, 'Game over!']],
};
