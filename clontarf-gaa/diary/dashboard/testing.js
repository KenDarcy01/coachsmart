// Diary dashboard · Testing tab (coaches and diary admins of a testing team).
// Loaded only after the diary-tests function has answered for the team, so a team
// that isn't testing never gets this file. Reads { action: 'history' }.
//   Squad:      charts for the whole squad on one test day (charts/ft.js): SWOT, heat map,
//               strengths and gaps, strength for size, progress.
//   One player: pick a player: card, SWOT, profile, where they sit, strength for size.
//   Results:    one test day as a table: rank, average T, TSA, change, each result.
//   Trends:     attendance per test day, and the squad average of each test over time.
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
  function line(t) {
    const pts = done().filter(d => d.tests.includes(t.id) && d.squad[t.id]).map(d => ({ d, s: d.squad[t.id] }));
    if (!pts.length) return '';
    const W = 300, Hh = 120, L = 44, R = 22, T = 12, B = 24;
    const lo = Math.min(...pts.map(p => p.s.mean - p.s.sd)), hi = Math.max(...pts.map(p => p.s.mean + p.s.sd));
    const span = hi - lo || 1, y = v => T + (Hh - T - B) * (1 - (v - lo) / span);
    const x = i => pts.length === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (pts.length - 1);
    const band = pts.map((p, i) => `${x(i)},${y(p.s.mean + p.s.sd)}`).join(' ') + ' ' + pts.slice().reverse().map((p, j) => `${x(pts.length - 1 - j)},${y(p.s.mean - p.s.sd)}`).join(' ');
    const first = pts[0].s.mean, last = pts[pts.length - 1].s.mean, diff = last - first;
    const good = t.better === 'lower' ? diff < 0 : t.better === 'higher' ? diff > 0 : null;
    const ch = pts.length > 1 ? `<span class="${good === null ? '' : good ? 'up' : 'down'}">${diff > 0 ? '+' : diff < 0 ? '−' : ''}${esc(t.unit === 'm:ss' ? Math.round(Math.abs(diff)) + ' s' : Math.abs(diff).toFixed(t.decimals ?? 1) + unit(t))} since ${esc(short(pts[0].d.day))}</span>` : '';
    return `<div class="ts-chart small-m"><h4>${esc(t.name)}</h4><p class="ts-now"><b>${esc(fmt(t, last))}</b>${esc(unit(t))} squad average ${ch}</p>
      <svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(t.name)} squad average by test day">
        <line x1="${L}" x2="${W - R}" y1="${Hh - B}" y2="${Hh - B}" class="axis"></line>
        <text x="${L - 6}" y="${y(hi) + 4}" class="tick" text-anchor="end">${esc(fmt(t, hi))}</text><text x="${L - 6}" y="${y(lo) + 4}" class="tick" text-anchor="end">${esc(fmt(t, lo))}</text>
        ${pts.length > 1 ? `<polygon points="${band}" class="band"><title>Squad average ± 1 SD</title></polygon><polyline points="${pts.map((p, i) => `${x(i)},${y(p.s.mean)}`).join(' ')}" class="ln"></polyline>` : ''}
        ${pts.map((p, i) => `<g><title>${esc(short(p.d.day))}: ${esc(fmt(t, p.s.mean))}${esc(unit(t))} average, ${p.s.n} tested</title><circle cx="${x(i)}" cy="${y(p.s.mean)}" r="6" class="hit"></circle><circle cx="${x(i)}" cy="${y(p.s.mean)}" r="4" class="dot"></circle></g><text x="${x(i)}" y="${Hh - 6}" class="tick" text-anchor="middle">${esc(short(p.d.day))}</text>`).join('')}
      </svg></div>`;
  }
  function trends() {
    return `<section class="card">${attendance()}</section>
      <section class="card"><h3>Squad average by test</h3><p class="muted">The line is the squad average on each test day; the shaded band is one standard deviation either side. Green change is an improvement.</p>
      <div class="ts-grid">${H.tests.map(line).join('')}</div></section>`;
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
  document.addEventListener('change', e => { if (e.target.id === 'ts-one') { onePlayer = e.target.value; draw(); } });

  window.DashTesting = { mount };
})();
