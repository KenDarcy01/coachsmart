(window.DrillEngines = window.DrillEngines || {})['491'] = (() => {
  // Power Rangers (kids' fun game, CoachSmart library). Hand-made 2026-12-12 from the old card's layout.
  // Agent simulation run once on load (seeded, so every play is the same): each player steers to a target the game's
  // brain sets every frame, with separation so nobody runs through anyone; balls, bean bags and cones are objects that
  // are carried, thrown or set down. Frames are cached so any moment can be shown.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', DT = 1 / 30;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COL = { team: null, white: '#f1f4f8', coach: '#14181b', grey: '#6b7280' };
  const TITLE = 'Power Rangers', SUB = 'Put your ball in a pot, then defend', CODE = 'Football';
  const GX0 = 130, GX1 = 630, GY0 = 260, GY1 = 700;
  const DUR = 26;
  // Old card: a grid with 5 pots (circles of discs), one team queued outside each end with a ball each,
  // one player from each team starting as the defender against the other team.
  const M = (x, y) => [GX0 + (x - 128) / 902 * (GX1 - GX0), GY0 + (y - 88) / 697 * (GY1 - GY0)];
  const POTS = [[445, 218], [760, 208], [600, 425], [442, 632], [760, 628]].map((p) => M(...p)), PR = 42, MID = 2;
  const QG = [[GX0 - 32, 440], [GX0 - 32, 512], [GX0 - 92, 440], [GX0 - 92, 512], [GX0 - 152, 476]], QW = QG.map(([x, y]) => [GX0 + GX1 - x, y]);
  const GUARD = { G: M(470, 452), W: M(730, 452) };  // guard spot for the defender facing that team's attackers
  const AGENTS = [
    ...[1, 2, 3, 4].map((n, i) => ['G' + n, 'team', ...QG[i], String(n), 180]), ['G5', 'team', ...GUARD.W, '5', 165],
    ...[1, 2, 3, 4].map((n, i) => ['W' + n, 'white', ...QW[i], String(n), 180]), ['W5', 'white', ...GUARD.G, '5', 165],
  ];
  const OBJS = []; for (let i = 0; i < 14; i++) { OBJS.push(['g' + i, 'ball', GX0 - 112 + (i % 5) * 18, 392 - Math.floor(i / 5) * 18]); OBJS.push(['w' + i, 'ball', GX1 + 40 + (i % 5) * 18, 392 - Math.floor(i / 5) * 18]); }
  const STEPS = { steps: ['5 pots in the grid; each team lines up outside one end with the balls', 'One player from each team starts as the defender against the other team',
    'Carry a ball to any pot and put it down: 1 point, the middle pot is 3', 'Defenders can’t go through the pots; tag the attacker and there’s no point',
    'Put your ball down? You are now the defender against the other team', 'Most points at the end wins'],
    at: [0, 0.4, 1.0, 3.0, 4.0, DUR - 3], notes: [[0, 'Bounce, solo or dribble to the pot'], [1.0, 'Middle pot is worth triple'], [4.0, 'Score, then react straight away'], [DUR - 3, 'Count the points']] };
  const SQUARE = '-60 40 880 880';
  const FIELD = (K) => {
    K.grid(GX0, GY0, GX1, GY1);
    for (const y of [440, 520]) { K.disc(GX0, y); K.disc(GX1, y); }
    POTS.forEach(([x, y]) => { K.circle(x, y, PR); for (let k = 0; k < 6; k++) K.disc(x + Math.cos(k * Math.PI / 3 + Math.PI / 6) * PR, y + Math.sin(k * Math.PI / 3 + Math.PI / 6) * PR); });
  };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const T = { G: { q: ['G1', 'G2', 'G3', 'G4'], att: null, next: 1.0, ball: 0, pts: 0, def: 'W5', potI: 0 }, W: { q: ['W1', 'W2', 'W3', 'W4'], att: null, next: 1.5, ball: 0, pts: 0, def: 'G5', potI: 0 } };
  const PLAN = { G: [2, 0, 3, 1, 4, 2], W: [4, 2, 1, 3, 0, 2] }, inPot = [0, 0, 0, 0, 0];
  const BRAIN = (t, api) => {
    const { A, O } = api;
    for (const k of ['G', 'W']) {
      const S = T[k], o = k === 'G' ? 'W' : 'G', Q = k === 'G' ? QG : QW, entry = [k === 'G' ? GX0 : GX1, 480];
      S.q.forEach((id, i) => { if (id !== S.att) api.to(id, Q[i][0], Q[i][1], 150); });
      if (!S.att && t >= S.next && S.q.length && t < DUR - 5 && S.ball < 14) {
        S.att = S.q.shift(); S.b = (k === 'G' ? 'g' : 'w') + (S.ball++); S.pot = PLAN[k][S.potI++ % PLAN[k].length]; S.leg = 0; S.t0 = t;
        const b = O[S.b]; b.x = A[S.att].x + 20; b.y = A[S.att].y; api.carry(S.b, S.att);
      }
      if (S.att) {
        const a = A[S.att], [px, py] = POTS[S.pot];
        if (S.leg === 0) { api.to(S.att, entry[0] + (k === 'G' ? 40 : -40), entry[1], 180); if (Math.abs(a.x - entry[0]) < 45) S.leg = 1; }
        else api.to(S.att, px, py, 180);
        const d = A[S.def];
        if (api.dist(a, d) < 46 && S.leg === 1) {         // tagged: no point, back to the queue
          api.flash(t, a.x, a.y, 'Tagged! No point'); O[S.b].gone = true; S.q.push(S.att); S.att = null; S.next = t + 1.2;
        } else if (Math.hypot(a.x - px, a.y - py) < 16) {  // ball down in the pot: points, then defend
          const n = inPot[S.pot]++; api.drop(S.b, px - 12 + (n % 3) * 12, py - 8 + Math.floor(n / 3) * 12);
          const p = S.pot === MID ? 3 : 1; S.pts += p; api.flash(t, px, py - 20, p === 3 ? 'Middle pot! +3' : '+1 point');
          const old = T[o].def; T[k].q.push(old); T[o].def = S.att; S.att = null; S.next = t + 1.2;
        }
      }
    }
    // defenders: chase the attacker they face, staying out of the pots; otherwise wait on the guard spot
    for (const k of ['G', 'W']) {
      const S = T[k], d = S.def, a = A[d];
      if (S.q.includes(d)) continue;
      let tx, ty, sp = 150;
      if (S.att && T[k].leg === 1 && t > S.t0 + 0.7) { const p = A[S.att]; tx = p.x; ty = p.y; } else { [tx, ty] = GUARD[k]; sp = 150; }
      for (const [px, py] of POTS) { const dx = tx - px, dy = ty - py, dd = Math.hypot(dx, dy) || 1; if (dd < PR + 22) { tx = px + dx / dd * (PR + 22); ty = py + dy / dd * (PR + 22); } }
      api.to(d, tx, ty, sp);
      for (const [px, py] of POTS) { const dx = a.x - px, dy = a.y - py, dd = Math.hypot(dx, dy) || 1; if (dd < PR + 20) { a.x = px + dx / dd * (PR + 20); a.y = py + dy / dd * (PR + 20); } }
    }
    if (Math.abs(t - (DUR - 1.8)) < 0.017) api.flash(t, 380, 480, `Green ${T.G.pts}  White ${T.W.pts}`);
  };

  // ---- simulation ----
  const A = {}, O = {};
  for (const [id, team, x, y, label, sp] of AGENTS) A[id] = { id, team, x, y, tx: x, ty: y, sp: sp || 150, label: label || '', out: false, wait: 0 };
  for (const [id, kind, x, y] of (typeof OBJS !== 'undefined' ? OBJS : [])) O[id] = { id, kind, x, y, h: 0, by: null, fly: null, gone: false };
  const ids = Object.keys(A), oids = Object.keys(O);
  const flashes = [], frames = [];
  const api = {
    A, O, rnd, dist,
    to: (id, x, y, sp) => { const a = A[id]; a.tx = x; a.ty = y; if (sp) a.sp = sp; },
    wander: (id, r, t) => { const a = A[id]; if (t >= (a.wt || 0) || Math.hypot(a.tx - a.x, a.ty - a.y) < 12) { a.tx = r[0] + 30 + rnd() * (r[2] - r[0] - 60); a.ty = r[1] + 30 + rnd() * (r[3] - r[1] - 60); a.wt = t + 1.2 + rnd() * 1.2; } },
    carry: (oid, id) => { O[oid].by = id; O[oid].fly = null; },
    drop: (oid, x, y) => { const o = O[oid]; o.by = null; o.fly = null; if (x != null) { o.x = x; o.y = y; } },
    throw: (oid, x, y, t, dur, hgt) => { const o = O[oid]; o.by = null; o.fly = { x0: o.x, y0: o.y, x1: x, y1: y, t0: t, t1: t + dur, h: hgt == null ? 40 : hgt }; },
    flash: (t, x, y, text) => flashes.push({ t, x, y, text }),
  };
  for (let k = 0; k * DT <= DUR + 0.01; k++) {
    const t = k * DT;
    BRAIN(t, api);
    for (const id of ids) {
      const a = A[id]; if (a.out === 'gone') continue;
      let dx = a.tx - a.x, dy = a.ty - a.y; const d = Math.hypot(dx, dy);
      let vx = 0, vy = 0;
      if (d > 2) { const v = Math.min(a.sp, d * 4); vx = dx / d * v; vy = dy / d * v; }
      for (const jd of ids) {            // separation: keep tokens apart
        if (jd === id) continue; const b = A[jd]; if (b.out === 'gone') continue;
        const ex = a.x - b.x, ey = a.y - b.y, e = Math.hypot(ex, ey) || 1;
        if (e < 60) { const f = (60 - e) * 9; vx += ex / e * f; vy += ey / e * f; }
      }
      const s = Math.hypot(vx, vy), mx = a.sp * 1.25; if (s > mx) { vx *= mx / s; vy *= mx / s; }
      a.x += vx * DT; a.y += vy * DT;
    }
    for (const oid of oids) {
      const o = O[oid];
      if (o.by) { const a = A[o.by]; o.x = a.x + 18; o.y = a.y + 14; o.h = 0; }
      else if (o.fly) { const f = o.fly, u = c01((t - f.t0) / (f.t1 - f.t0)); o.x = f.x0 + (f.x1 - f.x0) * u; o.y = f.y0 + (f.y1 - f.y0) * u; o.h = Math.sin(Math.PI * u) * f.h; if (u >= 1) o.fly = null; }
    }
    const f = {};
    for (const id of ids) f[id] = { x: A[id].x, y: A[id].y, o: A[id].out ? 1 : 0, g: A[id].out === 'gone' };
    for (const oid of oids) f['~' + oid] = { x: O[oid].x, y: O[oid].y, h: O[oid].h, g: O[oid].gone };
    frames.push(f);
  }
  const frameAt = (t) => frames[Math.max(0, Math.min(frames.length - 1, Math.round(t / DT)))];
  const posAt = (id, t) => frameAt(t)[id];
  const players = Object.fromEntries(ids.map((id) => [id, [A[id].team]]));

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? (typeof SQUARE !== 'undefined' ? SQUARE : '-60 40 880 880') : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pgk', cx: '50%', cy: '40%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: '#2E7D32' }, svg);
    for (let i = -2; i < 14; i++) if (i % 2) el('rect', { x: -200, y: i * H / 12, width: W + 400, height: H / 12, fill: '#2a7430' }, svg);
    const K = {
      grid: (x0, y0, x1, y1, o) => { el('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: (o && o.fill) || 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': (o && o.solid) ? null : '12 9' }, svg); if (!(o && o.nocones)) for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) K.disc(x, y); },
      disc: (x, y) => { el('ellipse', { cx: x, cy: y + 3, rx: 13, ry: 6, fill: '#000', opacity: .2 }, svg); el('ellipse', { cx: x, cy: y, rx: 13, ry: 7, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2 }, svg); },
      cone: (x, y, p) => { const g = el('g', {}, p || svg); el('ellipse', { cx: x + 3, cy: y + 16, rx: 17, ry: 5, fill: '#000', opacity: .2 }, g); el('path', { d: `M${x},${y - 20} L${x + 15},${y + 13} L${x - 15},${y + 13} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, g); return g; },
      circle: (x, y, r, o) => el('circle', { cx: x, cy: y, r, fill: (o && o.fill) || 'none', stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': (o && o.solid) ? null : '12 9' }, svg),
      line: (x0, y0, x1, y1, o) => el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#ffffffcc', 'stroke-width': 3, 'stroke-dasharray': (o && o.solid) ? null : '12 9' }, svg),
      goal: (x, y, w, vert) => { for (const s of [-1, 1]) K.cone(vert ? x : x + s * w / 2, vert ? y + s * w / 2 : y); },
      text: (x, y, s, o) => { const t = el('text', { x, y, 'text-anchor': 'middle', 'font-size': (o && o.size) || 22, 'font-weight': 700, fill: '#ffffffcc', 'font-family': 'DM Sans, sans-serif' }, svg); t.textContent = s; return t; },
    };
    FIELD(K, acc);
    const objG = el('g', {}, svg), people = el('g', {}, svg), airG = el('g', {}, svg);
    el('rect', { x: -200, y: -200, width: W + 400, height: H + 400, fill: 'url(#pgk)' }, svg);
    const tok = {};
    for (const id of ids) {
      const a = A[id], g = el('g', {}, people), c = a.team === 'team' ? acc : COL[a.team];
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      el('circle', { r: 25, fill: c, stroke: a.team === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      if (a.label) { const t = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: a.team === 'white' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g); t.textContent = a.label; }
      tok[id] = g;
    }
    const ob = {};
    for (const oid of oids) {
      const o = O[oid], g = el('g', {}, objG);
      el('ellipse', { cx: 2, cy: 7, rx: 11, ry: 5, fill: '#000', opacity: .3, class: 'sh' }, g);
      const b = el('g', { class: 'bd' }, g);
      if (o.kind === 'ball') el('circle', { r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, b);
      else if (o.kind === 'bag') el('rect', { x: -12, y: -9, width: 24, height: 18, rx: 4, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 2.5 }, b);
      else if (o.kind === 'cone') { el('path', { d: 'M0,-20 L15,13 L-15,13 z', fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, b); }
      else if (o.kind === 'flag') { el('line', { x1: 0, y1: 14, x2: 0, y2: -40, stroke: '#fff', 'stroke-width': 4 }, b); el('path', { d: 'M0,-40 L30,-31 L0,-22 z', fill: '#FFD400' }, b); }
      ob[oid] = { g, sh: g.querySelector('.sh'), b };
    }
    const fl = el('g', { opacity: 0 }, svg), flR = el('rect', { height: 46, rx: 23, fill: '#FFD400' }, fl);
    const flT = el('text', { 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, fl);
    const place = (t) => {
      const f = frameAt(t);
      for (const id of ids) { const q = f[id]; tok[id].setAttribute('transform', `translate(${q.x},${q.y})`); tok[id].setAttribute('opacity', q.g ? 0 : q.o ? 0.45 : 1); }
      for (const oid of oids) { const q = f['~' + oid], o = ob[oid]; o.g.setAttribute('opacity', q.g ? 0 : 1); o.b.setAttribute('transform', `translate(${q.x},${q.y - q.h})`); o.sh.setAttribute('transform', `translate(${q.x},${q.y})`); (q.h > 2 ? airG : objG).appendChild(o.g); }
    };
    if (opt.still) { place(0); fl.remove(); return {}; }
    const renderAt = (t) => {
      place(t);
      let cur = null; for (const f of flashes) if (t >= f.t && t < f.t + 1.1) cur = f;
      if (cur) { flT.textContent = cur.text; const w = cur.text.length * 13 + 34; flR.setAttribute('x', cur.x - w / 2); flR.setAttribute('y', cur.y - 80); flR.setAttribute('width', w); flT.setAttribute('x', cur.x); flT.setAttribute('y', cur.y - 49); fl.setAttribute('opacity', Math.min(c01((t - cur.t) / 0.15), c01((cur.t + 1.1 - t) / 0.25))); }
      else fl.setAttribute('opacity', 0);
      let s = 0; STEPS.at.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; STEPS.notes.forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: s + 1 };
    };
    return { renderAt, duration: DUR, steps: STEPS.steps, stepStart: STEPS.at };
  }
  return { title: TITLE, sub: SUB, code: CODE, phases: [{ n: 1, label: '', sub: SUB }], build, posAt, players, dur: DUR };
})();
