// Generic drill animation player (2026-12-11). Plays a choreography "script" (made by the
// drill-anim edge function from a game's drawing + How to Play) through the same engine API as
// the hand-made engine-N.js files, so play.html, the app and video recording work unchanged.
//
// Script v1 (all positions on the drawing's 0-1000 grid, stretched over size [w, h]):
// { v: 1, title, sub, code, size: [w, h],
//   scene: { items: [{kind, label, team, x, y, w, h}], lines: [{kind, points: [{x, y}]}] },  // static drawing
//   phases: [{ label, sub, steps: [text],
//     actors: [{ id, kind: player|coach|defender|keeper, label, team: home|away, x, y }],
//     balls: [{ id, holder?: actorId, x?, y? }],
//     events: [
//       { type: 'move', actor, t0, t1, path: [[x, y], ...], trail?: true },   // path starts where the actor is
//       { type: 'pass', ball, from, to?: actorId, at?: [x, y], t0, t1, label?, kind?: pass|shot, lofted?: bool },
//       { type: 'pickup', ball, actor, t },
//       { type: 'step', i, t, note? },  { type: 'note', t, text },  { type: 'flash', t, text } ] }] }
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const c01 = (u) => Math.max(0, Math.min(1, u));
  const ease = (u) => (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  // Steady pace with a short ease in and out, so runners never stop mid-run.
  const flow = (u) => { const a = 0.15, v = 1 / (1 - a); if (u < a) return v * u * u / (2 * a); if (u > 1 - a) return 1 - v * (1 - u) * (1 - u) / (2 * a); return v * (u - a / 2); };
  const lerp = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const along = (pts, u) => {
    if (pts.length < 2) return pts[0];
    const seg = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); tot += d; }
    let k = u * tot;
    for (let i = 0; i < seg.length; i++) {
      if (k <= seg[i] || i === seg.length - 1) { const f = seg[i] ? Math.min(1, k / seg[i]) : 1; return lerp(pts[i], pts[i + 1], f); }
      k -= seg[i];
    }
    return pts[pts.length - 1];
  };
  // Hand-drawn wobble out of a path: Chaikin smoothing keeps the shape, loses the kinks.
  const smooth = (pts) => {
    if (pts.length < 3) return pts;
    let p = pts;
    for (let k = 0; k < 2; k++) {
      const n = [p[0]];
      for (let i = 0; i < p.length - 1; i++) { n.push(lerp(p[i], p[i + 1], .25)); n.push(lerp(p[i], p[i + 1], .75)); }
      n.push(p[p.length - 1]); p = n;
    }
    return p;
  };

  function fromScript(S) {
    const [IW, IH] = S.size && S.size[0] ? S.size : [1000, 1000];
    const P = (x, y) => ({ x: (x / 1000) * IW, y: (y / 1000) * IH });
    // Static drawing: per phase (ph.scene) or for the whole script (S.scene).
    const itemsOf = (sc) => (sc && sc.items || []).filter((it) => ['cone', 'goalposts', 'wall', 'zone'].includes(it.kind));
    const linesOf = (sc) => (sc && sc.lines || []).filter((l) => ['pitch_line', 'pitch_arc', 'dotted_line'].includes(l.kind) && l.points && l.points.length > 1);
    const scenes = [S.scene, ...S.phases.map((p) => p.scene)].filter(Boolean);
    const items = scenes.flatMap(itemsOf), slines = scenes.flatMap(linesOf);

    // Frame: everything drawn or moved, plus room for tokens; at least portrait-ish for phones.
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const grow = (p) => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); };
    for (const it of items) { grow(P(it.x - (it.w || 0) / 2, it.y - (it.h || 0) / 2)); grow(P(it.x + (it.w || 0) / 2, it.y + (it.h || 0) / 2)); }
    for (const l of slines) for (const p of l.points) grow(P(p.x, p.y));
    for (const ph of S.phases) {
      for (const a of ph.actors || []) grow(P(a.x, a.y));
      for (const e of ph.events || []) { if (e.path) for (const [x, y] of e.path) grow(P(x, y)); if (e.at) grow(P(e.at[0], e.at[1])); }
    }
    if (!Number.isFinite(minX)) { minX = 0; minY = 0; maxX = IW; maxY = IH; }
    // Token size from how spread out the drill is, so big pitches and tight grids both read.
    const span = Math.max(maxX - minX, maxY - minY, 1);
    const R = Math.max(10, Math.min(40, span * 0.032));
    const pad = R * 2.2;
    let vx = minX - pad, vy = minY - pad, vw = maxX - minX + 2 * pad, vh = maxY - minY + 2 * pad;
    if (vw / vh > 1.25) { const nh = vw / 1.25; vy -= (nh - vh) / 2; vh = nh; }
    if (vh / vw > 1.6) { const nw = vh / 1.6; vx -= (nw - vw) / 2; vw = nw; }

    function build(svg, B, phaseN) {
      const ph = S.phases.find((p, i) => (p.n || i + 1) === phaseN) || S.phases[0];
      const items = itemsOf(ph.scene || S.scene), slines = linesOf(ph.scene || S.scene);
      const actors = {}; for (const a of ph.actors || []) actors[a.id] = a;
      const ev = (ph.events || []).slice();
      // Each actor's moves in time order, each starting where the last one ended.
      const paths = {};
      for (const id in actors) {
        let cur = P(actors[id].x, actors[id].y);
        paths[id] = ev.filter((e) => e.type === 'move' && e.actor === id && e.path && e.path.length).sort((a, b) => a.t0 - b.t0).map((e) => {
          const pts = smooth([cur, ...e.path.map(([x, y]) => P(x, y))]); cur = pts[pts.length - 1];
          return { t0: e.t0, t1: Math.max(e.t1, e.t0 + 0.05), pts, short: pts.length < 3 };
        });
      }
      const posAt = (id, t) => {
        const a = actors[id]; if (!a) return { x: 0, y: 0 };
        let p = P(a.x, a.y);
        for (const m of paths[id]) if (t >= m.t0) { const u = c01((t - m.t0) / (m.t1 - m.t0)); p = along(m.pts, m.short ? ease(u) : flow(u)); }
        return p;
      };
      const passes = ev.filter((e) => e.type === 'pass').sort((a, b) => a.t0 - b.t0);
      const pickups = ev.filter((e) => e.type === 'pickup');
      const steps = (ph.steps && ph.steps.length ? ph.steps : ['Watch the drill']).slice();
      const stepEv = ev.filter((e) => e.type === 'step').sort((a, b) => a.t - b.t);
      const stepStart = steps.map((_, i) => { const f = stepEv.find((e) => e.i === i); return f ? f.t : 0; });
      for (let i = 1; i < stepStart.length; i++) if (stepStart[i] < stepStart[i - 1]) stepStart[i] = stepStart[i - 1];
      const notes = ev.filter((e) => e.type === 'note' || e.type === 'step').map((e) => [e.t, e.text || e.note || '']).sort((a, b) => a[0] - b[0]);
      const flashes = ev.filter((e) => e.type === 'flash').map((e) => [e.t, e.text || 'Score!']);
      let DUR = 1;
      for (const e of ev) DUR = Math.max(DUR, e.t1 || e.t || 0);
      DUR += 1.3;

      svg.innerHTML = '';
      svg.setAttribute('viewBox', `${vx} ${vy} ${vw} ${vh}`);
      const defs = el('defs', {}, svg);
      const gr = el('radialGradient', { id: 'pg', cx: '50%', cy: '40%', r: '65%' }, defs);
      el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .25 }, gr); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, gr);
      const mk = (id, fill) => { const m = el('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs); el('path', { d: 'M0,0 L10,5 L0,10 z', fill }, m); };
      mk('ah', '#FFD400'); mk('aw', '#fff');
      el('rect', { x: vx, y: vy, width: vw, height: vh, fill: '#2E7D32' }, svg);
      const stripes = 12; for (let i = 0; i < stripes; i++) if (i % 2) el('rect', { x: vx, y: vy + i * vh / stripes, width: vw, height: vh / stripes, fill: '#2a7430' }, svg);
      const lw = R * 0.16;
      // Static drawing: pitch lines, zones, walls, goals, cones.
      for (const l of slines) {
        const pts = l.points.map((p) => P(p.x, p.y));
        el('path', { d: 'M' + pts.map((p) => `${p.x},${p.y}`).join(' L'), fill: 'none', stroke: '#ffffffb0', 'stroke-width': lw, 'stroke-dasharray': l.kind === 'dotted_line' ? `${R * .5} ${R * .45}` : 'none', 'stroke-linecap': 'round' }, svg);
      }
      for (const it of items) {
        const c = P(it.x, it.y), w = ((it.w || 0) / 1000) * IW, h = ((it.h || 0) / 1000) * IH;
        if (it.kind === 'zone') el('rect', { x: c.x - w / 2, y: c.y - h / 2, width: w, height: h, fill: '#ffffff14', stroke: '#ffffffc0', 'stroke-width': lw, 'stroke-dasharray': `${R * .6} ${R * .4}` }, svg);
        else if (it.kind === 'wall') el('rect', { x: c.x - Math.max(w, R * 4) / 2, y: c.y - Math.max(h, R * .7) / 2, width: Math.max(w, R * 4), height: Math.max(h, R * .7), rx: R * .15, fill: '#9aa3ad', stroke: '#fff', 'stroke-width': lw }, svg);
        else if (it.kind === 'goalposts') {
          const gw = Math.max(w, R * 3.2), gh = Math.max(h, R * 2.4), x0 = c.x - gw / 2, x1 = c.x + gw / 2, y0 = c.y - gh / 2, y1 = c.y + gh / 2, bar = y0 + gh * 0.55;
          el('rect', { x: x0, y: bar, width: gw, height: y1 - bar, fill: '#ffffff30' }, svg);
          el('line', { x1: x0, y1: bar, x2: x1, y2: bar, stroke: '#fff', 'stroke-width': lw * 1.6 }, svg);
          for (const x of [x0, x1]) el('line', { x1: x, y1: y0, x2: x, y2: y1, stroke: '#fff', 'stroke-width': lw * 1.6, 'stroke-linecap': 'round' }, svg);
        } else if (it.kind === 'cone') {
          const s = R * 0.55;
          el('path', { d: `M${c.x},${c.y - s * 1.2} L${c.x + s},${c.y + s * .85} L${c.x - s},${c.y + s * .85} z`, fill: '#FF7A00', stroke: '#c85400', 'stroke-width': lw * .5 }, svg);
        }
      }
      const trailsG = el('g', { fill: 'none', 'stroke-linecap': 'round' }, svg);
      const people = el('g', {}, svg), ballG = el('g', {}, svg);
      el('rect', { x: vx, y: vy, width: vw, height: vh, fill: 'url(#pg)' }, svg);
      const fs = R * 0.95;
      const label = el('g', { opacity: 0 }, svg);
      const labR = el('rect', { height: fs * 1.6, rx: fs * .8, fill: '#14181b', opacity: .9 }, label);
      const labT = el('text', { 'text-anchor': 'middle', 'font-size': fs * .9, 'font-weight': 700, fill: '#FFD400', 'font-family': 'DM Sans, sans-serif' }, label);
      const flash = el('g', { opacity: 0 }, svg);
      const flR = el('rect', { height: R * 3, rx: R * 1.5, fill: '#FFD400', stroke: '#14181b', 'stroke-width': lw }, flash);
      const flT = el('text', { 'text-anchor': 'middle', 'font-size': R * 1.6, 'font-weight': 700, fill: '#14181b', 'font-family': 'DM Sans, sans-serif' }, flash);

      const tok = {};
      for (const id in actors) {
        const a = actors[id], g = el('g', {}, people);
        const look = a.kind === 'keeper' ? ['#FFD400', '#14181b', '#14181b'] : a.kind === 'defender' ? ['#14181b', '#FFD400', '#fff']
          : a.kind === 'coach' ? ['#1a1a1a', '#fff', '#fff'] : a.team === 'away' ? ['#1565c0', '#fff', '#fff'] : [B.accent, '#fff', '#fff'];
        el('ellipse', { cx: R * .12, cy: R * .26, rx: R, ry: R, fill: '#000', opacity: .22 }, g);
        el('circle', { r: R, fill: look[0], stroke: look[1], 'stroke-width': R * .16 }, g);
        const txt = String(a.label || (a.kind === 'keeper' ? 'GK' : a.kind === 'defender' ? 'D' : a.kind === 'coach' ? 'C' : ''));
        const t = el('text', { y: R * .33, 'text-anchor': 'middle', 'font-size': txt.length > 2 ? R * .62 : txt.length > 1 ? R * .78 : R * .92, 'font-weight': 700, fill: look[2], 'font-family': 'DM Sans, sans-serif' }, g);
        t.textContent = txt;
        tok[id] = g;
      }
      const mkBall = () => {
        const g = el('g', {}, ballG), r = R * .5;
        el('ellipse', { cx: r * .2, cy: r * .55, rx: r * .85, ry: r * .5, fill: '#000', opacity: .3 }, g);
        el('circle', { r, fill: '#fff', stroke: '#222', 'stroke-width': r * .18 }, g);
        el('circle', { r: r * .36, fill: '#222' }, g);
        return g;
      };
      const balls = (ph.balls || []).map((b) => ({ ...b, g: mkBall() }));
      const off = (p) => ({ x: p.x + R * .85, y: p.y - R * .65 });
      const passEls = passes.map((p) => el('path', { stroke: '#FFD400', 'stroke-width': p.kind === 'shot' ? R * .26 : R * .18, 'stroke-dasharray': p.kind === 'shot' ? 'none' : `${R * .6} ${R * .42}`, 'marker-end': 'url(#ah)', opacity: 0 }, trailsG));
      const trails = [];
      for (const e of ev) if (e.type === 'move' && e.trail !== false && e.t1 - e.t0 >= 0.8) trails.push({ id: e.actor, t0: e.t0, t1: e.t1, el: el('path', { stroke: '#fff', 'stroke-width': R * .17, 'marker-end': 'url(#aw)', opacity: 0 }, trailsG) });

      const renderAt = (t) => {
        for (const id in tok) { const p = posAt(id, t); tok[id].setAttribute('transform', `translate(${p.x},${p.y})`); }
        let lab = null, labT0 = -1;
        for (const b of balls) {
          let pos = b.holder ? off(posAt(b.holder, t)) : P(b.x || 0, b.y || 0), sc = 1, holder = b.holder || null;
          const evs = [...passes.filter((p) => p.ball === b.id).map((p) => ['p', p.t0, p]), ...pickups.filter((p) => p.ball === b.id).map((p) => ['k', p.t, p])].sort((a, c) => a[1] - c[1]);
          for (const [k, t0, e] of evs) {
            if (t < t0) break;
            if (k === 'k') { holder = e.actor; pos = off(posAt(holder, t)); continue; }
            const A = off(posAt(e.from, e.t0)), Z = e.to ? off(posAt(e.to, e.t1)) : e.at ? P(e.at[0], e.at[1]) : A, u = c01((t - e.t0) / (e.t1 - e.t0));
            if (u < 1) { pos = lerp(A, Z, ease(u)); holder = null; if (e.lofted) sc = 1 + 0.7 * Math.sin(Math.PI * u); }
            else { holder = e.to || null; pos = holder ? off(posAt(holder, t)) : Z; }
          }
          b.g.setAttribute('transform', `translate(${pos.x},${pos.y}) scale(${sc})`);
        }
        passes.forEach((e, i) => {
          const pe = passEls[i];
          if (t < e.t0 || t > e.t1 + 1.4) { pe.setAttribute('opacity', 0); return; }
          const A = off(posAt(e.from, e.t0)), Z = e.to ? off(posAt(e.to, e.t1)) : e.at ? P(e.at[0], e.at[1]) : A, at = lerp(A, Z, ease(c01((t - e.t0) / (e.t1 - e.t0))));
          pe.setAttribute('d', `M${A.x},${A.y} L${at.x},${at.y}`);
          pe.setAttribute('opacity', c01(1 - (t - e.t1 - 0.9) / 0.5));
          if (e.label && t <= e.t1 + 0.4 && e.t0 > labT0) { labT0 = e.t0; lab = { k: e.label, x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2 - R * 1.4 }; }
        });
        for (const tr of trails) {
          if (t < tr.t0 + 0.05 || t > tr.t1 + 1.2) { tr.el.setAttribute('opacity', 0); continue; }
          const pts = [posAt(tr.id, tr.t0)];
          for (let s = 1; s <= 14; s++) pts.push(posAt(tr.id, tr.t0 + (Math.min(t, tr.t1) - tr.t0) * s / 14));
          tr.el.setAttribute('d', 'M' + pts.map((p) => `${p.x},${p.y}`).join(' L'));
          tr.el.setAttribute('opacity', c01(1 - (t - tr.t1 - 0.6) / 0.5));
        }
        if (lab) {
          labT.textContent = lab.k; const w = lab.k.length * fs * .52 + fs * 1.2;
          const x = Math.max(vx + w / 2 + 4, Math.min(vx + vw - w / 2 - 4, lab.x));
          labR.setAttribute('x', x - w / 2); labR.setAttribute('y', lab.y - fs * .8); labR.setAttribute('width', w);
          labT.setAttribute('x', x); labT.setAttribute('y', lab.y + fs * .32);
          label.setAttribute('opacity', 1);
        } else label.setAttribute('opacity', 0);
        let f = 0, ftxt = '';
        for (const [S0, txt] of flashes) if (t >= S0 && t < S0 + 1.4) { f = Math.min(c01((t - S0) / 0.2), c01((S0 + 1.4 - t) / 0.3)); ftxt = txt; }
        if (f) {
          flT.textContent = ftxt; const w = ftxt.length * R * .9 + R * 2;
          flR.setAttribute('x', vx + vw / 2 - w / 2); flR.setAttribute('y', vy + R * .6); flR.setAttribute('width', w);
          flT.setAttribute('x', vx + vw / 2); flT.setAttribute('y', vy + R * 2.65);
        }
        flash.setAttribute('opacity', f);
        let s = 0; stepEv.forEach((e) => { if (t >= e.t) s = Math.min(e.i, steps.length - 1); });
        let n = ''; notes.forEach(([st, x]) => { if (t >= st) n = x; });
        return { s, note: n, num: s + 1 };
      };
      return { renderAt, duration: DUR, steps, stepStart };
    }
    return { title: S.title || 'Drill', sub: S.sub || '', code: S.code || '',
      phases: S.phases.map((p, i) => ({ n: p.n || i + 1, label: p.label || `Phase ${i + 1}`, sub: p.sub || S.sub || '' })),
      build: (svg, B, n) => build(svg, B, n) };
  }
  window.DrillAnim = { fromScript };
})();
