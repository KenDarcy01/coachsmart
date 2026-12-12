(window.DrillEngines = window.DrillEngines || {})['712'] = (() => {

  // First Touch Low Ball (Dublin camogie, Ken's 13 Dec session). Three lanes as on his card.
  // Phase 1: 1 opposite 1, about 20 m. Phase 2: 2 opposite 2, about 30 m, front player attacks the
  // ball, first touch into the hand on the run, delivers it low back and peels off behind her partner.
  // Everyone stays on her own side; nobody stops to receive (Ken's drill rules). No hurleys drawn.
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u)), lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  // A track is a list of [t, x, y] keyframes, straight lines between them, then smoothed over a short
  // window so runs flow through catches without stopping (Ken's rule) and only ease at real standstills.
  const lin = (k, t) => {
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], u = (t - a[0]) / ((b[0] - a[0]) || 1); return { x: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u }; }
    const z = k[k.length - 1]; return { x: z[1], y: z[2] };
  };
  const SM = [-0.24, -0.12, 0, 0.12, 0.24], WS = [1, 2, 3, 2, 1];
  const smooth = (k, t) => { let x = 0, y = 0, s = 0; SM.forEach((d, i) => { const p = lin(k, t + d); x += p.x * WS[i]; y += p.y * WS[i]; s += WS[i]; }); return { x: x / s, y: y / s }; };
  const hand = (p) => ({ x: p.x + 18, y: p.y - 18 });

  // Lane drills: three lanes, players at both ends. n = players per end; contest = the two at the
  // receiving end both go for the ball. Each ball: struck at s, arrives at a, receiver strikes the next at a + touch.
  const LANES = [150, 380, 610], LAG = [0.5, 0, 0.25];
  function laneSim(o) {
    const P = {}, balls = [], acts = [];
    const add = (id, t, x, y) => { const k = P[id].k; if (k.length && t < k[k.length - 1][0]) t = k[k.length - 1][0] + 0.01; k.push([t, x, y]); };
    LANES.forEach((x, L) => {
      const ends = [o.yF[0], o.yF[1]], dir = [1, -1];
      const spot = (e, j) => o.contest ? { x: x + (j ? 32 : -32), y: ends[e] } : j ? { x: x + 24, y: ends[e] - dir[e] * 54 } : { x, y: ends[e] };
      const q = [[], []];
      for (let e = 0; e < 2; e++) for (let j = 0; j < o.n; j++) {
        const id = 'L' + L + (e ? 'B' : 'T') + j, s0 = spot(e, j);
        P[id] = { k: [[0, s0.x, s0.y]], kind: o.contest && j ? 'white' : 'red', e, j, L }; q[e].push(id);
      }
      const front = (e) => (o.contest ? null : q[e][0]);
      let s = o.start + LAG[L], e = 0, striker = q[0][0];
      // Ball 0: the first striker carries forward and strikes.
      { const f = spot(0, 0); add(striker, s - o.run, f.x, f.y); add(striker, s, x, ends[0] + o.att + 25); }
      let k = 0, prevRecv = null;
      const peel = (id, e, t, home) => {
        const p = { x: P[id].k[P[id].k.length - 1][1], y: P[id].k[P[id].k.length - 1][2] };
        add(id, t + 0.55, p.x + (o.contest ? (P[id].j ? 34 : -34) : 46), p.y - dir[e] * o.att * 0.45);
        add(id, t + o.back, home.x, home.y);
      };
      peel(striker, 0, s, o.n === 2 && !o.contest ? spot(0, 1) : spot(0, 0));
      if (o.n === 2 && !o.contest) { const b = q[0][1]; const f = spot(0, 0), bk = spot(0, 1); add(b, s - o.run, bk.x, bk.y); add(b, s - o.run + 0.8, f.x, f.y); q[0].push(q[0].shift()); }
      while (s < o.until) {
        const r = 1 - e, a = s + o.F, my = ends[r] + dir[r] * o.att, sy = ends[r] + dir[r] * (o.att + 28);
        let recv;
        if (o.contest) {
          const w = o.win[k % o.win.length], ids = q[r];
          recv = ids[w];
          ids.forEach((id, j) => { const h = spot(r, j); add(id, a - o.run, h.x, h.y); add(id, a, x + (j ? 13 : -13), my); });
          add(recv, a + o.touch, x, sy);
          const lo = ids[1 - w]; add(lo, a + o.touch, x + (w ? -26 : 26), sy - dir[r] * 6);
          ids.forEach((id, j) => peel(id, r, a + o.touch, spot(r, j)));
          acts.push({ L, a, id: recv, other: lo, contest: true });
        } else {
          recv = front(r);
          const f = spot(r, 0); add(recv, a - o.run, f.x, f.y); add(recv, a, x, my); add(recv, a + o.touch, x, sy);
          if (o.n === 2) {
            const b = q[r][1], bk = spot(r, 1); add(b, a - o.run, bk.x, bk.y); add(b, a - o.run + 0.8, f.x, f.y);
            peel(recv, r, a + o.touch, bk); q[r].push(q[r].shift());
          } else peel(recv, r, a + o.touch, f);
          acts.push({ L, a, id: recv });
        }
        balls.push({ L, from: striker, to: recv, s, a, k });
        striker = recv; s = a + o.touch; e = r; k++;
      }
      balls.push({ L, from: striker, to: null, s: 1e9, a: 1e9, k });
    });
    const posAt = (id, t) => smooth(P[id].k, t);
    return { P, balls, acts, posAt };
  }

  function pitchBase(svg, opt, sq) {
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? sq : `0 0 ${W} ${H}`);
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
  }
  function lanesField(svg, o) {
    el('rect', { x: 35, y: 110, width: 690, height: 740, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
    for (const x of [265, 495]) el('line', { x1: x, y1: 110, x2: x, y2: 850, stroke: '#fff', 'stroke-width': 3 }, svg);
    for (const x of [35, 725]) for (const y of o.yF) {
      el('ellipse', { cx: x + 2, cy: y + 14, rx: 15, ry: 5, fill: '#000', opacity: .2 }, svg);
      el('path', { d: `M${x},${y - 18} L${x + 14},${y + 12} L${x - 14},${y + 12} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    }
    const my = (o.yF[0] + o.yF[1]) / 2, lab = el('text', { x: 746, y: my, transform: `rotate(90 746 ${my})`, 'text-anchor': 'middle', dy: 8, 'font-size': 24, 'font-weight': 700, fill: '#ffffffcc', 'font-family': 'DM Sans, sans-serif' }, svg);
    lab.textContent = o.dist;
  }
  function token(people, kind, acc, label) {
    const g = el('g', {}, people), i = el('g', {}, g);
    el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, i);
    el('circle', { r: 25, fill: kind === 'red' ? acc : kind === 'coach' ? '#14181b' : '#f1f4f8', stroke: kind === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, i);
    if (label) { const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': label.length > 1 ? 20 : 24, 'font-weight': 700, fill: kind === 'white' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, i); nt.textContent = label; }
    return { g, i };
  }
  function overlays(svg) {
    const flash = el('g', { opacity: 0 }, svg);
    const fr = el('rect', { y: 22, height: 64, rx: 32, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: 66, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);
    return {
      flash: (txt, f) => { if (txt) { ft.textContent = txt; const w = txt.length * 17 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); } flash.setAttribute('opacity', f); },
      kind: (k) => {
        if (!k) { kindG.setAttribute('opacity', 0); return; }
        kindT.textContent = k.k; const w = k.k.length * 12 + 30;
        kindR.setAttribute('x', k.x - w / 2); kindR.setAttribute('y', k.y - 20); kindR.setAttribute('width', w);
        kindT.setAttribute('x', k.x); kindT.setAttribute('y', k.y + 8); kindG.setAttribute('opacity', 1);
      },
    };
  }
  const stepOf = (t, stepStart) => { let s = 0; stepStart.forEach((st, i) => { if (t >= st) s = i; }); return s; };
  const noteOf = (t, notes) => { let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; }); return n; };

  // Renders a lane phase: o = sim options + captions.
  function buildLanes(svg, B, opt, o) {
    const acc = (B && B.accent) || '#e61e28';
    const sim = laneSim(o);
    pitchBase(svg, opt, '0 100 760 760');
    lanesField(svg, o);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg), ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in sim.P) tok[id] = token(people, sim.P[id].kind, acc, '');
    const place = (t) => { for (const id in tok) { const p = sim.posAt(id, t); tok[id].g.setAttribute('transform', `translate(${p.x},${p.y})`); } };
    const bEls = LANES.map(() => ({ sh: el('ellipse', { rx: 11, ry: 6, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const ballAt = (L, t) => {
      const bl = sim.balls.filter((b) => b.L === L);
      let cur = bl[0];
      for (const b of bl) if (t >= b.s) cur = b;
      if (t < cur.s) return { p: hand(sim.posAt(cur.from, t)), lift: 0, b: null };
      if (t < cur.a) { const A = hand(sim.posAt(cur.from, cur.s)), Z = hand(sim.posAt(cur.to, cur.a)), u = (t - cur.s) / (cur.a - cur.s); return { p: lerp(A, Z, u), lift: o.high ? Math.sin(Math.PI * u) : 0, b: cur, u, A, Z }; }
      return { p: hand(sim.posAt(cur.to, t)), lift: 0, b: null };
    };
    if (opt.still) { place(0); LANES.forEach((x, L) => { const r = ballAt(L, 0); bEls[L].b.setAttribute('cx', r.p.x); bEls[L].b.setAttribute('cy', r.p.y); bEls[L].sh.setAttribute('opacity', 0); }); return {}; }
    const tr = LANES.map(() => el('path', { stroke: '#FFD400', 'stroke-width': 4, 'stroke-dasharray': '12 9', 'marker-end': 'url(#h)', opacity: 0 }, trails));
    const ov = overlays(svg);
    const renderAt = (t) => {
      place(t);
      for (const a of sim.acts) {
        if (!o.high) continue;
        const d = t - a.a; if (Math.abs(d) > 0.35) continue;
        const sc = 1 + 0.14 * Math.cos((d / 0.35) * Math.PI / 2);
        tok[a.id].i.setAttribute('transform', `scale(${sc})`); if (a.other) tok[a.other].i.setAttribute('transform', `scale(${1 + (sc - 1) * 0.8})`);
      }
      for (const a of sim.acts) if (o.high && Math.abs(t - a.a) > 0.35 && Math.abs(t - a.a) < 0.6) { tok[a.id].i.removeAttribute('transform'); if (a.other) tok[a.other].i.removeAttribute('transform'); }
      let kind = null;
      LANES.forEach((x, L) => {
        const r = ballAt(L, t), { b, sh } = bEls[L];
        // Lanes run up the page, so a lofted ball arcs out to the side (and grows) rather than up the lane.
        b.setAttribute('cx', r.p.x + r.lift * 58); b.setAttribute('cy', r.p.y - r.lift * 14); b.setAttribute('r', 12 + r.lift * 8);
        sh.setAttribute('cx', r.p.x + 3); sh.setAttribute('cy', r.p.y + 10); sh.setAttribute('opacity', r.b ? .3 : 0);
        if (r.b) {
          let d = `M${r.A.x},${r.A.y}`;
          for (let i = 1; i <= 16; i++) { const u = (i / 16) * r.u, p = lerp(r.A, r.Z, u); const lf = o.high ? Math.sin(Math.PI * u) : 0; d += ` L${p.x + lf * 58},${p.y - lf * 14}`; }
          tr[L].setAttribute('d', d); tr[L].setAttribute('opacity', .8);
          if (L === 1) kind = { k: o.kFlight, x: 380 + 0, y: (r.A.y + r.Z.y) / 2 + (o.high ? 70 : 0) };
        } else {
          tr[L].setAttribute('opacity', 0);
          if (L === 1) { const last = sim.acts.filter((a) => a.L === 1 && t >= a.a && t < a.a + o.touch + 0.2).pop(); if (last) { const p = sim.posAt(last.id, t); kind = { k: o.kCatch, x: p.x + 110 > 720 ? p.x - 110 : p.x + 115, y: p.y }; } }
        }
      });
      ov.kind(kind);
      let f = 0, txt = '';
      for (const [S, x] of o.flash || []) if (t >= S && t < S + 1.4) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.4 - t) / 0.3)); txt = x; }
      ov.flash(txt, f);
      const s = stepOf(t, o.stepStart);
      return { s, note: noteOf(t, o.notes), num: s + 1 };
    };
    // Caption timing comes from the middle lane's balls.
    return { renderAt, duration: o.dur, steps: o.steps, stepStart: o.stepStart, sim };
  }

  const PH = {
    1: { yF: [290, 670], n: 1, att: 40, F: 0.8, touch: 0.45, run: 0.7, back: 1.3, start: 0.9, until: 10.2, dur: 12.4, dist: 'about 20 m',
      kFlight: 'Low ball', kCatch: 'First touch',
      steps: ['Strike a low ball along the ground to the player opposite', 'She attacks the ball: first touch into the hand on the run',
        'She delivers it low straight back and stays on her side', 'Keep it going: tight control, quick hands'] },
    2: { yF: [200, 760], n: 2, att: 70, F: 1.0, touch: 0.5, run: 0.85, back: 1.5, start: 0.9, until: 13.2, dur: 15.4, dist: 'about 30 m',
      kFlight: 'Low ball', kCatch: 'First touch',
      steps: ['The front player strikes a low ball across to the pair opposite', 'The front player opposite attacks it: first touch into the hand',
        'She delivers it low back across, then peels off behind her partner', 'Her partner steps up and attacks the next ball',
        'Always going forward on to the ball: 2 mins flat out, break, repeat'] },
  };
  for (const n of [1, 2]) {
    const o = PH[n], b = laneSim(o).balls.filter((x) => x.L === 1);
    o.stepStart = n === 1 ? [0, b[0].a - 0.5, b[1].s - 0.1, b[2].s] : [0, b[0].a - 0.6, b[1].s - 0.1, b[1].a - 0.9, b[3].s];
    o.notes = n === 1
      ? [[0, 'One at each end of the lane'], [b[0].a - 0.5, 'Never wait for it: meet the ball'], [b[1].s - 0.1, 'Low and true'], [b[2].s, 'Tight control']]
      : [[0, 'Two at each end, one behind the other'], [b[0].a - 0.6, 'Attack the ball'], [b[1].s - 0.1, 'Peel off behind your partner'], [b[1].a - 0.9, 'Partner steps up'], [b[3].s, 'Always going forward']];
  }
  const players = {}; for (const id in laneSim(PH[2]).P) players[id] = ['red'];
  const posAt = (id, t) => laneSim(PH[2]).posAt(id, t);
  function build(svg, B, phase, opt) { return buildLanes(svg, B, opt || {}, PH[phase] || PH[1]); }
  return { title: 'First Touch Low Ball', sub: 'Attack the low ball, first touch into the hand', code: 'Camogie',
    phases: [{ n: 1, label: 'Phase 1', sub: '1 opposite 1: low ball, tight control' }, { n: 2, label: 'Phase 2', sub: '2 opposite 2, about 30 m apart' }],
    build, posAt, players, dur: PH[2].dur };
})();
