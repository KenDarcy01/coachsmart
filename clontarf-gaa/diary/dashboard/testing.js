// Diary dashboard · Testing tab (coaches and diary admins of a testing team).
// Loaded only after the diary-tests function has answered for the team, so a team
// that isn't testing never gets this file. Reads { action: 'history' }.
//   Squad:      charts for the whole squad on one test day (charts/ft.js): SWOT, heat map,
//               strengths and gaps, strength for size, progress.
//   One player: pick a player: card, SWOT, profile, where they sit, strength for size.
//   Results:    one test day as a table: rank, average T, TSA, change, each result.
//   Trends:     headline tiles, turn-out per test day, is the squad getting better (per test),
//               each test over time (every player + squad average, highlight one), risers and
//               fallers, and a heat map of average T per player per test day.
//   Players:    everyone's record over time; tap one for their results day by day.
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const short = d => { const [y, m, x] = d.split('-').map(Number); return `${x} ${MON[m - 1]}`; };
  const longd = d => { const [y, m, x] = d.split('-').map(Number); return `${x} ${MON[m - 1]} ${y}`; };
  const one = x => Math.round(x * 10) / 10;

  let H = null, part = 'charts', onePlayer = null, dayId = null, member = null, sortBy = 'rank', sortDir = 1, root = null, opts = {};

  const fmt = (t, v) => {
    if (typeof v !== 'number') return '';
    if (t.unit === 'm:ss') { const s = Math.round(v); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    return v.toFixed(t.decimals ?? 1);
  };
  const unit = t => (t.unit === 'm:ss' ? '' : ' ' + t.unit);
  const tClass = x => (typeof x !== 'number' ? '' : x >= 60 ? 'hi' : x <= 40 ? 'lo' : '');
  const name = m => (H.roster.find(r => String(r.member_id) === String(m)) || {}).name || 'Player';
  const done = () => H.days.filter(d => d.done);
  const testOf = id => H.tests.find(t => t.id === id);
  const counts = d => {
    const aw = Object.values(d.away || {});
    const tested = Object.keys(d.players || {}).length;
    const absent = aw.filter(x => x === 'absent').length, injured = aw.filter(x => x === 'injured').length;
    return { tested, absent, injured, none: Math.max(0, H.roster.length - tested - absent - injured) };
  };

  // Chart code, shared with the players' My tests; fetched the first time the tab opens.
  let ftLoading = null;
  function loadCharts() {
    if (window.FTCharts || ftLoading) return;
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '../charts/ft.css?v=20261215a'; document.head.appendChild(css);
    ftLoading = document.createElement('script'); ftLoading.src = '../charts/ft.js?v=20261215a'; ftLoading.onload = () => draw(); document.head.appendChild(ftLoading);
  }

  function mount(el, data, o) {
    loadCharts();
    root = el; H = data; opts = o || {};
    const d = done();
    if (!dayId || !H.days.some(x => x.id === dayId && x.done)) dayId = d.length ? d[d.length - 1].id : null;
    draw();
  }

  function draw() {
    if (!root) return;
    const parts = [['charts', 'Squad'], ['one', 'One player'], ['squad', 'Results'], ['trends', 'Trends'], ['players', 'Players']];
    root.innerHTML = `
      <section class="card ts-head">
        <div class="ts-title"><h2>Testing</h2>${H.demo ? '<span class="ts-demo" title="Made-up players. Remove them on the admin page, Testing.">Demo data</span>' : ''}</div>
        <p class="muted">${H.roster.length} players · ${done().length} test day(s) done · ${H.days.length - done().length} planned. T-scores compare each player with the squad on the day: 50 is the squad average, every 10 is one standard deviation. Average T ranks players fairly when someone missed a test.</p>
        <div class="ts-days">${H.days.map(dayChip).join('')}</div>
        <div class="wz-tabs ts-parts">${parts.map(([k, l]) => `<button type="button" class="tab-mini${part === k ? ' on' : ''}" data-tspart="${k}">${l}</button>`).join('')}</div>
      </section>
      ${!done().length ? '<section class="card"><p class="muted">No test days done yet.</p></section>' : part === 'charts' || part === 'one' ? oneOrSquad() : part === 'squad' ? squad() : part === 'trends' ? trends() : member ? playerCard() : players()}`;
    drawCharts();
  }

  function dayChip(d) {
    if (!d.done) return `<div class="ts-day plan"><b>${esc(short(d.day))}</b><span>${esc(d.name)}</span><em>Planned · ${d.tests.length} test${d.tests.length === 1 ? '' : 's'}</em></div>`;
    const c = counts(d);
    return `<button type="button" class="ts-day${d.id === dayId ? ' on' : ''}" data-tsday="${d.id}"><b>${esc(short(d.day))}</b><span>${esc(d.name)}</span>
      <em class="${d.approved ? 'ok' : 'draft'}">${d.approved ? 'Approved' : 'Draft: awaiting approval'}</em><small>${c.tested} tested · ${c.absent} absent · ${c.injured} injured</small></button>`;
  }

  // ---- Squad: one test day ----
  // The new charts (charts/ft.js) draw into #ts-ft after the tab's own HTML is in place.
  function oneOrSquad() {
    if (!window.FTCharts) return '<section class="card"><p class="muted">Loading charts…</p></section>';
    if (part === 'one') {
      const d = H.days.find(x => x.id === dayId) || {};
      const tested = H.roster.filter(r => d.players && d.players[r.member_id]);
      if (!onePlayer || !H.roster.some(r => String(r.member_id) === String(onePlayer))) onePlayer = (tested[0] || H.roster[0] || {}).member_id;
      return `<section class="card ts-pick"><label>Player <select id="ts-one">${H.roster.slice().sort((a, b) => a.name.localeCompare(b.name)).map(r => `<option value="${r.member_id}" ${String(r.member_id) === String(onePlayer) ? 'selected' : ''}>${esc(r.name)}${d.players && d.players[r.member_id] ? '' : ' (not tested)'}</option>`).join('')}</select></label></section><div id="ts-ft" class="ft"></div>`;
    }
    return '<div id="ts-ft" class="ft"></div>';
  }
  function drawCharts() {
    const box = document.getElementById('ts-ft');
    if (!box || !window.FTCharts) return;
    const pick = m => { onePlayer = m; part = 'one'; draw(); window.scrollTo(0, 0); };
    if (part === 'one') window.FTCharts.player(box, window.FTCharts.fromHistory(H, dayId, onePlayer), { pick });
    else window.FTCharts.squad(box, H, dayId, { pick });
  }

  function prevOf(d) {
    const ds = done(), i = ds.findIndex(x => x.id === d.id);
    return i > 0 ? ds[i - 1] : null;
  }
  function squad() {
    const d = H.days.find(x => x.id === dayId);
    const tests = d.tests.map(testOf).filter(Boolean);
    const prev = prevOf(d);
    const rows = Object.entries(d.players).map(([m, p]) => ({ m, p, change: prev && prev.players[m] && typeof prev.players[m].avg === 'number' && typeof p.avg === 'number' ? one(p.avg - prev.players[m].avg) : null }));
    // Tap a heading to sort by it, tap again to flip; blanks always last.
    // A scored test sorts by its T score, so "best first" works for timed tests too.
    const val = r => {
      if (sortBy === 'name') return name(r.m).toLowerCase();
      if (sortBy === 'rank') return r.p.rank ?? null;
      if (sortBy === 'avg') return typeof r.p.avg === 'number' ? r.p.avg : null;
      if (sortBy === 'tsa') return typeof r.p.tsa === 'number' ? r.p.tsa : null;
      if (sortBy === 'change') return r.change;
      if (sortBy.startsWith('test:')) {
        const id = sortBy.slice(5), t = testOf(isNaN(+id) ? id : +id) || testOf(id);
        const v = t && t.scored ? r.p.t[t.id] : r.p.values[t ? t.id : id];
        return typeof v === 'number' ? v : null;
      }
      return null;
    };
    const byRank = (a, b) => (a.p.rank ?? 999) - (b.p.rank ?? 999) || name(a.m).localeCompare(name(b.m));
    rows.sort((a, b) => {
      const x = val(a), y = val(b);
      if (x === null || y === null) return x === y ? byRank(a, b) : x === null ? 1 : -1;
      const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
      return c * sortDir || byRank(a, b);
    });
    const th = (key, label, cls = 'num', sub = '', title = '') => {
      const on = sortBy === key;
      return `<th class="${cls}${on ? ' sorted' : ''}"${title ? ` title="${esc(title)}"` : ''} aria-sort="${on ? (sortDir === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="ts-sortby" data-tssort="${esc(key)}"><span>${label}${on ? `<i>${sortDir === 1 ? ' ▲' : ' ▼'}</i>` : ''}</span>${sub ? `<small>${sub}</small>` : ''}</button></th>`;
    };
    const away = Object.entries(d.away || {});
    const c = counts(d);
    const head = tests.map(t => th('test:' + t.id, esc(t.name), 'num', esc(t.unit === 'm:ss' ? 'm:ss' : t.unit) + (t.scored ? (t.better === 'lower' ? ' · lower is better' : ' · higher is better') : ' · not scored'), t.how || '')).join('');
    const body = rows.map(({ m, p, change }) => `<tr data-tsplayer="${m}">
        <td class="num">${p.rank ?? ''}</td><td class="nm"><button type="button" class="linkish">${esc(name(m))}</button></td>
        <td class="num"><b>${p.avg ?? ''}</b></td><td class="num">${p.tsa ?? ''}</td>
        <td class="num ${change === null ? '' : change > 0 ? 'up' : change < 0 ? 'down' : ''}">${change === null ? '–' : (change > 0 ? '▲ +' : change < 0 ? '▼ ' : '') + change}</td>
        ${tests.map(t => { const v = p.values[t.id]; return `<td class="num">${typeof v === 'number' ? `${esc(fmt(t, v))}${t.scored && typeof p.t[t.id] === 'number' ? `<small class="t ${tClass(p.t[t.id])}">T ${p.t[t.id]}</small>` : ''}` : '<span class="muted" title="No result">–</span>'}</td>`; }).join('')}
      </tr>`).join('');
    const foot = tests.map(t => { const s = d.squad[t.id]; return `<td class="num">${s ? `${esc(fmt(t, s.mean))}<small>± ${esc(t.unit === 'm:ss' ? Math.round(s.sd) + ' s' : s.sd.toFixed(t.decimals ?? 1))}</small>` : ''}</td>`; }).join('');
    const ic = tests.filter(t => t.ic_avg !== null && t.ic_avg !== undefined);
    return `<section class="card">
      <div class="ts-bar"><h3>${esc(d.name)} · ${esc(longd(d.day))}</h3>
        ${opts.entryUrl ? `<a class="small" href="${esc(opts.entryUrl(d.id))}">${d.approved ? 'Open test day' : 'Enter results / approve'}</a>` : ''}</div>
      <p class="muted">Tap a column heading to sort by it; tap again to reverse. Tests sort by T score, best first. ${c.tested} tested, ${c.absent} absent, ${c.injured} injured${c.none ? `, ${c.none} with nothing recorded` : ''}.${prev ? ` Change is in average T since ${esc(short(prev.day))}.` : ''}${d.approved ? '' : ' <b>Draft:</b> players can\'t see this day until a coach approves it.'}</p>
      <div class="ts-scroll"><table class="ts-t"><thead><tr>${th('rank', '#')}${th('name', 'Player', 'nm')}${th('avg', 'Avg T')}${th('tsa', 'TSA')}${th('change', 'Change')}${head}</tr></thead>
        <tbody>${body}</tbody><tfoot><tr><th colspan="5">Squad average ± SD</th>${foot}</tr>
        ${ic.length ? `<tr><th colspan="5">Inter-county average</th>${tests.map(t => `<td class="num">${t.ic_avg !== null && t.ic_avg !== undefined ? esc(fmt(t, Number(t.ic_avg))) : ''}</td>`).join('')}</tr>` : ''}</tfoot></table></div>
      ${away.length ? `<p class="muted ts-away"><b>Not tested:</b> ${away.sort((a, b) => name(a[0]).localeCompare(name(b[0]))).map(([m, s]) => `${esc(name(m))} (${s})`).join(', ')}</p>` : ''}
    </section>`;
  }

  // ---- Trends ----
  function attendance() {
    const ds = done(), W = 640, rowH = 26, pad = 64, H2 = ds.length * (rowH + 8) + 8;
    const total = Math.max(H.roster.length, 1);
    const seg = [['tested', 'Tested', 'var(--full)'], ['injured', 'Injured', 'var(--miss)'], ['absent', 'Absent', 'var(--part)'], ['none', 'Nothing recorded', '#C9CFDC']];
    const bars = ds.map((d, i) => {
      const c = counts(d); let x = pad; const y = 8 + i * (rowH + 8);
      const rects = seg.map(([k, l, col]) => {
        const w = (W - pad - 10) * c[k] / total; if (!c[k]) return '';
        const r = `<g><title>${esc(short(d.day))}: ${l} ${c[k]}</title><rect x="${x}" y="${y}" width="${Math.max(w - 2, 1)}" height="${rowH}" rx="4" fill="${col}"></rect>${w > 26 ? `<text x="${x + 8}" y="${y + rowH / 2 + 4}" class="lbl-in">${c[k]}</text>` : ''}</g>`;
        x += w; return r;
      }).join('');
      return `<text x="0" y="${y + rowH / 2 + 4}" class="lbl"><title>${esc(d.name)}</title>${esc(short(d.day))}</text>${rects}`;
    }).join('');
    return `<div class="ts-chart att"><h3>Turn-out per test day</h3>
      <div class="ts-legend">${seg.map(([k, l, col]) => `<span><i style="background:${col}"></i>${l}</span>`).join('')}</div>
      <svg viewBox="0 0 ${W} ${H2}" role="img" aria-label="Players tested, injured, absent and not recorded on each test day">${bars}</svg></div>`;
  }
  // Per test: every day that included it, oldest first.
  const daysWith = t => done().filter(d => d.tests.includes(t.id) && d.squad[t.id]);
  const valOf = (d, m, t) => { const p = d.players[m]; return p && typeof p.values[t.id] === 'number' ? p.values[t.id] : null; };
  const goodDir = t => (t.better === 'lower' ? -1 : t.better === 'higher' ? 1 : 0);
  const amt = (t, x) => t.unit === 'm:ss' ? Math.round(Math.abs(x)) + ' s' : Math.abs(x).toFixed(t.decimals ?? 1) + unit(t);
  const signed = (t, x) => (x > 0 ? '+' : x < 0 ? '−' : '') + amt(t, x);
  // Each player's first and latest result on a test, and the change, in units and in squad SDs
  // (positive = better), using the squad's spread on the first day the test was done.
  function progress(t) {
    const ds = daysWith(t); if (ds.length < 2) return null;
    const sd0 = ds[0].squad[t.id].sd || 1, dir = goodDir(t);
    const rows = H.roster.map(r => {
      const got = ds.map(d => ({ d, v: valOf(d, r.member_id, t) })).filter(x => x.v !== null);
      if (got.length < 2) return null;
      const diff = got[got.length - 1].v - got[0].v;
      return { m: r.member_id, first: got[0], last: got[got.length - 1], diff, z: dir ? dir * diff / sd0 : 0 };
    }).filter(Boolean);
    const a = ds[0].squad[t.id].mean, b = ds[ds.length - 1].squad[t.id].mean;
    return { t, ds, rows, diff: b - a, z: dir ? dir * (b - a) / sd0 : 0, better: rows.filter(x => x.z > 0.05).length, worse: rows.filter(x => x.z < -0.05).length };
  }

  // Headline tiles.
  function headline(P) {
    const scored = P.filter(p => goodDir(p.t));
    const up = scored.filter(p => p.z > 0.05).length;
    const ds = done(), lastC = counts(ds[ds.length - 1]), firstC = counts(ds[0]);
    const all = {}; scored.forEach(p => p.rows.forEach(r => { (all[r.m] ||= []).push(r.z); }));
    const avg = Object.entries(all).filter(([, v]) => v.length >= 2).map(([m, v]) => ({ m, z: v.reduce((a, b) => a + b, 0) / v.length }));
    const best = avg.sort((a, b) => b.z - a.z)[0];
    const pct = c => Math.round(100 * c.tested / Math.max(H.roster.length, 1));
    const tile = (big, head, small, cls = '') => `<div class="tr-tile ${cls}"><b>${big}</b><span>${head}</span><small>${small}</small></div>`;
    return `<div class="tr-tiles">
      ${tile(`${up}<em>/${scored.length}</em>`, 'tests improving', `Squad average better now than on the first day each test was done.`, up >= scored.length / 2 ? 'good' : 'bad')}
      ${tile(`${pct(lastC)}%`, 'tested last time', `${lastC.tested} of ${H.roster.length} on ${esc(short(ds[ds.length - 1].day))}, against ${pct(firstC)}% on ${esc(short(ds[0].day))}.`)}
      ${best ? tile(`+${best.z.toFixed(1)}<em> SD</em>`, 'most improved', `<button type="button" class="linkish" data-tsplayer="${best.m}">${esc(name(best.m))}</button>, ${best.z.toFixed(1)} squad SDs better per test on average.`, 'good') : ''}
    </div>`;
  }
  const initials = n => n.split(/\s+/).map(x => x[0] || '').join('').slice(0, 3).toUpperCase();

  // Is the squad getting better? One row per scored test: change in the squad average
  // (in squad SDs, so tests compare) and how many players improved.
  function better(P) {
    const rows = P.filter(p => goodDir(p.t)); if (!rows.length) return '';
    const max = Math.max(0.5, ...rows.map(p => Math.abs(p.z)));
    const body = rows.map(p => {
      const w = 32 * Math.abs(p.z) / max, good = p.z >= 0, n = p.rows.length;
      return `<div class="bt-row" title="${esc(p.t.name)}: squad average ${esc(signed(p.t, p.diff))} since ${esc(short(p.ds[0].day))} (${p.z >= 0 ? '+' : ''}${p.z.toFixed(2)} SD). ${p.better} of ${n} players better, ${p.worse} worse.">
        <span class="bt-n">${esc(p.t.name)}</span>
        <span class="bt-bar"><i class="${good ? 'g' : 'b'}" style="${good ? 'left' : 'right'}:50%;width:${Math.max(w, 0.6).toFixed(1)}%"></i><em class="${good ? 'g' : 'b'}" style="${good ? 'left' : 'right'}:calc(50% + ${w.toFixed(1)}% + 6px)">${esc(signed(p.t, p.diff))}</em></span>
        <span class="bt-c">${p.better} of ${n} better<span class="mv"><i class="g" style="width:${n ? Math.round(100 * p.better / n) : 0}%"></i></span></span></div>`;
    }).join('');
    return `<section class="card"><h3>Is the squad getting better?</h3>
      <p class="muted">Change in the squad average since the first day each test was done. Bars are scaled by the squad's spread, so tests compare fairly: right and green is better (faster, stronger, higher).</p>
      <div class="bt"><div class="bt-row bt-head"><span></span><span class="bt-bar"><em class="mid">no change</em></span><span class="bt-c">players</span></div>${body}</div></section>`;
  }

  // Risers and fallers: average change across tests, in squad SDs.
  function movers(P) {
    const all = {};
    P.filter(p => goodDir(p.t)).forEach(p => p.rows.forEach(r => { (all[r.m] ||= []).push(r.z); }));
    const list = Object.entries(all).filter(([, v]) => v.length >= 2).map(([m, v]) => ({ m, z: v.reduce((a, b) => a + b, 0) / v.length, n: v.length })).sort((a, b) => b.z - a.z);
    if (list.length < 4) return '';
    const k = Math.min(5, Math.floor(list.length / 2)), max = Math.max(...list.map(x => Math.abs(x.z)), 0.3);
    const row = x => `<li data-tsplayer="${x.m}"><button type="button" class="linkish">${esc(name(x.m))}</button><span class="mv"><i class="${x.z >= 0 ? 'g' : 'b'}" style="width:${Math.round(100 * Math.abs(x.z) / max)}%"></i></span><b class="${x.z >= 0 ? 'up' : 'down'}">${x.z >= 0 ? '+' : '−'}${Math.abs(x.z).toFixed(1)}</b></li>`;
    return `<section class="card"><h3>Risers and fallers</h3>
      <p class="muted">Each player's average change across the tests they did more than once, in squad standard deviations (+1.0 means a whole SD better). Tap a name for their record.</p>
      <div class="tr-mv"><div><h4 class="up">Most improved</h4><ol>${list.slice(0, k).map(row).join('')}</ol></div>
      <div><h4 class="down">Least improved</h4><ol>${list.slice(-k).reverse().map(row).join('')}</ol></div></div></section>`;
  }

  // Each test over time: every player's line faint, the squad average bold, target / inter-county dashed.
  let hl = '';
  function line(t) {
    const ds = daysWith(t); if (!ds.length) return '';
    const W = 300, Hh = 150, L = 44, R = 24, T = 12, B = 24;
    const series = H.roster.map(r => ({ m: String(r.member_id), pts: ds.map((d, i) => ({ i, v: valOf(d, r.member_id, t) })).filter(p => p.v !== null) })).filter(s => s.pts.length);
    const vals = series.flatMap(s => s.pts.map(p => p.v)).concat(ds.map(d => d.squad[t.id].mean));
    const ic = t.ic_avg !== null && t.ic_avg !== undefined ? Number(t.ic_avg) : null;
    if (ic !== null) vals.push(ic);
    let lo = Math.min(...vals), hi = Math.max(...vals); const padv = (hi - lo) * 0.06 || 1; lo -= padv; hi += padv;
    const flip = t.better === 'lower';                       // better always up
    const y = v => T + (Hh - T - B) * (flip ? (v - lo) / (hi - lo) : 1 - (v - lo) / (hi - lo));
    const x = i => ds.length === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (ds.length - 1);
    const path = pts => pts.map(p => `${x(p.i)},${y(p.v)}`).join(' ');
    const faint = series.filter(s => s.m !== hl && s.pts.length > 1).map(s => `<polyline points="${path(s.pts)}" class="pl"><title>${esc(name(s.m))}</title></polyline>`).join('');
    const me = series.find(s => s.m === hl);
    const mean = ds.map((d, i) => ({ i, v: d.squad[t.id].mean }));
    const first = mean[0].v, last = mean[mean.length - 1].v, diff = last - first, dir = goodDir(t);
    const good = dir ? dir * diff > 0 : null;
    const ch = ds.length > 1 ? `<span class="${good === null ? '' : good ? 'up' : 'down'}">${esc(signed(t, diff))} since ${esc(short(ds[0].day))}</span>` : '';
    return `<div class="ts-chart small-m"><h4>${esc(t.name)}</h4><p class="ts-now"><b>${esc(fmt(t, me ? me.pts[me.pts.length - 1].v : last))}</b>${esc(unit(t))} ${me ? esc(name(me.m)) + ' latest' : 'squad average'} ${me ? '' : ch}</p>
      <svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(t.name)} by test day: each player and the squad average">
        <line x1="${L}" x2="${W - R}" y1="${Hh - B}" y2="${Hh - B}" class="axis"></line>
        <text x="${L - 6}" y="${T + 8}" class="tick" text-anchor="end">${esc(fmt(t, flip ? lo : hi))}</text><text x="${L - 6}" y="${Hh - B}" class="tick" text-anchor="end">${esc(fmt(t, flip ? hi : lo))}</text>
        ${ic !== null ? `<line x1="${L}" x2="${W - R}" y1="${y(ic)}" y2="${y(ic)}" class="ic"><title>Inter-county average ${esc(fmt(t, ic))}${esc(unit(t))}</title></line><text x="${W - R}" y="${y(ic) - 4}" class="tick" text-anchor="end">IC</text>` : ''}
        ${faint}
        ${mean.length > 1 ? `<polyline points="${path(mean)}" class="ln"></polyline>` : ''}
        ${mean.map((p, i) => `<g><title>${esc(short(ds[i].day))}: squad average ${esc(fmt(t, p.v))}${esc(unit(t))}, ${ds[i].squad[t.id].n} tested</title><circle cx="${x(p.i)}" cy="${y(p.v)}" r="7" class="hit"></circle><circle cx="${x(p.i)}" cy="${y(p.v)}" r="4" class="dot"></circle></g><text x="${x(p.i)}" y="${Hh - 6}" class="tick" text-anchor="middle">${esc(short(ds[i].day))}</text>`).join('')}
        ${me ? `<polyline points="${path(me.pts)}" class="me"></polyline>${me.pts.map(p => `<g><title>${esc(name(me.m))}, ${esc(short(ds[p.i].day))}: ${esc(fmt(t, p.v))}${esc(unit(t))}</title><circle cx="${x(p.i)}" cy="${y(p.v)}" r="4" class="medot"></circle></g>`).join('')}` : ''}
      </svg></div>`;
  }

  // Average T on every test day, one row per player: who is steady, who comes and goes.
  function heat() {
    const ds = done(); if (ds.length < 2) return '';
    const rows = H.roster.map(r => {
      const cells = ds.map(d => ({ d, p: d.players[r.member_id], a: (d.away || {})[r.member_id] }));
      const latest = [...cells].reverse().find(c => c.p && typeof c.p.avg === 'number');
      return { r, cells, latest: latest ? latest.p.avg : -1 };
    }).sort((a, b) => b.latest - a.latest);
    const col = v => { const k = Math.max(-1, Math.min(1, (v - 50) / 15)); return k >= 0 ? `rgba(47,133,90,${0.12 + 0.75 * k})` : `rgba(198,16,31,${0.12 + 0.75 * -k})`; };
    return `<section class="card"><h3>Average T on each test day</h3>
      <p class="muted">Green is above the squad that day, red below (50 is the squad average). Sorted by the latest test day. I = injured, A = absent. Tap a row for the player.</p>
      <div class="ts-scroll"><table class="tr-heat"><thead><tr><th>Player</th>${ds.map(d => `<th>${esc(short(d.day))}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(x => `<tr data-tsplayer="${x.r.member_id}"><th>${esc(x.r.name)}</th>${x.cells.map(c => c.p && typeof c.p.avg === 'number'
        ? `<td style="background:${col(c.p.avg)}" class="${Math.abs(c.p.avg - 50) > 9 ? 'strong' : ''}" title="${esc(short(c.d.day))}: average T ${c.p.avg}">${Math.round(c.p.avg)}</td>`
        : `<td class="gap" title="${esc(short(c.d.day))}: ${esc(c.a || 'no record')}">${c.a === 'injured' ? 'I' : c.a === 'absent' ? 'A' : ''}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div></section>`;
  }

  function trends() {
    const P = H.tests.map(progress).filter(Boolean);
    const pick = `<label class="tr-hl">Highlight a player <select id="ts-hl"><option value="">Nobody</option>${H.roster.slice().sort((a, b) => a.name.localeCompare(b.name)).map(r => `<option value="${r.member_id}"${String(r.member_id) === hl ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>`;
    return `${P.length ? `<section class="card">${headline(P)}</section>` : ''}
      <section class="card">${attendance()}</section>
      ${better(P)}
      <section class="card"><div class="ts-bar"><h3>Each test over time</h3>${pick}</div>
      <p class="muted">The bold line is the squad average on each test day; the thin lines are the players${hl ? ', with ' + esc(name(hl)) + ' in red' : ''}. Better is always up (for timed tests the scale is turned over). Dashed line: inter-county average where known.</p>
      <div class="ts-grid">${H.tests.map(line).join('')}</div></section>
      ${movers(P)}
      ${heat()}`;
  }

  // ---- Players ----
  function record(m) {
    return done().map(d => ({ d, p: d.players[m] || null, away: (d.away || {})[m] || null }));
  }
  function spark(vals) {
    const pts = vals.map((v, i) => ({ v, i })).filter(p => typeof p.v === 'number');
    if (pts.length < 2) return '';
    const W = 90, Hh = 26, lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v)), span = hi - lo || 1;
    const x = i => 4 + (W - 8) * i / Math.max(vals.length - 1, 1), y = v => 4 + (Hh - 8) * (1 - (v - lo) / span);
    return `<svg class="spark" viewBox="0 0 ${W} ${Hh}" aria-hidden="true"><polyline points="${pts.map(p => `${x(p.i)},${y(p.v)}`).join(' ')}"></polyline><circle cx="${x(pts[pts.length - 1].i)}" cy="${y(pts[pts.length - 1].v)}" r="3"></circle></svg>`;
  }
  function players() {
    const n = done().length;
    const rows = H.roster.map(r => {
      const rec = record(r.member_id), tested = rec.filter(x => x.p).length, inj = rec.filter(x => x.away === 'injured').length;
      const avgs = rec.map(x => x.p ? x.p.avg : null), last = [...avgs].reverse().find(v => typeof v === 'number');
      const firstV = avgs.find(v => typeof v === 'number');
      return { r, tested, inj, avgs, last, change: typeof last === 'number' && typeof firstV === 'number' && avgs.filter(v => typeof v === 'number').length > 1 ? one(last - firstV) : null };
    }).sort((a, b) => (b.last ?? -1) - (a.last ?? -1));
    return `<section class="card"><h3>Players over time</h3><p class="muted">Tap a player for their results day by day.</p>
      <div class="ts-scroll"><table class="ts-t"><thead><tr><th class="nm">Player</th><th>Tested</th><th>Latest avg T</th><th>Trend</th><th>Change</th></tr></thead><tbody>
      ${rows.map(x => `<tr data-tsplayer="${x.r.member_id}"><td class="nm"><button type="button" class="linkish">${esc(x.r.name)}</button></td>
        <td class="num ${x.tested < n * 0.6 ? 'down' : ''}">${x.tested} of ${n}${x.inj ? ` <small class="muted">${x.inj} injured</small>` : ''}</td>
        <td class="num"><b>${x.last ?? '–'}</b></td><td>${spark(x.avgs)}</td>
        <td class="num ${x.change === null ? '' : x.change > 0 ? 'up' : x.change < 0 ? 'down' : ''}">${x.change === null ? '–' : (x.change > 0 ? '+' : '') + x.change}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  }
  function playerCard() {
    const rec = record(member);
    const cols = rec.map(x => `<th>${esc(short(x.d.day))}<small>${x.away ? esc(x.away) : x.p ? (x.p.rank ? '#' + x.p.rank + ' · ' : '') + 'avg T ' + (x.p.avg ?? '–') : 'no record'}</small></th>`).join('');
    const rows = H.tests.map(t => {
      const vals = rec.map(x => x.p && typeof x.p.values[t.id] === 'number' ? x.p.values[t.id] : null);
      const got = vals.filter(v => v !== null);
      const diff = got.length > 1 ? got[got.length - 1] - got[0] : null;
      const good = diff === null || t.better === 'none' ? null : t.better === 'lower' ? diff < 0 : diff > 0;
      return `<tr><th>${esc(t.name)}<small>${esc(t.unit === 'm:ss' ? 'm:ss' : t.unit)}</small></th>${rec.map((x, i) => `<td class="num">${vals[i] === null ? '<span class="muted">–</span>' : `${esc(fmt(t, vals[i]))}${t.scored && x.p && typeof x.p.t[t.id] === 'number' ? `<small class="t ${tClass(x.p.t[t.id])}">T ${x.p.t[t.id]}</small>` : ''}`}</td>`).join('')}
        <td class="num ${good === null ? '' : good ? 'up' : 'down'}">${diff === null ? '–' : (diff > 0 ? '+' : diff < 0 ? '−' : '') + esc(t.unit === 'm:ss' ? Math.round(Math.abs(diff)) + ' s' : Math.abs(diff).toFixed(t.decimals ?? 1))}</td></tr>`;
    }).join('');
    return `<section class="card"><p><button type="button" class="small" data-tsback="1">← All players</button></p><h3>${esc(name(member))}</h3>
      <div class="ts-scroll"><table class="ts-t"><thead><tr><th class="nm">Test</th>${cols}<th>Change</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="muted">T 60 or more (green) is a standard deviation above the squad that day; 40 or less (red) is one below.</p></section>`;
  }

  document.addEventListener('click', e => {
    if (!root || !root.isConnected) return;
    const t = e.target;
    const p = t.closest('[data-tspart]'); if (p) { part = p.dataset.tspart; member = null; draw(); return; }
    const d = t.closest('[data-tsday]'); if (d) { dayId = +d.dataset.tsday; if (part === 'trends' || part === 'players') part = 'charts'; draw(); return; }
    if (t.closest('[data-tsback]')) { member = null; draw(); return; }
    const so = t.closest('[data-tssort]');
    if (so) { const k = so.dataset.tssort; if (sortBy === k) sortDir = -sortDir; else { sortBy = k; sortDir = k === 'name' || k === 'rank' ? 1 : -1; } draw(); return; }
    const r = t.closest('[data-tsplayer]'); if (r && root.contains(r)) { member = r.dataset.tsplayer; part = 'players'; draw(); window.scrollTo(0, 0); }
  });
  document.addEventListener('change', e => { if (e.target.id === 'ts-one') { onePlayer = e.target.value; draw(); } if (e.target.id === 'ts-hl') { hl = e.target.value; draw(); } });

  window.DashTesting = { mount };
})();
