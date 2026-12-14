// 728 Rapid Fire (Clontarf football, from Mick Bohan's games document, upload 2026-12-14).
// Posts and a keeper, a semicircle about 20 m out, 6 forwards v 4 defenders, coaches round the outside with 10 balls
// fed in quick succession. Forwards use quick hands to score; defenders zone the space; next ball straight away.
const GX = 380, GY = 170;
const posts = [{ line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true }];
const SPEC = {
  title: 'Rapid Fire', sub: '6 forwards v 4 defenders, 10 balls', code: 'Football',
  view: [0, 120, 760], gap: 52,
  field: [{ rect: [40, GY, 720, 900], solid: true }, { circle: [GX, GY, 420] }, ...posts],
  discs: [[100, 220], [660, 220], [110, 720], [650, 720]],
  spare: [[80, 250], [70, 270], [680, 250], [690, 270], [90, 750], [670, 750]],
  players: {
    GK: ['white', GX, GY + 34, 'GK'],
    C1: ['coach', 100, 240, 'C'], C2: ['coach', 660, 240, 'C'], C3: ['coach', 110, 700, 'C'], C4: ['coach', 650, 700, 'C'],
    F1: ['red', 220, 320, ''], F2: ['red', GX, 300, ''], F3: ['red', 540, 320, ''], F4: ['red', 250, 480, ''], F5: ['red', GX, 520, ''], F6: ['red', 510, 480, ''],
    D1: ['white', 290, 380, ''], D2: ['white', 470, 380, ''], D3: ['white', 320, 520, ''], D4: ['white', 450, 520, ''],
  },
  segs: {
    F4: [[0.2, 1.0, [200, 520]], [1.0, 1.8, [250, 470]], [1.8, 2.6, [300, 420]]],
    F1: [[1.4, 2.4, [260, 330]], [2.4, 3.2, [320, 300]]],
    D1: [[0.6, 1.6, [270, 420]], [1.6, 2.6, [290, 360]]], D3: [[0.6, 1.6, [280, 490]]],
    F6: [[3.0, 3.8, [560, 520]], [3.8, 4.6, [520, 460]]], F3: [[4.0, 4.8, [500, 330]], [4.8, 5.6, [450, 300]]],
    F2: [[4.6, 5.4, [420, 330]], [5.4, 6.2, [430, 290]]],
    D2: [[3.4, 4.4, [500, 400]], [4.4, 5.4, [480, 350]]], D4: [[3.4, 4.4, [480, 480]]],
    GK: [[2.6, 3.2, [GX - 18, GY + 34]], [3.2, 4.4, [GX, GY + 34]], [5.6, 6.2, [GX + 18, GY + 34]]],
  },
  balls: [
    { at: 'C3', moves: [['C3', 'F4', 0.4, 1.0, 'hand', 'Ball 1'], ['F4', 'F1', 2.0, 2.4, 'hand', 'Quick hands'], ['F1', [GX - 6, GY - 40], 2.6, 3.2, 'shot', '']] },
    { at: 'C4', moves: [['C4', 'F6', 3.0, 3.6, 'hand', 'Next ball!'], ['F6', 'F3', 4.0, 4.4, 'hand', ''], ['F3', 'F2', 5.0, 5.4, 'hand', ''], ['F2', [GX + 6, GY - 40], 5.6, 6.2, 'shot', '']] },
  ],
  dur: 7.0,
  steps: ['6 forwards v 4 defenders; coaches round the outside with 10 balls', 'A coach feeds a ball in from outside the semicircle', 'Forwards use quick hands to make the scoring chance', 'Next ball straight away: next-ball mentality', 'Defenders zone the space; swap forwards and backs'],
  stepStart: [0, 0.4, 2.0, 3.0, 4.4],
  notes: [[0, '6 v 4 plus keeper'], [0.4, 'Ball 1'], [2.0, 'Quick hands'], [3.0, 'Next ball'], [5.6, 'Score']],
  flashes: [[3.2, 'Point!'], [6.2, 'Point!']],
};
