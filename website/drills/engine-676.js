(window.DrillEngines = window.DrillEngines || {})['676'] = (() => {

  // Build Up From the Back (CoachSmart soccer game). Goalkeeper, 4 defenders and 2 midfielders (CoachSmart green) against 4 pressing attackers (white) in half a pitch, with 2 small target gates on halfway. The building team scores through a gate; the pressing team scores in the big goal if they win the ball. Reset with the goalkeeper after each score.
  // Generic kids' game engine: data below, drawing and timing shared. Players move along smooth curves through their
  // keyframes (a repeated spot holds still); a small push keeps tokens from overlapping, except where a tag or tackle
  // is meant to touch. Balls are held (hand), soloed (hand to foot every few steps), or flown/rolled between spots.
  const D = {"title":"Build Up From the Back","sub":"Play out through the gates","dur":8.6,"square":"-10 110 780 780","goals":[[290,250,470,250]],"lines":[[40,250,720,250,false,"#fff",3],[40,792,720,792,true,"#fff",3,0.7]],"texts":[[380,840,"HALFWAY: TARGET GATES","middle",16]],"cones":[[178,792,"cone"],[252,792,"cone"],[468,792,"cone"],[542,792,"cone"]],"players":{"GK":{"team":"red","label":"GK","kf":[[0,380,282],[7.4,380,282],[7.8,410,272],[8.6,400,280]]},"D3":{"team":"red","label":"3","kf":[[0,276,341],[0.4,276,341],[0.95,262,352],[1.5,250,370],[4.6,276,341],[8.6,276,341]]},"D2":{"team":"red","label":"2","kf":[[0,128,394],[1.2,128,394],[1.8,140,425],[2.4,150,470],[4.6,128,394],[8.6,128,394]]},"D4":{"team":"red","label":"4","kf":[[0,483,341],[5.9,483,341],[6.3,495,352],[6.7,492,360],[8.6,488,350]]},"D5":{"team":"red","label":"5","kf":[[0,631,394],[2.6,631,394],[3.6,620,470],[4.8,631,394],[8.6,631,394]]},"M6":{"team":"red","label":"6","kf":[[0,320,521],[2.0,320,521],[2.6,302,505],[3.0,320,540],[4.0,330,640],[5.0,320,521],[8.6,320,521]]},"M8":{"team":"red","label":"8","kf":[[0,468,570],[2.8,468,570],[3.2,470,600],[4.2,498,700],[4.8,505,790],[5.6,468,570],[6.6,470,565],[8.6,470,560]]},"P9":{"team":"white","label":"9","kf":[[0,379,463],[0.5,379,463],[1.4,300,385],[2.2,280,420],[5.0,379,463],[6.0,379,463],[7.0,400,400],[8.6,400,390]]},"P7":{"team":"white","label":"7","kf":[[0,195,521],[1.4,195,521],[2.2,168,452],[2.8,230,500],[5.0,195,521],[8.6,195,515]]},"P10":{"team":"white","label":"10","kf":[[0,379,644],[2.2,379,644],[2.9,332,565],[3.6,400,640],[4.6,450,730],[5.6,379,644],[8.6,379,640]]},"P11":{"team":"white","label":"11","kf":[[0,564,511],[2.8,564,511],[3.6,522,600],[4.4,540,680],[5.6,564,511],[6.2,564,511],[6.85,500,470],[7.3,470,400],[7.6,462,380],[8.6,455,380]]}},"gap":52,"balls":[{"start":"GK","ev":[["dribble",0,"GK"],["fly",0.5,0.95,"GK","D3",-1,"Pass"],["dribble",0.95,"D3"],["fly",1.3,1.8,"D3","D2",-1,"Pass"],["dribble",1.8,"D2"],["fly",2.1,2.6,"D2","M6",-1,"Pass"],["dribble",2.6,"M6"],["fly",2.8,3.2,"M6","M8",-1,"Pass"],["dribble",3.2,"M8"],["rest",4.9,[520,815]]]},{"start":[418,296],"ev":[["rest",0,[418,296]],["dribble",5.4,"GK"],["fly",5.8,6.3,"GK","D4",-1,""],["dribble",6.3,"D4"],["fly",6.6,6.85,"D4","P11",-1,"Intercepted"],["dribble",6.85,"P11"],["fly",7.45,7.8,"P11",[430,236],-1,"Shot"],["rest",7.8,[430,236]]]}],"flash":[[0.5,"Goalkeeper starts"],[2.6,"Play through the press"],[4.8,"Through the gate: goal!"],[5.2,"Reset with the goalkeeper"],[6.85,"Pressers win it"],[7.8,"Pressing team score"]],"steps":["Goalkeeper, 4 defenders and 2 midfielders against 4 pressing attackers","The goalkeeper starts with the ball","Score by passing or dribbling through a target gate on halfway","The pressing team scores in the big goal if they win the ball","Reset with the goalkeeper after each score"],"lineNo":[1,1,2,3,4],"stepStart":[0,0.5,2.6,6.6,8.0],"notes":[[0.5,"Defenders split wide"],[2.6,"Find the free player"],[6.6,"Win it high, finish fast"],[8.0,"Goalkeeper restarts"]]};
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
      else if (k === 'dribble') st = { p: at(e[2], t, 'foot'), lift: 0, on: true };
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
    for (const c of D.circles || []) el('circle', { cx: c[0], cy: c[1], r: c[2], fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '12 9' }, svg);
    for (const q of D.posts || []) { el('line', { x1: q[0], y1: q[1], x2: q[2], y2: q[1], stroke: '#fff', 'stroke-width': 6 }, svg); for (const x of [q[0], q[2]]) el('circle', { cx: x, cy: q[1], r: 9, fill: '#fff', stroke: '#14181b', 'stroke-width': 2.5 }, svg); }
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
    const bEls = (D.balls || []).map(() => ({ sh: el('ellipse', { rx: 12, ry: 7, fill: '#000', opacity: .3 }, ballG), b: D.oval ? el('ellipse', { rx: 16, ry: 10, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) : el('circle', { r: 13, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, ballG) }));
    const drawBalls = (t) => (D.balls || []).forEach((bl, i) => {
      const s = ballAt(bl, t), { b, sh } = bEls[i];
      b.setAttribute('opacity', s.on ? 1 : 0); sh.setAttribute('opacity', s.on ? .3 : 0);
      b.setAttribute('cx', s.p.x); b.setAttribute('cy', s.p.y - s.lift * 26);
      if (D.oval) { b.setAttribute('rx', 16 + s.lift * 6); b.setAttribute('ry', 10 + s.lift * 4); b.setAttribute('transform', `rotate(-30 ${s.p.x} ${s.p.y - s.lift * 26})`); } else b.setAttribute('r', 13 + s.lift * 5);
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
