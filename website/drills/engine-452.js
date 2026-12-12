(window.DrillEngines = window.DrillEngines || {})['452'] = (() => {

  // Knock The Castle (CoachSmart kids' game, football). A castle of cones in the middle of a grid; 4 defenders (white) protect it, attackers (club colour) roll balls along the ground at it from outside the grid. Knock a cone over: 1 point. Defenders block and roll the ball back out.
  // Generic kids' game engine: data below, drawing and timing shared. Players move along smooth curves through their
  // keyframes (a repeated spot holds still); a small push keeps tokens from overlapping, except where a tag or tackle
  // is meant to touch. Balls are held (hand), soloed (hand to foot every few steps), or flown/rolled between spots.
  const D = {"title":"Knock The Castle","sub":"Roll it along the ground and knock a cone over","dur":8.6,"square":"-10 -10 780 780","rects":[[80,190,642,552,true]],"cones":[[80,190,"disc","#e53935"],[642,190,"disc","#e53935"],[80,552,"disc","#e53935"],[642,552,"disc","#e53935"],[322,324,"small"],[352,321,"small"],[382,324,"small"],[412,327,"small"],[307,354,"small"],[337,359,"small"],[367,356,"small"],[397,359,"small"],[427,354,"small"],[327,389,"small"],[367,391,"small"],[407,389,"small"]],"falls":[[6,2.0],[8,5.8]],"players":{"A1":{"team":"red","label":"1","kf":[[0,24,417],[0.6,24,400],[1.5,26,330],[2.4,30,300],[3.5,26,360],[4.6,24,420],[5.0,26,440],[6.0,30,500],[7.6,34,470],[8.6,28,440]]},"A2":{"team":"red","label":"2","kf":[[0,402,146],[1.3,380,146],[2.2,430,148],[3.3,460,150],[4.5,420,146],[6.2,360,146],[7.4,320,148],[8.0,340,150],[8.6,360,146]]},"A3":{"team":"red","label":"3","kf":[[0,321,609],[1.4,360,608],[2.6,385,606],[3.4,350,610],[4.4,300,612],[6.0,240,610],[7.0,260,608],[8.6,300,610]]},"A4":{"team":"red","label":"4","kf":[[0,724,440],[1.8,724,420],[3.4,722,390],[4.4,724,350],[5.2,722,330],[6.5,724,380],[8.6,724,420]]},"D1":{"team":"white","label":"","kf":[[0,276,417],[0.9,270,398],[1.2,262,390],[1.6,270,400],[2.5,276,417],[4.0,270,412],[5.0,268,385],[5.8,278,372],[6.3,285,372],[7.0,276,410],[8.6,276,417]]},"D2":{"team":"white","label":"","kf":[[0,299,277],[1.3,320,268],[2.0,352,280],[2.4,380,290],[2.7,388,284],[3.5,330,275],[5.0,330,270],[6.2,350,268],[6.9,365,262],[7.4,352,268],[8.6,310,277]]},"D3":{"team":"white","label":"","kf":[[0,476,309],[3.4,490,330],[4.1,505,348],[4.6,495,340],[6.0,476,312],[8.6,480,315]]},"D4":{"team":"white","label":"","kf":[[0,455,452],[2.6,440,458],[3.3,418,470],[3.8,430,462],[5.0,455,452],[8.6,450,455]]}},"gap":58,"balls":[{"start":"A1","ev":[["hold",0,"A1"],["fly",0.6,1.2,"A1","D1",-1,"Roll","foot"],["hold",1.3,"D1"],["fly",1.6,2.3,"D1",[42,306],-1,""],["rest",2.3,[42,306]],["hold",2.4,"A1"],["fly",5.0,5.8,"A1",[307,357],-1,"Roll"],["rest",5.8,[307,357]],["hold",6.3,"D1"],["fly",6.6,7.3,"D1",[46,470],-1,""],["rest",7.3,[46,470]],["hold",7.6,"A1"]]},{"start":"A2","ev":[["hold",0,"A2"],["fly",1.3,2.0,"A2",[382,321],-1,"Roll"],["rest",2.0,[382,321]],["hold",2.4,"D2"],["fly",2.7,3.3,"D2",[470,170],-1,""],["rest",3.3,[470,170]],["hold",3.35,"A2"],["fly",6.2,6.9,"A2","D2",-1,"Roll","foot"],["hold",7.0,"D2"],["fly",7.4,8.0,"D2","A2",-1,""]]},{"start":"A3","ev":[["hold",0,"A3"],["fly",2.6,3.3,"A3","D4",-1,"Roll","foot"],["hold",3.35,"D4"],["fly",3.8,4.4,"D4","A3",-1,""]]},{"start":"A4","ev":[["hold",0,"A4"],["fly",3.4,4.1,"A4","D3",-1,"Roll","foot"],["hold",4.15,"D3"],["fly",4.6,5.2,"D3","A4",-1,""]]},{"start":[255,171],"ev":[["rest",0,[255,171]]]},{"start":[677,252],"ev":[["rest",0,[677,252]]]},{"start":[551,590],"ev":[["rest",0,[551,590]]]}],"flash":[[0.2,"Roll at the castle!"],[2.0,"Cone down! 1 point"],[5.8,"Cone down! 2 points"]],"steps":["4 protect the castle of cones in the middle","The rest roll balls at it from outside the grid","Block it and roll it back out","Knock a cone over: 1 point","Swap after 2 minutes, most points wins"],"lineNo":[2,3,4,5,6],"stepStart":[0,0.6,1.2,2.0,6.6],"notes":[[0.6,"Along the ground, no throwing"],[1.2,"Get in the way, then roll it back out"],[2.0,"Point!"],[3.4,"Keep moving round the outside to find a gap"],[5.8,"Another one down"],[6.6,"Keep count"]]};
  const W = 760, H = 960, NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const players = {};
  for (const id in D.players) { const p = D.players[id]; players[id] = [p.team, p.kf[0][1], p.kf[0][2], p.label || '']; }
  const curve = (k, t) => {
    if (t <= k[0][0]) return { x: k[0][1], y: k[0][2] };
    if (t >= k[k.length - 1][0]) { const z = k[k.length - 1]; return { x: z[1], y: z[2] }; }
    let i = 0; while (k[i + 1][0] < t) i++;
    const P = (j) => k[Math.max(0, Math.min(k.length - 1, j))];
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), dt = p2[0] - p1[0];
    if (dt < 1e-6) return { x: p2[1], y: p2[2] };
    const u = (t - p1[0]) / dt, still = (a, b) => a[1] === b[1] && a[2] === b[2];
    const m1 = (c) => (still(p1, p2) || still(p0, p1) ? 0 : (p2[c] - p0[c]) / Math.max(0.001, p2[0] - p0[0]) * dt);
    const m2 = (c) => (still(p1, p2) || still(p2, p3) ? 0 : (p3[c] - p1[c]) / Math.max(0.001, p3[0] - p1[0]) * dt);
    const h = (c) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1(c) + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2(c); };
    return { x: h(1), y: h(2) };
  };
  const DUR = D.dur, IDS = Object.keys(D.players), FPS = 30, NF = Math.ceil(DUR * FPS) + 2, SIM = {};
  const touchOK = (a, b, t) => (D.touch || []).some(([x, y, t0, t1]) => ((x === a && y === b) || (x === b && y === a)) && t >= t0 && t <= t1);
  IDS.forEach((id) => { SIM[id] = []; });
  {
    const off = IDS.map(() => ({ x: 0, y: 0 })), R = D.gap || 62;
    for (let f = 0; f < NF; f++) {
      const t = f / FPS, b = IDS.map((id) => curve(D.players[id].kf, t));
      off.forEach((o) => { o.x *= 0.9; o.y *= 0.9; });
      if (!D.noPush) for (let it = 0; it < 4; it++) for (let i = 0; i < IDS.length; i++) for (let j = i + 1; j < IDS.length; j++) {
        if (touchOK(IDS[i], IDS[j], t) || D.players[IDS[i]].still || D.players[IDS[j]].still) continue;
        const ax = b[i].x + off[i].x, ay = b[i].y + off[i].y, bx = b[j].x + off[j].x, by = b[j].y + off[j].y;
        let dx = ax - bx, dy = ay - by; const d = Math.hypot(dx, dy);
        if (d >= R) continue;
        if (d < 0.01) { dx = 0; dy = 1; }
        const k = (R - d) / 2 * 0.6 / (d || 1);
        off[i].x += dx * k; off[i].y += dy * k; off[j].x -= dx * k; off[j].y -= dy * k;
      }
      IDS.forEach((id, i) => SIM[id].push({ x: b[i].x + off[i].x, y: b[i].y + off[i].y }));
    }
  }
  const posAt = (id, t) => {
    if (D.spots && D.spots[id]) return { x: D.spots[id][0], y: D.spots[id][1] };
    const u = Math.max(0, Math.min(NF - 1.001, t * FPS)), f = Math.floor(u);
    return lerp(SIM[id][f], SIM[id][f + 1], u - f);
  };
  const hand = (p) => ({ x: p.x + 20, y: p.y - 18 }), foot = (p) => ({ x: p.x + 14, y: p.y + 22 });
  const at = (ref, t, mode) => {
    if (Array.isArray(ref)) return { x: ref[0], y: ref[1] };
    if (D.spots && D.spots[ref]) return { x: D.spots[ref][0], y: D.spots[ref][1] };
    const p = posAt(ref, t);
    return mode === 'foot' ? foot(p) : hand(p);
  };
  // Ball state at t: events sorted by time. ['hold', t0, id] | ['solo', t0, id] | ['rest', t0, [x,y]] |
  // ['fly', t0, t1, from, to, lift, label, toMode] | ['hide', t0]
  const ballAt = (bl, t) => {
    let st = { p: at(bl.start, 0), lift: 0, on: true, kind: null };
    for (const e of bl.ev) {
      if (t < e[1]) break;
      const k = e[0];
      if (k === 'hold') st = { p: at(e[2], t), lift: 0, on: true };
      else if (k === 'solo') { const s = Math.abs(Math.sin((t - e[1]) * Math.PI * (D.soloRate || 1.3))); st = { p: lerp(at(e[2], t), at(e[2], t, 'foot'), s), lift: 0, on: true }; }
      else if (k === 'rest') st = { p: at(e[2], t), lift: 0, on: true };
      else if (k === 'hide') st = { p: st.p, lift: 0, on: false };
      else if (k === 'fly') {
        const [, t0, t1, from, to, lift, label, toMode] = e;
        const A = at(from, t0, lift < 0 ? 'foot' : 'hand'), Z = at(to, t1, toMode || (lift < 0 ? 'foot' : 'hand'));
        if (t < t1) { const u = (t - t0) / (t1 - t0); st = { p: lerp(A, Z, u), lift: Math.max(0, lift) * Math.sin(Math.PI * u), on: true, A, Z, label, t0, t1 }; }
        else st = { p: Array.isArray(to) || (D.spots && D.spots[to]) ? Z : at(to, t, toMode), lift: 0, on: true, A, Z, label, t0, t1 };
        if (t > t1 + 0.9) { st.label = null; }
      }
    }
    return st;
  };

  function build(svg, B, phase, opt) {
    opt = opt || {};
    svg.innerHTML = '';
    svg.setAttribute('viewBox', opt.square ? D.square : `0 0 ${W} ${H}`);
    const acc = (B && B.accent) || '#87c232';
    const defs = el('defs', {}, svg);
    const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '45%', r: '65%' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .22 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
    const m = el('marker', { id: 'h', viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#FFD400' }, m);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: '#2E7D32' }, svg);
    for (let i = 0; i < 12; i++) if (i % 2) el('rect', { x: -100, y: i * H / 12, width: W + 200, height: H / 12, fill: '#2a7430' }, svg);
    for (const r of D.rects || []) el('rect', { x: r[0], y: r[1], width: r[2] - r[0], height: r[3] - r[1], fill: r[5] || 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': r[4] ? '12 9' : null }, svg);
    for (const l of D.lines || []) el('line', { x1: l[0], y1: l[1], x2: l[2], y2: l[3], stroke: l[5] || '#fff', 'stroke-width': l[6] || 3, 'stroke-dasharray': l[4] ? '12 9' : null, opacity: l[7] || 1 }, svg);
    for (const g of D.goals || []) {
      const [x0, y0, x1, y1] = g, horiz = Math.abs(y1 - y0) < Math.abs(x1 - x0);
      el('rect', horiz ? { x: Math.min(x0, x1), y: y0 - (g[4] || -1) * 0 - 24, width: Math.abs(x1 - x0), height: 24, fill: '#ffffff33', stroke: '#ffffffaa', 'stroke-width': 2 } : { x: x0 - 24, y: Math.min(y0, y1), width: 24, height: Math.abs(y1 - y0), fill: '#ffffff33', stroke: '#ffffffaa', 'stroke-width': 2 }, svg);
      el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: '#fff', 'stroke-width': 6 }, svg);
      for (const [x, y] of [[x0, y0], [x1, y1]]) el('circle', { cx: x, cy: y, r: 7, fill: '#fff', stroke: '#14181b', 'stroke-width': 2 }, svg);
    }
    const coneG = el('g', {}, svg), coneEls = [];
    const cone = (c, i) => {
      const [x, y, kind] = c, g = el('g', { transform: `translate(${x},${y})` }, coneG);
      if (kind === 'disc') { el('ellipse', { cx: 0, cy: 4, rx: 17, ry: 8, fill: c[3] || '#FFD400', stroke: '#14181b', 'stroke-width': 2 }, g); el('ellipse', { cx: 0, cy: 2, rx: 6, ry: 3, fill: '#00000033' }, g); }
      else { const s = kind === 'small' ? 0.7 : 1; el('ellipse', { cx: 3, cy: 16 * s, rx: 18 * s, ry: 5 * s, fill: '#000', opacity: .2 }, g); el('path', { d: `M${-17 * s},${16 * s} L0,${-20 * s} L${17 * s},${16 * s} z`, fill: c[3] || '#FF7A00', stroke: '#c85a00', 'stroke-width': 2 }, g); }
      coneEls[i] = g;
    };
    (D.cones || []).forEach(cone);
    for (const tx of D.texts || []) { const e = el('text', { x: tx[0], y: tx[1], 'text-anchor': tx[3] || 'middle', 'font-size': tx[4] || 22, 'font-weight': 700, fill: '#fff', 'font-family': 'DM Sans, sans-serif' }, svg); e.textContent = tx[2]; }
    const trails = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
    const people = el('g', {}, svg);
    const ballG = el('g', {}, svg);
    el('rect', { x: -100, y: -100, width: W + 200, height: H + 200, fill: 'url(#pg)' }, svg);
    const tok = {};
    for (const id in players) {
      const k = players[id][0], g = el('g', {}, people);
      el('ellipse', { cx: 3, cy: 7, rx: 25, ry: 25, fill: '#000', opacity: .22 }, g);
      const c = el('circle', { r: 25, fill: k === 'red' ? acc : k === 'coach' ? '#14181b' : k === 'grey' ? '#6b7280' : '#f1f4f8', stroke: k === 'white' ? '#14181b' : '#fff', 'stroke-width': 4 }, g);
      const lab = players[id][3];
      const nt = el('text', { y: 8, 'text-anchor': 'middle', 'font-size': lab.length > 1 ? 20 : 24, 'font-weight': 700, fill: k === 'white' ? '#14181b' : '#fff', 'font-family': 'DM Sans, sans-serif' }, g);
      nt.textContent = lab;
      tok[id] = { g, c };
    }
    const place = (t) => {
      for (const id in tok) {
        const p = posAt(id, t); tok[id].g.setAttribute('transform', `translate(${p.x},${p.y})`);
        const out = (D.out || []).find(([who, t0]) => who === id && t >= t0);
        tok[id].g.setAttribute('opacity', out ? 0.45 : 1);
      }
    };
    const bEls = (D.balls || []).map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const drawBalls = (t) => (D.balls || []).forEach((bl, i) => {
      const s = ballAt(bl, t), { b, sh } = bEls[i];
      b.setAttribute('opacity', s.on ? 1 : 0); sh.setAttribute('opacity', s.on ? .3 : 0);
      b.setAttribute('cx', s.p.x); b.setAttribute('cy', s.p.y - s.lift * 26); b.setAttribute('r', 13 + s.lift * 5);
      sh.setAttribute('cx', s.p.x + 3); sh.setAttribute('cy', s.p.y + 9 + s.lift * 8);
    });
    const coneFall = (t) => (D.falls || []).forEach(([ci, t0]) => { const g = coneEls[ci]; if (!g) return; const c = D.cones[ci], u = c01((t - t0) / 0.3); g.setAttribute('transform', `translate(${c[0] + u * 6},${c[1] + u * 8}) rotate(${u * 80})`); });

    if (opt.still) { place(0); drawBalls(0); return {}; } // set-up only, no arrows (Ken 2026-12-11)

    const flash = el('g', { opacity: 0 }, svg);
    const fy = D.flashY || 790;
    const fr = el('rect', { y: fy, height: 72, rx: 36, fill: '#FFD400', stroke: '#14181b', 'stroke-width': 3 }, flash);
    const ft = el('text', { x: W / 2, y: fy + 50, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);
    const flies = []; (D.balls || []).forEach((bl) => bl.ev.forEach((e) => { if (e[0] === 'fly' && e[6] !== '') flies.push({ e, p: el('path', { stroke: '#FFD400', 'stroke-width': 5, 'stroke-dasharray': '14 10', 'marker-end': 'url(#h)', opacity: 0 }, trails) }); }));
    const kindG = el('g', { opacity: 0 }, svg);
    const kindR = el('rect', { height: 40, rx: 20, fill: '#14181b', opacity: .9 }, kindG);
    const kindT = el('text', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, kindG);

    const renderAt = (t) => {
      place(t); coneFall(t); drawBalls(t);
      let kind = null;
      for (const { e, p } of flies) {
        const [, t0, t1, from, to, lift, label, toMode] = e;
        if (t < t0 || t > t1 + 1.0) { p.setAttribute('opacity', 0); continue; }
        const A = at(from, t0, lift < 0 ? 'foot' : 'hand'), Z = at(to, t1, toMode || (lift < 0 ? 'foot' : 'hand')), q = lerp(A, Z, c01((t - t0) / (t1 - t0)));
        p.setAttribute('d', `M${A.x},${A.y} L${q.x},${q.y}`); p.setAttribute('opacity', c01(1 - (t - t1 - 0.6) / 0.4));
        if (label && t <= t1 + 0.6) kind = { k: label, x: Math.max(90, Math.min(670, (A.x + Z.x) / 2)), y: (A.y + Z.y) / 2 };
      }
      if (kind) {
        kindT.textContent = kind.k; const w = kind.k.length * 12 + 30;
        kindR.setAttribute('x', kind.x - w / 2); kindR.setAttribute('y', kind.y - 72); kindR.setAttribute('width', w);
        kindT.setAttribute('x', kind.x); kindT.setAttribute('y', kind.y - 45); kindG.setAttribute('opacity', 1);
      } else kindG.setAttribute('opacity', 0);
      let f = 0, txt = '';
      for (const [S, x] of D.flash || []) if (t >= S && t < S + 1.2) { f = Math.min(c01((t - S) / 0.2), c01((S + 1.2 - t) / 0.3)); txt = x; }
      if (txt) { ft.textContent = txt; const w = txt.length * 19 + 50; fr.setAttribute('x', W / 2 - w / 2); fr.setAttribute('width', w); }
      flash.setAttribute('opacity', f);
      let s = 0; D.stepStart.forEach((st, i) => { if (t >= st) s = i; });
      let n = ''; (D.notes || []).forEach(([st, x]) => { if (t >= st) n = x; });
      return { s, note: n, num: D.lineNo[s] };
    };
    return { renderAt, duration: DUR, steps: D.steps, stepStart: D.stepStart };
  }
  return { title: D.title, sub: D.sub, code: D.code || 'Football', phases: [{ n: 1, label: '', sub: D.sub }], build, posAt, players, dur: DUR };
})();
