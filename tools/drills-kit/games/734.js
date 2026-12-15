// 734 Solo Grid (Clontarf hurling, Boys 2016, Add Game photo upload 6, 2026-12-15).
// 15 m square, 3 players at each corner. Players solo diagonally across, hand-pass to the next player at the
// far corner from 2-3 m and join the back of that line; the receiver goes straight back across (never stops).
// Phase 1: two opposite corners (2 balls). Phase 2: two more balls, all four corners crossing the middle.
const C = { TL: [190, 300], TR: [570, 300], BL: [190, 680], BR: [570, 680] };
const OUT = { TL: [-1, -1], TR: [1, -1], BL: [-1, 1], BR: [1, 1] };
const OPP = { TL: 'BR', BR: 'TL', TR: 'BL', BL: 'TR' };
const R2 = Math.SQRT1_2;
const slot = (c, k) => [Math.round(C[c][0] + OUT[c][0] * R2 * (38 + 40 * k)), Math.round(C[c][1] + OUT[c][1] * R2 * (38 + 40 * k))];
const players = {};
Object.keys(C).forEach((c) => { for (let k = 0; k < 3; k++) players[c + k] = ['red', ...slot(c, k), '']; });

function run(active, rounds, offset) {
  const q = {}; Object.keys(C).forEach((c) => { q[c] = [0, 1, 2].map((k) => c + k); });
  const segs = {}; const add = (id, s) => { (segs[id] = segs[id] || []).push(s); };
  const free = {}; Object.keys(players).forEach((id) => { free[id] = 0; });
  const balls = [], flashes = [];
  // events: [time, fromCorner, ballIndex]; process in time order so queues stay right
  let ev = [];
  active.forEach((c, i) => ev.push([0.5 + (offset[i] || 0), c, i, 0]));
  active.forEach((c, i) => balls.push({ at: c + 0, moves: [] }));
  const SOLO = 3.2, PASS = 0.75;
  const pend = [];
  while (ev.length || pend.length) {
    ev.sort((x, y) => x[0] - y[0]); pend.sort((x, y) => x.tPass - y.tPass);
    if (pend.length && (!ev.length || pend[0].tPass <= ev[0][0])) {
      // the pass: whoever is at the front of the far line now takes it
      const { tPass, to, carrier, bi, r } = pend.shift();
      const recv = q[to][0];
      balls[bi].moves.push([carrier, recv, tPass, tPass + PASS, 'hand', r === 0 && bi === 0 ? 'Hand-pass, 2-3 m' : '']);
      q[to].push(carrier);
      if (r + 1 < rounds) ev.push([tPass + PASS + 0.05, to, bi, r + 1]);
      else { const s0 = tPass + PASS; q[to].forEach((id, k) => { if (id !== carrier && id !== recv) { const s2 = Math.max(s0 + 0.2, free[id]); add(id, [s2, s2 + 0.6, slot(to, k)]); free[id] = s2 + 0.6; } }); }
      continue;
    }
    const [t, from, bi, r] = ev.shift();
    const to = OPP[from];
    const carrier = q[from].shift();
    q[from].forEach((id, k) => { const s0 = Math.max(t + 0.2, free[id]); add(id, [s0, s0 + 0.7, slot(from, k)]); free[id] = s0 + 0.7; });
    const A = slot(from, 0), B = slot(to, 0);
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const side = 28;
    const mid = [Math.round((A[0] + B[0]) / 2 - uy * side), Math.round((A[1] + B[1]) / 2 + ux * side)];
    const near = [Math.round(B[0] - ux * 58 - uy * 14), Math.round(B[1] - uy * 58 + ux * 14)];
    const tPass = t + SOLO;
    add(carrier, [t, tPass, mid, near]);
    const back = slot(to, 2), wide = [Math.round(B[0] - uy * 70 + OUT[to][0] * 20), Math.round(B[1] + ux * 70 + OUT[to][1] * 20)];
    add(carrier, [tPass + 0.3, tPass + 2.0, wide, back]);
    free[carrier] = tPass + 2.0;
    balls[bi].moves.push([carrier, carrier, t, tPass, 'solo', r === 0 && bi === 0 ? 'Solo across' : '']);
    pend.push({ tPass, to, carrier, bi, r });
  }
  // the line at the receiving end shuffles when the receiver leaves: handled when that corner goes next
  const end = Math.max(...Object.values(free)) + 0.6;
  return { segs, balls, dur: end };
}

const p1 = run(['BL', 'TR'], 4, [0, 0]);
const p2 = run(['BL', 'TR', 'TL', 'BR'], 4, [0, 0, 1.4, 1.4]);
const SPEC = {
  title: 'Solo Grid', sub: 'Solo across, hand-pass, avoid each other', code: 'Hurling',
  view: [0, 110, 760], gap: 50,
  field: [{ rect: [190, 300, 570, 680] }, { text: [345, 708, '15 m'] }],
  discs: Object.values(C),
  players,
  phases: [
    { n: 1, label: 'Phase 1', sub: 'Two corners, two balls', stillAt: 0, segs: p1.segs, balls: p1.balls, dur: p1.dur,
      steps: ['3 players at each corner of a 15 m square', 'Two opposite corners go: solo diagonally across', 'Avoid each other in the middle; hand-pass to the next player from 2-3 m',
        'Join the back of that line; the receiver goes straight back across'],
      stepStart: [0, 0.5, 2.0, 3.4], notes: [[0, '15 m square, 3 at each corner'], [0.5, 'Solo across'], [3.3, 'Hand-pass at chest height']] },
    { n: 2, label: 'Phase 2', sub: 'Four balls, all four corners', stillAt: 0, segs: p2.segs, balls: p2.balls, dur: p2.dur,
      steps: ['Add two more balls: all four corners go', 'Four players crossing the middle: heads up, avoid each other', 'Hand-pass to the next player from 2-3 m and join the back of the line'],
      stepStart: [0, 1.9, 3.3], notes: [[0, 'Four balls'], [1.9, 'Heads up in the middle']] },
  ],
};
