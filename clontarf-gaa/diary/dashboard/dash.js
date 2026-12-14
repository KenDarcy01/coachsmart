// Club diary · coach dashboard. Sign in with CoachSmart; the diary-dashboard edge
// function only answers diary admins, for the teams they cover. Works out each
// player's planned sessions the same way the diary does (the team's published plan),
// then shows what they ticked and the numbers they logged. One team at a time.
(function () {
  const SUPABASE_URL = 'https://gyfporsbdftvtakdvukt.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.43.4/dist/umd/supabase.min.js';
  const FN = SUPABASE_URL + '/functions/v1/diary-dashboard';
  const SETUP_FN = SUPABASE_URL + '/functions/v1/diary-sheet-publish';   // the Set up tab's wizard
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
      Object.values(pub.sessions || {}).forEach(s => { if (s.track) lifts[s.track.id] = s.track.n; });
      const slot = x => {
        if (x.kind === 'rest' || !x.code) return { kind: 'rest' };
        const s = pub.sessions[x.code];
        return s ? { kind: s.kind, s } : null;
      };
      return {
        blocks, lifts, bw: !!(pub.bodyweight || blocks.some(b => b.bodyweight)),
        items(email, d) {
          const mine = (own[email] || {})[d];
          const inBlock = blocks.some(b => d >= b.from && d <= b.to);
          const slots = inBlock ? ((mine && mine.slots) || (pub.days || {})[d] || []).map(slot).filter(Boolean) : [];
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
  let view = location.hash === '#setup' ? 'setup' : location.hash === '#testing' ? 'testing' : 'squad', TH = null, tsLoaded = null, week = monday(todayIso()), sortBy = 'name', player = null, msg = '';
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
      Object.keys(t).forEach(k => { if (k.startsWith('lift:') && typeof t[k] === 'string') lifts[k.slice(5)] = t[k]; });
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
        const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'testing.css?v=20261214d'; document.head.appendChild(css);
        tsLoaded = script('testing.js?v=20261214d');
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
    const tab = (k, l) => `<button class="tab${view === k ? ' on' : ''}" data-view="${k}">${l}</button>`;
    $('#app').innerHTML = `
      <header class="top"><div class="top-in">
        <img src="../../images/clontarf-crest.png" alt="">
        <div class="tt"><div class="club">Clontarf GAA · Diary dashboard</div>
          ${D.teams.length > 1 ? `<select id="teamsel" class="teamsel" aria-label="Team">${D.teams.map(t => `<option value="${t.team_id}"${t.team_id === D.team.team_id ? ' selected' : ''}>${esc(t.team_name)}</option>`).join('')}</select>` : `<h1>${esc(D.team.team_name)}</h1>`}</div>
        <div class="me"><span>${esc(D.me)}</span><a class="link" href="../">← Diary</a> <button class="link" id="out">Sign out</button></div>
      </div>
      <nav class="tabs">${tab('squad', 'Squad')}${player ? tab('player', esc(name(player))) : ''}${TH ? tab('testing', 'Testing') : ''}${tab('admins', 'Admins')}${tab('setup', 'Set up')}<button class="tab" id="reload" title="Load the latest">↻ Refresh</button>${view === 'admins' || view === 'setup' || view === 'testing' || !P ? '' : '<button class="tab" id="pdf" title="Download or share what is on screen as a PDF">⤓ PDF</button>'}</nav></header>
      <main class="wrap">${msg ? `<p class="msg">${esc(msg)}</p>` : ''}${body}</main>
      <p class="foot">${D.plan ? `Plan published from the club sheet ${esc(short(D.plan.published_at.slice(0, 10)))}${D.plan.published_by ? ' by ' + esc(D.plan.published_by) : ''}. ` : 'No plan published for this team yet. '}Session ticks only; exercise ticks inside a session are not counted.</p>`;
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
    const sorters = {
      name: (a, b) => name(a.p).localeCompare(name(b.p)),
      done: (a, b) => (pct(b.w.done, b.w.total) ?? -1) - (pct(a.w.done, a.w.total) ?? -1) || sorters.name(a, b),
      least: (a, b) => (pct(a.w.done, a.w.total) ?? 101) - (pct(b.w.done, b.w.total) ?? 101) || sorters.name(a, b),
      recent: (a, b) => String(savedAt[b.p.user_id] || '').localeCompare(String(savedAt[a.p.user_id] || ''))
    };
    rows.sort(sorters[sortBy]);

    const planned = rows.reduce((a, r) => a + r.w.total, 0), done = rows.reduce((a, r) => a + r.w.done, 0);
    const active = rows.filter(r => r.w.done || r.w.bw || Object.keys(r.w.lifts).length).length;
    const bws = rows.filter(r => r.w.bw).length;
    return { rows, liftIds, planned, done, active, bws };
  }

  function squad() {
    const { rows, liftIds, planned, done, active, bws } = squadData();
    const tile = (n, l) => `<div class="tile"><b>${n}</b><span>${l}</span></div>`;

    const head = `<tr><th class="nm">Player</th>${DOW.map((x, i) => `<th class="c${add(week, i) === todayIso() ? ' today' : ''}">${x}<small>${+add(week, i).slice(8)}</small></th>`).join('')}
      <th class="c">Week</th>${P.bw ? '<th>Bodyweight</th>' : ''}${liftIds.map(id => `<th>${esc(liftName(id))}</th>`).join('')}<th>Last saved</th></tr>`;
    const body = rows.map(({ p, w }) => {
      const pc = pct(w.done, w.total);
      return `<tr data-player="${esc(p.user_id)}">
        <td class="nm"><b>${esc(name(p))}</b>${p.medical_notes ? ' <span class="flag" title="Has injury or medical notes">✚</span>' : ''}</td>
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
          <label class="sort">Sort <select id="sort">
            ${[['name', 'Name'], ['done', 'Most done'], ['least', 'Least done'], ['recent', 'Last saved']].map(([k, l]) => `<option value="${k}"${sortBy === k ? ' selected' : ''}>${l}</option>`).join('')}
          </select></label></div>
        ${D.players.length ? `<div class="scroll"><table class="grid">${head}${body}</table></div>
        <p class="legend"><span class="c full">all done</span><span class="c part">some done</span><span class="c miss">none, day passed</span><span class="c due">to do</span> Tap a player for their history.</p>`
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

    shell(`<section class="card"><h2>${esc(name(p))}</h2><div class="info">${info}</div>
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

  // ---- Set up: the team setup wizard (../wizard/), saved straight to the diary ----
  let wizardLoaded = null;
  function wizardFiles() {
    if (wizardLoaded) return wizardLoaded;
    const v = '20261214e';
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '../wizard/wizard.css?v=' + v; document.head.appendChild(css);
    return (wizardLoaded = script('../wizard/steps.js?v=' + v).then(() => Promise.all([script('../wizard/wizard.js?v=' + v), script('../wizard/library.js?v=' + v)])));
  }
  async function setupCall(body) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) throw new Error('Please sign in');
    const r = await fetch(SETUP_FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 422 || (r.ok && j)) return j;
    throw new Error(j.error || 'Something went wrong');
  }
  let setupPart = 'teams', demoOK = null;
  function setupView() {
    const parts = [['teams', 'Teams'], ['library', 'Library: exercises, tests, sessions']].concat(demoOK ? [['demo', 'Demo data']] : []);
    shell(`<section class="card wizard-card"><div class="wz-tabs">${parts.map(([k, l]) => `<button type="button" class="tab-mini${setupPart === k ? ' on' : ''}" data-setup="${k}">${l}</button>`).join('')}</div><div id="wzroot"><p class="muted">Loading…</p></div></section>`);
    // Demo data is for admins of every team; the tab appears only once the server says so.
    if (demoOK === null) setupCall({ action: 'demo_load' }).then(j => { demoOK = j; if (view === 'setup') setupView(); }).catch(() => { demoOK = false; });
    if (setupPart === 'demo' && demoOK) return demoView();
    wizardFiles().then(() => {
      const el = document.getElementById('wzroot');
      if (!el || !window.DiaryWizard || !window.DiaryLibrary) return;
      if (setupPart === 'library') window.DiaryLibrary.mount(el, {
        load: () => setupCall({ action: 'library_load' }),
        save: lib => setupCall({ action: 'library_save', lib }),
        handBack: () => setupCall({ action: 'library_hand_back' }),
      });
      else window.DiaryWizard.mount(el, {
        load: () => setupCall({ action: 'wizard_load' }),
        loadTeam: t => setupCall({ action: 'wizard_team', team: t.team_id }),
        save: (setup, publish) => setupCall({ action: 'wizard_save', team: setup.team_id, setup }),
        handBack: t => setupCall({ action: 'wizard_hand_back', team: t.team_id }),
      });
    }).catch(() => { const el = document.getElementById('wzroot'); if (el) el.innerHTML = '<p class="err">Could not load the wizard. Check your signal and try again.</p>'; });
  }

  // Demo testing data: made-up players for a team, removable in one go.
  function demoView() {
    const el = document.getElementById('wzroot');
    const ts = demoOK.teams || [], any = ts.some(t => t.demo);
    el.innerHTML = `<h2>Demo testing data</h2>
      <p class="muted">Made-up players with three months of finished test days and three months planned, so you can see testing working. The made-up players are never added to any CoachSmart team, so no team list, attendance or count shows them. Only coaches and diary admins see a demo team's testing, and the sheet's Publish leaves it alone until you remove the demo data.</p>
      <table class="demo-t"><thead><tr><th>Team</th><th>Demo data</th><th></th></tr></thead><tbody>${ts.map(t => `<tr><td>${esc(t.team_name)}</td><td>${t.demo ? `${t.demo.players} made-up players (${esc(t.demo.level)})` : t.juvenile ? '<span class="muted">Juvenile: not allowed</span>' : t.testing ? '<span class="muted">Has real testing</span>' : '<span class="muted">None</span>'}</td><td>${!t.demo && !t.juvenile && !t.testing ? `<select data-demolevel="${t.team_id}"><option value="senior">Senior numbers</option><option value="junior">Junior numbers</option></select> <button type="button" class="small" data-demoadd="${t.team_id}">Add demo data</button>` : ''}</td></tr>`).join('')}</tbody></table>
      ${any ? '<p><button type="button" class="btn danger" data-democlear="1">Remove all demo data</button></p><p class="muted">Removes every made-up player, their results and the demo test days and tests, for every team. Real data is not touched.</p>' : ''}`;
  }
  async function demoAction(body, busyEl) {
    if (busyEl) { busyEl.disabled = true; busyEl.textContent = 'Working…'; }
    try {
      const j = await setupCall(body);
      if (j && j.ok === false) msg = j.error || 'That did not work';
      else msg = body.action === 'demo_clear' ? `Demo data removed: ${j.players} made-up players from ${j.teams} team(s).` : `Demo data added: ${j.players} made-up players, ${j.results} results.`;
      demoOK = await setupCall({ action: 'demo_load' });
    } catch (e) { msg = e.message; }
    setupView();
  }

  function render() {
    if (view === 'setup') return setupView();
    if (view === 'testing' && TH) return testingView();
    if (D.team.juvenile && view !== 'admins') return shell(`<section class="card"><h2>Juvenile team: information only</h2><p class="muted">${esc(D.team.team_name)} is a juvenile team, so players use the diary to see their plan and nothing they do is recorded. Ticks stay on each player's own phone and no player details are collected. ${D.plan ? `Plan published from the club sheet ${esc(short(D.plan.published_at.slice(0, 10)))}${D.plan.published_by ? ' by ' + esc(D.plan.published_by) : ''}.` : 'No plan published for this team yet.'}</p></section>`);
    if (!P && view !== 'admins') return shell(`<section class="card"><h2>No plan yet</h2><p class="muted">Nothing has been published for ${esc(D.team.team_name)} from the club sheet yet. ${D.players.length} player(s) have signed in to the diary.</p></section>`);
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
        const blob = await (await fetch('../../images/clontarf-crest.png')).blob();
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
    centre(`<img src="../../images/clontarf-crest.png" alt="" class="crest">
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
    if (t.closest('#out')) { await sb.auth.signOut(); location.reload(); return; }
    if (t.closest('#retry') || t.closest('#reload')) { load(); return; }
    const pb = t.closest('#pdf');
    if (pb) {
      pb.disabled = true; pb.textContent = 'Making PDF…';
      try { await pdf(); } catch (err) { console.error(err); alert('Could not make the PDF: ' + err.message); }
      pb.disabled = false; pb.textContent = '⤓ PDF';
      return;
    }
    const sp = t.closest('[data-setup]'); if (sp) { setupPart = sp.dataset.setup; render(); return; }
    const da = t.closest('[data-demoadd]');
    if (da) { const lv = document.querySelector(`[data-demolevel="${da.dataset.demoadd}"]`); demoAction({ action: 'demo_seed', team: +da.dataset.demoadd, level: lv ? lv.value : 'senior' }, da); return; }
    if (t.closest('[data-democlear]')) { if (confirm('Remove all demo testing data? Real data is not touched.')) demoAction({ action: 'demo_clear' }, t.closest('[data-democlear]')); return; }
    const v = t.closest('[data-view]'); if (v) { view = v.dataset.view; render(); return; }
    const w = t.closest('[data-week]'); if (w && w.dataset.week) { week = w.dataset.week; render(); return; }
    const pr = t.closest('[data-player]');
    if (pr) { player = D.players.find(p => p.user_id === pr.dataset.player); view = 'player'; render(); window.scrollTo(0, 0); return; }
    const rm = t.closest('[data-remove]');
    if (rm && confirm(`Remove ${rm.dataset.email} as a diary admin?`)) {
      try { D.admins = (await call({ action: 'admin_remove', id: +rm.dataset.remove })).admins; } catch (err) { msg = err.message; }
      render();
    }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'sort') { sortBy = e.target.value; render(); }
    if (e.target.id === 'teamsel') { teamId = e.target.value; player = null; if (view === 'player') view = 'squad'; week = monday(todayIso()); load(); }
  });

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
