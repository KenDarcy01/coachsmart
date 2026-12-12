// Agility Jab and Strike (game 697): three lanes; sprint, backpedal to the diagonal cone, accelerate, jab lift on the
// move, strike on the run. Phase 2 (Ken 2026-12-10): a defender in front of each lane after the jab lift; beat them off
// either side and score; attacker and defender then swap. Redone 2026-12-12 to the drill rules: continuous reps (the next
// player goes while the one in front is still working), no stops on the run, set-up pictures without arrows.
// Positions from the game's own diagram (700 px grid).
(window.DrillEngines = window.DrillEngines || {})['697'] = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const LANES = [0, 142, 285], LAG = [0, 0.1, 0.2], SIDE = [-1, 1, 1];
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2), c01 = (u) => Math.max(0, Math.min(1, u));
  // Keyframes [t, x, y, mode]: mode 'e' eases into that point (a plant or turn), otherwise the move is linear (no stop).
  const at = (kf, t) => {
    if (t <= kf[0][0]) return { x: kf[0][1], y: kf[0][2] };
    for (let i = 1; i < kf.length; i++) if (t <= kf[i][0]) {
      const [t0, x0, y0] = kf[i - 1], [t1, x1, y1, m] = kf[i], v = c01((t - t0) / (t1 - t0 || 1)), u = m === 'e' ? ease(v) : v;
      return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u };
    }
    const l = kf[kf.length - 1]; return { x: l[1], y: l[2] };
  };
  const SLOT = (i) => [175, 622 + 50 * i];
  const REP = 3.0, NR = 4, BALL = [233, 365], POSTS = [350, 52];
  const home = (t, x, y) => [[t, x, y], [t + 0.55, 138, Math.max(y, 300)], [t + 2.2, 138, 760]];  // then into the line's last spot
  // One rep, relative to its start, from the front spot.
  const ATT1 = [[0, 175, 600], [0.9, 175, 442, 'e'], [1.0, 176, 440], [1.9, 230, 490, 'e'], [2.0, 232, 490],
    [2.6, 233, 440], [3.25, 233, 372], [3.9, 233, 292], [4.3, 234, 258]];
  const att2 = (s) => [[0, 175, 600], [0.9, 175, 442, 'e'], [1.0, 176, 440], [1.9, 230, 490, 'e'], [2.0, 232, 490],
    [2.6, 233, 440], [3.25, 233, 372], [3.6, 233, 338], [3.95, 233 + s * 44, 300], [4.25, 233 + s * 38, 268], [4.65, 233 + s * 30, 246]];
  const def2 = (s) => [[3.2, 233, 240], [3.6, 233, 282], [3.95, 233 - s * 16, 298], [4.4, 233 - s * 8, 286, 'e']];
  const PH = {
    1: { strike: 3.9, from: () => [246, 282], END: 0.6 + (NR - 1) * REP + 7.0,
      steps: ['On the signal, sprint to the cone straight ahead', 'Backpedal diagonally to the second cone on the right',
        'Accelerate forward out of the turn towards the sliotar', 'Jab lift the sliotar on the move',
        'Strike on the run towards the posts', 'The next player goes as soon as you backpedal; jog back round the outside'],
      at: [0.6, 1.6, 2.6, 3.75, 4.4, 4.9],
      notes: [[0.6, 'Explode off the line'], [1.6, 'Stay low, fast feet going backwards'], [2.6, 'Drive out of the turn'],
        [3.75, 'Hurley head flat to the ground, never slow down'], [4.4, 'Follow through, strike on the run'], [4.9, 'Keep the lanes busy']] },
    2: { strike: 4.25, from: (s) => [233 + s * 38 + 12, 256], END: 0.6 + (NR - 1) * REP + 7.0,
      steps: ['Same start: sprint, backpedal, drive to the sliotar', 'Jab lift on the move', 'Beat the defender off either side',
        'Strike on the run and score', 'Swap: the attacker defends next, the defender jogs back to the line'],
      at: [0.6, 3.75, 4.05, 4.75, 5.4],
      notes: [[0.6, 'A defender waits in front of each lane'], [3.75, 'Hurley head flat to the ground'], [4.05, 'Sell the dummy one way, go the other'],
        [4.75, 'Strike before the defender recovers'], [5.4, '3 attackers, 3 defenders: everyone gets a go']] },
  };
  // Build every player's keyframes for one lane: a queue at the start cone, reps every REP seconds.
  const lane = (n, s) => {
    const N = n === 2 ? 4 : 3, kf = [], kit = [], q = [];
    for (let i = 0; i < 3; i++) { kf.push([[0, ...SLOT(i)]]); kit.push([[0, 0]]); q.push(i); }
    let def = null;
    if (n === 2) { kf.push([[0, 233, 240]]); kit.push([[0, 1]]); def = 3; }
    const ev = [];
    for (let k = 0; k < NR; k++) ev.push({ t: 0.6 + k * REP, k });
    const reps = [];
    while (ev.length) {
      ev.sort((a, b) => a.t - b.t); const e = ev.shift();
      if (e.join != null) { kf[e.join].push([e.t + 0.45, ...SLOT(q.length)]); q.push(e.join); continue; }
      const t0 = e.t, r = q.shift(), last = e.k === NR - 1;
      q.forEach((id, i) => { kf[id].push([t0 + 0.5, ...SLOT(i + 1)], [t0 + 1.1, ...SLOT(i), 'e']); });
      const A = (n === 2 ? att2(s) : ATT1).map(([t, x, y, m]) => [t0 + t, x, y, m]);
      kf[r].push([t0, ...SLOT(0)], ...A.slice(1));
      reps.push({ t0, r });
      const tEnd = A[A.length - 1][0], [ex, ey] = A[A.length - 1].slice(1);
      if (n === 1) {
        if (!last) { kf[r].push(...home(tEnd, ex, ey).slice(1)); ev.push({ t: tEnd + 2.2, join: r }); }
      } else {
        // The attacker takes over as defender; the old defender steps in, then jogs back to the end of the line.
        const D = def2(s).map(([t, x, y, m]) => [t0 + t, x, y, m]);
        kf[def].push(...D);
        if (!last) {
          kf[def].push(...home(t0 + 4.6, 233 - s * 8, 286).slice(1)); kit[def].push([t0 + 4.6, 1], [t0 + 5.0, 0]);
          ev.push({ t: t0 + 6.8, join: def });
          kf[r].push([tEnd + 0.7, 233, 240, 'e']); kit[r].push([tEnd + 0.1, 0], [tEnd + 0.5, 1]);
          def = r;
        }
      }
    }
    return { kf, kit, reps, N };
  };
  const kitAt = (k, t) => { let v = k[0][1]; for (let i = 1; i < k.length; i++) { if (t >= k[i][0]) v = k[i][1]; else { const [t0, v0] = k[i - 1], [t1, v1] = k[i]; if (t > t0) v = v0 + (v1 - v0) * c01((t - t0) / (t1 - t0)); break; } } return v; };
  const SIMS = {};
  const sim = (n) => SIMS[n] || (SIMS[n] = LANES.map((dx, i) => lane(n, SIDE[i])));
  const posAt = (id, t) => { const [n, l, p] = id.split('-').map(Number), L = sim(n)[l]; const q = at(L.kf[p], t - LAG[l]); return { x: q.x + LANES[l], y: q.y }; };
  const players = {};
  for (const n of [1, 2]) for (let l = 0; l < 3; l++) for (let p = 0; p < (n === 2 ? 4 : 3); p++) players[`${n}-${l}-${p}`] = ['red'];

  function build(svg, B, phase, opt) {
    opt = opt || {};
    const n = phase === 2 ? 2 : 1, P = PH[n], S = sim(n);
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? '-10 28 720 720' : '70 18 570 730');
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg697', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .28 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h697s', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: 0, y: 0, width: 720, height: 780, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 13; i++) if (i % 2) el('rect', { x: 0, y: i * 60, width: 720, height: 60, fill: '#2a7430' }, svg);
    el('path', { d: 'M117,760 L117,85 L583,85 L583,760', fill: 'none', stroke: '#fff', 'stroke-width': 2.5 }, svg);
    for (const x of [279, 421]) el('line', { x1: x, y1: 85, x2: x, y2: 760, stroke: '#ffffff88', 'stroke-width': 2, 'stroke-dasharray': '9 9' }, svg);
    const g = el('g', { stroke: '#fff', 'stroke-width': 4, fill: 'none' }, svg);
    el('rect', { x: 330, y: 62, width: 40, height: 18, fill: '#ffffff30', 'stroke-width': 1.5 }, g);
    el('line', { x1: 330, y1: 30, x2: 330, y2: 80 }, g); el('line', { x1: 370, y1: 30, x2: 370, y2: 80 }, g);
    el('line', { x1: 330, y1: 62, x2: 370, y2: 62 }, g);
    for (const dx of LANES) for (const [x, y] of [[175, 578], [175, 425], [245, 505]]) {
      const cx = x + dx;
      el('ellipse', { cx: cx + 3, cy: y + 16, rx: 17, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${cx},${y - 19} L${cx + 15},${y + 13} L${cx - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const trailG = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const balls = el('g', {}, svg);
    const people = el('g', {}, svg);
    el('rect', { x: 0, y: 0, width: 720, height: 780, fill: 'url(#pg697)' }, svg);
    const flash = el('g', { opacity: 0 }, svg);
    el('rect', { x: 260, y: 120, width: 180, height: 64, rx: 32, fill: '#FFD400' }, flash);
    const ft = el('text', { x: 350, y: 163, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash); ft.textContent = 'Point!';
    // A token is drawn in both kits; the swap crossfades attacker (club colour) and defender (white).
    const token = () => {
      const t = el('g', {}, people);
      el('ellipse', { cx: 2, cy: 6, rx: 21, ry: 21, fill: '#000', opacity: .22 }, t);
      const a = el('circle', { r: 21, fill: B.accent, stroke: '#fff', 'stroke-width': 3.5 }, t);
      const d = el('circle', { r: 21, fill: '#f1f4f8', stroke: '#14181b', 'stroke-width': 3.5, opacity: 0 }, t);
      return { g: t, kit: (v) => { d.setAttribute('opacity', v); a.setAttribute('opacity', 1 - v); } };
    };
    const L = S.map((ln, li) => ({ ln, li, dx: LANES[li], tok: ln.kf.map(() => token()),
      rb: ln.reps.map(() => ({ sh: el('ellipse', { rx: 9, ry: 5, fill: '#000', opacity: .3 }, balls), b: el('circle', { r: 10, fill: '#fff', stroke: '#333', 'stroke-width': 2 }, balls),
        tr: el('path', { stroke: '#FFD400', 'stroke-width': 4.5, 'marker-end': 'url(#h697s)', opacity: 0 }, trailG) })) }));
    const place = (T) => {
      for (const l of L) {
        const t = T - LAG[l.li];
        l.ln.kf.forEach((kf, i) => { const p = at(kf, t); l.tok[i].g.setAttribute('transform', `translate(${p.x + l.dx},${p.y})`); l.tok[i].kit(kitAt(l.ln.kit[i], t)); });
      }
    };
    if (opt.still) {
      place(0);
      for (const l of L) { const r = l.rb[0]; r.b.setAttribute('cx', BALL[0] + l.dx); r.b.setAttribute('cy', BALL[1]); r.sh.setAttribute('cx', BALL[0] + l.dx + 2); r.sh.setAttribute('cy', BALL[1] + 7); l.rb.slice(1).forEach((x) => { x.b.setAttribute('opacity', 0); x.sh.setAttribute('opacity', 0); }); }
      return {};
    }
    const renderAt = (T) => {
      place(T);
      let fl = 0;
      for (const l of L) {
        const t = T - LAG[l.li];
        l.ln.reps.forEach((rep, k) => {
          const o = l.rb[k], t0 = rep.t0, ts = t0 + P.strike;
          let b = { x: BALL[0] + l.dx, y: BALL[1] }, lift = 0, vis = k === 0 ? 1 : c01((t - (t0 - 1.6)) / 0.4);
          const jab = t0 + 3.25;
          if (t >= jab && t < ts) {
            const rp = at(l.ln.kf[rep.r], t), u = c01((t - jab) / 0.25);
            b = { x: b.x + (rp.x + l.dx + 12 - b.x) * u, y: BALL[1] + (rp.y - 16 - BALL[1]) * u }; lift = Math.sin(Math.PI * u) * 0.5;
          } else if (t >= ts) {
            const u = c01((t - ts) / 0.65), f = P.from(SIDE[l.li]), s0 = { x: f[0] + l.dx, y: f[1] };
            b = { x: s0.x + (POSTS[0] - s0.x) * u, y: s0.y + (POSTS[1] - s0.y) * u }; lift = Math.sin(Math.PI * u) * 0.8; vis = u < 1 ? 1 : 0;
            o.tr.setAttribute('d', `M${s0.x},${s0.y} L${b.x},${b.y}`);
            o.tr.setAttribute('opacity', c01(1 - (t - ts - 0.8) / 0.5));
            if (l.li === 1) fl = Math.max(fl, t < ts + 2.0 ? Math.min(c01((t - ts - 0.6) / 0.2), c01((ts + 2.0 - t) / 0.3)) : 0);
          }
          if (t < ts) o.tr.setAttribute('opacity', 0);
          o.b.setAttribute('cx', b.x); o.b.setAttribute('cy', b.y - lift * 40); o.b.setAttribute('r', 10 + lift * 6); o.b.setAttribute('opacity', vis);
          o.sh.setAttribute('cx', b.x + 2); o.sh.setAttribute('cy', b.y + 7); o.sh.setAttribute('opacity', vis * .3);
        });
      }
      flash.setAttribute('opacity', fl);
      let s = 0; P.at.forEach((st, i) => { if (T >= st) s = i; });
      let nt = ''; P.notes.forEach(([st, x]) => { if (T >= st) nt = x; });
      return { s, note: nt };
    };
    return { renderAt, duration: P.END, steps: P.steps, stepStart: P.at };
  }
  return { title: 'Agility Jab and Strike', sub: 'Sprint, backpedal, jab lift and strike', code: 'Hurling · Camogie',
    phases: [{ n: 1, label: 'Phase 1', sub: 'Phase 1 · Sprint, jab lift, strike' }, { n: 2, label: 'Phase 2', sub: 'Phase 2 · Beat the defender' }],
    build, posAt, players, sim, get dur() { return PH[1].END; } };
})();
