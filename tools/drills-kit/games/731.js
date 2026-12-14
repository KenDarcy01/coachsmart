// 731 Point Shooting: 18-Shot Challenge (Clontarf football, from Mick Bohan's drills sheet, upload 2026-12-14).
// Posts, a feeder beside the goal, cones in a V at 14, 21, 28 and 35 m. Each phase shows all 6 shots (Ken 2026-12-14):
// Phase 1 2-ball challenge (21, 28, 35 m, left foot left cone, right foot right cone), Phase 2 dummy, accelerate,
// shoot (3 each side), Phase 3 angled delivery from Players 2 and 3, score within 3 seconds (3 each side).
const GX = 380, GY = 170;
const posts = [{ line: [GX - 40, GY, GX + 40, GY], solid: true }, { line: [GX - 40, GY - 34, GX - 40, GY], solid: true }, { line: [GX + 40, GY - 34, GX + 40, GY], solid: true }];
const L = (m) => GY + m * 15;
const V = { l21: [300, L(21)], r21: [460, L(21)], l28: [230, L(28)], r28: [530, L(28)], l35: [160, L(35)], r35: [600, L(35)] };
const HOME = [GX, L(14) + 40], FEED = [230, GY + 30];
const AIM = (k) => [GX + (k % 2 ? 10 : -10), GY - 40];
const pile = (i) => [FEED[0] - 40 + (i % 3) * 14, FEED[1] + 26 + Math.floor(i / 3) * 12];

// Phase 1: three rounds (21, 28, 35 m); each round two balls from the feeder, left cone left foot, right cone right foot.
function phase1() {
  const seg = [], balls = [], steps = [], stepStart = [], flashes = [], notes = [[0, 'Cones at 21, 28 and 35 m, left and right']];
  let t = 0.3, k = 0;
  [['l21', 'r21', '21'], ['l28', 'r28', '28'], ['l35', 'r35', '35']].forEach(([lc, rc, m], r) => {
    const [lx, ly] = V[lc], [rx, ry] = V[rc];
    const a = pile(2 * r), b = pile(2 * r + 1);
    const tl = t + 0.7, sl = tl + 1.4, tr = sl + 0.9, sr = tr + 1.6, back = sr + 0.8;
    seg.push([tl, sl, [(HOME[0] + lx) / 2 - 20, (HOME[1] + ly) / 2], [lx + 20, ly - 30]]);
    seg.push([sl + 0.5, sr, [GX, ly - 50], [rx - 20, ry - 30]]);
    seg.push([sr + 0.5, back + 1.2, [GX + 20, (ly + HOME[1]) / 2], HOME]);
    balls.push({ at: a, moves: [[a, 'P1', t, t + 0.6, 'throw', r ? '' : '2 balls from the feeder'], ['P1', 'P1', t + 0.6, sl, 'solo', ''], ['P1', AIM(k++), sl, sl + 0.7, 'shot', `${m} m left: left foot`]] });
    balls.push({ at: b, moves: [[b, 'P1', t + 0.1, t + 0.7, 'throw', ''], ['P1', 'P1', t + 0.7, sr, 'solo', ''], ['P1', AIM(k++), sr, sr + 0.7, 'shot', `${m} m right: right foot`]] });
    steps.push(`Two balls from the feeder: ${m} m left cone, left foot`, `Then the ${m} m right cone, right foot`);
    stepStart.push(t, sl + 0.5);
    flashes.push([sl + 0.7, 'Point!'], [sr + 0.7, 'Point!']);
    notes.push([t, `${m} m cones`]);
    t = back + 1.4;
  });
  return { n: 1, label: 'Phase 1', sub: '2-ball challenge: 6 shots', stillAt: 0, segs: { P1: seg }, balls, dur: t + 0.4, steps, stepStart, notes, flashes };
}

