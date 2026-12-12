(window.DrillEngines = window.DrillEngines || {})['713'] = (() => {

  // High Catch (Dublin camogie, Ken's 13 Dec session). Phase 1: high delivery and high catch in the
  // First Touch lanes, 2 opposite 2. Phase 2: the 2 at each end contest the catch (club colour v white),
  // the delivery is never contested. Phase 3: two pairs put together, 2 v 2 off the goalkeepers' puck outs,
  // win it, attack, shoot. Catches and passes on the run, nobody hands the ball over (Ken's drill rules).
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
    1: { yF: [200, 760], n: 2, att: 60, F: 1.55, touch: 0.55, run: 1.0, back: 1.6, start: 0.9, until: 13.6, dur: 16.2, dist: 'about 30 m', high: true,
      kFlight: 'High ball', kCatch: 'High catch',
      steps: ['Strike a high delivery across to the pair opposite', 'The front player attacks it: high catch on the run',
        'She strikes a high ball straight back, then peels off behind her partner', 'Her partner steps up for the next one. Alternate the strike'] },
    2: { yF: [200, 760], n: 2, contest: true, win: [0, 1, 1, 0, 0, 1], att: 60, F: 1.55, touch: 0.7, run: 1.0, back: 1.5, start: 0.9, until: 13.6, dur: 16.4, dist: 'about 30 m', high: true,
      kFlight: 'High ball', kCatch: 'Won it!',
      steps: ['A good high ball across: the delivery is never contested', 'Both girls at the far end attack it and contest the catch',
        'Whoever wins it delivers the next high ball back across', 'Both drop back to their end, ready for the next ball'] },
  };
  for (const n of [1, 2]) {
    const o = PH[n], b = laneSim(o).balls.filter((x) => x.L === 1);
    o.stepStart = [0, b[0].a - 0.7, b[1].s - 0.1, b[1].a - 0.9];
    o.notes = n === 1
      ? [[0, 'Two at each end, one behind the other'], [b[0].a - 0.7, 'Judge the flight early, attack it'], [b[0].a - 0.1, 'Catch at the highest point'], [b[1].s - 0.1, 'Strike it early and high'], [b[1].a - 0.9, 'One side, then the other']]
      : [[0, 'Club colour v white at each end'], [b[0].a - 0.7, 'Body position first, eyes on the ball'], [b[0].a - 0.1, 'Strong hands in the contest'], [b[1].s - 0.1, 'No contest on the delivery'], [b[1].a - 0.9, 'Back to your end for the next one']];
  }

  // Phase 3: 2 v 2 off a puck out. Goal at the top, two keepers, three groups out in front (left, centre, right).
  const G = { L: [150, 650], C: [380, 560], R: [610, 650] };
  const P3 = { GK1: ['red', 340, 222, 'GK'], GK2: ['red', 420, 222, 'GK'] };
  for (const g in G) { const [x, y] = G[g]; Object.assign(P3, { ['N1' + g]: ['red', x - 30, y - 34, ''], ['W1' + g]: ['white', x + 30, y - 34, ''], ['N2' + g]: ['red', x - 30, y + 34, ''], ['W2' + g]: ['white', x + 30, y + 34, ''] }); }
  const K = {};
  for (const id in P3) K[id] = [[0, P3[id][1], P3[id][2]]];
  const mv = (id, ...pts) => { for (const p of pts) K[id].push(p); };
  const home = (id, t) => K[id].push([t, P3[id][1], P3[id][2]]);
  // Puck out 1, keeper 1 to the right group: club colour win the high catch, hand pass to the runner, point.
  mv('GK1', [0.3, 340, 222], [0.95, 380, 262], [1.2, 384, 258]); home('GK1', 2.4);
  mv('N1R', [1.3, 580, 616], [2.45, 590, 588], [3.0, 566, 548], [3.4, 548, 530]); home('N1R', 6.2);
  mv('W1R', [1.3, 640, 616], [2.45, 618, 594], [3.1, 604, 580], [3.6, 588, 568]); home('W1R', 6.4);
  mv('N2R', [1.7, 580, 684], [2.5, 560, 620], [3.35, 510, 520], [4.0, 478, 448], [4.5, 462, 420]); home('N2R', 6.8);
  mv('W2R', [1.9, 640, 684], [2.7, 612, 620], [3.5, 560, 540], [4.2, 534, 486], [4.6, 520, 470]); home('W2R', 7.0);
  // Puck out 2, keeper 2 to the centre: white win it, hand pass on, point.
  mv('GK2', [3.9, 420, 222], [4.7, 380, 262], [5.0, 376, 258]); home('GK2', 6.1);
  mv('W1C', [5.1, 410, 526], [6.3, 392, 494], [6.85, 404, 470], [7.3, 400, 456]); home('W1C', 9.6);
  mv('N1C', [5.1, 350, 526], [6.3, 366, 498], [6.9, 372, 506], [7.4, 380, 490]); home('N1C', 9.6);
  mv('W2C', [5.6, 410, 594], [6.4, 426, 540], [7.2, 446, 470], [7.9, 452, 414], [8.4, 446, 392]); home('W2C', 10.2);
  mv('N2C', [5.8, 350, 594], [6.6, 380, 540], [7.4, 410, 490], [8.0, 420, 450], [8.4, 424, 440]); home('N2C', 10.2);
  // Puck out 3, keeper 1 to the left group: break it to your partner, give and go, goal.
  mv('GK1', [7.6, 340, 222], [8.5, 380, 262], [8.8, 376, 258], [9.6, 340, 222], [12.2, 340, 222], [12.5, 356, 210]); home('GK1', 13.6);
  mv('GK2', [11.4, 420, 222], [12.0, 402, 214], [12.5, 400, 210]); home('GK2', 13.6);
  mv('N1L', [8.9, 120, 616], [10.05, 146, 588], [10.6, 196, 540], [11.3, 246, 470], [11.65, 268, 440], [12.15, 296, 396], [12.6, 312, 372]); home('N1L', 15.2);
  mv('W1L', [8.9, 180, 616], [10.05, 166, 592], [10.7, 186, 560], [11.5, 230, 492], [12.2, 262, 444], [12.6, 278, 424]); home('W1L', 15.2);
  mv('N2L', [9.3, 120, 684], [10.1, 150, 640], [10.55, 172, 602], [11.25, 214, 520], [11.8, 232, 488]); home('N2L', 14.6);
  mv('W2L', [9.5, 180, 684], [10.3, 192, 650], [10.9, 210, 600], [11.6, 236, 556]); home('W2L', 14.6);
  for (const id in K) K[id].sort((a, b) => a[0] - b[0]);
  const pos3 = (id, t) => smooth(K[id], t);
  const SP = { PT1: [380, 128], PT2: [392, 128], GL: [372, 178] };
  const hp3 = (id, t) => (SP[id] ? { x: SP[id][0], y: SP[id][1] } : hand(pos3(id, t)));
  const balls3 = [
    { life: [0, 5.0], first: 'GK1', passes: [['GK1', 'N1R', 1.2, 2.45, 'Puck out'], ['N1R', 'N2R', 3.0, 3.35, 'Hand pass'], ['N2R', 'PT1', 4.0, 4.8, 'Strike']] },
    { life: [3.9, 8.9], first: 'GK2', passes: [['GK2', 'W1C', 5.0, 6.3, 'Puck out'], ['W1C', 'W2C', 6.85, 7.2, 'Hand pass'], ['W2C', 'PT2', 7.9, 8.7, 'Strike']] },
    { life: [7.6, 13.2], first: 'GK1', passes: [['GK1', 'N1L', 8.8, 10.05, 'Puck out'], ['N1L', 'N2L', 10.05, 10.55, 'Break it'], ['N2L', 'N1L', 11.3, 11.65, 'Hand pass'], ['N1L', 'GL', 12.15, 12.5, 'Strike']] },
  ];
  const LOFT = { 'Puck out': 1 }, LOW = { 'Break it': 1 };
  const steps3 = ['The keepers take turns to puck out to one of the 2 v 2 groups', 'Both pairs attack the puck out: win it',
    'The pair that wins it attacks the goal and shoots on the run', 'Next puck out goes to the next group',
    'Win it, or break it to your partner', 'Give and go, then shoot. Keep the score'];
  const lineNo3 = [1, 2, 3, 4, 2, 3];
  const stepStart3 = [0, 1.8, 2.9, 4.6, 9.6, 10.9];
  const notes3 = [[0.3, 'Keeper 1 pucks out to the right'], [1.8, 'Attack the ball at pace'], [2.45, 'High catch on the run'], [3.0, 'Hand pass to the runner'], [4.0, 'Strike on the run'],
    [4.6, 'Keeper 2 to the centre group'], [6.3, 'White win this one'], [7.9, 'Strike on the run'], [9.0, 'Keeper 1 to the left group'], [10.05, 'Break it down to your partner'],
    [11.3, 'Give and go'], [12.15, 'Shoot!'], [13.0, 'Back to your group, next puck out']];
  const FLASH3 = [[4.8, 'Point!'], [8.7, 'Point!'], [12.5, 'Goal!']], DUR3 = 15.8;

  function buildPuck(svg, B, opt) {
    const acc = (B && B.accent) || '#e61e28';
    pitchBase(svg, opt, '0 80 760 760');
    el('line', { x1: 20, y1: 170, x2: 740, y2: 170, stroke: '#fff', 'stroke-width': 3 }, svg);
    el('rect', { x: 290, y: 170, width: 180, height: 70, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
    el('line', { x1: 20, y1: 330, x2: 740, y2: 330, stroke: '#fff', 'stroke-width': 3 }, svg);
    el('rect', { x: 342, y: 146, width: 75, height: 24, fill: '#ffffff33', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
    el('line', { x1: 342, y1: 170, x2: 417, y2: 170, stroke: '#fff', 'stroke-width': 6 }, svg);
    for (const x of [342, 417]) { el('line', { x1: x, y1: 170, x2: x, y2: 100, stroke: '#fff', 'stroke-width': 6 }, svg); el('circle', { cx: x, cy: 170, r: 7, fill: '#fff', stroke: '#14181b', 'stroke-width': 2 }, svg); }
    for (const [x, y] of [[492, 196], [506, 208], [492, 220], [520, 196], [520, 220]]) el('circle', { cx: x, cy: y, r: 8, fill: '#fff', stroke: '#222', 'stroke-width': 2 }, svg);
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg), ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in P3) tok[id] = token(people, P3[id][0], acc, P3[id][3]);
    const place = (t) => { for (const id in tok) { const p = pos3(id, t); tok[id].g.setAttribute('transform', `translate(${p.x},${p.y})`); } };
    if (opt.still) { place(0); return {}; }
    const ov = overlays(svg);
    const bEls = balls3.map(() => ({ sh: el('ellipse', { rx: 11, ry: 6, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 12, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const passEls = [];
    balls3.forEach((bl) => bl.passes.forEach((p) => passEls.push({ p, e: el('path', { stroke: '#FFD400', 'stroke-width': p[4] === 'Strike' ? 6 : 5, 'stroke-dasharray': p[4] === 'Strike' ? null : '14 10', 'marker-end': 'url(#h)', opacity: 0 }, trails) })));
    const arcPt = (A, Z, u, hgt) => { const mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2 - hgt; return { x: (1 - u) * (1 - u) * A.x + 2 * (1 - u) * u * mx + u * u * Z.x, y: (1 - u) * (1 - u) * A.y + 2 * (1 - u) * u * my + u * u * Z.y }; };
    const path = (k, A, Z, u) => (LOFT[k] ? arcPt(A, Z, u, Math.hypot(Z.x - A.x, Z.y - A.y) * 0.3) : lerp(A, Z, u));
    const renderAt = (t) => {
      place(t);
      for (const [id, tc] of [['N1R', 2.45], ['W1R', 2.45], ['W1C', 6.3], ['N1C', 6.3], ['N1L', 10.05], ['W1L', 10.05]]) {
        const d = t - tc; tok[id].i.setAttribute('transform', Math.abs(d) < 0.35 ? `scale(${1 + 0.14 * Math.cos((d / 0.35) * Math.PI / 2)})` : '');
      }
      let kind = null;
      balls3.forEach((bl, i) => {
        const { b, sh } = bEls[i], on = t >= bl.life[0] && t < bl.life[1];
        b.setAttribute('opacity', on ? 1 : 0); sh.setAttribute('opacity', on ? .3 : 0);
        if (!on) return;
        let at = hand(pos3(bl.first, t)), lift = 0;
        for (const [f, to, t0, t1, k] of bl.passes) {
          if (t < t0) break;
          const A = hp3(f, t0), Z = hp3(to, t1), u = c01((t - t0) / (t1 - t0));
          if (t < t1) { at = path(k, A, Z, u); if (LOFT[k] || k === 'Strike') lift = Math.sin(Math.PI * u) * (k === 'Strike' ? .6 : 1); if (LOW[k]) lift = 0; }
          else at = hp3(to, t);
          if (t <= t1 + 0.3) kind = { k, x: Math.min(640, Math.max(120, (A.x + Z.x) / 2)), y: (A.y + Z.y) / 2 - 60 };
        }
        b.setAttribute('cx', at.x); b.setAttribute('cy', at.y - lift * 30); b.setAttribute('r', 12 + lift * 7);
        sh.setAttribute('cx', at.x + 3); sh.setAttribute('cy', at.y + 9 + lift * 10);
      });
      for (const { p: [f, to, t0, t1, k], e } of passEls) {
        if (t < t0) { e.setAttribute('opacity', 0); continue; }
        const A = hp3(f, t0), Z = hp3(to, t1), u = c01((t - t0) / (t1 - t0));
        let d = `M${A.x},${A.y}`;
        for (let i = 1; i <= 20; i++) { const q = path(k, A, Z, (i / 20) * u); d += ` L${q.x},${q.y}`; }
        e.setAttribute('d', d); e.setAttribute('opacity', c01(1 - (t - t1 - 0.7) / 0.4));
      }
      ov.kind(kind);
      let f = 0, txt = '';
      for (const [S, x] of FLASH3) if (t >= S && t < S + 1.3) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.3 - t) / 0.3)); txt = x; }
      ov.flash(txt, f);
      const s = stepOf(t, stepStart3);
      return { s, note: noteOf(t, notes3), num: lineNo3[s] };
    };
    return { renderAt, duration: DUR3, steps: steps3, stepStart: stepStart3 };
  }

  const players = {}; for (const id in laneSim(PH[1]).P) players[id] = ['red'];
  const posAt = (id, t) => laneSim(PH[1]).posAt(id, t);
  function build(svg, B, phase, opt) { opt = opt || {}; return phase === 3 ? buildPuck(svg, B, opt) : buildLanes(svg, B, opt, PH[phase] || PH[1]); }
  return { title: 'High Catch', sub: 'Long delivery, high catch on the run', code: 'Camogie',
    phases: [{ n: 1, label: 'Phase 1', sub: 'High catch, long delivery' }, { n: 2, label: 'Phase 2', sub: 'Contested high ball' }, { n: 3, label: 'Phase 3', sub: '2 v 2 off a puck out' }],
    build, posAt, players, dur: PH[1].dur };
})();
