(window.DrillEngines = window.DrillEngines || {})['490'] = (() => {
  // Fort Knox (kids' fun game, CoachSmart library). Hand-made 2026-12-12 from the old card's layout.
  // Agent simulation run once on load (seeded, so every play is the same): each player steers to a target the game's
  // brain sets every frame, with separation so nobody runs through anyone; balls, bean bags and cones are objects that
  // are carried, thrown or set down. Frames are cached so any moment can be shown.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', DT = 1 / 30;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COL = { team: null, white: '#f1f4f8', coach: '#14181b', grey: '#6b7280' };
  const TITLE = 'Fort Knox', SUB = 'Get through a gate and touch the flag', CODE = 'Football';
  const GX0 = 50, GX1 = 710, GY0 = 250, GY1 = 720;
  const DUR = 24;
  // Old card: a big grid, a smaller fort in the middle with a gate on each side and a flag in the centre,
  // 3 defenders inside the fort, the other teams outside with a ball each.
  const M = (x, y) => [GX0 + (x - 50) / 1055 * (GX1 - GX0), GY0 + (y - 47) / 752 * (GY1 - GY0)];
  const [FX0, FY0] = M(352, 212), [FX1, FY1] = M(828, 597), FCX = (FX0 + FX1) / 2, FCY = (FY0 + FY1) / 2;
  const GW = 70, GATES = [[FCX, FY0, 0, -1], [FCX, FY1, 0, 1], [FX0, FCY, -1, 0], [FX1, FCY, 1, 0]];
  const OUT = [[160, 425], [178, 155], [202, 668], [584, 724], [1048, 616], [904, 760], [1047, 385], [970, 170], [636, 85]];
  const AGENTS = [
    ...OUT.map((p, i) => ['P' + i, 'team', ...M(...p), String(i + 1), 170]),
    ['D1', 'white', ...M(475, 470), '1', 165], ['D2', 'white', ...M(577, 272), '2', 165], ['D3', 'white', ...M(709, 470), '3', 165],
  ];
  const OBJS = [['flag', 'flag', FCX, FCY + 10], ...OUT.map((p, i) => ['b' + i, 'ball', M(...p)[0] + 24, M(...p)[1] + 16])];
  const STEPS = { steps: ['A fort in the middle of a big grid, a gate on each side, a flag in the centre', '3 defenders inside the fort; everyone else outside with a ball',
    'Carry the ball through a gate and touch the flag: 1 point', 'Tagged inside the fort? Leave and try again', 'Every team gets a turn defending: fewest points let in wins'],
    at: [0, 0.6, 1.6, 4.4, DUR - 3], notes: [[0, 'Bounce, solo or dribble'], [1.6, 'Only in and out through the gates'], [4.4, 'Defenders: tag anyone who comes in'], [DUR - 3, 'Swap the defending team']] };
  const SQUARE = '-60 40 880 880';
  const FIELD = (K) => {
    K.grid(GX0, GY0, GX1, GY1);
    for (const [x0, y0, x1, y1] of [[FX0, FY0, FCX - GW / 2, FY0], [FCX + GW / 2, FY0, FX1, FY0], [FX0, FY1, FCX - GW / 2, FY1], [FCX + GW / 2, FY1, FX1, FY1],
      [FX0, FY0, FX0, FCY - GW / 2], [FX0, FCY + GW / 2, FX0, FY1], [FX1, FY0, FX1, FCY - GW / 2], [FX1, FCY + GW / 2, FX1, FY1]]) K.line(x0, y0, x1, y1);
    for (const [x, y, dx, dy] of GATES) for (const s of [-1, 1]) K.disc(x + (dy ? s * GW / 2 : 0), y + (dx ? s * GW / 2 : 0));
  };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const inF = (a, p) => a.x > FX0 - (p || 0) && a.x < FX1 + (p || 0) && a.y > FY0 - (p || 0) && a.y < FY1 + (p || 0);
  const st = {}, GO = [1.6, 2.4, 3.6, 5.0, 6.0, 7.4, 8.6, 9.6, 11.0];
  let pts = 0;
  const BRAIN = (t, api) => {
    const { A, O } = api;
    const intr = [];
    for (let i = 0; i < OUT.length; i++) {
      const id = 'P' + i, a = A[id], s = st[id] || (st[id] = { m: 'out', go: GO[i] });
      const b = O['b' + i], ph = (t * 1.6 + i * 0.29) % 1; b.x = a.x + 24; b.y = a.y + 16; b.h = ph < 0.5 ? 10 * Math.abs(ph * 4 - 1) : 10;
      if (s.m === 'out') {
        if (t >= s.go && t < DUR - 5 && Object.values(st).filter((q) => q.m === 'gate' || q.m === 'in').length < 3) { let g = 0, bd = 1e9; GATES.forEach((q, k) => { const d = Math.hypot(q[0] - a.x, q[1] - a.y) + (k === s.lastG ? 200 : 0); if (d < bd) { bd = d; g = k; } }); s.g = g; s.m = 'gate'; }
        else { api.wander(id, [GX0, GY0, GX1, GY1], t); if (inF({ x: a.tx, y: a.ty }, 50)) a.wt = 0; }
      }
      if (s.m === 'gate') { const [gx, gy, dx, dy] = GATES[s.g]; api.to(id, gx + dx * 45, gy + dy * 45, 175); if (Math.hypot(a.x - gx - dx * 45, a.y - gy - dy * 45) < 22) s.m = 'in'; }
      if (s.m === 'in') {
        intr.push(id); const [gx, gy, dx, dy] = GATES[s.g];
        api.to(id, inF(a, -5) ? FCX : gx - dx * 20, inF(a, -5) ? FCY : gy - dy * 20, 175);
        if (Math.hypot(a.x - FCX, a.y - FCY) < 46) { pts++; api.flash(t, FCX, FCY - 30, 'Flag touched! 1 point'); s.m = 'leave'; }
      }
      if (s.m === 'leave' || s.m === 'tagged') {
        const [gx, gy, dx, dy] = GATES[s.g]; if (!s.leg) s.leg = 1;
        if (s.leg === 1) { api.to(id, gx, gy, 160); if (Math.hypot(a.x - gx, a.y - gy) < 22) s.leg = 2; }
        else { api.to(id, gx + dx * 120, gy + dy * 120, 160); if (Math.hypot(a.x - gx - dx * 120, a.y - gy - dy * 120) < 25) { s.m = 'out'; s.leg = 0; s.lastG = s.g; s.go = t + 2.5 + (i % 3) * 0.6; a.wt = 0; } }
      }
    }
    for (const d of ['D1', 'D2', 'D3']) {
      const a = A[d]; let best = null;
      for (const id of intr) { const p = A[id]; if (!inF(p, -10)) continue; const dd = api.dist(a, p); if (!best || dd < best.d) best = { id, d: dd }; }
      if (best) {
        const p = A[best.id]; api.to(d, cl(p.x, FX0 + 25, FX1 - 25), cl(p.y, FY0 + 25, FY1 - 25), t < (a.cool || 0) ? 60 : 140);
        if (best.d < 50 && t >= (a.cool || 0)) { a.cool = t + 1.8; st[best.id].m = 'tagged'; st[best.id].leg = 0; api.flash(t, p.x, p.y, 'Tagged! Out you go'); }
      } else { const k = +d[1], ang = t * 0.6 + k * 2.1; api.to(d, FCX + Math.cos(ang) * 75, FCY + Math.sin(ang) * 60, 110); }
    }
    if (Math.abs(t - (DUR - 1.8)) < 0.017) api.flash(t, 380, 470, `Points let in: ${pts}. Next team defends`);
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
