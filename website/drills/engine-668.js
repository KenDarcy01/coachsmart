(window.DrillEngines = window.DrillEngines || {})['668'] = (() => {
  // Press in Threes (kids' fun game, CoachSmart library). Hand-made 2026-12-12 from the old card's layout.
  // Agent simulation run once on load (seeded, so every play is the same): each player steers to a target the game's
  // brain sets every frame, with separation so nobody runs through anyone; balls, bean bags and cones are objects that
  // are carried, thrown or set down. Frames are cached so any moment can be shown.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg', DT = 1 / 30;
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const COL = { team: null, white: '#f1f4f8', coach: '#14181b', grey: '#6b7280' };
  const TITLE = 'Press in Threes', SUB = 'Keep it with the neutrals; press as a unit of three', CODE = 'Soccer';
  const GX0 = 120, GX1 = 640, GY0 = 230, GY1 = 750, CX = 380, CY = 490;
  const DUR = 18;
  // Old card: an area marked by 4 tall cones, a neutral (N) in the middle of each end, 3 v 3 inside.
  const M = (x, y) => [GX0 + (x - 73) * 520 / 553, GY0 + (y - 73) * 520 / 553];
  const AGENTS = [
    ['N1', 'grey', CX, GY0 - 22, 'N', 160], ['N2', 'grey', CX, GY1 + 22, 'N', 160],
    ['G1', 'team', ...M(192, 270), '1', 185], ['G2', 'team', ...M(508, 287), '2', 185], ['G3', 'team', ...M(334, 468), '3', 185],
    ['W1', 'white', ...M(255, 349), '1', 180], ['W2', 'white', ...M(445, 397), '2', 180], ['W3', 'white', ...M(397, 191), '3', 180],
  ];
  const OBJS = [['b', 'ball', 0, 0]];
  const STEPS = { steps: ['3 v 3 in the area, a neutral at each end who plays for the team with the ball', 'Keep the ball on the ground, use the neutrals to keep it',
    'Defenders hold their shape until a trigger: a pass to the side line or a bad touch', 'On the trigger, press together: nearest goes, the other two cut off the passes', 'Win it and you keep it: now the other team presses'],
    at: [0, 0.6, 2.4, 6.0, 7.6], notes: [[0, 'Neutrals slide along their end line'], [2.4, 'Defenders: stay compact, wait for the trigger'], [6.0, 'Trigger! Press together'], [7.6, 'Won it: keep it'], [13.9, 'Bad touch: press!'], [14.4, 'Won it back']] };
  const SQUARE = '-60 40 880 880';
  const FIELD = (K) => { for (const [x, y] of [[GX0, GY0], [GX1, GY0], [GX0, GY1], [GX1, GY1]]) K.cone(x, y); };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const S = { pos: 'G', hold: 'G2', fly: null, next: 0.8, mode: 'shape', passes: 0, ev: 0 };
  // scripted triggers: green's pass to the side line at 6.0 (white press, wins it); white's bad touch at 13.4 (green press, wins it)
  const BRAIN = (t, api) => {
    const { A, O } = api;
    if (t === 0) { O.b.x = A.G2.x + 18; O.b.y = A.G2.y + 14; api.carry('b', 'G2'); }
    const att = (p) => Object.keys(A).filter((id) => id[0] === p || id[0] === 'N'), defP = S.pos === 'G' ? 'W' : 'G';
    if (S.fly && t >= S.fly.t1) {
      if (S.fly.loose) { /* loose ball: whoever reaches it */ }
      else { api.carry('b', S.fly.r); S.hold = S.fly.r; if (S.fly.win) { S.pos = S.fly.r[0]; S.mode = 'shape'; S.passes = 0; } S.fly = null; S.next = t + (S.hold[0] === 'N' ? 0.35 : 0.55); }
    }
    if (S.loose) { const o = O.b; let best = null; for (const id of ['G1', 'G2', 'G3']) { const d = api.dist(A[id], o); if (!best || d < best.d) best = { id, d }; } api.to(best.id, o.x, o.y, 195);
      if (best.d < 26 && !o.fly) { api.carry('b', best.id); S.hold = best.id; S.pos = 'G'; S.loose = false; S.mode = 'shape'; S.next = t + 0.8; api.flash(t, o.x, o.y, 'Won it!'); } }
    const H = S.hold ? A[S.hold] : O.b;
    for (const id in A) {
      const a = A[id];
      if (S.fly && S.fly.r === id) continue;
      if (S.loose && id[0] === 'G' && id !== 'G0') { if (api.dist(a, O.b) > 30) { /* chased above for nearest */ } }
      if (id[0] === 'N') { api.to(id, cl(H.x + (id === 'N1' ? 40 : -40), CX - 150, CX + 150), id === 'N1' ? GY0 - 22 : GY1 + 22, 150); continue; }
      if (id === S.hold) { api.to(id, cl(a.x + Math.sin(t * 2 + a.y) * 30, GX0 + 30, GX1 - 30), cl(a.y + Math.cos(t * 2 + a.x) * 30, GY0 + 30, GY1 - 30), 110); continue; }
      if (id[0] === S.pos) { api.wander(id, [GX0 + 10, GY0 + 10, GX1 - 10, GY1 - 10], t); a.sp = 175; continue; }
      if (S.loose) continue;
      // defending team
      const n = +id[1];
      if (S.mode === 'press' && S.hold) {
        const presser = S.presser;
        if (id === presser) { api.to(id, H.x, H.y, 200); continue; }
        const lane = S.lanes[id]; if (lane) { const r = A[lane]; api.to(id, H.x + (r.x - H.x) * 0.45, H.y + (r.y - H.y) * 0.45, 200); continue; }
      }
      // shape: compact triangle between the ball and the middle
      const off = [[-70, 40], [70, 40], [0, -60]][n - 1], sx = (H.x + CX) / 2 + off[0], sy = (H.y + CY) / 2 + off[1] * (S.pos === 'G' ? 1 : -1);
      api.to(id, cl(sx, GX0 + 30, GX1 - 30), cl(sy, GY0 + 30, GY1 - 30), 150);
    }
    // triggers
    if (S.ev === 0 && t >= 6.0 && S.hold && S.hold[0] === 'G' && !S.fly) {
      S.ev = 1; S.mode = 'press'; api.flash(t, H.x, H.y, 'Trigger: press!');
      const ds = ['W1', 'W2', 'W3'].sort((p, q) => api.dist(A[p], H) - api.dist(A[q], H)); S.presser = ds[0];
      const rs = att('G').filter((id) => id !== S.hold).sort((p, q) => api.dist(A[p], H) - api.dist(A[q], H));
      S.lanes = { [ds[1]]: rs[0], [ds[2]]: rs[1] }; S.cut = { d: ds[1], at: t + 1.3 }; S.next = 99;
    }
    if (S.cut && t >= S.cut.at && S.hold && !S.fly) {
      const d = A[S.cut.d]; api.throw('b', d.x + 10, d.y + 8, t, 0.35, 0); S.fly = { r: S.cut.d, t1: t + 0.35, win: true }; S.hold = null; S.cut = null;
      api.flash(t + 0.35, d.x, d.y, 'Cut out! Keep it'); S.ev = 2;
    }
    if (S.ev === 2 && t >= 13.4 && S.hold && S.hold[0] === 'W' && !S.fly) {
      S.ev = 3; const h = A[S.hold]; const dx = CX - h.x, dy = CY - h.y, d = Math.hypot(dx, dy) || 1;
      api.throw('b', h.x + dx / d * 70, h.y + dy / d * 70, t, 0.4, 0); S.hold = null; S.loose = true; api.flash(t, h.x, h.y - 10, 'Bad touch: press!');
    }
    // passing
    if (S.hold && !S.fly && t >= S.next && S.mode === 'shape') {
      const h = A[S.hold]; let best = null;
      for (const id of att(S.pos)) if (id !== S.hold) {
        const a = A[id], d = api.dist(a, h); let free = 999; for (const jd in A) if (jd[0] === (S.pos === 'G' ? 'W' : 'G')) free = Math.min(free, api.dist(a, A[jd]));
        if (S.hold[0] === 'N' && id[0] === 'N') continue;
        const side = S.ev === 0 && t > 5.2 ? Math.min(a.x - GX0, GX1 - a.x) * -0.8 : 0;
        if (d > 90 && d < 400) { const sc = free + side - Math.abs(d - 200) * 0.2 + (id[0] === 'N' ? 15 : 0); if (!best || sc > best.sc) best = { id, sc }; }
      }
      if (best) {
        const r = A[best.id]; let ex = r.x, ey = r.y;
        if (best.id[0] !== 'N') { let dx = r.tx - r.x, dy = r.ty - r.y; const dn = Math.hypot(dx, dy) || 1; ex = cl(r.x + dx / dn * Math.min(80, dn), GX0 + 25, GX1 - 25); ey = cl(r.y + dy / dn * Math.min(80, dn), GY0 + 25, GY1 - 25); api.to(best.id, ex + dx / dn * 60, ey + dy / dn * 60); r.wt = t + 1.0; }
        api.throw('b', ex + 14, ey + 10, t, 0.55, 0); S.fly = { r: best.id, t1: t + 0.55 }; S.hold = null; S.passes++;
      } else S.next = t + 0.2;
    }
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