// Phase 2: six balls from the feeder between 14 and 35 m; dummy one way, accelerate the other way, shoot.
function phase2() {
  const seg = [], balls = [], steps = [], stepStart = [], flashes = [], notes = [[0, 'Feeder plays it in between 14 and 35 m']];
  let t = 0.3;
  const depths = [22, 28, 32, 22, 28, 32];
  depths.forEach((m, k) => {
    const right = k < 3, d = right ? 1 : -1, y = L(m), p = pile(k);
    const catchAt = t + 1.4;
    seg.push([t + 0.2, catchAt, [GX, y]]);
    seg.push([catchAt, catchAt + 0.5, [GX - 50 * d, y - 30]]);
    seg.push([catchAt + 0.5, catchAt + 1.3, [GX + 40 * d, y - 110], [GX + 70 * d, y - 160]]);
    seg.push([catchAt + 2.1, catchAt + 3.4, HOME]);
    balls.push({ at: p, moves: [[p, 'P1', t + 0.5, catchAt, 'kick', k ? '' : 'Ball from the feeder'], ['P1', 'P1', catchAt, catchAt + 1.3, 'solo', k ? '' : 'Dummy, accelerate'],
      ['P1', AIM(k), catchAt + 1.3, catchAt + 2.0, 'shot', right ? 'Right foot' : 'Left foot']] });
    steps.push(right ? `Shot ${k + 1}: dummy left, accelerate, right foot` : `Shot ${k + 1}: dummy right, accelerate, left foot`);
    stepStart.push(t);
    flashes.push([catchAt + 2.0, 'Point!']);
    t = catchAt + 3.6;
  });
  notes.push([0.3, 'Dummy left, shoot right (x3)'], [depths.length / 2 * 5, 'Dummy right, shoot left (x3)']);
  return { n: 2, label: 'Phase 2', sub: 'Dummy, accelerate, shoot: 6 shots', stillAt: 0, segs: { P1: seg }, balls, dur: t + 0.3, steps, stepStart, notes, flashes };
}

// Phase 3: Players 2 and 3 take turns to deliver at an angle; P1 runs out from 14 m and scores within 3 seconds.
function phase3() {
  const seg = [], s2 = [], s3 = [], balls = [], steps = [], stepStart = [], flashes = [], notes = [[0, 'Run out from 14 m to meet it']];
  let t = 0.3;
  for (let k = 0; k < 6; k++) {
    const left = k % 2 === 0, d = left ? -1 : 1, who = left ? 'P2' : 'P3';
    const meet = [GX + 110 * d, L(24)], kick = t + 0.6, arrive = kick + 1.0;
    seg.push([t, arrive, [GX + 60 * d, L(19)], meet]);
    seg.push([arrive, arrive + 0.9, [GX + 70 * d, L(20)]]);
    seg.push([arrive + 1.8, arrive + 3.0, HOME]);
    const mine = left ? s2 : s3, base = left ? [110, 840] : [650, 840];
    mine.push([t, kick, [base[0] - 20 * d, base[1] - 50]], [kick + 0.3, kick + 1.4, base]);
    const b = [base[0] + 26, base[1] + 30];
    balls.push({ at: b, moves: [[b, who, t, t + 0.4, 'roll', ''], [who, 'P1', kick, arrive, 'kick', k ? '' : 'Angled ball in'], ['P1', AIM(k), arrive + 0.9, arrive + 1.6, 'shot', left ? 'Left foot' : 'Right foot']] });
    steps.push(`Shot ${k + 1}: ${left ? 'Player 2' : 'Player 3'} delivers; score within 3 seconds`);
    stepStart.push(t);
    flashes.push([arrive + 1.6, 'Point!']);
    t = arrive + 3.2;
  }
  notes.push([2, '3 seconds to score']);
  return { n: 3, label: 'Phase 3', sub: 'Angled delivery, 3 seconds: 6 shots', stillAt: 0, segs: { P1: seg, P2: s2, P3: s3 }, balls, dur: t + 0.3, steps, stepStart, notes, flashes };
}

const SPEC = {
  title: 'Point Shooting: 18-Shot Challenge', sub: 'Three ways to shoot, 6 shots each', code: 'Football',
  view: [0, 110, 760], gap: 50,
  field: [{ rect: [40, GY, 720, 900], solid: true }, ...posts, ...[14, 21, 28, 35].map((m) => ({ line: [40, L(m), 720, L(m)] })),
    ...[14, 21, 28, 35].map((m) => ({ text: [690, L(m) - 10, m + ' m'] }))],
  discs: [[GX, L(14)], ...Object.values(V)],
  players: { F: ['coach', FEED[0], FEED[1], 'F'], P1: ['red', HOME[0], HOME[1], '1'], P2: ['grey', 110, 840, '2'], P3: ['grey', 650, 840, '3'] },
  phases: [phase1(), phase2(), phase3()],
};
