// Club diary · coach dashboard. Sign in with CoachSmart; the diary-dashboard edge
// function only answers diary admins, for the teams they cover. Works out each
// player's planned sessions the same way the diary does (the team's published plan),
// then shows what they ticked and the numbers they logged. One team at a time.
(function () {
  // The old Set up tab is the diary admin webpage now.
  // People who use the admin's new layout (admin/steps.html) go back to it.
  const ADMIN = (() => { try { return localStorage.getItem('diary-admin-layout') === 'steps' ? '../admin/steps.html' : '../admin/'; } catch (e) { return '../admin/'; } })();
  if (location.hash === '#setup') { location.replace(ADMIN); return; }
  const SUPABASE_URL = 'https://gyfporsbdftvtakdvukt.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.43.4/dist/umd/supabase.min.js';
  const FN = SUPABASE_URL + '/functions/v1/diary-dashboard';
  const TESTS_FN = SUPABASE_URL + '/functions/v1/diary-tests';            // the Testing tab, for testing teams only

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---- dates (ISO yyyy-mm-dd in UTC, as in the diary) ----
  const DAY = 864e5;
  const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const parse = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const add = (d, n) => iso(parse(d) + n * DAY);
  const dow = d => (new Date(parse(d)).getUTCDay() + 6) % 7 + 1;
  const monday = d => add(d, 1 - dow(d));
  const todayIso = () => { const n = new Date(); return iso(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
  const short = d => `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`;
  const ago = ts => {
    if (!ts) return '';
    const m = (Date.now() - new Date(ts).getTime()) / 6e4;
    if (m < 60) return 'just now';
    if (m < 60 * 24) return Math.round(m / 60) + 'h ago';
    const days = Math.round(m / 60 / 24);
    return days === 1 ? 'yesterday' : days + ' days ago';
  };

  // ---- the plan: which sessions each player had on a day ----
  // Tick ids match diary.js: plan slots are i:<n>, sheet activities their own id.
  function planner(pub) {
    if (pub && pub.blocks && pub.blocks.length) {
      const blocks = pub.blocks.slice().sort((a, b) => a.from.localeCompare(b.from));
      const own = {};
      (D.player_days || []).forEach(r => { (own[r.email] = own[r.email] || {})[r.day] = r; });
      const lifts = {};
      Object.values(pub.sessions || {}).forEach(s => {
        if (s.track) lifts[s.track.id] = s.track.n;
        // Numbers players log on exercises (diary.js keeps them as lg:<exercise>).
        (s.blocks || []).forEach(b => (b.items || []).forEach(x => { if (x.lg) lifts['lg:' + String(x.n).toLowerCase()] = x.n; }));
      });
      const slot = x => {
        if (x.kind === 'rest' || !x.code) return { kind: 'rest' };
        const s = pub.sessions[x.code];
        return s ? { kind: s.kind, s } : null;
      };
      // Groups: a player's group on a day (newest row on or before it; not placed = the block's first group).
      const uidOf = {}; (D.players || []).forEach(p => { uidOf[p.email] = p.user_id; });
      const gm = D.group_members || [];
      const groupOf = (email, d) => {
        const bl = blocks.find(b => b.groups && d >= b.from && d <= b.to);
        if (!bl || !pub.groups) return null;
        const rows = gm.filter(r => r.block_id === bl.id && r.user_id === uidOf[email] && r.from_day <= d);
        const gid = rows.length ? rows[rows.length - 1].group_id : bl.main_group;
        return pub.groups[gid] ? { id: gid, ...pub.groups[gid] } : null;
      };
      return {
        blocks, lifts, bw: !!(pub.bodyweight || blocks.some(b => b.bodyweight)), groupOf,
        items(email, d) {
          const mine = (own[email] || {})[d];
          const inBlock = blocks.some(b => d >= b.from && d <= b.to);
          const g = groupOf(email, d);
          const slots = inBlock ? ((mine && mine.slots) || (g && g.days[d]) || (pub.days || {})[d] || []).map(slot).filter(Boolean) : [];
          const extras = [...((pub.extras || {})[d] || []), ...((mine && mine.extras) || [])];
          return [
            ...slots.map((x, i) => ({ id: 'i:' + i, kind: x.kind, s: x.s, name: x.s && x.s.name })),
            ...extras.map(x => ({ id: x.id || 'e:' + x.title, kind: x.kind, s: x.s, name: x.title }))
          ].filter(x => x.s);
        }
      };
    }
    return null;   // nothing published for this team yet
  }

  // ---- state ----
  let sb = null, D = null, P = null;
  let view = location.hash === '#setup' ? 'setup' : location.hash === '#testing' ? 'testing' : 'squad', TH = null, tsLoaded = null, week = monday(todayIso()), sortBy = 'name', sortDir = 1, groupPick = 'all', query = '', player = null, msg = '';
  let teamId = new URLSearchParams(location.search).get('team') || (() => { try { return localStorage.getItem('diary-dash-team'); } catch (e) { return null; } })();
  const tickOf = {};   // user_id -> day -> ticks
  const savedAt = {};  // user_id -> latest updated_at

  const name = p => [p.first_name, p.last_name].filter(Boolean).join(' ') || p.email;
  const ticks = (p, d) => (tickOf[p.user_id] || {})[d] || {};
  const liftName = id => P.lifts[id] || id.replace(/^./, c => c.toUpperCase());

  function dayStat(p, d) {
    const items = P.items(p.email, d), t = ticks(p, d);
    return { items, total: items.length, done: items.filter(x => t[x.id]).length };
  }
  function weekStat(p, mon) {
    let total = 0, done = 0;
    const days = [], lifts = {};
    for (let i = 0; i < 7; i++) {
      const d = add(mon, i), s = dayStat(p, d), t = ticks(p, d);
      total += s.total; done += s.done; days.push({ d, ...s });
      Object.keys(t).forEach(k => { if ((k.startsWith('lift:') || k.startsWith('lg:')) && typeof t[k] === 'string' && t[k]) lifts[k.startsWith('lg:') ? k : k.slice(5)] = t[k]; });
    }
    const bw = ticks(p, mon).bodyweight;
    return { total, done, days, lifts, bw: typeof bw === 'string' ? bw : '' };
  }
  const pct = (a, b) => b ? Math.round(a / b * 100) : null;

  // Weeks the plan covers, Monday first.
  function weeks() {
    const out = [], first = monday(P.blocks[0].from), last = P.blocks[P.blocks.length - 1].to;
    for (let m = first; m <= last; m = add(m, 7)) out.push(m);
    return out;
  }
  function weekLabel(mon) {
    const b = P.blocks.find(x => add(mon, 6) >= x.from && mon <= x.to);
    if (!b) return 'Between blocks';
    const n = Math.floor((parse(mon) - parse(monday(b.from))) / DAY / 7) + 1;
    return `${b.name} · Week ${n}`;
  }

  // ---- calls ----
  async function call(body) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error('Please sign in');
    const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ team: teamId || undefined, ...body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Something went wrong'); e.status = r.status; throw e; }
    return j;
  }

  async function load() {
    centre('<p class="muted">Loading the squad…</p>');
    try { D = await call({ action: 'load' }); }
    catch (e) {
      if (e.status === 403 && teamId) { teamId = null; try { localStorage.removeItem('diary-dash-team'); } catch (x) {} return load(); }
      if (e.status === 403) return centre(`<h2>Admins only</h2><p class="muted">${esc(e.message)}</p><button class="btn" id="out">Sign out</button>`);
      return centre(`<h2>Could not load</h2><p class="muted">${esc(e.message)}</p><button class="btn" id="retry">Try again</button>`);
    }
    Object.keys(tickOf).forEach(k => delete tickOf[k]);
    Object.keys(savedAt).forEach(k => delete savedAt[k]);
    D.ticks.forEach(r => {
      (tickOf[r.user_id] = tickOf[r.user_id] || {})[r.day] = r.ticks || {};
      if (!savedAt[r.user_id] || r.updated_at > savedAt[r.user_id]) savedAt[r.user_id] = r.updated_at;
    });
    teamId = String(D.team.team_id);
    try { localStorage.setItem('diary-dash-team', teamId); } catch (e) {}
    await testingLoad();
    P = planner(D.plan && D.plan.plan);
    if (!P) { if (view !== 'admins' && view !== 'setup' && !(view === 'testing' && TH)) view = 'squad'; player = null; return render(); }
    pdfLibs().catch(() => {});   // ready before the PDF button is tapped (phones need the tap fresh to share)
    const ws = weeks();
    if (!ws.includes(week)) week = monday(todayIso()) < ws[0] ? ws[0] : ws[ws.length - 1];
    render();
  }

  // ---- Testing tab: only when the diary-tests function answers for this team ----
  async function testingLoad() {
    TH = null;
    try {
      const { data: { session } } = await sb.auth.getSession();
      const r = await fetch(TESTS_FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action: 'history', team: Number(teamId) }) });
      if (!r.ok) throw new Error('not testing');
      const j = await r.json();
      if (!tsLoaded) {
        const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'testing.css?v=20261216u'; document.head.appendChild(css);
        tsLoaded = script('testing.js?v=20261216u');
      }
      await tsLoaded;
      TH = j;
    } catch (e) { TH = null; if (view === 'testing') view = 'squad'; }
  }
  function testingView() {
    shell('<div id="tsroot"></div>');
    window.DashTesting.mount(document.getElementById('tsroot'), TH, { entryUrl: id => `../tests/?team=${encodeURIComponent(teamId)}&day=${id}` });
  }

  // ---- drawing ----
  function centre(html) { $('#app').innerHTML = `<div class="centre"><div class="box">${html}</div></div>`; }

  function shell(body) {
    const tab = (k, l) => `<button class="tab${view === k || (k === 'squad' && view === 'player') ? ' on' : ''}" data-view="${k}">${l}</button>`;
    $('#app').innerHTML = `
      <header class="top"><div class="top-in">
        <img src="../icons/crest-white-edge.png" alt="">
        <div class="tt"><div class="club">Clontarf GAA · Diary dashboard</div>
          ${D.teams.length > 1 ? `<select id="teamsel" class="teamsel" aria-label="Team">${D.teams.map(t => `<option value="${t.team_id}"${t.team_id === D.team.team_id ? ' selected' : ''}>${esc(t.team_name)}</option>`).join('')}</select>` : `<h1>${esc(D.team.team_name)}</h1>`}</div>
        <div class="acts">
          <button class="hbtn wide" id="reload" title="Load the latest"><span aria-hidden="true">↻</span><em>Refresh</em></button>
          ${view === 'admins' || view === 'setup' || view === 'testing' || !P ? '' : '<button class="hbtn" id="pdf" title="Download or share what is on screen as a PDF"><span aria-hidden="true">⤓</span><em>PDF</em></button>'}
          <a class="hbtn wide" href="../" title="Open the diary"><span aria-hidden="true">←</span><em>Diary</em></a>
          <details class="acct"><summary title="${esc(D.me)}" aria-label="Account"><b>${esc((D.me || '?').slice(0, 1).toUpperCase())}</b><span aria-hidden="true">▾</span></summary>
            <div class="menu"><small>Signed in as</small><strong>${esc(D.me)}</strong><a class="mi narrow" href="../">← Open the diary</a><button class="mi narrow" data-refresh="1">↻ Refresh</button><button id="out">Sign out</button></div></details>
        </div>
      </div>
      <nav class="tabs">${tab('squad', 'Squad')}${TH ? tab('testing', 'Testing') : ''}${tab('admins', 'Admins')}<a class="tab" href="${ADMIN}" style="text-decoration:none">Plan admin ↗</a></nav></header>
      <main class="wrap">${msg ? `<p class="msg">${esc(msg)}</p>` : ''}${body}</main>
      <p class="foot">${D.plan ? `Plan published ${esc(short(D.plan.published_at.slice(0, 10)))}${D.plan.published_by ? ' by ' + esc(D.plan.published_by) : ''}. ` : 'No plan published for this team yet. '}Session ticks only; exercise ticks inside a session are not counted.</p>`;
    msg = '';
  }

  function weekNav() {
    const ws = weeks(), i = ws.indexOf(week);
    return `<div class="weeknav">
      <button class="nav" data-week="${ws[i - 1] || ''}" ${i > 0 ? '' : 'disabled'} aria-label="Previous week">‹</button>
      <div><b>${esc(weekLabel(week))}</b><span>${short(week)} to ${short(add(week, 6))}</span></div>
      <button class="nav" data-week="${ws[i + 1] || ''}" ${i < ws.length - 1 ? '' : 'disabled'} aria-label="Next week">›</button>
      ${week !== monday(todayIso()) && ws.includes(monday(todayIso())) ? `<button class="small" data-week="${monday(todayIso())}">This week</button>` : ''}
    </div>`;
  }

  function cell(s, d, t) {
    if (!s.total) return '<td class="c none">–</td>';
    const today = todayIso();
    const cls = s.done === s.total ? 'full' : s.done ? 'part' : d < today ? 'miss' : 'due';
    const tip = s.items.map(x => `${t[x.id] ? '✓' : '·'} ${x.name}`).join('\n');
    return `<td class="c ${cls}" title="${esc(tip)}">${s.done}/${s.total}</td>`;
  }

  // The squad for the shown week, sorted as chosen (the page and the PDF share this).
  function squadData() {
    const rows = D.players.map(p => ({ p, w: weekStat(p, week) }));
    const liftIds = [...new Set(rows.flatMap(r => Object.keys(r.w.lifts)))];
    // Lifts planned this week, so their columns show even before anyone logs.
    for (let i = 0; i < 7; i++) (D.players[0] ? P.items(D.players[0].email, add(week, i)) : []).forEach(x => { if (x.s.track && !liftIds.includes(x.s.track.id)) liftIds.push(x.s.track.id); });
    // Groups: show one group (the one each player is in on the week's first block day).
    const gDay = (() => { for (let i = 0; i < 7; i++) { const d = add(week, i); if (P.blocks.some(b => b.groups && d >= b.from && d <= b.to)) return d; } return null; })();
    rows.forEach(r => { r.g = gDay ? P.groupOf(r.p.email, gDay) : null; });
    if (gDay && groupPick !== 'all') for (let i = rows.length - 1; i >= 0; i--) if (!rows[i].g || String(rows[i].g.id) !== groupPick) rows.splice(i, 1);
    // Sorted by the column header tapped (tap again to flip); blanks always go last.
    const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isNaN(n) ? null : n; };
    const val = r => {
      if (sortBy === 'name') return name(r.p).toLowerCase();
      if (/^d[0-6]$/.test(sortBy)) { const s = r.w.days[+sortBy[1]]; return s.total ? s.done / s.total + s.done / 1000 : null; }
      if (sortBy === 'week') return r.w.total ? r.w.done / r.w.total + r.w.done / 1000 : null;
      if (sortBy === 'bw') return num(r.w.bw);
      if (sortBy.startsWith('lift:')) return num(r.w.lifts[sortBy.slice(5)]);
      if (sortBy === 'saved') return savedAt[r.p.user_id] || null;
      return null;
    };
    const byName = (a, b) => name(a.p).localeCompare(name(b.p));
    rows.sort((a, b) => {
      const x = val(a), y = val(b);
      if (x === null || y === null) return x === y ? byName(a, b) : x === null ? 1 : -1;
      const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
      return c * sortDir || byName(a, b);
    });

    const planned = rows.reduce((a, r) => a + r.w.total, 0), done = rows.reduce((a, r) => a + r.w.done, 0);
    const active = rows.filter(r => r.w.done || r.w.bw || Object.keys(r.w.lifts).length).length;
    const bws = rows.filter(r => r.w.bw).length;
    return { rows, liftIds, planned, done, active, bws, gDay };
  }
  // The chips over the squad table when the week has groups.
  function groupChips(gDay) {
    if (!gDay) return '';
    const bl = P.blocks.find(b => b.groups && gDay >= b.from && gDay <= b.to);
    const count = gid => D.players.filter(p => { const g = P.groupOf(p.email, gDay); return g && g.id === gid; }).length;
    const chip = (k, label, colour, n) => `<button type="button" class="gchip${groupPick === k ? ' on' : ''}" data-group="${esc(k)}"${colour ? ` style="--gc:${esc(colour)}"` : ''}>${colour ? '<i></i>' : ''}${esc(label)} <small>${n}</small></button>`;
    return `<div class="gchips">${chip('all', 'All', '', D.players.length)}${bl.groups.map(id => { const g = D.plan.plan.groups[id]; return g ? chip(String(id), g.name, g.colour, count(id)) : ''; }).join('')}</div>`;
  }

  function squad() {
    const { rows, liftIds, planned, done, active, bws, gDay } = squadData();
    const tile = (n, l) => `<div class="tile"><b>${n}</b><span>${l}</span></div>`;

    // Tap a heading to sort by it; tap again to flip. Numbers start highest first.
    const th = (key, label, cls = '', sub = '') => {
      const on = sortBy === key, arrow = on ? (sortDir === 1 ? '▲' : '▼') : '';
      return `<th class="${cls}${on ? ' sorted' : ''}" aria-sort="${on ? (sortDir === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="sortby" data-sort="${esc(key)}">${label}${arrow ? `<i>${arrow}</i>` : ''}${sub ? `<small>${sub}</small>` : ''}</button></th>`;
    };
    const head = `<tr>${th('name', 'Player', 'nm')}${DOW.map((x, i) => th('d' + i, x, 'c' + (add(week, i) === todayIso() ? ' today' : ''), +add(week, i).slice(8))).join('')}
      ${th('week', 'Week', 'c')}${P.bw ? th('bw', 'Bodyweight') : ''}${liftIds.map(id => th('lift:' + id, esc(liftName(id)))).join('')}${th('saved', 'Last saved')}</tr>`;
    const q = query.trim().toLowerCase();
    const body = rows.map(({ p, w, g }) => {
      const pc = pct(w.done, w.total);
      return `<tr data-player="${esc(p.user_id)}" data-name="${esc(name(p).toLowerCase())}"${q && !name(p).toLowerCase().includes(q) ? ' hidden' : ''}>
        <td class="nm">${g ? `<i class="gdot" style="background:${esc(g.colour)}" title="${esc(g.name)} group"></i>` : ''}<b>${esc(name(p))}</b>${p.medical_notes ? ' <span class="flag" title="Has injury or medical notes">✚</span>' : ''}</td>
        ${w.days.map(s => cell(s, s.d, ticks(p, s.d))).join('')}
        <td class="c wk"><b>${w.done}/${w.total}</b>${pc !== null ? `<div class="bar"><i style="width:${pc}%"></i></div>` : ''}</td>
        ${P.bw ? `<td>${w.bw ? esc(w.bw) + ' kg' : '<span class="muted">–</span>'}</td>` : ''}
        ${liftIds.map(id => `<td>${w.lifts[id] ? esc(w.lifts[id]) : '<span class="muted">–</span>'}</td>`).join('')}
        <td class="muted">${esc(ago(savedAt[p.user_id]))}</td></tr>`;
    }).join('');

    shell(`${weekNav()}
      <div class="tiles">${tile(D.players.length, 'players signed up')}${tile(active, 'logged something this week')}${tile(planned ? pct(done, planned) + '%' : '–', `sessions ticked (${done} of ${planned})`)}${P.bw ? tile(bws, 'Monday bodyweights') : ''}</div>
      <section class="card">
        <div class="ch"><h2>Squad this week</h2>
          ${D.players.length ? `<label class="search"><span aria-hidden="true">⌕</span><input id="q" type="search" placeholder="Search by name" aria-label="Search players by name" value="${esc(query)}" autocomplete="off"></label>` : ''}</div>
        ${groupChips(gDay)}
        ${D.players.length ? `<div class="scroll"><table class="grid">${head}${body}</table></div>
        <p class="muted nomatch" id="nomatch"${q && !rows.some(r => name(r.p).toLowerCase().includes(q)) ? '' : ' hidden'}>No player matches “<span>${esc(query)}</span>”.</p>
        <p class="legend"><span class="c full">all done</span><span class="c part">some done</span><span class="c miss">none, day passed</span><span class="c due">to do</span> Tap a player for their history. Tap a column heading to sort.</p>`
        : '<p class="muted">No players have signed in to the diary yet.</p>'}
      </section>`);
  }

  function playerData(p) {
    const stats = weeks().filter(m => m <= monday(todayIso())).map(m => ({ m, w: weekStat(p, m) }));
    return { stats, liftIds: [...new Set(stats.flatMap(s => Object.keys(s.w.lifts)))], w: weekStat(p, week) };
  }

  function playerView() {
    const p = player;
    const { stats, liftIds, w } = playerData(p);
    const info = [['Email', p.email], ['Phone', p.phone], ['Date of birth', p.date_of_birth], ['Emergency contact', [p.emergency_name, p.emergency_phone].filter(Boolean).join(' · ')], ['Joined the diary', p.created_at && short(p.created_at.slice(0, 10))]]
      .filter(([, v]) => v).map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('');
    const days = w.days.filter(s => s.total).map(s => {
      const t = ticks(p, s.d);
      return `<li><span class="dd">${DOW[dow(s.d) - 1]} ${+s.d.slice(8)}</span><span>${s.items.map(x => `<span class="chip ${t[x.id] ? 'yes' : s.d < todayIso() ? 'no' : ''}">${t[x.id] ? '✓' : '○'} ${esc(x.name)}</span>`).join('')}</span></li>`;
    }).join('');

    shell(`<p class="back"><button type="button" class="small" data-back="1">← All players</button></p>
      <section class="card"><h2>${esc(name(p))}</h2><div class="info">${info}</div>
        ${p.medical_notes ? `<div class="med"><span>Injuries or medical notes</span><p>${esc(p.medical_notes)}</p></div>` : ''}</section>
      <section class="card"><h2>Week by week</h2>
        ${stats.length ? `<div class="scroll"><table class="grid hist"><tr><th class="nm">Week</th><th class="c">Sessions</th>${P.bw ? '<th>Bodyweight</th>' : ''}${liftIds.map(id => `<th>${esc(liftName(id))}</th>`).join('')}</tr>
        ${stats.slice().reverse().map(({ m, w }) => { const pc = pct(w.done, w.total); return `<tr data-week="${m}" class="${m === week ? 'on' : ''}"><td class="nm"><b>${esc(weekLabel(m))}</b><small>${short(m)}</small></td>
          <td class="c wk"><b>${w.done}/${w.total}</b>${pc !== null ? `<div class="bar"><i style="width:${pc}%"></i></div>` : ''}</td>
          ${P.bw ? `<td>${w.bw ? esc(w.bw) + ' kg' : '<span class="muted">–</span>'}</td>` : ''}
          ${liftIds.map(id => `<td>${w.lifts[id] ? esc(w.lifts[id]) : '<span class="muted">–</span>'}</td>`).join('')}</tr>`; }).join('')}</table></div>`
        : '<p class="muted">The plan has not started yet.</p>'}
      </section>
      <section class="card">${weekNav()}<ul class="daylist">${days || '<li class="muted">Nothing planned this week.</li>'}</ul></section>`);
  }

  function adminsView() {
    const row = a => `<li><span><b>${esc(a.email)}</b><small>${[a.all ? 'every team' : '', a.added_by && a.added_by !== 'setup' ? 'added by ' + esc(a.added_by) : ''].filter(Boolean).join(' · ')}</small></span>
        ${a.email === D.me ? '<span class="muted">you</span>' : a.all && !D.all_teams ? '' : `<button class="small danger" data-remove="${a.id}" data-email="${esc(a.email)}">Remove</button>`}</li>`;
    shell(`<section class="card"><h2>Admins for ${esc(D.team.team_name)}</h2>
      <p class="muted">These people can sign in here and see this team's diaries. They sign in with the CoachSmart login for the email below.</p>
      <ul class="admins">${D.admins.filter(a => !a.all).map(row).join('') || '<li class="muted">No admins just for this team yet.</li>'}</ul>
      <form id="add" class="add"><input name="email" type="email" placeholder="coach@email.com" required>
        ${D.all_teams ? '<label class="all"><input type="checkbox" name="all"> Every team</label>' : ''}<button class="btn" type="submit">Add admin</button></form>
    </section>
    <section class="card"><h2>Admins for every team</h2><ul class="admins">${D.admins.filter(a => a.all).map(row).join('')}</ul></section>`);
  }

  // ---- Set up: moved to the diary admin webpage (../admin/) ----
  function setupView() { location.replace(ADMIN); }

  function render() {
    if (view === 'setup') return setupView();
    if (view === 'testing' && TH) return testingView();
    if (D.team.juvenile && view !== 'admins') return shell(`<section class="card"><h2>Juvenile team: information only</h2><p class="muted">${esc(D.team.team_name)} is a juvenile team, so players use the diary to see their plan and nothing they do is recorded. Ticks stay on each player's own phone and no player details are collected. ${D.plan ? `Plan published ${esc(short(D.plan.published_at.slice(0, 10)))}${D.plan.published_by ? ' by ' + esc(D.plan.published_by) : ''}.` : 'No plan published for this team yet.'}</p></section>`);
    if (!P && view !== 'admins') return shell(`<section class="card"><h2>No plan yet</h2><p class="muted">Nothing has been published for ${esc(D.team.team_name)} yet: build and publish it on the <a href="${ADMIN}">diary admin page</a>. ${D.players.length} player(s) have signed in to the diary.</p></section>`);
    if (view === 'player' && player) playerView();
    else if (view === 'admins') adminsView();
    else { view = 'squad'; squad(); }
  }


  // ---- PDF download (squad week, or the player page) ----
  const PDF_LIBS = ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
    'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'];
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load the PDF maker. Check your signal.')); document.head.appendChild(s); });
  let crest = null;
  let libs = null;
  function pdfLibs() {
    libs = libs || (async () => {
      if (!window.jspdf) { await script(PDF_LIBS[0]); await script(PDF_LIBS[1]); }
      try {
        const blob = await (await fetch('../icons/crest-white-edge.png')).blob();
        crest = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
      } catch (e) { crest = ''; }
    })().catch(e => { libs = null; throw e; });
    return libs;
  }
  const NAVY = [27, 58, 107], RED = [237, 27, 46], GREY = [91, 100, 120];
  const FILL = { full: [[223, 243, 230], [47, 133, 90]], part: [[252, 239, 214], [183, 121, 31]], miss: [[251, 227, 229], [198, 16, 31]] };
  const dash = v => v || '–';
  const stamp = () => { const n = new Date(); return `${n.getDate()} ${MON[n.getMonth()]} ${n.getFullYear()}, ${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; };
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function pdfHeader(doc, title, sub) {
    const W = doc.internal.pageSize.getWidth();
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 26, 'F');
    doc.setFillColor(...RED); doc.rect(0, 26, W, 1.6, 'F');
    let x = 12;
    if (crest) { try { doc.addImage(crest, 'PNG', 10, 4, 18, 18); x = 32; } catch (e) {} }
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(`CLONTARF GAA · ${D.team.team_name.toUpperCase()} · DIARY`, x, 10);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(title, x, 18);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(sub, W - 10, 18, { align: 'right' });
    doc.setTextColor(...GREY); doc.setFontSize(8);
    return 36;
  }
  function pdfFooter(doc) {
    const n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(...GREY);
      doc.text(`Made ${stamp()} by ${D.me}. Confidential: player details for coaches only.`, 10, H - 6);
      doc.text(`Page ${i} of ${n}`, W - 10, H - 6, { align: 'right' });
    }
  }
  const table = (doc, opts) => doc.autoTable({
    theme: 'grid', margin: { left: 10, right: 10 },
    styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: [227, 231, 240], lineWidth: 0.2, textColor: [27, 35, 51] },
    headStyles: { fillColor: [238, 241, 247], textColor: GREY, fontStyle: 'bold', fontSize: 7.5 },
    ...opts
  });
  function dayClass(s, d) {
    if (!s.total) return '';
    return s.done === s.total ? 'full' : s.done ? 'part' : d < todayIso() ? 'miss' : '';
  }
  function colour(cls) {
    return data => { const c = cls(data); if (c && FILL[c]) { data.cell.styles.fillColor = FILL[c][0]; data.cell.styles.textColor = FILL[c][1]; data.cell.styles.fontStyle = 'bold'; } };
  }

  function squadPdf(doc) {
    const { rows, liftIds, planned, done, active, bws } = squadData();
    let y = pdfHeader(doc, 'Squad · ' + weekLabel(week), `${short(week)} to ${short(add(week, 6))} ${add(week, 6).slice(0, 4)}`);
    doc.setFontSize(10); doc.setTextColor(27, 35, 51);
    doc.text(`${D.players.length} players signed up  ·  ${active} logged something this week  ·  ${planned ? pct(done, planned) : 0}% of sessions ticked (${done} of ${planned})${P.bw ? `  ·  ${bws} Monday bodyweights` : ''}`, 10, y);
    const dayCols = DOW.map((x, i) => `${x} ${+add(week, i).slice(8)}`);
    table(doc, {
      startY: y + 4,
      head: [['Player', ...dayCols, 'Week', ...(P.bw ? ['Bodyweight'] : []), ...liftIds.map(liftName), 'Last saved']],
      body: rows.map(({ p, w }) => [name(p) + (p.medical_notes ? ' +' : ''), ...w.days.map(s => s.total ? `${s.done}/${s.total}` : '–'),
        `${w.done}/${w.total}${w.total ? ` (${pct(w.done, w.total)}%)` : ''}`, ...(P.bw ? [w.bw ? w.bw + ' kg' : '–'] : []), ...liftIds.map(id => dash(w.lifts[id])), ago(savedAt[p.user_id]) || '–']),
      columnStyles: Object.fromEntries([...DOW.map((_, i) => [i + 1, { halign: 'center' }]), [8, { halign: 'center', fontStyle: 'bold' }], [0, { fontStyle: 'bold' }]]),
      didParseCell: colour(d => d.section === 'body' && d.column.index >= 1 && d.column.index <= 7 ? dayClass(rows[d.row.index].w.days[d.column.index - 1], add(week, d.column.index - 1)) : '')
    });
    doc.setFontSize(7.5); doc.setTextColor(...GREY);
    doc.text('Sessions ticked of sessions planned each day. Green all done, amber some done, red none on a day that has passed. + has injury or medical notes.', 10, doc.lastAutoTable.finalY + 5);
    return `${slug(D.team.team_name)}-diary-squad-${week}.pdf`;
  }

  function playerPdf(doc, p) {
    const { stats, liftIds, w } = playerData(p);
    let y = pdfHeader(doc, name(p), 'Player report');
    const info = [['Email', p.email], ['Phone', p.phone], ['Date of birth', p.date_of_birth], ['Emergency contact', [p.emergency_name, p.emergency_phone].filter(Boolean).join(' · ')], ['Joined the diary', p.created_at && short(p.created_at.slice(0, 10))]].filter(([, v]) => v);
    table(doc, { startY: y, theme: 'plain', body: info, styles: { fontSize: 9.5, cellPadding: 1.2 }, columnStyles: { 0: { textColor: GREY, cellWidth: 40 }, 1: { fontStyle: 'bold' } } });
    y = doc.lastAutoTable.finalY + 3;
    if (p.medical_notes) {
      table(doc, { startY: y, head: [['Injuries or medical notes']], body: [[p.medical_notes]], headStyles: { fillColor: FILL.miss[0], textColor: FILL.miss[1], fontSize: 8 }, styles: { fontSize: 9.5 } });
      y = doc.lastAutoTable.finalY + 3;
    }
    doc.setFontSize(11); doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.text('Week by week', 10, y + 5); doc.setFont('helvetica', 'normal');
    const hist = stats.slice().reverse();
    table(doc, {
      startY: y + 8,
      head: [['Week', 'Starts', 'Sessions', ...(P.bw ? ['Bodyweight'] : []), ...liftIds.map(liftName)]],
      body: hist.length ? hist.map(({ m, w }) => [weekLabel(m), short(m), `${w.done}/${w.total}${w.total ? ` (${pct(w.done, w.total)}%)` : ''}`, ...(P.bw ? [w.bw ? w.bw + ' kg' : '–'] : []), ...liftIds.map(id => dash(w.lifts[id]))])
        : [['The plan has not started yet.', '', '', '']],
      columnStyles: { 2: { halign: 'center' } },
      didParseCell: colour(d => { if (d.section !== 'body' || d.column.index !== 2 || !hist[d.row.index]) return ''; const x = hist[d.row.index].w; return x.total ? (x.done === x.total ? 'full' : x.done ? 'part' : hist[d.row.index].m < monday(todayIso()) ? 'miss' : '') : ''; })
    });
    y = doc.lastAutoTable.finalY;
    doc.setFontSize(11); doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.text(`${weekLabel(week)} · ${short(week)} to ${short(add(week, 6))}`, 10, y + 9); doc.setFont('helvetica', 'normal');
    const t = d => ticks(p, d);
    const days = w.days.filter(s => s.total);
    const lines = days.flatMap(s => s.items.map((x, i) => ({ s, x, ok: !!t(s.d)[x.id], first: i === 0 })));
    table(doc, {
      startY: y + 12,
      head: [['Day', 'Session', 'Done']],
      body: lines.length ? lines.map(l => [l.first ? `${DOW[dow(l.s.d) - 1]} ${+l.s.d.slice(8)}` : '', l.x.name, l.ok ? 'Yes' : l.s.d < todayIso() ? 'No' : 'Not yet']) : [['', 'Nothing planned this week.', '']],
      columnStyles: { 0: { cellWidth: 24, fontStyle: 'bold' }, 2: { cellWidth: 24, halign: 'center' } },
      didParseCell: colour(d => d.section === 'body' && d.column.index === 2 && lines[d.row.index] ? (lines[d.row.index].ok ? 'full' : lines[d.row.index].s.d < todayIso() ? 'miss' : '') : '')
    });
    return `${slug(D.team.team_name)}-diary-${slug(name(p))}-${week}.pdf`;
  }

  // Phones and tablets get the share sheet (Save to Files, WhatsApp, Mail...);
  // computers download the file as before.
  const touch = () => matchMedia('(pointer: coarse)').matches || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  async function pdf() {
    await pdfLibs();
    const playerPage = view === 'player' && player;
    const doc = new window.jspdf.jsPDF({ orientation: playerPage ? 'portrait' : 'landscape', unit: 'mm', format: 'a4' });
    const filename = playerPage ? playerPdf(doc, player) : squadPdf(doc);
    pdfFooter(doc);
    const title = playerPage ? `${name(player)} · diary report` : `${D.team.team_name} diary · ${weekLabel(week)}`;
    const blob = doc.output('blob');
    const file = new File([blob], filename, { type: 'application/pdf' });
    let canShare = false;
    try { canShare = touch() && !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
    if (canShare) {
      const r = await share(file, title);
      if (r === 'done') return;
      // The phone wants a fresh tap before it opens the share sheet (it can lapse while
      // the PDF is made): offer a button for it, with Open as a fallback.
      if (r === 'tap') return shareSheet(file, title, blob);
    }
    download(blob, filename);
  }
  async function share(file, title) {
    try {
      // navigator.share can hang inside some in-app browsers, so cap the wait.
      await Promise.race([navigator.share({ title, files: [file] }), new Promise((_, no) => setTimeout(() => no(new Error('ShareTimeout')), 15000))]);
      return 'done';
    } catch (e) {
      if (e.name === 'AbortError') return 'done';      // they closed the share sheet
      if (e.name === 'NotAllowedError') return 'tap';
      console.warn('Share failed', e);
      return 'fail';
    }
  }
  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function shareSheet(file, title, blob) {
    const box = document.createElement('div');
    box.className = 'sheet';
    box.innerHTML = `<div class="sheet-in"><b>Your PDF is ready</b><span>${esc(file.name)}</span>
      <button class="btn" data-act="share">Share PDF</button><button class="small" data-act="open">Open PDF</button><button class="link-dark" data-act="close">Close</button></div>`;
    document.body.appendChild(box);
    box.addEventListener('click', async e => {
      const act = e.target.dataset && e.target.dataset.act;
      if (act === 'share') { const r = await share(file, title); if (r === 'fail') download(blob, file.name); box.remove(); }
      if (act === 'open') { window.open(URL.createObjectURL(blob), '_blank'); box.remove(); }
      if (act === 'close' || e.target === box) box.remove();
    });
  }

  // ---- sign in ----
  function signIn(err = '') {
    centre(`<img src="../icons/crest-white-edge.png" alt="" class="crest">
      <h2>Diary dashboard</h2><p class="muted">For diary admins. Sign in with your CoachSmart email and password.</p>
      ${err ? `<p class="err">${esc(err)}</p>` : ''}
      <form id="signin"><label>Email<input name="email" type="email" autocomplete="email" required></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn" type="submit">Sign in</button></form>`);
  }

  // ---- events ----
  document.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, b = f.querySelector('button[type=submit]');
    if (f.id === 'signin') {
      b.disabled = true; b.textContent = 'Signing in…';
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      if (error) signIn(/invalid/i.test(error.message) ? 'That email and password did not match a CoachSmart account.' : error.message);
    }
    if (f.id === 'add') {
      b.disabled = true;
      try { D.admins = (await call({ action: 'admin_add', email: f.email.value, all: !!(f.all && f.all.checked) })).admins; msg = 'Added. They can sign in here now.'; }
      catch (err) { msg = err.message; }
      render();
    }
  });
  document.addEventListener('click', async e => {
    const t = e.target;
    const ac = document.querySelector('details.acct[open]'); if (ac && !t.closest('details.acct')) ac.open = false;
    if (t.closest('#out')) { await sb.auth.signOut(); location.reload(); return; }
    if (t.closest('#retry') || t.closest('#reload') || t.closest('[data-refresh]')) { load(); return; }
    const pb = t.closest('#pdf');
    if (pb) {
      pb.disabled = true; pb.querySelector('em').textContent = 'Making PDF…';
      try { await pdf(); } catch (err) { console.error(err); alert('Could not make the PDF: ' + err.message); }
      pb.disabled = false; pb.querySelector('em').textContent = 'PDF';
      return;
    }
    if (t.closest('[data-back]')) { closePlayer(); return; }
    const gp = t.closest('[data-group]'); if (gp) { groupPick = gp.dataset.group; render(); return; }
    const so = t.closest('[data-sort]');
    if (so) { const k = so.dataset.sort; if (sortBy === k) sortDir = -sortDir; else { sortBy = k; sortDir = k === 'name' ? 1 : -1; } render(); return; }
    const v = t.closest('[data-view]'); if (v) { if (view === 'player' && history.state && history.state.dashPlayer) history.back(); view = v.dataset.view; player = null; render(); return; }
    const w = t.closest('[data-week]'); if (w && w.dataset.week) { week = w.dataset.week; render(); return; }
    const pr = t.closest('[data-player]');
    if (pr) { openPlayer(pr.dataset.player); return; }
    const rm = t.closest('[data-remove]');
    if (rm && confirm(`Remove ${rm.dataset.email} as a diary admin?`)) {
      try { D.admins = (await call({ action: 'admin_remove', id: +rm.dataset.remove })).admins; } catch (err) { msg = err.message; }
      render();
    }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'teamsel') { teamId = e.target.value; player = null; if (view === 'player') view = 'squad'; week = monday(todayIso()); load(); }
  });

  // Name search: hide rows as you type (no redraw, so the box keeps focus).
  document.addEventListener('input', e => {
    if (e.target.id !== 'q') return;
    query = e.target.value;
    const q = query.trim().toLowerCase();
    let any = false;
    document.querySelectorAll('tr[data-name]').forEach(tr => { const hit = !q || tr.dataset.name.includes(q); tr.hidden = !hit; any = any || hit; });
    const nm = document.getElementById('nomatch');
    if (nm) { nm.hidden = any; nm.querySelector('span').textContent = query; }
  });

  // Opening a player is a step inside the page: the browser or phone Back button,
  // and the ← All players button, both come back to the squad where you were.
  let squadScroll = 0;
  function openPlayer(id) {
    const p = D.players.find(x => x.user_id === id);
    if (!p) return;
    squadScroll = window.scrollY;
    player = p; view = 'player';
    history.pushState({ dashPlayer: id }, '');
    render(); window.scrollTo(0, 0);
  }
  function closePlayer() {
    if (history.state && history.state.dashPlayer) { history.back(); return; }   // popstate draws the squad
    showSquad();
  }
  function showSquad() { player = null; view = 'squad'; render(); window.scrollTo(0, squadScroll); }
  window.addEventListener('popstate', () => { if (view === 'player') showSquad(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && view === 'player') closePlayer(); });

  async function boot() {
    if (!window.supabase) await new Promise(r => { const s = document.createElement('script'); s.src = SDK; s.onload = s.onerror = r; document.head.appendChild(s); });
    if (!window.supabase) return centre('<p class="err">Could not load the sign-in. Please refresh.</p>');
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    let started = false;
    sb.auth.onAuthStateChange((ev, session) => {
      if (session && session.user && !started) { started = true; load(); }
    });
    const { data: { session } } = await sb.auth.getSession();
    if (!session) signIn();
  }
  boot();
})();
