// Diary admin, step by step (2026-12-22, Ken: "more sequential and clear", players in groups;
// then "dummy proof": the guided build). A fork of admin.js on the same data and edge function.
//   #overview   the block's home: the whole block on one page, and what is left to do
//   #block #sessions #groups #programmes #testing #publish
//               the guided build: one question per screen, Back / Save and continue at the
//               bottom (Dates, Sessions and what's in each, Groups, The week, Test days, Send)
//   #library    the club's exercises, tests and batteries      #during  changes and notes
// The old layout (admin/index.html) still works on the same data.
// Club diary admin webpage. Sign in with CoachSmart; the diary-admin edge function
// answers diary admins only, for the teams they cover in one club.
//
// Pages (hash): #programmes  a team's blocks: dates, weekly pattern, Ready to publish
//               #sessions    a block's sessions as a grid: exercises down, weeks across
//               #exercises   the club's exercise list
//               #testing     tests, batteries, test days (only where testing applies)
//               #changes     one-off swaps on a calendar of the block, notes and events
//               #preview     the player's diary as it will look, then Publish
// Every item saves on its own (Save on the page, or in its popup). Players see nothing
// new until the team is published from Preview. Nothing here is specific to one club.
(function () {
  const SUPABASE_URL = 'https://gyfporsbdftvtakdvukt.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.43.4/dist/umd/supabase.min.js';
  const FN = SUPABASE_URL + '/functions/v1/diary-admin';

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---- dates (ISO yyyy-mm-dd, UTC) ----
  const DAY = 864e5;
  const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const DOWL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const parse = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const add = (d, n) => iso(parse(d) + n * DAY);
  const dow = d => (new Date(parse(d)).getUTCDay() + 6) % 7 + 1;
  const monday = d => add(d, 1 - dow(d));
  const todayIso = () => { const n = new Date(); return iso(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
  const short = d => d ? `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}` : '';
  const shortY = d => d ? `${short(d)} ${d.slice(0, 4)}` : '';
  const endOf = b => add(b.start_on, b.weeks * 7 - 1);
  const ago = ts => {
    if (!ts) return '';
    const m = (Date.now() - new Date(ts).getTime()) / 6e4;
    if (m < 2) return 'just now';
    if (m < 60) return Math.round(m) + ' min ago';
    if (m < 60 * 24) return Math.round(m / 60) + 'h ago';
    const d = Math.round(m / 60 / 24);
    return d === 1 ? 'yesterday' : d + ' days ago';
  };
  const teamShort = n => String(n || '').replace(/^clontarf\s+/i, '');

  // ---- state ----
  let sb = null, D = null;
  const PAGES = [['overview', 'The block'], ['block', 'Dates'], ['sessions', 'Sessions'], ['groups', 'Groups'], ['programmes', 'The week'], ['testing', 'Test days'], ['publish', 'Send to players'], ['during', 'During the block'], ['library', 'Exercises and tests']];
  const STEPS = ['block', 'sessions', 'groups', 'programmes', 'testing', 'publish'];
  let sessFrom = 'sessions', libTab = 'exercises', sbSearch = '';   // where a session was opened from; the library's tab; the builder's search
  let gtab = null, editSess = false, sel = new Set(), hintTest = '', pvGroup = '';
  const PL = {};          // the team's diary players, loaded once per team
  // 'home': the step was opened from the block's page, so every exit leads back there.
  // 'wizard': a new block is being built, so Continue walks on to the next step.
  let flow = 'home';
  const H0 = history.state && history.state.cs ? history.state : null;   // where a reload was
  let page = H0 ? H0.page : pageFromHash();
  let clubId = null, teamId = H0 ? H0.team : null, blockId = H0 ? H0.block : null, sessionId = H0 ? H0.sess : null, dayPick = null;
  let F = null;          // the form being edited on Programmes or Sessions
  let dirty = false;     // F has changes not saved yet
  let PV = null;         // the last preview
  let pvDrafts = false, exSearch = '';
  function pageFromHash() {
    const h = location.hash.replace('#', '');
    return PAGES.some(p => p[0] === h) ? h : 'overview';
  }
  if (H0) { editSess = !!H0.sess; sessFrom = H0.from || 'sessions'; gtab = H0.gid || null; flow = H0.flow || 'home'; }
  // The browser's Back and Forward buttons work: each screen is an entry in its history.
  const navState = () => ({ cs: 1, page, sess: editSess ? sessionId : null, from: sessFrom, gid: gtab, flow, block: blockId, team: teamId });
  function remember(replace) {
    try { history[replace ? 'replaceState' : 'pushState'](navState(), '', '#' + page); } catch (e) {}
  }
  const store = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const stored = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  // ---- server ----
  async function call(body) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { signIn(); throw new Error('Please sign in'); }
    const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ club: clubId || undefined, ...body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false) { const e = new Error(j.error || 'Something went wrong. Check your signal and try again.'); e.status = r.status; throw e; }
    return j;
  }
  function toast(msg, ms = 3500) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms);
  }
  // Runs a save; shows warnings; reloads everything so every page agrees.
  async function save(body, okMsg) {
    const j = await call(body);
    await load(true);
    if (j.warnings && j.warnings.length) toast(okMsg + ' ' + j.warnings.join(' '), 7000); else toast(okMsg);
    return j;
  }

  // ---- boot and sign-in ----
  function centre(html) { $('#app').innerHTML = `<div class="centre"><div class="box">${html}</div></div>`; }
  async function boot() {
    if (!window.supabase) await new Promise(r => { const s = document.createElement('script'); s.src = SDK; s.onload = s.onerror = r; document.head.appendChild(s); });
    if (!window.supabase) return centre('<p class="err">Could not load the sign-in. Please refresh.</p>');
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    store('diary-admin-layout', 'steps');
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return signIn();
    load();
  }
  function signIn(msg = '') {
    centre(`<img src="../icons/crest-white-edge.png" alt="" width="64" height="64"><h2>Diary admin</h2>
      <p class="muted">Sign in with your CoachSmart email and password.</p>${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <form id="signin"><label class="f">Email<input name="email" type="email" autocomplete="email" required></label>
      <label class="f">Password<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn" type="submit">Sign in</button></form>`);
    $('#signin').onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const { error } = await sb.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: f.get('password') });
      if (error) return signIn(error.message);
      load();
    };
  }

  async function load(quiet) {
    if (!quiet) centre('<p class="muted">Loading…</p>');
    try { D = await call({ action: 'load' }); }
    catch (e) {
      if (e.status === 401) return signIn();
      if (e.status === 403) return centre(`<h2>Admins only</h2><p class="muted">${esc(e.message)}</p><button class="btn navy" id="out">Sign out</button>`);
      if (quiet) { toast(e.message); return; }
      return centre(`<h2>Could not load</h2><p class="muted">${esc(e.message)}</p><button class="btn" id="retry">Try again</button>`);
    }
    clubId = D.club.club_id;
    if (!D.teams.some(t => String(t.team_id) === String(teamId))) {
      const want = new URLSearchParams(location.search).get('team') || stored('diary-admin-team');
      teamId = (D.teams.find(t => String(t.team_id) === String(want)) || D.teams[0] || {}).team_id || null;
    }
    pickBlock();
    if (!quiet) { F = null; dirty = false; }
    draw();
    if (!quiet) remember(true);
    loadPlayers();
  }

  // ---- what is selected ----
  const team = () => D.teams.find(t => t.team_id === teamId);
  const blocksOf = tid => D.blocks.filter(b => b.team_id === tid).sort((a, b) => a.start_on.localeCompare(b.start_on));
  const block = () => D.blocks.find(b => b.id === blockId);
  const sessionsOf = bid => D.sessions.filter(s => s.block_id === bid).sort((a, b) => a.pos - b.pos || a.id - b.id);
  function pickBlock() {
    const list = blocksOf(teamId);
    if (list.some(b => b.id === blockId)) return;
    const t = todayIso();
    const b = list.find(x => t >= x.start_on && t <= endOf(x)) || list.find(x => x.start_on > t) || list[list.length - 1];
    blockId = b ? b.id : null;
    sessionId = null;
  }
  const exerciseNames = () => new Map(D.exercises.map(e => [e.name.toLowerCase(), e]));
  const showTesting = () => !!D.testing;

  // Leaving a form with unsaved changes asks first.
  function leave() {
    if (!dirty) return true;
    if (!confirm('You have changes that are not saved. Leave without saving them?')) return false;
    dirty = false; F = null; return true;
  }
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---- frame ----
  function draw() {
    if (!D) return;
    const t = team(), b = t ? block() : null, st = t && b ? status() : null;
    if (page === 'testing' && !showTesting()) page = 'overview';
    const guided = !!(t && b && STEPS.includes(page));
    if (page !== 'sessions') editSess = false;
    if (editSess && !D.sessions.some(x => x.id === sessionId && x.block_id === blockId)) editSess = false;
    const pubState = !t ? '' : t.unpublished
      ? `<span class="pubnote"><i></i>${t.published_at ? 'Changes not published' : 'Not published yet'}</span>`
      : t.published_at ? `<span class="state ok" title="${esc(t.published_by || '')}">✓ Published ${esc(ago(t.published_at))}</span>` : '';
    // Building a block: one question per screen, a progress line, Back and Continue at the bottom.
    const at = guided ? stepList().indexOf(page) : -1;
    const head = guided ? `
      <header class="top gtop"><div class="top-in">
        <button type="button" class="ghome" data-glater title="Saves what you have and goes back to the block's page">← The block</button>
        <img src="../icons/crest-white-edge.png" alt="">
        <div class="tt"><div class="club">${esc(teamShort(t.name))}</div><h1>Building: ${esc(b.name)}</h1></div>
        <span class="spacer"></span><span class="gpill">${short(b.start_on)} to ${short(endOf(b))} · ${b.weeks} week${b.weeks === 1 ? '' : 's'}</span>
        ${flow === 'wizard' ? '<button type="button" class="glater" data-glater>Save and finish later</button>' : ''}
      </div></header>
      <nav class="prog" aria-label="Steps to build the block">${stepList().map((k, i) => {
        const done = st[k].done;
        return `<button type="button" class="p${page === k ? ' on' : done ? ' done' : i < at ? ' skip' : ''}${i <= at ? ' reach' : ''}" data-page="${k}"${page === k ? ' aria-current="step"' : ''}><i>${done && page !== k ? '✓' : i + 1}</i>${esc(label(k))}</button>`;
      }).join('')}</nav>`
      : `
      <header class="top"><div class="top-in">
        <img src="../icons/crest-white-edge.png" alt="">
        <div class="tt"><div class="club">${esc(D.club.name)}</div><h1>Diary admin</h1></div>
        <div class="picker">
          ${D.clubs.length > 1 ? `<select id="club" aria-label="Club">${D.clubs.map(c => `<option value="${c.club_id}"${c.club_id === clubId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}
          ${D.teams.length ? `<label class="hsel"><span>Team</span><select id="team" aria-label="Team">${D.teams.map(x => `<option value="${x.team_id}"${x.team_id === teamId ? ' selected' : ''}>${esc(teamShort(x.name))}${x.unpublished ? ' •' : ''}</option>`).join('')}</select></label>` : ''}
          ${pubState}
        </div>
        <div class="me"><span class="em">${esc(D.me)}<br></span><a href="../dashboard/">Dashboard</a> · <a href="./" data-oldlayout title="The old layout, on the same data">Old layout</a> · <button id="out">Sign out</button></div>
      </div>
      <nav class="rail"><button class="st home${page === 'overview' ? ' on' : ''}" data-page="overview"><i>⌂</i>The block</button>
        <button class="st home${page === 'library' ? ' on' : ''}" data-page="library" title="The club's exercises${showTesting() ? ' and tests' : ''}, shared by every team"><i>☰</i>${showTesting() ? 'Exercises and tests' : 'Exercises'}</button>
        <button class="st after${page === 'during' ? ' on' : ''}" data-page="during">During the block: changes and notes</button></nav></header>`;
    $('#app').innerHTML = `${head}${!guided && t && b && page !== 'library' ? blockStrip() : ''}<main class="wrap${guided ? ' gstage' : ''}" id="page"></main>${guided ? '<div class="gfoot" id="gfoot"></div>' : ''}`;
    const bc = $('.bchips'), on = $('.bchip.on');   // keep the block being worked on in view in its strip
    if (bc && on) bc.scrollLeft += on.getBoundingClientRect().left - bc.getBoundingClientRect().left - 8;
    if (!t) { $('#page').innerHTML = '<div class="card empty">None of your teams has the diary switched on yet.</div>'; return; }
    if (!b && page !== 'library') { noBlock(); return; }
    ({ overview, block: blockStep, sessions: sessionsStep, groups: groupsPage, programmes, testing: testDaysStep, publish: preview, during: changes, library })[page]();
  }
  // The team's blocks, as a row of cards under the header: the one you are working on is lit.
  function blockStrip() {
    const t = todayIso(), list = blocksOf(teamId);
    const when = x => {
      const end = endOf(x);
      if (t > end) return 'Finished';
      if (t >= x.start_on) return `On now · week ${Math.floor((Date.parse(t) - Date.parse(x.start_on)) / 6048e5) + 1} of ${x.weeks}`;
      const d = Math.round((Date.parse(x.start_on) - Date.parse(t)) / 864e5);
      return d === 1 ? 'Starts tomorrow' : d <= 21 ? `Starts in ${d} days` : 'Coming up';
    };
    // The row stays short however many blocks there are: the last one that finished, the one on now and the
    // next two coming up (and the one being looked at, if it is another). The rest open from "All blocks".
    const past = list.filter(x => t > endOf(x)), now = list.filter(x => t >= x.start_on && t <= endOf(x)), next = list.filter(x => x.start_on > t);
    const keep = past.slice(-1).concat(now, next.slice(0, 2));
    const open = list.find(x => x.id === blockId && !keep.includes(x)), hidden = list.length - keep.length;
    const row = (open ? keep.concat(open) : keep).sort((a, b) => a.start_on.localeCompare(b.start_on));
    const chip = x => `<button type="button" class="bchip${x.id === blockId ? ' on' : ''}${t > endOf(x) ? ' past' : ''}" data-block="${x.id}"${x.id === blockId ? ' aria-current="true"' : ''}>
        <b>${esc(x.name)}</b><small>${short(x.start_on)} to ${short(endOf(x))}${x.start_on.slice(0, 4) !== t.slice(0, 4) && t > endOf(x) ? ' ' + x.start_on.slice(0, 4) : ''} · ${when(x)}${x.ready ? '' : ' · draft'}</small></button>`;
    const laterN = Math.max(0, next.length - 2), earlierN = Math.max(0, past.length - 1);
    const more = [laterN ? `${laterN} later` : '', earlierN ? `${earlierN} earlier` : ''].filter(Boolean).join(', ');
    return `<div class="bstrip"><div class="bstrip-in"><span class="bl">Blocks</span>
      <div class="bchips">${hidden > 0 ? `<button type="button" class="bchip more" data-earlier><b>All blocks</b><small>${more} not shown here</small></button>` : ''}
        ${row.map(chip).join('')}
        <button type="button" class="bchip new" data-newblock><b>+ New block</b><small>Start the next one</small></button></div></div></div>`;
  }
  // Every block the team has: coming up (soonest first), on now, then finished ones newest first
  // under their year. Picking one opens it.
  function earlierPop() {
    const t = todayIso(), list = blocksOf(teamId);
    const el = document.createElement('div');
    el.className = 'pop';
    const line = (x, extra) => `<button type="button" class="erow${x.id === blockId ? ' on' : ''}" data-block="${x.id}"><span><b>${esc(x.name)}</b><small>${short(x.start_on)} to ${short(endOf(x))}${extra} · ${x.weeks} week${x.weeks === 1 ? '' : 's'} · ${plural(sessionsOf(x.id).length, 'session')}${x.ready ? '' : ' · draft'}${x.id === blockId ? ' · open now' : ''}</small></span><i>Open →</i></button>`;
    const now = list.filter(x => t >= x.start_on && t <= endOf(x)), next = list.filter(x => x.start_on > t), past = list.filter(x => t > endOf(x)).reverse();
    const yr = x => x.start_on.slice(0, 4) !== t.slice(0, 4) ? ' ' + x.start_on.slice(0, 4) : '';
    let year = '';
    el.innerHTML = `<div class="pop-in" role="dialog" aria-label="All blocks"><h2>All blocks</h2>
      <p class="help">Every block for ${esc(teamShort(team().name))}. Open one to look at it or change it, or to copy it to make the next one.</p>
      <div class="elist">${now.length ? `<h3>On now</h3>${now.map(x => line(x, yr(x))).join('')}` : ''}
        ${next.length ? `<h3>Coming up</h3>${next.map(x => line(x, yr(x))).join('')}` : ''}
        ${past.map(x => { const y = x.start_on.slice(0, 4), head = y !== year ? `<h3>Finished · ${y}</h3>` : ''; year = y; return head + line(x, ''); }).join('')}</div>
      <div class="row end" style="margin-top:14px"><button type="button" class="btn ghost" data-popclose>Close</button></div></div>`;
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-popclose]')) el.remove(); });
    document.body.appendChild(el);
    const on = el.querySelector('.erow.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  // ---- the guided steps: helpers ----
  const stepList = () => STEPS.filter(k => k !== 'testing' || showTesting());
  const stepNo = k => stepList().indexOf(k) + 1;
  const label = k => PAGES.find(p => p[0] === k)[1];
  // "Step 2 of 6" above each question (extra is HTML).
  const kick = (k, extra = '') => `<div class="kicker">Step ${stepNo(k)} of ${stepList().length}${extra ? ' · ' + extra : ''}</div>`;
  // The bar at the bottom of a step: Back, a note, and the one main button (next is HTML).
  function gfoot(o = {}) {
    const el = $('#gfoot'); if (!el) return;
    // Every button says where it goes. Opened from the block's page, both lead back to it.
    const list = stepList(), i = list.indexOf(page), builder = page === 'sessions' && editSess;
    if (!builder) {
      if (flow === 'home') {
        o.back = 'Back to the block';
        if (!o.attr && !o.keep) o.next = F ? 'Save and back to the block ✓' : 'Done: back to the block ✓';
      } else o.back = i > 0 ? `Back: ${label(list[i - 1])}` : 'Back to the block';
    }
    el.innerHTML = `<div class="gfoot-in"><button type="button" class="btn ghost big" data-gback>← ${esc(o.back || 'Back')}</button>
      <span class="note">${o.note || ''} <span class="st${dirty ? ' dirty' : ''}">${dirty ? 'Changes not saved yet' : ''}</span></span>
      ${o.second ? `<button type="button" class="btn ghost big" data-gsecond>${esc(o.second)}</button>` : ''}
      <button type="button" class="btn big go" ${o.attr || 'data-gnext'}${o.disabled ? ' disabled' : ''}>${o.next || 'Save and continue →'}</button></div>`;
  }
  // Go to a page (or into one session's builder). The caller has saved or asked first.
  function go(p, o = {}) {
    const was = page;
    if (o.flow) flow = o.flow;
    else if (!STEPS.includes(p) || !STEPS.includes(was)) flow = 'home';
    page = p; editSess = !!o.sess;
    if (o.sess) { sessionId = o.sess; sessFrom = o.from || 'sessions'; }
    if (o.gid !== undefined) gtab = o.gid;
    F = null; dirty = false; picked = null;
    draw(); remember(o.replace); window.scrollTo(0, 0);
  }
  // The browser's Back or Forward: show that screen again, saving what was open first.
  window.addEventListener('popstate', async e => {
    if (!D) return;
    const h = e.state && e.state.cs ? e.state : { page: pageFromHash() };
    if (dirty && !(await saveCurrent())) { remember(); return; }
    if (h.team && h.team !== teamId && D.teams.some(x => x.team_id === h.team)) { teamId = h.team; loadPlayers(); }
    if (h.block && D.blocks.some(x => x.id === h.block && x.team_id === teamId)) blockId = h.block;
    pickBlock();
    page = h.page; flow = h.flow || 'home'; editSess = !!h.sess; if (h.sess) sessionId = h.sess;
    sessFrom = h.from || 'sessions'; gtab = h.gid || null;
    F = null; dirty = false; picked = null; sel.clear();
    $$('.pop').forEach(x => x.remove());
    draw(); window.scrollTo(0, 0);
  });
  async function saveCurrent() {
    if (!dirty || !F) return true;
    return F._kind === 'session' ? await saveSession() : await saveBlock();
  }
  async function gNext() {
    const list = stepList(), i = list.indexOf(page), b = block();
    if (page === 'sessions' && editSess) return finishSession(true);
    if (page === 'block' && F) {
      if (!String(F.name || '').trim()) { toast('Give the block a name.'); return; }
      if (F.start_on && dow(F.start_on) !== 1) { toast(`A block starts on a Monday. ${short(F.start_on)} is a ${DOWL[dow(F.start_on) - 1]}.`, 6000); return; }
    }
    if (!(await saveCurrent())) return;
    if (page === 'programmes') {
      const gs = groupsOf(b.id), g = gs.findIndex(x => String(x.id) === String(gtab));
      if (g > -1 && g < gs.length - 1) { gtab = gs[g + 1].id; F = null; draw(); remember(); window.scrollTo(0, 0); return; }
    }
    go(flow === 'home' ? 'overview' : list[i + 1] || 'overview');
  }
  function gBack() {
    if (!leave()) return;
    if (page === 'sessions' && editSess) { go(sessFrom); return; }
    const list = stepList(), i = list.indexOf(page);
    go(flow !== 'home' && i > 0 ? list[i - 1] : 'overview');
  }
  const body = html => { $('#page').innerHTML = html; };
  function setDirty(on = true) {
    dirty = on;
    $$('.savebar .st, .gfoot .st').forEach(st => { st.textContent = on ? 'Changes not saved yet' : st.closest('.gfoot') ? '' : 'All saved'; st.classList.toggle('dirty', on); });
    const b = $('.savebar [data-save]'); if (b) b.disabled = !on;
  }
  // A failed save says why next to the Save button, and stays until the next change.
  function saveError(e) {
    toast(e.message, 7000);
    $$('.savebar .st, .gfoot .st').forEach(st => { st.textContent = 'Not saved: ' + e.message; st.classList.add('dirty'); });
  }
  const savebar = (label, extra = '') => `<div class="savebar"><button class="btn save" data-save ${dirty ? '' : 'disabled'}>${label}</button>
    <span class="st${dirty ? ' dirty' : ''}">${dirty ? 'Changes not saved yet' : 'All saved'}</span><span class="spacer"></span>${extra}</div>`;
  const UP_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M11 16V7.8l-3.3 3.3-1.4-1.4L12 4l5.7 5.7-1.4 1.4L13 7.8V16h-2zm-6 4v-5h2v3h10v-3h2v5H5z"/></svg>';
  const msgList = (cls, title, list) => list && list.length ? `<div class="msg ${cls}">${title ? `<b>${esc(title)}</b>` : ''}<ul>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';

  // Binds inputs with data-bind="a.b.0.c" to F; data-num for numbers.
  function setPath(o, path, v) {
    const k = path.split('.');
    let x = o; for (let i = 0; i < k.length - 1; i++) x = x[k[i]];
    x[k[k.length - 1]] = v;
  }
  document.addEventListener('input', e => {
    const el = e.target, p = el.dataset && el.dataset.bind;
    if (!p || !F) return;
    setPath(F, p, el.type === 'checkbox' ? el.checked : el.value);
    setDirty(true);
    if (el.dataset.live) liveUpdate(el);
  });
  document.addEventListener('change', e => {
    const el = e.target, p = el.dataset && el.dataset.bind;
    if (p && F && (el.type === 'checkbox' || el.tagName === 'SELECT')) { setPath(F, p, el.type === 'checkbox' ? el.checked : el.value); setDirty(true); if (el.closest('.lg')) el.classList.toggle('on', !!el.value); }
  });

  // ---- popups ----
  // steps: [{title, html}], read(form) -> values; onSave(values) resolves when saved.
  function pop({ title, steps, onSave, saveLabel = 'Save', danger }) {
    let at = 0;
    const el = document.createElement('div');
    el.className = 'pop';
    document.body.appendChild(el);
    let changed = false;
    const close = force => {
      if (!force && changed && !confirm('Close without saving?')) return;
      el.remove();
    };
    const render = () => {
      const s = steps[at], last = at === steps.length - 1;
      el.innerHTML = `<form class="pop-in" novalidate>
        <h2>${esc(title)}</h2>${steps.length > 1 ? `<div class="steps">${steps.map((_, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('')}</div><p class="muted small">Step ${at + 1} of ${steps.length}: ${esc(s.title)}</p>` : ''}
        <div class="perr"></div>
        ${steps.map((x, i) => `<div class="pstep"${i === at ? '' : ' hidden'}>${x.html}</div>`).join('')}
        <div class="row end" style="margin-top:14px">
          ${danger ? `<button type="button" class="link danger" data-pdel>${esc(danger.label)}</button><span class="spacer"></span>` : ''}
          <button type="button" class="btn ghost" data-pclose>${at ? 'Back' : 'Cancel'}</button>
          <button type="submit" class="btn">${last ? esc(saveLabel) : 'Next'}</button>
        </div></form>`;
      const f = el.querySelector('form');
      f.addEventListener('input', () => { changed = true; });
      const first = el.querySelectorAll('.pstep')[at].querySelector('input:not([type=checkbox]),select,textarea');
      if (first && matchMedia('(min-width: 761px)').matches) first.focus();
      el.querySelector('[data-pclose]').onclick = () => { if (at) { at--; keep(); } else close(); };
      if (danger) el.querySelector('[data-pdel]').onclick = async () => {
        if (!confirm(danger.confirm)) return;
        try { await danger.run(); close(true); } catch (e) { el.querySelector('.perr').innerHTML = `<div class="msg bad">${esc(e.message)}</div>`; }
      };
      f.onsubmit = async ev => {
        ev.preventDefault();
        if (!last) { at++; keep(); return; }
        const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Saving…';
        try { await onSave(f); close(true); }
        catch (e) { btn.disabled = false; btn.textContent = saveLabel; el.querySelector('.perr').innerHTML = `<div class="msg bad">${esc(e.message)}</div>`; el.querySelector('.pop-in').scrollTop = 0; }
      };
    };
    // Moving between steps keeps what was typed: steps stay in the DOM, only shown/hidden.
    const keep = () => {
      const s = el.querySelectorAll('.pstep');
      s.forEach((x, i) => { x.hidden = i !== at; });
      el.querySelectorAll('.steps i').forEach((x, i) => x.classList.toggle('on', i <= at));
      const p = el.querySelector('.pop-in > p.muted'); if (p) p.textContent = `Step ${at + 1} of ${steps.length}: ${steps[at].title}`;
      el.querySelector('[data-pclose]').textContent = at ? 'Back' : 'Cancel';
      el.querySelector('[type=submit]').textContent = at === steps.length - 1 ? saveLabel : 'Next';
    };
    render();
    el.addEventListener('mousedown', e => { if (e.target === el) close(); });
    return el;
  }
  const fv = (f, k) => { const x = f.elements[k]; return x ? (x.type === 'checkbox' ? x.checked : String(x.value).trim()) : ''; };

  // =====================================================================
  // Programmes: the team's blocks
  // =====================================================================
  function blockLabel(b) {
    const t = todayIso(), now = t >= b.start_on && t <= endOf(b);
    return `${now ? '<span class="badge now">Now</span> ' : ''}<span class="badge ${b.ready ? 'ready' : 'draft'}">${b.ready ? 'Ready' : 'Draft'}</span>`;
  }
  function blockList(sel, attr = 'data-block') {
    const list = blocksOf(teamId);
    return `<ul class="list">${list.map(b => `<li><button class="item${b.id === sel ? ' on' : ''}" ${attr}="${b.id}">
      <b>${esc(b.name)}</b><small>${short(b.start_on)} to ${shortY(endOf(b))} · ${b.weeks} wk</small>${blockLabel(b)}</button></li>`).join('') || '<li class="muted small">No blocks yet.</li>'}</ul>`;
  }
  // =====================================================================
  // Groups: helpers
  // =====================================================================
  const groupsOf = bid => (D.groups || []).filter(g => g.block_id === bid).sort((a, b) => a.pos - b.pos || a.id - b.id);
  // A player's group in a block on a day: the newest row on or before it (none = not placed).
  const effDay = b => { const t = todayIso(); return t < b.start_on ? b.start_on : t > endOf(b) ? endOf(b) : t; };
  function groupNow(uid, b) {
    const d = effDay(b);
    const rows = (D.members || []).filter(r => r.block_id === b.id && r.user_id === uid && r.from_day <= d);
    return rows.length ? rows[rows.length - 1].group_id : null;
  }
  const players = () => PL[teamId] || null;
  async function loadPlayers(force) {
    const tid = teamId;
    if (!tid || (PL[tid] && !force)) return;
    try { const j = await call({ action: 'players', team: tid }); PL[tid] = j.players || []; }
    catch (e) { PL[tid] = []; console.warn('players', e); }
    if (tid === teamId && ['overview', 'groups'].includes(page) && !dirty) draw();
  }
  // Session ids in a group's week (or the block's own week when it has no groups).
  const weekIds = pattern => new Set((pattern || []).filter(p => p.session_id).map(p => String(p.session_id)));
  function weekUsers(sid) {
    const b = block(), gs = groupsOf(b.id);
    if (!gs.length) return weekIds(b.pattern).has(String(sid)) ? ['everyone'] : [];
    return gs.filter(g => weekIds(F && F._kind === 'group' && F.id === g.id ? F.pattern : g.pattern).has(String(sid))).map(g => g.name);
  }
  // On a group's board: the other groups that also use a session.
  function alsoIn(sid) {
    if (!F || F._kind !== 'group') return '';
    return groupsOf(F.block_id).filter(g => g.id !== F.id && weekIds(g.pattern).has(String(sid))).map(g => g.name).join(', ');
  }
  function progName() {
    const b = block(), gs = groupsOf(b.id);
    const g = gs.find(x => String(x.id) === String(gtab)) || gs[0];
    return g ? g.name : 'the team';
  }

  // =====================================================================
  // Where the block is up to: one line per step, and what to do next
  // =====================================================================
  function status() {
    const b = block(), t = team(), gs = groupsOf(b.id), ss = sessionsOf(b.id), pl = players();
    const placed = pl ? pl.filter(p => groupNow(p.user_id, b)).length : 0;
    const unplaced = pl && gs.length ? pl.length - placed : 0;
    const weeks = gs.length ? gs.map(g => ({ name: g.name, colour: g.colour, id: g.id, pattern: g.pattern || [] })) : [{ name: 'Everyone', id: null, pattern: b.pattern || [] }];
    const progs = weeks.map(w => {
      const used = ss.filter(s => weekIds(w.pattern).has(String(s.id)));
      return { ...w, used, ok: used.length > 0 };
    });
    const todo = ss.filter(s => !s.ready);
    const inBlock = showTesting() && D.testing ? D.testing.days.filter(d => d.team_id === teamId && d.day >= b.start_on && d.day <= endOf(b)).sort((x, y) => x.day.localeCompare(y.day)) : [];
    return {
      block: { done: !!b.name, text: `${b.weeks} week${b.weeks === 1 ? '' : 's'}, ${DOWL[0]} ${short(b.start_on)} to ${DOWL[6]} ${shortY(endOf(b))}` },
      sessions: { done: ss.length > 0 && !todo.length, list: ss, todo },
      groups: {
        done: !gs.length || (pl !== null && unplaced === 0), unplaced, optional: !gs.length, n: gs.length,
        text: !gs.length ? 'Everyone does the same week.'
          : pl === null ? `${gs.length} groups` : `${gs.length} groups · ${placed} of ${pl.length} players placed${unplaced ? ` · ${unplaced} not placed yet (they get ${gs[0].name}'s week)` : ''}`
      },
      programmes: { done: progs.every(p => p.ok), progs },
      testing: { done: true, optional: !inBlock.length, days: inBlock },
      publish: { done: b.ready && !t.unpublished && !!t.published_at, ready: b.ready, can: progs.some(p => p.ok) }
    };
  }
  // What is still missing, as jobs with a link each.
  function todos(st) {
    const out = [];
    if (!st.sessions.list.length) out.push({ text: 'Add your first session', page: 'sessions' });
    st.sessions.todo.forEach(s => out.push({ text: s.items.length ? `Finish ${s.name}` : s.kind === 'gym' ? `Add exercises to ${s.name}` : `Fill in ${s.name}`, sess: s.id }));
    if (st.groups.unplaced) out.push({ text: `Put ${st.groups.unplaced} player${st.groups.unplaced === 1 ? '' : 's'} in a group`, page: 'groups' });
    if (st.sessions.list.length) st.programmes.progs.filter(p => !p.ok).forEach(p => out.push({ text: p.id ? `Set ${p.name}'s week` : 'Put the sessions on days', page: 'programmes', gid: p.id }));
    return out;
  }
  const KIND_ICON = { gym: '🏋️', run: '🏃', speed: '⚡' };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const sessDesc = s => {
    const n = s.items.length;
    return `${KINDS[s.kind] || cap(s.kind)}${+s.minutes ? ` · ${+s.minutes} min` : ''} · ${n ? plural(n, 'exercise') : s.kind === 'gym' ? 'no exercises yet' : (s.note || '').trim() ? 'a note, no exercises' : 'nothing filled in yet'}`;
  };
  const sessTodo = s => s.items.length || (s.note || '').trim() ? 'Finish it' : s.kind === 'gym' ? 'Add exercises' : 'Fill it in';

  function noBlock() {
    body(`<div class="card empty"><h2>${esc(teamShort(team().name))}</h2><p>No blocks yet. A block is a run of weeks (often 6) with one plan. Start one and you are taken through it step by step.</p>
      <button class="btn navy big" data-newblock>+ Start a block</button></div>`);
  }

  // ---- The block's home page: the whole block on one page, and what is left to do ----
  function overview() {
    const b = block(), t = team(), st = status(), td = todos(st), list = stepList();
    const doneN = list.filter(k => st[k].done).length, pct = Math.round(doneN / list.length * 100);
    const num = k => st[k].done ? '<div class="num d">✓</div>' : k === 'publish' ? `<div class="num lock">${stepNo(k)}</div>` : `<div class="num todo">${stepNo(k)}</div>`;
    const row = (k, tag, inner, btn, cls = '') => `<div class="hrow${cls}">${num(k)}<div class="bd"><h3>${stepNo(k)} · ${esc(label(k))}${tag}</h3>${inner}</div>${btn}</div>`;
    const opt = '<span class="tg opt">Optional</span>';
    const ss = st.sessions.list;
    const sessRows = ss.length ? `<div class="mini">${ss.map(s => `<div><span><b>${esc(s.name)}</b> · ${esc(sessDesc(s).replace(/^[^·]+· /, ''))}</span>
        ${s.ready ? '<span class="tg ok">✓ Done</span>' : '<span class="tg todo">To do</span>'}
        <button type="button" class="btn ${s.ready ? 'ghost' : 'navy'} sm" data-editsess="${s.id}">${s.ready ? 'Change' : sessTodo(s)}</button></div>`).join('')}</div>` : '';
    const strip = p => `<div class="wk">${[1, 2, 3, 4, 5, 6, 7].map(d => {
      const day = p.pattern.filter(x => +x.day === d && x.session_id).map(x => ss.find(y => String(y.id) === String(x.session_id))).filter(Boolean);
      return day.length ? `<div class="kind-${esc(day[0].kind)} s"><b>${DOW[d - 1]}</b>${esc(day[0].name)}${day.length > 1 ? ` +${day.length - 1}` : ''}</div>` : `<div><b>${DOW[d - 1]}</b>Rest</div>`;
    }).join('')}</div>`;
    const weekInner = st.programmes.progs.map(p => `${p.id ? `<p class="gname"><i class="gdot" style="background:${esc(p.colour)}"></i><b>${esc(p.name)}</b>${p.ok ? '' : ' <span class="tg todo">No sessions yet</span>'}</p>` : ''}${p.ok || !p.id ? strip(p) : ''}`).join('');
    const nWeek = st.programmes.progs[0].pattern.filter(x => x.session_id).length;
    const tdays = st.testing.days;
    const pub = st.publish;
    const pubText = pub.done ? `Published ${esc(ago(t.published_at))}. Players have this block.`
      : !pub.can ? `Look at it the way a player will, then publish. Put a session on a day first (step ${stepNo('programmes')}).`
      : st.sessions.todo.length ? `Look at it the way a player will, then publish. ${plural(st.sessions.todo.length, 'session')} not finished: players see only the note for those until you finish them.`
      : t.published_at && b.ready ? 'You have changes players have not got yet. Check them and publish.' : 'Look at it the way a player will, then publish.';
    body(`<div class="home"><div>
      <h2 class="q">${esc(b.name)}</h2>
      <p class="lead">${pub.done && !td.length ? 'All done and published. Change any part below, or use During the block for one-off swaps.' : 'Work down the page. Green is done, amber needs you.'}</p>
      <section class="card hcard">
        ${row('block', '', `<p>${esc(st.block.text)}${b.aim ? ` · aim: “${esc(b.aim)}”` : ''}</p>`, '<button type="button" class="btn ghost" data-page="block">Change</button>')}
        ${row('sessions', ss.length && st.sessions.todo.length ? ` <span class="tg todo">${st.sessions.todo.length} to finish</span>` : '',
          `<p>${ss.length ? 'The workouts in this block. Each needs filling in before players can see it.' : 'The workouts in this block, like Gym 1 or an easy run. None yet.'}</p>${sessRows}
           <p class="addline"><button type="button" class="btn ghost dashed sm" data-page="sessions">+ Add a session</button></p>`, '', st.sessions.done ? '' : ' todo')}
        ${row('groups', st.groups.optional ? ' ' + opt : st.groups.unplaced ? ` <span class="tg todo">${st.groups.unplaced} to place</span>` : '', `<p>${esc(st.groups.text)}</p>`,
          `<button type="button" class="btn ghost" data-page="groups">${st.groups.n ? 'Change' : 'Split players into groups'}</button>`, st.groups.done ? '' : ' todo')}
        ${row('programmes', '', `<p>${st.groups.n ? 'Each group has its own week, the same every week of the block.' : nWeek ? `${plural(nWeek, 'session')} a week, the same every week of the block.` : 'No sessions on any day yet.'}</p>${weekInner}`,
          '<button type="button" class="btn ghost" data-page="programmes">Change</button>', st.programmes.done ? '' : ' todo')}
        ${showTesting() ? row('testing', ' ' + opt, `<p>${tdays.length ? tdays.map(d => `${DOW[dow(d.day) - 1]} ${short(d.day)}${d.name ? ` (${esc(d.name)})` : ''}`).join(' · ') : 'No test days in this block.'}</p>`,
          `<button type="button" class="btn ghost" data-page="testing">${tdays.length ? 'Change' : 'Add a test day'}</button>`) : ''}
        ${row('publish', '', `<p>${pubText}</p>`, `<button type="button" class="btn ${pub.done ? 'ghost' : ''}" data-page="publish"${pub.can ? '' : ' disabled'}>${pub.done ? 'See the preview' : 'Preview and publish'}</button>`)}
      </section></div>
      <aside>
        <section class="card side"><div class="ring" style="--p:${pct}%"><span>${doneN} of ${list.length}</span></div>
          <h3>${td.length ? `${plural(td.length, 'thing')} left to do` : pub.done ? 'All done and published' : 'Ready to send to players'}</h3>
          ${td.map(x => `<div class="todo-li"><span class="dot"></span><span>${esc(x.text)}</span><button type="button" class="link" ${x.sess ? `data-editsess="${x.sess}"` : `data-go="${x.page}"${x.gid ? ` data-gid="${x.gid}"` : ''}`}>Do it →</button></div>`).join('')}
          ${pub.done ? '' : `<button type="button" class="btn big wide" data-page="publish"${pub.can ? '' : ' disabled'}>Preview and publish</button>
          <p class="small muted centre-t">Players see nothing new until you publish.</p>`}</section>
        <section class="card side"><h3 class="l">Once the block is running</h3><p class="small muted">Swap a day for a match, add a note${st.groups.n ? ', or move a player to another group' : ''}.</p>
          <button type="button" class="btn ghost" data-page="during">Changes and notes</button>
          <p class="small" style="margin:14px 0 0"><button type="button" class="link" data-copyblock>Copy this block to make the next one</button></p></section>
      </aside></div>`);
  }

  // ---- Step 1: the block's name, dates and aim ----
  function blockStep() {
    const b = block();
    if (!F || F._kind !== 'block' || F.id !== b.id) { F = { _kind: 'block', ...clone(b) }; dirty = false; }
    body(`${kick('block')}<h2 class="q">When does this block run?</h2>
      <p class="lead">A block is a run of weeks with one plan. Players follow the same week all the way through it.</p>
      <section class="card narrowc">
      <div class="grid3">
        <label class="f">Block name<input type="text" data-bind="name" value="${esc(F.name)}" maxlength="80"></label>
        <label class="f">Starts (a Monday)<input type="date" data-bind="start_on" value="${esc(F.start_on)}"></label>
        <label class="f">How many weeks?<input type="number" data-bind="weeks" value="${esc(F.weeks)}" min="1" max="52"></label>
      </div>
      <div class="grid2">
        <label class="f">Aim <small>(optional, shown to players on Mondays)</small><input type="text" data-bind="aim" value="${esc(F.aim || '')}" maxlength="300"></label>
        <label class="f">Plan by <small>(optional, e.g. David Hare, Director of Sport)</small><input type="text" data-bind="plan_by" value="${esc(F.plan_by || '')}" maxlength="120"></label>
      </div></section>
      <p class="small"><button type="button" class="link" data-copyblock>Copy this block to make the next one</button> &nbsp;·&nbsp; <button type="button" class="link danger" data-delblock>Delete this block</button></p>`);
    gfoot({});
  }

  // ---- Step 2: groups ----
  const COLOURS = ['#1B3A6B', '#B7791F', '#2F855A', '#7B4FA0', '#C53030', '#2B6CB0', '#4A5568', '#D53F8C'];
  function groupsPage() {
    const b = block(), gs = groupsOf(b.id), pl = players();
    const prev = blocksOf(teamId).filter(x => x.start_on < b.start_on && groupsOf(x.id).length).pop();
    if (!gs.length) {
      body(`${kick('groups')}<h2 class="q">Does everyone do the same week?</h2>
        <p class="lead">Most teams do. Split players into groups only when they need different programmes, for example Strength, Speed and Rehab.</p>
        <div class="opts"><div class="opt on"><i>✓</i><div><b>Yes, everyone does the same week</b><small>${pl ? `All ${pl.length} players` : 'Everyone'} on ${esc(teamShort(team().name))} get${pl ? '' : 's'} one plan. This is how it is now, so just continue.</small></div></div>
          <button type="button" class="opt" data-addgroup><i>+</i><div><b>No, split players into groups</b><small>Each group gets its own week in the next step, and each player sees only their own group's plan. The first group starts with the week you already have.</small></div></button></div>
        ${prev ? `<p class="small"><button type="button" class="link" data-copygroups="${prev.id}">Copy the groups from ${esc(prev.name)}</button></p>` : ''}`);
      gfoot({ next: 'Continue →' });
      return;
    }
    if (!pl) { body('<p class="muted">Loading players…</p>'); gfoot({ next: 'Continue →' }); return; }
    const tests = D.testing ? D.testing.tests.filter(t => pl.some(p => p.results[t.id] !== undefined)) : [];
    if (hintTest && !tests.some(t => String(t.id) === hintTest)) hintTest = '';
    const ht = tests.find(t => String(t.id) === hintTest);
    const fmt = v => ht.unit === 'm:ss' ? `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}` : `${(+v).toFixed(ht.decimals ?? 1)} ${ht.unit}`;
    const by = {}; pl.forEach(p => { const g = groupNow(p.user_id, b) || 0; (by[g] = by[g] || []).push(p); });
    const nm = p => `${p.first_name} ${p.last_name}`.trim() || 'Player';
    const chip = p => `<div class="pl${sel.has(p.user_id) ? ' sel' : ''}" draggable="true" data-pl="${esc(p.user_id)}" role="button" tabindex="0" aria-pressed="${sel.has(p.user_id)}">
      <span class="grip" aria-hidden="true">⋮⋮</span><span class="pn">${esc(nm(p))}${p.test ? ' <small class="tp">test</small>' : ''}</span>${ht && p.results[ht.id] !== undefined ? `<span class="h">${esc(fmt(p.results[ht.id]))}</span>` : ''}</div>`;
    const sortP = list => (list || []).slice().sort((a, c) => ht ? ((c.results[ht.id] ?? -1e9) - (a.results[ht.id] ?? -1e9)) * (ht.better === 'lower' ? -1 : 1) : nm(a).localeCompare(nm(c)));
    const moving = sel.size ? `Move ${sel.size} here` : 'Drop here';
    const cols = gs.map(g => `<div class="gcol" data-moveto="${g.id}" style="--gc:${esc(g.colour)}">
        <div class="gh"><div><b>${esc(g.name)}</b><small>${(by[g.id] || []).length} player${(by[g.id] || []).length === 1 ? '' : 's'}${g.aim ? ' · ' + esc(g.aim) : ''}</small></div><button type="button" class="ged" data-editgroup="${g.id}" title="Rename, colour or delete" aria-label="Edit ${esc(g.name)}">✎</button></div>
        <div class="gb">${sortP(by[g.id]).map(chip).join('')}<button type="button" class="drop${sel.size ? ' live' : ''}" data-moveto="${g.id}">${esc(moving)}</button></div></div>`).join('');
    const un = by[0] || [];
    body(`${kick('groups')}<div class="ch top2"><div><h2 class="q">Who is in each group?</h2>
        <p class="help">Tap players to pick them, then tap a group (or drag them). Moves count from ${effDay(b) === b.start_on ? `the start of the block (${short(b.start_on)})` : `today (${short(effDay(b))})`}; days before keep the group a player had, so their ticks still match.</p></div>
        <div class="row">${tests.length ? `<label class="hint">Show<select id="hinttest"><option value="">no test result</option>${tests.map(t => `<option value="${t.id}"${String(t.id) === hintTest ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>` : ''}
        ${sel.size ? `<button class="btn ghost" data-clearsel>Clear (${sel.size})</button>` : ''}</div></div>
      <div class="gcols">${cols}
        <div class="gside">
          <div class="gcol un" data-moveto=""><div class="gh"><div><b>Not in a group</b><small>${un.length} · they get ${esc(gs[0].name)}'s week</small></div></div>
            <div class="gb">${sortP(un).map(chip).join('') || '<p class="muted small">Everyone is placed.</p>'}${sel.size ? `<button type="button" class="drop live" data-moveto="">${esc(moving)}</button>` : ''}</div></div>
          <button type="button" class="addg" data-addgroup>+ Add a group</button>
          <p class="muted small">Only players who have joined the diary are listed. New players show up under Not in a group.</p>
        </div></div>`);
    gfoot({ note: un.length ? `<b class="amber">${plural(un.length, 'player')} not in a group yet.</b> Until you place them they get ${esc(gs[0].name)}'s week.` : 'Everyone is in a group.', next: 'Continue →' });
  }
  async function movePlayers(users, to) {
    const b = block();
    try {
      const j = await call({ action: 'group_move', block_id: b.id, user_ids: users, group_id: to ? +to : null });
      D.members = (D.members || []).filter(r => r.block_id !== b.id).concat(j.members || []);
      sel.clear(); draw();
      const g = to && groupsOf(b.id).find(x => String(x.id) === String(to));
      toast(`${users.length} player${users.length === 1 ? '' : 's'} moved to ${g ? g.name : 'Not in a group'}.${team().published_at ? ' Players see it straight away if the block is published.' : ''}`, 3500);
    } catch (e) { toast(e.message, 7000); }
  }
  function groupPop(g) {
    const b = block(), used = groupsOf(b.id).map(x => x.colour);
    const x = g || { name: '', aim: '', colour: COLOURS.find(c => !used.includes(c)) || COLOURS[0] };
    pop({
      title: g ? g.name : 'Add a group',
      steps: [{ title: 'Group', html: `${!g && !groupsOf(b.id).length ? '<p class="help">This first group starts with the week the block already has. Everyone not placed in a group gets the first group\'s week.</p>' : ''}
        <label class="f">Name<input type="text" name="name" value="${esc(x.name)}" required maxlength="40" placeholder="e.g. Strength"></label>
        <label class="f">What it's for <small>(optional, e.g. build size and strength)</small><input type="text" name="aim" value="${esc(x.aim || '')}" maxlength="300"></label>
        <p class="f" style="margin:0 0 6px"><b>Colour</b></p><div class="swatches">${COLOURS.map(c => `<label style="--c:${c}"><input type="radio" name="colour" value="${c}"${x.colour === c ? ' checked' : ''}><i></i></label>`).join('')}</div>` }],
      danger: g ? { label: 'Delete group', confirm: `Delete the ${g.name} group? Its players go back to Not in a group, and its week and its one-off changes are deleted.`, run: async () => { await save({ action: 'group_delete', id: g.id }, 'Group deleted.'); } } : null,
      saveLabel: g ? 'Save' : 'Add group',
      onSave: async f => {
        const colour = (f.querySelector('input[name=colour]:checked') || {}).value;
        await save({ action: 'group_save', group: { id: g && g.id, block_id: b.id, name: fv(f, 'name'), aim: fv(f, 'aim'), colour } }, g ? 'Group saved.' : 'Group added. Now put players in it.');
      }
    });
  }

  // ---- Step 2: the block's sessions, then one session's builder ----
  function sessionsStep() {
    const b = block(), ss = sessionsOf(b.id);
    if (editSess) {
      const s = ss.find(x => x.id === sessionId);
      if (!s) { editSess = false; return sessionsStep(); }
      if (!F || F._kind !== 'session' || F.id !== s.id) { F = toForm(s); dirty = false; }
      body(`<div id="sessform">${sessionForm(b)}</div>`);
      sessFoot();
      return;
    }
    F = null; dirty = false;
    const todo = ss.filter(s => !s.ready);
    const card = s => `<div class="sess${s.ready ? '' : ' todo'}"><div class="ic kind-${esc(s.kind)}">${KIND_ICON[s.kind] || '•'}</div>
      <div class="nm"><b>${esc(s.name)}</b><small>${esc(sessDesc(s))}</small></div>
      ${s.ready ? `<span class="tg ok">✓ Done</span><button type="button" class="btn ghost" data-editsess="${s.id}">Change</button>`
        : `<button type="button" class="btn navy" data-editsess="${s.id}">${sessTodo(s)} →</button>`}</div>`;
    const others = D.sessions.some(s => s.block_id !== b.id && D.blocks.some(x => x.id === s.block_id));
    body(`${kick('sessions')}<h2 class="q">What sessions will players do in this block?</h2>
      <p class="lead">A session is one workout, like Gym 1 or an easy run. Add each one and fill in what's in it. You put them on days in step ${stepNo('programmes')}.</p>
      <div class="sgrid">${ss.map(card).join('')}
        <div class="sess add"><h3>+ Add ${ss.length ? 'another' : 'a'} session</h3>
          <div class="chips">${['gym', 'run', 'speed'].map(k => `<button type="button" class="chip" data-newsess="${k}">${KIND_ICON[k]} ${KINDS[k]}</button>`).join('')}
          ${others ? '<button type="button" class="chip dashed" data-copyfrom>Copy one from another block…</button>' : ''}</div></div>
      </div>`);
    gfoot({ note: !ss.length ? 'Add at least one session to carry on.' : todo.length ? `<b class="amber">${plural(todo.length, 'session')} still need${todo.length === 1 ? 's' : ''} filling in.</b> You can carry on and come back: players only see finished sessions.` : 'Every session is done.', next: 'Continue →' });
  }
  function sessFoot() {
    const n = toItems(F).length;
    gfoot({
      back: sessFrom === 'programmes' ? 'Back to the week' : sessFrom === 'overview' ? 'Back to the block' : 'Back to sessions',
      note: `${plural(n, 'exercise')}${+F.minutes ? ` · ${+F.minutes} min` : ''}`,
      second: 'Save, not finished yet', next: `${esc(F.name || 'Session')} is done ✓`
    });
  }
  // Save from the builder and go back to where it was opened from.
  async function finishSession(done) {
    if (!String(F.name || '').trim()) { toast('Give the session a name.'); return; }
    if (done && !toItems(F).length && !String(F.note || '').trim()) { toast('Add at least one exercise, or a note telling players what to do.', 6000); return; }
    const nm = F.name; F.ready = !!done;
    if (!(await saveSession(true))) return;
    go(sessFrom);
    toast(done ? `${nm} is done.` : `${nm} saved. It still shows as not finished.`, 4000);
  }

  // ---- Step 4: each group's week ----
  function programmes() {
    const b = block(), gs = groupsOf(b.id);
    let g = gs.find(x => String(x.id) === String(gtab)) || gs[0] || null;
    gtab = g ? g.id : null;
    if (g && (!F || F._kind !== 'group' || F.id !== g.id)) { F = { _kind: 'group', ...clone(g) }; dirty = false; }
    if (!g && (!F || F._kind !== 'block' || F.id !== b.id)) { F = { _kind: 'block', ...clone(b) }; dirty = false; }
    const st = status();
    const at = g ? gs.findIndex(x => x.id === g.id) : -1, nextG = g && at < gs.length - 1 ? gs[at + 1] : null;
    const tabs = gs.length ? `<div class="gtabs">${gs.map(x => { const p = st.programmes.progs.find(y => y.id === x.id); return `<button type="button" class="gt${x.id === g.id ? ' on' : ''}" style="--gc:${esc(x.colour)}" data-gtab="${x.id}"><i></i>${esc(x.name)} <small>${p && p.ok ? '✓' : 'no sessions yet'}</small></button>`; }).join('')}
      ${gs.length > 1 ? `<label class="hint right">Copy another group's week<select id="copyweek"><option value="">Pick a group…</option>${gs.filter(x => x.id !== g.id).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}</div>` : '';
    body(`${kick('programmes')}<h2 class="q">${g ? `What does ${esc(g.name)}'s week look like?` : 'What does a week look like?'}</h2>
      <p class="lead">Drag each session onto its day, or tap it and then tap a day. The week repeats for all ${b.weeks} weeks of the block.</p>
      ${sessionsOf(b.id).length ? '' : `<div class="msg warn">This block has no sessions yet. <button type="button" class="link" data-page="sessions">Add them in step ${stepNo('sessions')}</button> first.</div>`}
      ${tabs}<section class="card" id="blockform">${programmeBoard()}</section>`);
    gfoot({ note: `${g && gs.length > 1 ? 'A session can be in more than one group\'s week. ' : ''}One-off swaps (a match, a holiday) go in During the block.`, next: nextG ? `Save and go to ${esc(nextG.name)}'s week →` : 'Save and continue →', keep: !!nextG });
  }
  function programmeBoard() { return patternBoard(sessionsOf(block().id)); }

  // ---- clicks for the step pages ----
  async function stepClicks(q) {
    const gt0 = q('[data-go]');
    if (gt0) { if (!(await saveCurrent())) return true; go(gt0.dataset.go, gt0.dataset.gid ? { gid: +gt0.dataset.gid } : {}); return true; }
    const gt = q('[data-gtab]');
    if (gt) { if (String(gtab) === gt.dataset.gtab || !(await saveCurrent())) return true; gtab = +gt.dataset.gtab; F = null; draw(); remember(true); return true; }
    const es = q('[data-editsess]');
    if (es) {
      // Opening a session from the week keeps the week: it is saved first.
      if (!(await saveCurrent())) return true;
      go('sessions', { sess: +es.dataset.editsess, from: STEPS.includes(page) || page === 'overview' ? page : 'sessions' }); return true;
    }
    if (q('[data-addgroup]')) { groupPop(null); return true; }
    const eg = q('[data-editgroup]'); if (eg) { groupPop(D.groups.find(x => x.id === +eg.dataset.editgroup)); return true; }
    const cg = q('[data-copygroups]');
    if (cg) { try { await save({ action: 'groups_copy', block_id: blockId, from_block: +cg.dataset.copygroups }, 'Groups copied, with their players. Each group starts with an empty week.'); } catch (e) { toast(e.message, 7000); } return true; }
    if (q('[data-clearsel]')) { sel.clear(); draw(); return true; }
    const mt = q('[data-moveto]');
    const pl = q('[data-pl]');
    if (pl) { const u = pl.dataset.pl; sel.has(u) ? sel.delete(u) : sel.add(u); draw(); return true; }
    if (mt && sel.size) { movePlayers([...sel], mt.dataset.moveto); return true; }
    const pg = q('[data-pvgroup]');
    if (pg) { pvGroup = pg.dataset.pvgroup; $$('[data-pvgroup]').forEach(x => x.classList.toggle('on', x === pg)); sendPreviewReload(); return true; }
    if (q('[data-gnext]')) { gNext(); return true; }
    if (q('[data-gback]')) { gBack(); return true; }
    if (q('[data-gsecond]')) { if (page === 'sessions' && editSess && F) finishSession(false); return true; }
    if (q('[data-glater]')) { if (await saveCurrent()) go('overview'); return true; }
    const ns = q('[data-newsess]'); if (ns) { newSessionPop(false, ns.dataset.newsess); return true; }
    if (q('[data-copyfrom]')) { copyFromPop(); return true; }
    const lt = q('[data-libtab]'); if (lt) { libTab = lt.dataset.libtab; draw(); return true; }
    // The session builder
    const md = q('[data-mode]');
    if (md && F && F._kind === 'session') {
      const m = md.dataset.mode;
      if (m === F._mode) return true;
      if (m === 'same') {
        const differs = F.sections.some(sec => sec.rows.some(r => r.doses.slice(1).some(d => (d || '').trim())));
        if (differs && !confirm('Use week 1\'s sets and reps for every week? The other weeks\' numbers are cleared.')) return true;
        F.sections.forEach(sec => sec.rows.forEach(r => { r.doses = r.doses.slice(0, 1); }));
        if (differs) dirty = true;
      }
      F._mode = m; redrawSession(); return true;
    }
    const la = q('[data-libadd]');
    if (la && F && F._kind === 'session') {
      const e = D.exercises.find(x => x.id === +la.dataset.libadd);
      if (e) { F.sections[F._sec].rows.push({ exercise: e.name, rest: '', doses: [], log: '' }); dirty = true; redrawSession(); toast(`${e.name} added to ${secLabel(F._sec)}.`, 1600); }
      return true;
    }
    const ad = q('[data-addto]');
    if (ad && F && F._kind === 'session') { F._sec = +ad.dataset.addto; redrawSession(); exPickPop(F._sec); return true; }
    return false;
  }
  // The preview page reloads itself when a second preview arrives (account.js).
  // Reloaded in place, so the preview adds nothing to the browser's Back button.
  function sendPreviewReload() {
    const fr = $('#pvframe'); if (!fr) return;
    const u = '../?preview=1&g=' + encodeURIComponent(pvGroup);
    try { fr.contentWindow.location.replace(u); } catch (e) { fr.src = u; }
  }

  // Weekly pattern board: the block's sessions on the left, a column per day on the right.
  // Drag a session onto a day (or tap it, then tap a day), drag a card to another day to move it,
  // hold Alt (Option) while dropping to copy it. Cards keep pattern items {day, time, session_id, note}.
  let picked = null, dragFrom = null, lastNew = null;
  const KINDS = { gym: 'Gym', run: 'Run', speed: 'Speed', test: 'Testing' };
  const byTime = (a, b) => (a.p.time || '99').localeCompare(b.p.time || '99') || a.i - b.i;
  function patternBoard(ss) {
    const S = id => ss.find(s => String(s.id) === String(id));
    const uses = id => F.pattern.filter(p => String(p.session_id) === String(id)).length;
    const pk = picked && S(picked);
    if (picked && !pk) picked = null;
    const lib = `<aside class="plib"><h3>Sessions <small class="muted">in this block</small></h3>
      <p class="help hide-s">Drag one onto a day, or tap it and then tap a day.</p>
      <div class="plist">${ss.map(s => `<div class="lchip kind-${esc(s.kind)}${String(picked) === String(s.id) ? ' picked' : ''}" draggable="true" data-lib="${s.id}" role="button" tabindex="0" aria-pressed="${String(picked) === String(s.id)}">
        <span class="grip" aria-hidden="true">⋮⋮</span><span class="nm"><b>${esc(s.name)}${s.ready ? '' : '<span class="tag nr">not finished</span>'}</b>
        <small>${esc(KINDS[s.kind] || cap(s.kind || 'gym'))}${+s.minutes ? ` · ${+s.minutes} min` : ''}</small></span>
        <span class="n">${uses(s.id) ? `${uses(s.id)}× a week` : 'not used'}${alsoIn(s.id) ? `<em>also ${esc(alsoIn(s.id))}</em>` : ''}</span>
        <button type="button" class="ed" data-editsess="${s.id}" title="Change what's in ${esc(s.name)}" aria-label="Change what's in ${esc(s.name)}">✎</button></div>`).join('') || '<p class="muted small">No sessions yet.</p>'}</div>
      <button type="button" class="newbtn" data-libnew>+ New session</button></aside>`;
    let total = 0; const kinds = {};
    const days = [1, 2, 3, 4, 5, 6, 7].map(d => {
      const rows = F.pattern.map((p, i) => ({ p, i })).filter(x => +x.p.day === d).sort(byTime);
      const mins = rows.reduce((a, { p }) => a + (+((S(p.session_id) || {}).minutes) || 0), 0);
      rows.forEach(({ p }) => { const s = S(p.session_id); if (s) { total++; kinds[s.kind] = (kinds[s.kind] || 0) + 1; } });
      const cards = rows.map(({ p, i }) => {
        const s = S(p.session_id), note = (p.note || '').trim();
        if (!s && p.session_id) return `<div class="sc gone" data-pi="${i}"><button type="button" class="x" data-delslot="${i}" title="Remove" aria-label="Remove">×</button><b>Session no longer in this block</b></div>`;
        const nm = s ? s.name : 'Note';
        return `<div class="sc ${s ? 'kind-' + esc(s.kind) : 'noteonly'}${i === lastNew ? ' new' : ''}" draggable="true" data-pi="${i}">
          <button type="button" class="x" data-delslot="${i}" title="Remove" aria-label="Remove ${esc(nm)}">×</button>
          <b>${s ? esc(s.name) : esc(note || 'Note')}</b>
          <div class="meta"><button type="button" class="${p.time ? 'set' : ''}" data-pedit="${i}">${p.time ? '⏱ ' + esc(p.time) : '+ time'}</button>
          ${s ? `<button type="button" class="${note ? 'set' : ''}" data-pedit="${i}" title="${esc(note)}">${note ? '✎ ' + esc(note.length > 16 ? note.slice(0, 15) + '…' : note) : '+ note'}</button>` : '<button type="button" data-pedit="' + i + '">Edit</button>'}</div></div>`;
      }).join('');
      return `<section class="dz${pk ? ' target' : ''}" data-day="${d}" aria-label="${DOWL[d - 1]}">
        <h4>${DOWL[d - 1].slice(0, 3)}<em>${mins ? mins + ' min' : ''}</em></h4><div class="load"><b style="width:${Math.min(100, mins / 120 * 100)}%"></b></div>
        ${cards || '<div class="off">Rest day</div>'}
        <div class="drop">${pk ? 'Tap to add ' + esc(pk.name) : 'Drop here'}</div>
        <button type="button" class="link small addnote" data-addpnote="${d}">+ note</button></section>`;
    }).join('');
    lastNew = null;
    const rest = [1, 2, 3, 4, 5, 6, 7].filter(d => !F.pattern.some(p => +p.day === d && S(p.session_id))).length;
    const sum = `<div class="psum"><span><b>${total}</b> session${total === 1 ? '' : 's'} a week</span>${Object.entries(kinds).map(([k, n]) => `<span><i class="kind-${esc(k)}"></i>${n} ${esc((KINDS[k] || k).toLowerCase())}</span>`).join('')}<span>${rest} rest day${rest === 1 ? '' : 's'}</span></div>`;
    return `<div class="pboard">${lib}<div class="pmain">${sum}<div class="pdays">${days}</div></div></div>`;
  }
  function placeSession(day, sid) {
    F.pattern.push({ day, time: '', session_id: sid, note: '' });
    lastNew = F.pattern.length - 1;
    setDirty(true); redrawBlockForm();
    const s = D.sessions.find(x => String(x.id) === String(sid));
    toast(`${s ? s.name : 'Session'} added to ${DOWL[day - 1]}`, 1800);
  }
  function slotPop(i, day) {
    const isNew = i == null, p = isNew ? { day, time: '', session_id: '', note: '' } : F.pattern[i];
    const s = p.session_id && D.sessions.find(x => String(x.id) === String(p.session_id));
    pop({
      title: s ? `${s.name} · ${DOWL[p.day - 1]}` : `Note · ${DOWL[p.day - 1]}`,
      steps: [{ title: 'Time and note', html: `<label class="f">Time <small>(blank = any time)</small><input type="time" name="time" value="${esc(p.time || '')}"></label>
        <label class="f">Note <small>${s ? '(optional, players see it on the day)' : '(players see it on the day)'}</small><input type="text" name="note" maxlength="300" value="${esc(p.note || '')}" ${s ? '' : 'required'} placeholder="${s ? 'e.g. Before pitch session' : 'e.g. Rest, or a walk'}"></label>` }],
      saveLabel: isNew ? 'Add' : 'Done',
      onSave: async f => {
        const note = fv(f, 'note');
        if (!s && !note) throw new Error('Write the note, or Cancel.');
        const x = { ...p, time: fv(f, 'time'), note };
        if (isNew) { F.pattern.push(x); lastNew = F.pattern.length - 1; } else F.pattern[i] = x;
        setDirty(true); redrawBlockForm();
      }
    });
  }
  // Drag and drop (mouse and trackpad). Touch screens use tap to place.
  document.addEventListener('dragstart', e => {
    const ch = e.target.closest && e.target.closest('#blockform [data-lib]'), sc = e.target.closest && e.target.closest('#blockform .sc[draggable]');
    if (!ch && !sc) return;
    dragFrom = ch ? { sid: ch.dataset.lib } : { i: +sc.dataset.pi };
    if (sc) sc.classList.add('dragging');
    e.dataTransfer.effectAllowed = ch ? 'copy' : 'copyMove';
    e.dataTransfer.setData('text/plain', ch ? ch.textContent.trim() : 'move');
  });
  document.addEventListener('dragend', () => { dragFrom = null; $$('#blockform .over, #blockform .dragging').forEach(x => x.classList.remove('over', 'dragging')); });
  document.addEventListener('dragover', e => {
    const d = dragFrom && e.target.closest && e.target.closest('#blockform .dz');
    if (!d) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = dragFrom.sid || e.altKey ? 'copy' : 'move';
    $$('#blockform .dz.over').forEach(x => x !== d && x.classList.remove('over'));
    d.classList.add('over');
  });
  document.addEventListener('drop', e => {
    const d = dragFrom && e.target.closest && e.target.closest('#blockform .dz');
    if (!d) return;
    e.preventDefault();
    const day = +d.dataset.day, from = dragFrom; dragFrom = null;
    if (from.sid) { picked = null; placeSession(day, from.sid); return; }
    const p = F.pattern[from.i]; if (!p) return;
    const s = D.sessions.find(x => String(x.id) === String(p.session_id)), nm = s ? s.name : 'Note';
    if (e.altKey) { F.pattern.push({ ...p, day }); lastNew = F.pattern.length - 1; toast(`${nm} copied to ${DOWL[day - 1]}`, 1800); }
    else if (+p.day !== day) { p.day = day; lastNew = from.i; toast(`${nm} moved to ${DOWL[day - 1]}`, 1800); }
    else { redrawBlockForm(); return; }
    setDirty(true); redrawBlockForm();
  });

  function blockForm() {
    const ss = sessionsOf(F.id);
    return `<div class="ch"><h2>${esc(F.name || 'Block')}</h2><span class="muted small">${short(F.start_on)} to ${shortY(endOf({ start_on: F.start_on, weeks: +F.weeks || 1 }))}</span></div>
      <div class="grid3">
        <label class="f">Block name<input type="text" data-bind="name" value="${esc(F.name)}" maxlength="80"></label>
        <label class="f">Starts (a Monday)<input type="date" data-bind="start_on" value="${esc(F.start_on)}" step="7"></label>
        <label class="f">Weeks<input type="number" data-bind="weeks" value="${esc(F.weeks)}" min="1" max="52"></label>
      </div>
      <div class="grid2">
        <label class="f">Aim <small>(shown to players on Mondays)</small><input type="text" data-bind="aim" value="${esc(F.aim || '')}" maxlength="300"></label>
        <label class="f">Plan by <small>(e.g. David Hare, Director of Sport)</small><input type="text" data-bind="plan_by" value="${esc(F.plan_by || '')}" maxlength="120"></label>
      </div>
      <h3>Weekly pattern</h3>
      <p class="help">The same every week of the block. For one-off swaps (a match, a holiday) use Changes and notes. ${ss.length ? '' : '<b>This block has no sessions yet: add them on the Sessions page first.</b>'}</p>
      ${patternBoard(ss)}
      <label class="check"><input type="checkbox" data-bind="ready" ${F.ready ? 'checked' : ''}><span>Ready to publish<small>Players get this block the next time you publish ${esc(teamShort(team().name))}. Leave it unticked while you are still building it.</small></span></label>
      ${savebar('Save block', `<button class="link" data-gosessions>Edit this block's sessions</button><button class="link danger" data-delblock>Delete block</button>`)}`;
  }
  function redrawBlockForm() { const el = $('#blockform'); if (el) el.innerHTML = programmeBoard(); }

  async function saveBlock() {
    const pat = list => (list || []).filter(p => p.session_id || (p.note || '').trim()).map(p => ({ ...p, session_id: p.session_id ? +p.session_id : null }));
    if (F._kind === 'group') {
      try {
        await call({ action: 'group_save', group: { id: F.id, pattern: pat(F.pattern) } });
        const nm = F.name; dirty = false; F = null;
        await load(true); toast(`${nm}'s week saved. Players see it once you publish.`);
        return true;
      } catch (e) { saveError(e); return false; }
    }
    const x = { ...F, weeks: +F.weeks, pattern: pat(F.pattern) };
    try {
      const j = await call({ action: 'block_save', block: x });
      dirty = false; F = null; blockId = j.block.id;
      await load(true);
      toast(j.warnings && j.warnings.length ? 'Saved. ' + j.warnings.join(' ') : 'Saved. Players see it once you publish.', 5000);
      return true;
    } catch (e) { saveError(e); return false; }
  }
  function newBlock(copyOf) {
    const last = blocksOf(teamId).slice(-1)[0];
    const start = copyOf ? add(endOf(copyOf), 1) : last ? add(endOf(last), 1) : add(monday(todayIso()), 7);
    pop({
      title: copyOf ? `Copy ${copyOf.name}` : 'New block',
      steps: [{ title: 'Name and dates', html: `
        ${copyOf ? `<p class="help">The new block gets a copy of every session in ${esc(copyOf.name)}, with its sets and reps, the same week, and the same groups. Change what you need, then send it to players.</p>` : '<p class="help">Give the block a name and dates. You are then taken through the rest step by step: its sessions, the week, and sending it to players.</p>'}
        <label class="f">Block name<input type="text" name="name" required maxlength="80" placeholder="e.g. Pre-season Block 1" value="${copyOf ? esc(nextName(copyOf.name)) : ''}"></label>
        <div class="grid2"><label class="f">Starts (a Monday)<input type="date" name="start_on" value="${start}" step="7" required></label>
        <label class="f">Weeks<input type="number" name="weeks" min="1" max="52" value="${copyOf ? copyOf.weeks : 6}" required></label></div>
        ${copyOf ? '' : `<label class="f">Plan by <small>(optional)</small><input type="text" name="plan_by" value="${esc(last ? last.plan_by || '' : '')}" maxlength="120"></label>`}` }],
      saveLabel: copyOf ? 'Copy block' : 'Create block',
      onSave: async f => {
        if (fv(f, 'start_on') && dow(fv(f, 'start_on')) !== 1) throw new Error('A block starts on a Monday. ' + short(fv(f, 'start_on')) + ' is a ' + DOWL[dow(fv(f, 'start_on')) - 1] + '.');
        const j = copyOf
          ? await call({ action: 'block_copy', id: copyOf.id, name: fv(f, 'name'), start_on: fv(f, 'start_on'), weeks: +fv(f, 'weeks') })
          : await call({ action: 'block_save', block: { team_id: teamId, name: fv(f, 'name'), start_on: fv(f, 'start_on'), weeks: +fv(f, 'weeks'), plan_by: fv(f, 'plan_by'), pattern: [], ready: false } });
        blockId = j.block.id; F = null; dirty = false;
        await load(true);
        go(copyOf ? 'overview' : 'sessions', copyOf ? {} : { flow: 'wizard' });
        toast(copyOf ? 'Block copied. Players get it once you publish it.' : 'Block created. Next, add its sessions.');
      }
    });
  }
  const nextName = n => /\d+\s*$/.test(n) ? n.replace(/(\d+)\s*$/, m => String(+m + 1)) : n + ' (copy)';

  // =====================================================================
  // Sessions: the grid
  // =====================================================================
  // Items to sections and back. A section is the run of rows with the same heading.
  function toForm(s) {
    const secs = [];
    (s.items || []).forEach(i => {
      const title = i.section || '';
      let sec = secs[secs.length - 1];
      if (!sec || sec.title !== title) { sec = { title, note: i.section_note || '', rows: [] }; secs.push(sec); }
      if (!sec.note && i.section_note) sec.note = i.section_note;
      sec.rows.push({ exercise: i.exercise, rest: i.rest || '', doses: (i.doses || []).slice(), log: i.log || '' });
    });
    const empty = !secs.length;
    if (empty) (s.kind === 'gym' ? ['Warm-up', 'Main session'] : ['']).forEach(t => secs.push({ title: t, note: '', rows: [] }));
    // One box per exercise unless some later week already has its own numbers.
    const mode = secs.some(sec => sec.rows.some(r => r.doses.slice(1).some(d => (d || '').trim()))) ? 'weeks' : 'same';
    return { _kind: 'session', _mode: mode, _sec: empty ? 0 : secs.length - 1, id: s.id, block_id: s.block_id, name: s.name, kind: s.kind, minutes: s.minutes ?? '', note: s.note || '', ready: !!s.ready, sections: secs };
  }
  const toItems = x => x.sections.flatMap(sec => sec.rows.filter(r => (r.exercise || '').trim()).map(r => ({ section: sec.title, section_note: sec.note, exercise: r.exercise.trim(), rest: r.rest, doses: r.doses, log: r.log || null })));
  const LOGS = [['', 'Nothing'], ['kgxreps', 'Best set (kg × reps)'], ['kg', 'A weight (kg)'], ['cm', 'A distance (cm)'], ['s', 'Seconds'], ['reps', 'Reps'], ['time', 'A time (m:ss)']];
  const carried = (doses, w) => { let last = ''; for (let i = 0; i < w; i++) last = (doses[i] || '').trim() || last; return last; };

  const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

  // One session: its name and note, then sections of exercises picked from the club list.
  // Sets and reps are one box per exercise ("the same every week") or a box per week.
  function sessionForm(b) {
    const W = b.weeks, names = exerciseNames(), weeks = F._mode === 'weeks' && W > 1;
    if (!(F._sec < F.sections.length)) F._sec = F.sections.length - 1;
    const doseCell = (r, si, ri) => weeks
      ? `<div class="doses">${Array.from({ length: W }, (_, w) => `<label><span>Wk ${w + 1}</span><input type="text" data-bind="sections.${si}.rows.${ri}.doses.${w}" data-live="dose" value="${esc(r.doses[w] || '')}" placeholder="${esc(w ? carried(r.doses, w) : '3 × 8')}"></label>`).join('')}</div>`
      : `<div class="doses one"><label><span>Sets × reps</span><input type="text" data-bind="sections.${si}.rows.${ri}.doses.0" value="${esc(r.doses[0] || '')}" placeholder="e.g. 3 × 8"></label></div>`;
    const secs = F.sections.map((sec, si) => `<div class="sec2${si === F._sec ? ' on' : ''}" data-sec="${si}" style="--wks:${W}">
        <div class="sh"><input type="text" class="stt" data-bind="sections.${si}.title" value="${esc(sec.title)}" placeholder="Name this section" aria-label="Section name">
          <input type="text" class="sn" data-bind="sections.${si}.note" value="${esc(sec.note)}" placeholder="Note for this section (optional)" aria-label="Note for this section">
          <button type="button" data-secup="${si}" title="Move this section up"${si ? '' : ' disabled'}>↑</button><button type="button" data-secdel="${si}" title="Remove this section">✕</button></div>
        ${sec.rows.length ? `<div class="exrow exhead${weeks ? ' wk' : ''}"><span>Exercise</span><span>${weeks ? 'Sets × reps, week by week' : 'Sets × reps'}</span><span>Rest</span><span>Players type in</span><span></span></div>` : ''}
        ${sec.rows.map((r, ri) => {
          const e = names.get((r.exercise || '').trim().toLowerCase());
          return `<div class="exrow${weeks ? ' wk' : ''}">
          <div class="exn${e ? '' : ' unknown'}"><b>${esc(r.exercise)}</b>${e ? (e.cue ? `<small>${esc(e.cue)}</small>` : '') : `<small>Not in the club's exercises. <button type="button" class="link" data-addex="${esc(r.exercise)}">Add it</button></small>`}</div>
          ${doseCell(r, si, ri)}
          <label class="rest"><span>Rest</span><input type="text" data-bind="sections.${si}.rows.${ri}.rest" value="${esc(r.rest)}" placeholder="–"></label>
          <label class="lg"><span>Players type in</span><select data-bind="sections.${si}.rows.${ri}.log" class="${r.log ? 'on' : ''}">${LOGS.map(([k, l]) => `<option value="${k}"${(r.log || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          <div class="acts"><button type="button" data-rowup="${si}.${ri}" title="Move up">↑</button><button type="button" data-rowdn="${si}.${ri}" title="Move down">↓</button><button type="button" data-rowdel="${si}.${ri}" title="Remove">✕</button></div></div>`;
        }).join('')}
        <button type="button" class="addrow" data-addto="${si}">+ Add exercise${sec.title ? ` to ${esc(sec.title)}` : ''}</button></div>`).join('');
    const usedBy = F.id ? weekUsers(F.id) : [];
    return `${kick('sessions', `Sessions › ${esc(F.name || 'New session')}`)}
      <div class="qrow"><div><h2 class="q">What's in ${esc(F.name || 'this session')}?</h2>
        <p class="lead">Pick exercises from the club list, then set the sets and reps.</p></div>
        ${W > 1 ? `<div class="modebox"><span>Sets and reps are</span><div class="seg"><button type="button" data-mode="same" class="${weeks ? '' : 'on'}">The same every week</button><button type="button" data-mode="weeks" class="${weeks ? 'on' : ''}">Different week to week</button></div></div>` : ''}</div>
      ${usedBy.length > 1 ? `<div class="msg">Shared: ${esc(usedBy.join(' and '))} all use this session, so a change here reaches all of them. For a different version, use <b>Make a copy</b> and put the copy in one group's week.</div>` : ''}
      <div class="sbtwo"><div class="sbmain">
        <section class="card sbtop"><div class="grid3">
          <label class="f">Session name<input type="text" data-bind="name" value="${esc(F.name)}" maxlength="60" placeholder="e.g. Gym 1"></label>
          <label class="f">Kind<select data-bind="kind">${['gym', 'speed', 'run'].map(k => `<option value="${k}"${F.kind === k ? ' selected' : ''}>${cap(k)}</option>`).join('')}</select></label>
          <label class="f">About how many minutes?<input type="number" data-bind="minutes" value="${esc(F.minutes)}" min="0" max="600"></label></div>
          <label class="f">What should players know first? <small>(they see this at the top: how hard, equipment, warm-up)</small><textarea data-bind="note" rows="2" maxlength="1000">${esc(F.note)}</textarea></label></section>
        ${weeks ? '<p class="help">Leave a week blank to keep the week before (it shows in grey).</p>' : ''}
        ${secs}
        <div class="row sbtools"><button type="button" class="btn ghost" data-addsec>+ Add a section</button><span class="spacer"></span>
          ${F.id ? '<button type="button" class="link" data-copysession>Make a copy</button><button type="button" class="link danger" data-delsession>Delete session</button>' : ''}</div>
      </div>
      <aside class="card sblib"><h3>Club exercises</h3>
        <p class="small muted">Tap + to add to <b id="sbwhere">${esc(secLabel(F._sec))}</b>.</p>
        <input type="search" id="sbsearch" placeholder="Search ${D.exercises.length} exercises" value="${esc(sbSearch)}" autocomplete="off">
        <div id="sblist">${libList()}</div>
        <button type="button" class="btn ghost dashed wide" data-addex="">+ New exercise</button></aside></div>`;
  }
  const secLabel = si => { const sec = F.sections[si] || {}; return sec.title || (F.sections.length > 1 ? `section ${si + 1}` : 'the session'); };
  function libList() {
    const q = sbSearch.trim().toLowerCase();
    const used = new Set(F.sections.flatMap(s => s.rows.map(r => (r.exercise || '').trim().toLowerCase())));
    const list = D.exercises.filter(e => !q || [e.name, e.type].join(' ').toLowerCase().includes(q)).sort((a, c) => a.name.localeCompare(c.name));
    return list.map(e => `<button type="button" class="li" data-libadd="${e.id}"><span><b>${esc(e.name)}</b><small>${esc(e.type || '')}${used.has(e.name.toLowerCase()) ? `${e.type ? ' · ' : ''}in this session` : ''}</small></span><i>+</i></button>`).join('')
      || '<p class="muted small">Nothing matches. Add it with + New exercise.</p>';
  }
  // "+ Add exercise" under a section: the club's exercises in a box, right where you pressed.
  // Each tap adds one to that section; the box stays open until Done.
  function exPickPop(si) {
    const el = document.createElement('div');
    el.className = 'pop';
    let find = '', added = 0;
    const list = () => {
      const q = find.trim().toLowerCase();
      const n = name => F.sections[si].rows.filter(r => (r.exercise || '').trim().toLowerCase() === name.toLowerCase()).length;
      return D.exercises.filter(e => !q || [e.name, e.type].join(' ').toLowerCase().includes(q)).sort((a, c) => a.name.localeCompare(c.name))
        .map(e => `<button type="button" class="li${n(e.name) ? ' in' : ''}" data-pick="${e.id}"><span><b>${esc(e.name)}</b><small>${esc(e.type || '')}${n(e.name) ? `${e.type ? ' · ' : ''}added` : ''}</small></span><i>${n(e.name) ? '✓' : '+'}</i></button>`).join('')
        || `<p class="muted small">Nothing in the club's exercises matches “${esc(find.trim())}”. Use + New exercise to add it.</p>`;
    };
    el.innerHTML = `<div class="pop-in" role="dialog" aria-label="Add exercises"><h2>Add to ${esc(secLabel(si))}</h2>
      <p class="help">Tap an exercise to add it. Add as many as you like, then press Done.</p>
      <input type="search" class="xpfind" placeholder="Search ${D.exercises.length} exercises" autocomplete="off" aria-label="Search exercises">
      <div class="xplist">${list()}</div>
      <div class="row" style="margin-top:14px"><button type="button" class="btn ghost dashed" data-xpnew>+ New exercise</button><span class="spacer"></span>
        <span class="muted small xpn"></span><button type="button" class="btn" data-popclose>Done</button></div></div>`;
    const input = el.querySelector('.xpfind');
    input.addEventListener('input', () => { find = input.value; el.querySelector('.xplist').innerHTML = list(); });
    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('[data-popclose]')) { el.remove(); return; }
      if (e.target.closest('[data-xpnew]')) { el.remove(); F._sec = si; exercisePop(null, find.trim()); return; }
      const pk = e.target.closest('[data-pick]'); if (!pk) return;
      const x = D.exercises.find(y => y.id === +pk.dataset.pick); if (!x) return;
      F.sections[si].rows.push({ exercise: x.name, rest: '', doses: [], log: '' }); dirty = true; added++;
      const y = el.querySelector('.xplist').scrollTop;
      redrawSession(); el.querySelector('.xplist').innerHTML = list(); el.querySelector('.xplist').scrollTop = y;
      el.querySelector('.xpn').textContent = `${added} added`;
    });
    document.body.appendChild(el);
    if (matchMedia('(min-width: 761px)').matches) input.focus();
  }
  function redrawSession() { const el = $('#sessform'); if (el) { const y = window.scrollY; el.innerHTML = sessionForm(block()); sessFoot(); window.scrollTo(0, y); } }
  function liveUpdate(el) {
    if (el.dataset.live === 'dose') {
      // Refresh the grey "same as last week" hints along the row.
      const m = el.dataset.bind.match(/^sections\.(\d+)\.rows\.(\d+)\./); if (!m) return;
      const r = F.sections[+m[1]].rows[+m[2]];
      $$(`[data-bind^="sections.${m[1]}.rows.${m[2]}.doses."]`).forEach(inp => { const w = +inp.dataset.bind.split('.').pop(); if (w) inp.placeholder = carried(r.doses, w); });
    }
    if (el.dataset.live === 'ex') {
      const v = el.value.trim(), known = !v || exerciseNames().has(v.toLowerCase()), td = el.closest('td');
      td.classList.toggle('unknown', !known);
      let a = td.querySelector('[data-addex]');
      if (known) { if (a) a.remove(); return; }
      if (!a) { a = document.createElement('button'); a.type = 'button'; a.className = 'link'; td.appendChild(a); }
      a.dataset.addex = v; a.textContent = `Add “${v}” to Exercises`;
    }
  }
  function rowPop(si, ri) {
    const b = block(), isNew = ri === undefined;
    const r = isNew ? { exercise: '', rest: '', doses: [] } : F.sections[si].rows[ri];
    pop({
      title: isNew ? 'Add an exercise' : r.exercise,
      steps: [
        { title: 'Exercise', html: `<datalist id="exlist2">${D.exercises.map(e => `<option value="${esc(e.name)}">`).join('')}</datalist>
          <label class="f">Exercise<input type="text" name="exercise" list="exlist2" value="${esc(r.exercise)}" required></label>
          <label class="f">Rest <small>(e.g. 90s)</small><input type="text" name="rest" value="${esc(r.rest)}"></label>` },
        { title: 'Doses each week', html: `<p class="help">Leave a week blank to keep the week before.</p>${Array.from({ length: b.weeks }, (_, w) => `<label class="f">Week ${w + 1}<input type="text" name="w${w}" value="${esc(r.doses[w] || '')}" placeholder="${esc(w ? 'same as week ' + w : 'e.g. 3 × 8')}"></label>`).join('')}` }],
      saveLabel: 'Done',
      danger: isNew ? null : { label: 'Remove', confirm: `Remove ${r.exercise} from this session?`, run: async () => { F.sections[si].rows.splice(ri, 1); setDirty(true); redrawSession(); } },
      onSave: async f => {
        const ex = fv(f, 'exercise');
        if (!ex) throw new Error('Pick an exercise');
        if (!exerciseNames().has(ex.toLowerCase())) throw new Error(`${ex} isn't on the Exercises page yet. Add it there first.`);
        const row = { exercise: exerciseNames().get(ex.toLowerCase()).name, rest: fv(f, 'rest'), log: r.log || '', doses: Array.from({ length: Math.max(b.weeks, r.doses.length) }, (_, w) => w < b.weeks ? fv(f, 'w' + w) : r.doses[w] || '') };
        if (isNew) F.sections[si].rows.push(row); else F.sections[si].rows[ri] = row;
        setDirty(true); redrawSession();
      }
    });
  }
  async function saveSession(quiet) {
    const x = { id: F.id, block_id: F.block_id, name: F.name, kind: F.kind, minutes: F.minutes, note: F.note, ready: F.ready, items: toItems(F) };
    try {
      const j = await call({ action: 'session_save', session: x });
      dirty = false; F = null; sessionId = j.session.id;
      await load(true);
      if (!quiet) toast('Session saved. Players see it once you publish.');
      return true;
    } catch (e) { saveError(e); return false; }
  }
  function newSessionPop(stay, kind = 'gym') {
    const b = block(), n = sessionsOf(b.id).filter(s => s.kind === kind).length + 1;
    const name = kind === 'gym' ? `Gym ${n}` : n === 1 ? KINDS[kind] : `${KINDS[kind]} ${n}`;
    pop({
      title: 'New session', steps: [{ title: 'Session', html: `<p class="help">For ${esc(b.name)}. ${stay ? 'It appears in the list, ready to drag onto a day.' : 'You fill in what\'s in it next.'}</p>
        <label class="f">Name<input type="text" name="name" required maxlength="60" value="${esc(name)}"></label>
        <label class="f">Kind<select name="kind">${['gym', 'speed', 'run'].map(k => `<option value="${k}"${k === kind ? ' selected' : ''}>${KINDS[k]}</option>`).join('')}</select></label>
        <label class="f">About how many minutes? <small>(optional)</small><input type="number" name="minutes" min="0" max="600"></label>` }],
      saveLabel: stay ? 'Create' : 'Create and fill it in',
      onSave: async f => {
        const j = await call({ action: 'session_save', session: { block_id: b.id, name: fv(f, 'name'), kind: fv(f, 'kind'), minutes: fv(f, 'minutes'), ready: false, items: [] } });
        await load(true);
        if (stay) { toast(`${j.session.name || 'Session'} created. Drag it onto a day; ✎ fills in what's in it.`, 6000); return; }
        go('sessions', { sess: j.session.id, from: 'sessions' });
      }
    });
  }
  // A copy of a session from another block (this team's first), with its exercises.
  function copyFromPop() {
    const b = block();
    const list = D.sessions.filter(s => s.block_id !== b.id).map(s => ({ s, bl: D.blocks.find(x => x.id === s.block_id) })).filter(x => x.bl)
      .sort((a, c) => (c.bl.team_id === teamId) - (a.bl.team_id === teamId) || c.bl.start_on.localeCompare(a.bl.start_on) || a.s.pos - c.s.pos);
    const tn = id => { const t = D.teams.find(x => x.team_id === id); return t && id !== teamId ? teamShort(t.name) + ' · ' : ''; };
    pop({
      title: 'Copy a session from another block',
      steps: [{ title: 'Session', html: `<p class="help">You get a copy in ${esc(b.name)}, with its exercises. Then change what you need.</p>
        <label class="f">Session<select name="sid">${list.map(x => `<option value="${x.s.id}">${esc(tn(x.bl.team_id) + x.bl.name)}: ${esc(x.s.name)} (${plural(x.s.items.length, 'exercise')})</option>`).join('')}</select></label>
        <label class="f">Name in this block <small>(leave blank to keep its name)</small><input type="text" name="name" maxlength="60"></label>` }],
      saveLabel: 'Copy it',
      onSave: async f => {
        const s = D.sessions.find(x => x.id === +fv(f, 'sid'));
        if (!s) throw new Error('Pick a session');
        const items = s.items.map(i => ({ section: i.section, section_note: i.section_note, exercise: i.exercise, rest: i.rest, doses: (i.doses || []).slice(0, b.weeks), log: i.log || null }));
        const j = await call({ action: 'session_save', session: { block_id: b.id, name: fv(f, 'name') || s.name, kind: s.kind, minutes: s.minutes ?? '', note: s.note || '', ready: false, items } });
        await load(true);
        go('sessions', { sess: j.session.id, from: 'sessions' });
      }
    });
  }

  // =====================================================================
  // Exercises
  // =====================================================================
  function exercises(tabs = '') {
    const q = exSearch.toLowerCase();
    const list = D.exercises.filter(e => !q || [e.name, e.type, e.cue].join(' ').toLowerCase().includes(q));
    body(`${tabs}<section class="card"><div class="ch"><h2>Exercises</h2><div class="row"><input type="search" class="search" id="exsearch" placeholder="Search" value="${esc(exSearch)}"><button class="btn navy" data-addex="">+ Add exercise</button></div></div>
      <p class="help">Shared by every team in the club. Renaming one renames it in every session.${D.all ? '' : ' You can add exercises; changing or removing one is for admins of every team.'}</p>
      <table class="t stack"><thead><tr><th>Exercise</th><th>Type</th><th>Coaching cue</th><th>Video</th><th>Used in</th><th></th></tr></thead><tbody>
      ${list.map(e => `<tr><td><b>${esc(e.name)}</b></td><td>${esc(e.type || '')}</td><td class="small">${esc(e.cue || '')}</td>
        <td>${e.video ? `<a href="${esc(e.video)}" target="_blank" rel="noopener">▶ Watch</a>` : '<span class="muted small">none</span>'}</td>
        <td class="used">${e.used.length ? `${e.used.length} session${e.used.length === 1 ? '' : 's'}<br>${e.used.slice(0, 3).map(esc).join('<br>')}${e.used.length > 3 ? '<br>…' : ''}` : 'Not used'}</td>
        <td>${D.all ? `<button class="link" data-editex="${e.id}">Edit</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No exercises match.</td></tr>'}
      </tbody></table></section>`);
  }
  function exercisePop(e, prefill = '') {
    const x = e || { name: prefill, type: '', video: '', cue: '', used: [] };
    const types = [...new Set(D.exercises.map(y => y.type).filter(Boolean))];
    pop({
      title: e ? e.name : 'Add an exercise',
      steps: [{ title: 'Exercise', html: `${e && e.used.length ? `<div class="msg warn">Used in ${e.used.length} session(s). A new name changes it in all of them.</div>` : ''}
        <label class="f">Name<input type="text" name="name" value="${esc(x.name)}" required maxlength="120"></label>
        <label class="f">Type <small>(e.g. Strength, Core, Warm-up)</small><input type="text" name="type" list="types" value="${esc(x.type || '')}"><datalist id="types">${types.map(t => `<option value="${esc(t)}">`).join('')}</datalist></label>
        <label class="f">Coaching cue <small>(shown with every dose)</small><textarea name="cue" rows="2">${esc(x.cue || '')}</textarea></label>
        <label class="f">Video link <small>(https://…)</small><input type="url" name="video" value="${esc(x.video || '')}"></label>` }],
      danger: e && D.all ? { label: 'Delete exercise', confirm: `Delete ${e.name}?`, run: async () => { await save({ action: 'exercise_delete', id: e.id }, 'Exercise deleted.'); } } : null,
      onSave: async f => {
        const name = fv(f, 'name'), inSession = !e && page === 'sessions' && editSess && F && F._kind === 'session';
        await save({ action: 'exercise_save', exercise: { id: e && e.id, name, type: fv(f, 'type'), cue: fv(f, 'cue'), video: fv(f, 'video') } }, e ? 'Exercise saved.' : inSession ? `${name} added to the club's exercises and to this session.` : 'Exercise added.');
        if (inSession && F && F._kind === 'session' && !F.sections.some(sec => sec.rows.some(r => (r.exercise || '').trim().toLowerCase() === name.toLowerCase()))) {
          F.sections[F._sec].rows.push({ exercise: name, rest: '', doses: [], log: '' }); sbSearch = ''; dirty = true; redrawSession();
        }
      }
    });
  }

  // =====================================================================
  // Changes and notes: the block as a calendar
  // =====================================================================
  function planned(b, d) {
    const ch = D.changes.filter(c => c.block_id === b.id && c.day === d);
    const g0 = groupsOf(b.id)[0];
    const src = ch.length ? ch : ((g0 ? g0.pattern : b.pattern) || []).filter(p => +p.day === dow(d));
    return { changed: ch.length > 0, items: src.map(p => ({ time: p.time, s: p.session_id ? D.sessions.find(s => s.id === p.session_id) : null, note: p.note })) };
  }
  const notesOn = d => D.notes.filter(n => n.team_id === teamId && d >= n.from_day && d <= (n.to_day || n.from_day));
  function changes() {
    const b = block();
    if (b && (!dayPick || dayPick < b.start_on || dayPick > endOf(b))) { const t = todayIso(); dayPick = t >= b.start_on && t <= endOf(b) ? t : b.start_on; }
    let cal = '';
    if (b) {
      cal = '<div class="cal"><div class="wh"></div>' + DOW.map(x => `<div class="wh">${x}</div>`).join('');
      for (let w = 0; w < b.weeks; w++) {
        cal += `<div class="wl">Wk ${w + 1}<br><span class="muted">${short(add(b.start_on, w * 7))}</span></div>`;
        for (let i = 0; i < 7; i++) {
          const d = add(b.start_on, w * 7 + i), p = planned(b, d), ns = notesOn(d);
          const lines = p.items.filter(x => x.s).map(x => `<span class="s"><i class="kind ${x.s.kind}"></i>${esc(x.s.name)}</span>`).join('') || '<span class="s off">Off</span>';
          cal += `<button class="cday${d === dayPick ? ' on' : ''}${p.changed ? ' changed' : ''}" data-day="${d}" title="${esc(DOWL[i])} ${short(d)}"><span class="dn">${+d.slice(8)}${+d.slice(8) === 1 || (w === 0 && i === 0) ? ' ' + MON[+d.slice(5, 7) - 1] : ''}</span>${lines}
            ${ns.map(n => `<span class="s ${n.type === 'event' ? 'ev' : 'note'}">${n.type === 'event' ? '● ' : '✎ '}${esc(n.message)}</span>`).join('')}</button>`;
        }
      }
      cal += '</div>';
    }
    const dayCh = b ? D.changes.filter(c => c.block_id === b.id && c.day === dayPick) : [];
    const p = b ? planned(b, dayPick) : null;
    const notes = D.notes.filter(n => n.team_id === teamId).sort((a, c) => a.from_day.localeCompare(c.from_day));
    body(`<div class="cols" style="grid-template-columns:1fr 340px">
      <section class="card"><div class="ch"><h2>${esc(b ? b.name : 'Calendar')}</h2></div>
        ${b ? `<p class="help">${groupsOf(b.id).length ? `The week of the ${esc(groupsOf(b.id)[0].name)} group (the first group)` : 'The weekly pattern'}, with one-off changes shaded. Click a day to change it, for everyone or for one group. Players get changes once you publish.</p>${cal}` : ''}
      </section>
      <div>
        ${b ? `<section class="card"><h2>${DOWL[dow(dayPick) - 1]} ${short(dayPick)}</h2>
          ${dayCh.length ? `<p class="help">Changed for this day only:</p><ul class="list">${dayCh.map(c => { const s = D.sessions.find(x => x.id === c.session_id), g = c.group_id && D.groups.find(x => x.id === c.group_id); return `<li><button class="item" data-editchange="${c.id}"><b>${g ? esc(g.name) + ': ' : ''}${s ? esc(s.name) : 'Off'}</b><small>${esc(c.time || 'Any time')}${c.note ? ' · ' + esc(c.note) : ''}</small></button></li>`; }).join('')}</ul>`
            : `<p class="help">As the weekly pattern: ${p.items.filter(x => x.s).map(x => esc(x.s.name)).join(', ') || 'Off'}.</p>`}
          <button class="btn navy" data-addchange>${dayCh.length ? '+ Add another' : 'Change this day'}</button>
          ${dayCh.length ? '<button class="link" data-resetday>Back to the weekly pattern</button>' : ''}
        </section>` : ''}
        <section class="card"><div class="ch"><h2>Notes and events</h2></div>
          <p class="help">Notes show under “From your coach”. Events show in the day (CoachSmart events show anyway).</p>
          <div class="row" style="margin-bottom:10px"><button class="btn navy" data-addnote="note">+ Note</button><button class="btn navy" data-addnote="event">+ Event</button></div>
          <ul class="list">${notes.map(n => `<li><button class="item" data-editnote="${n.id}"><b>${n.type === 'event' ? '● ' : '✎ '}${esc(n.message)}</b>
            <small>${short(n.from_day)}${n.to_day && n.to_day !== n.from_day ? ' to ' + short(n.to_day) : ''}${n.start ? ' · ' + esc(n.start) : ''}${n.location ? ' · ' + esc(n.location) : ''}</small><span class="badge ${n.ready ? 'ready' : 'draft'}">${n.ready ? 'Ready' : 'Draft'}</span></button></li>`).join('') || '<li class="muted small">None yet.</li>'}</ul>
        </section>
      </div></div>`);
  }
  function changePop(c) {
    const b = block(), ss = sessionsOf(b.id);
    pop({
      title: `${DOWL[dow(c ? c.day : dayPick) - 1]} ${short(c ? c.day : dayPick)}`,
      steps: [{ title: 'Change', html: `<p class="help">Replaces the weekly pattern on this day only. Add one change per session that day.</p>
        <label class="f">Date<input type="date" name="day" value="${c ? c.day : dayPick}" min="${b.start_on}" max="${endOf(b)}" required></label>
        ${groupsOf(b.id).length ? `<label class="f">For<select name="group_id"><option value="">Everyone</option>${groupsOf(b.id).map(g => `<option value="${g.id}"${c && c.group_id === g.id ? ' selected' : ''}>${esc(g.name)} group only</option>`).join('')}</select></label>` : ''}
        <label class="f">Session<select name="session_id"><option value="">Off (rest day)</option>${ss.map(s => `<option value="${s.id}"${c && c.session_id === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        <label class="f">Time <small>(blank = any time)</small><input type="text" name="time" value="${esc(c && c.time || '')}" placeholder="19:30" maxlength="5"></label>
        <label class="f">Note <small>(e.g. Match day: no gym)</small><input type="text" name="note" value="${esc(c && c.note || '')}" maxlength="300"></label>` }],
      danger: c ? { label: 'Remove change', confirm: 'Remove this change?', run: async () => { await save({ action: 'change_delete', id: c.id }, 'Change removed.'); } } : null,
      onSave: async f => { await save({ action: 'change_save', change: { id: c && c.id, block_id: b.id, day: fv(f, 'day'), session_id: fv(f, 'session_id') || null, group_id: fv(f, 'group_id') || null, time: fv(f, 'time'), note: fv(f, 'note') } }, 'Change saved.'); dayPick = fv(f, 'day'); draw(); }
    });
  }
  function notePop(n, type) {
    const x = n || { type, from_day: dayPick || todayIso(), to_day: '', message: '', start: '', location: '', ready: true };
    const ev = x.type === 'event';
    pop({
      title: n ? (ev ? 'Event' : 'Note') : ev ? 'Add an event' : 'Add a note',
      steps: [{ title: ev ? 'Event' : 'Note', html: `
        <label class="f">${ev ? 'Event' : 'Note'}${ev ? '<input type="text" name="message" maxlength="120" required value="' + esc(x.message) + '" placeholder="e.g. Team meeting">' : `<textarea name="message" rows="3" required maxlength="1000" placeholder="e.g. Christmas week: keep moving, two easy runs.">${esc(x.message)}</textarea>`}</label>
        <div class="grid2"><label class="f">From<input type="date" name="from_day" value="${esc(x.from_day)}" required></label>
        <label class="f">To <small>(optional)</small><input type="date" name="to_day" value="${esc(x.to_day && x.to_day !== x.from_day ? x.to_day : '')}"></label></div>
        ${ev ? `<div class="grid2"><label class="f">Time<input type="text" name="start" value="${esc(x.start || '')}" placeholder="19:30" maxlength="5"></label>
        <label class="f">Where<input type="text" name="location" value="${esc(x.location || '')}" maxlength="200"></label></div>` : ''}
        <label class="check"><input type="checkbox" name="ready" ${x.ready ? 'checked' : ''}><span>Ready<small>Players see it once you publish. Untick to keep it as a draft.</small></span></label>` }],
      danger: n ? { label: 'Delete', confirm: 'Delete this?', run: async () => { await save({ action: 'note_delete', id: n.id }, 'Deleted.'); } } : null,
      onSave: async f => { await save({ action: 'note_save', note: { id: n && n.id, team_id: teamId, type: x.type, from_day: fv(f, 'from_day'), to_day: fv(f, 'to_day'), message: fv(f, 'message'), start: fv(f, 'start'), location: fv(f, 'location'), ready: fv(f, 'ready') } }, 'Saved.'); }
    });
  }

  // =====================================================================
  // Testing
  // =====================================================================
  const UNITS = ['kg', 'cm', 's', 'reps', 'points', 'm:ss'];
  const BETTER = { higher: 'Higher is better', lower: 'Lower is better', none: 'Not scored' };
  const SEE = { own: 'Their own results', rank: 'Their rank too', leaderboard: 'The leaderboard' };
  // ---- Step 5: this block's test days ----
  function testDaysStep() {
    const T = D.testing, t = team(), b = block(), st = t.testing, live = !!(st && st.live);
    const days = T.days.filter(d => d.team_id === teamId).sort((x, y) => x.day.localeCompare(y.day));
    const inB = days.filter(d => d.day >= b.start_on && d.day <= endOf(b)), out = days.filter(d => !inB.includes(d));
    const blocked = t.juvenile ? '<div class="msg warn">This is a juvenile team. Testing stays off until parental consent is set up.</div>'
      : t.demo ? '<div class="msg warn">This team holds demo testing data (made-up players). It has to be removed before real testing is set up.</div>' : '';
    const card = d => `<div class="tday"><div class="dt"><b>${+d.day.slice(8)}</b>${MON[+d.day.slice(5, 7) - 1]}</div>
      <div class="nm"><b>${esc(d.name || d.session || 'Test day')}</b><small>${DOWL[dow(d.day) - 1]}, week ${Math.floor((parse(d.day) - parse(b.start_on)) / DAY / 7) + 1}${d.session ? ' · ' + esc(d.session) : ''}${d.has_results ? ' · results in' : ''}</small></div>
      ${t.demo ? '' : `<button type="button" class="btn ghost" data-editday="${d.id}">Change</button>`}</div>`;
    body(`${kick('testing')}<h2 class="q">Any test days in this block?</h2>
      <p class="lead">A test day shows in every player's diary on the day, whatever their group. If there are none, just continue.</p>
      ${blocked}
      <div class="tdays">${inB.map(card).join('') || '<p class="muted">No test days in this block.</p>'}
        ${blocked ? '' : `<button type="button" class="tdadd" data-addday ${T.batteries.length ? '' : 'disabled title="Add a battery of tests first, on the Exercises and tests page"'}>+ Add a test day</button>`}</div>
      ${blocked ? '' : `<details class="more"${live ? '' : ' open'}><summary>Testing settings${live ? '' : ': testing is off for this team'}</summary>
        <form id="ttform" class="row" style="align-items:flex-end">
          <label class="f">Testing<select name="live"><option value="1"${live ? ' selected' : ''}>Live</option><option value="0"${live ? '' : ' selected'}>Off</option></select></label>
          <label class="f">Players see<select name="players_see">${Object.entries(SEE).map(([k, l]) => `<option value="${k}"${(st ? st.players_see : 'own') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          <button class="btn navy" type="submit" style="margin-bottom:10px">Save</button></form>
        <p class="help">Testing saves straight away: it isn't part of Publish. Teams with testing Off see nothing about it.</p></details>`}
      ${out.length ? `<details class="more"><summary>Test days outside this block (${out.length})</summary>
        <table class="t"><thead><tr><th>Date</th><th>Name</th><th>Battery</th><th></th></tr></thead><tbody>
        ${out.map(d => `<tr><td>${shortY(d.day)}</td><td>${esc(d.name)}</td><td>${esc(d.session || '')}${d.has_results ? ' <span class="badge ready">Results in</span>' : ''}</td><td>${t.demo ? '' : `<button class="link" data-editday="${d.id}">Change</button>`}</td></tr>`).join('')}
        </tbody></table></details>` : ''}`);
    const f = $('#ttform');
    if (f) f.onsubmit = async e => { e.preventDefault(); try { await save({ action: 'testing_team_save', team: teamId, live: fv(f, 'live') === '1', players_see: fv(f, 'players_see') }, 'Testing saved.'); } catch (x) { toast(x.message, 7000); } };
    gfoot({ note: 'The tests themselves, and batteries of tests, are on the Exercises and tests page.', next: 'Continue →' });
  }

  // ---- The club's library: exercises, and (where a team tests) tests and batteries ----
  function library() {
    if (!showTesting()) libTab = 'exercises';
    const tabs = showTesting() ? `<div class="seg ltabs"><button type="button" data-libtab="exercises" class="${libTab === 'exercises' ? 'on' : ''}">Exercises</button><button type="button" data-libtab="tests" class="${libTab === 'tests' ? 'on' : ''}">Tests and batteries</button></div>` : '';
    if (libTab !== 'tests') { exercises(tabs); return; }
    const T = D.testing;
    body(`${tabs}<div class="cols" style="grid-template-columns:1fr 1fr">
      <section class="card"><div class="ch"><h2>Tests</h2>${D.all ? '<button class="btn navy" data-addtest>+ Test</button>' : ''}</div>
        <p class="help">One thing you measure, like a 20 m sprint. Shared by every team in the club.</p>
        <table class="t stack"><thead><tr><th>Test</th><th>Unit</th><th>Better</th><th>Target</th><th></th></tr></thead><tbody>
          ${T.tests.map(x => `<tr><td><b>${esc(x.name)}</b>${x.has_results ? ' <span class="badge">results</span>' : ''}</td><td>${esc(x.unit)}</td><td class="small">${esc(BETTER[x.better] || x.better)}</td><td class="small">${esc(x.target || '')}</td><td>${D.all ? `<button class="link" data-edittest="${x.id}">Edit</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No tests yet.</td></tr>'}
        </tbody></table></section>
      <section class="card"><div class="ch"><h2>Batteries</h2>${D.all ? '<button class="btn navy" data-addbat>+ Battery</button>' : ''}</div>
        <p class="help">A battery is the set of tests done together on a test day. You pick one when you add a test day to a block.</p>
        <ul class="list">${T.batteries.map(b => `<li><button class="item" ${D.all ? `data-editbat="${b.id}"` : 'disabled'}><b>${esc(b.name)}</b><small>${b.tests.map(esc).join(' · ')}</small></button></li>`).join('') || '<li class="muted small">None yet.</li>'}</ul>
      </section></div>`);
  }

  function testPop(x) {
    const t = x || { name: '', unit: 'kg', better: 'higher', decimals: 1, how: '', target: '' };
    const n = v => v === null || v === undefined ? '' : esc(v);
    pop({
      title: x ? x.name : 'Add a test',
      steps: [
        { title: 'The test', html: `${x && x.has_results ? '<div class="msg warn">Results are entered for this test. A new name or unit changes how they read.</div>' : ''}
          <label class="f">Name<input type="text" name="name" value="${esc(t.name)}" required maxlength="80"></label>
          <div class="grid2"><label class="f">Unit<select name="unit">${UNITS.map(u => `<option${t.unit === u ? ' selected' : ''}>${u}</option>`).join('')}</select></label>
          <label class="f">Better<select name="better">${Object.entries(BETTER).map(([k, l]) => `<option value="${k}"${t.better === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
          <div class="grid2"><label class="f">Decimals<input type="number" name="decimals" min="0" max="3" value="${n(t.decimals)}"></label>
          <label class="f">Target <small>(optional)</small><input type="text" name="target" value="${esc(t.target || '')}"></label></div>
          <label class="f">How to test<textarea name="how" rows="2">${esc(t.how || '')}</textarea></label>` },
        { title: 'Inter-county benchmark (optional)', html: `<div class="grid2">
          <label class="f">Men average<input type="text" name="ic_men_avg" value="${n(t.ic_men_avg)}"></label><label class="f">Men SD<input type="text" name="ic_men_sd" value="${n(t.ic_men_sd)}"></label>
          <label class="f">Women average<input type="text" name="ic_women_avg" value="${n(t.ic_women_avg)}"></label><label class="f">Women SD<input type="text" name="ic_women_sd" value="${n(t.ic_women_sd)}"></label></div>
          <label class="f">Source<input type="text" name="ic_source" value="${esc(t.ic_source || '')}"></label>` }],
      danger: x ? { label: 'Delete test', confirm: `Delete ${x.name}?`, run: async () => { await save({ action: 'test_delete', id: x.id }, 'Test deleted.'); } } : null,
      onSave: async f => {
        const v = k => fv(f, k);
        await save({ action: 'test_save', test: { id: x && x.id, name: v('name'), unit: v('unit'), better: v('better'), decimals: v('decimals'), target: v('target'), how: v('how'), ic_men_avg: v('ic_men_avg'), ic_men_sd: v('ic_men_sd'), ic_women_avg: v('ic_women_avg'), ic_women_sd: v('ic_women_sd'), ic_source: v('ic_source') } }, 'Test saved.');
      }
    });
  }
  function batteryPop(b) {
    const x = b || { name: '', tests: [], minutes: '', note: '' };
    pop({
      title: b ? b.name : 'Add a battery',
      steps: [{ title: 'Battery', html: `<label class="f">Name<input type="text" name="name" value="${esc(x.name)}" required maxlength="80" placeholder="e.g. Full battery"></label>
        <p class="f" style="margin:0 0 6px"><b>Tests, in the order they are done</b></p>
        <div class="chips">${D.testing.tests.map(t => `<label class="chip"><input type="checkbox" name="t" value="${esc(t.name)}" ${x.tests.includes(t.name) ? 'checked' : ''}>${esc(t.name)}</label>`).join('')}</div>
        <label class="f" style="margin-top:12px">Note <small>(optional)</small><input type="text" name="note" value="${esc(x.note || '')}"></label>` }],
      danger: b ? { label: 'Delete battery', confirm: `Delete ${b.name}?`, run: async () => { await save({ action: 'battery_delete', id: b.id }, 'Battery deleted.'); } } : null,
      onSave: async f => {
        const tests = [...f.querySelectorAll('input[name=t]:checked')].map(i => i.value);
        await save({ action: 'battery_save', battery: { id: b && b.id, name: fv(f, 'name'), note: fv(f, 'note'), tests } }, 'Battery saved.');
      }
    });
  }
  function dayPop(d) {
    pop({
      title: d ? d.name : 'Add a test day',
      steps: [{ title: 'Test day', html: `${d && d.has_results ? '<div class="msg warn">Results are entered for this day, so only its name can change.</div>' : ''}
        <label class="f">Date<input type="date" name="day" value="${esc(d ? d.day : block() && page === 'testing' ? block().start_on : '')}" required></label>
        <label class="f">Battery<select name="session">${D.testing.batteries.map(b => `<option${d && d.session === b.name ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>
        <label class="f">Name <small>(optional, e.g. December testing)</small><input type="text" name="name" value="${esc(d && d.name !== d.session ? d.name : '')}"></label>` }],
      danger: d && !d.has_results ? { label: 'Delete test day', confirm: 'Delete this test day?', run: async () => { await save({ action: 'test_day_delete', id: d.id }, 'Test day deleted.'); } } : null,
      onSave: async f => { await save({ action: 'test_day_save', day: { id: d && d.id, team_id: teamId, day: fv(f, 'day'), session: fv(f, 'session'), name: fv(f, 'name') } }, 'Test day saved.'); }
    });
  }

  // =====================================================================
  // Preview and Publish
  // =====================================================================
  function preview() {
    const gs = groupsOf(blockId);
    body(`${kick('publish')}<h2 class="q">Check it, then send it to players</h2>
      <p class="lead">This is the diary as a player will see it. Tap around it: ticks here aren't saved. Nothing reaches players until you press Publish.</p>
      <div class="pv">
      <div>
        <section class="card pubbox" id="pubbox"><p class="muted">Checking the plan…</p></section>
        <section class="card">
          ${gs.length ? `<div class="gtabs small">${gs.map(g => `<button type="button" class="gt${String(pvGroup || gs[0].id) === String(g.id) ? ' on' : ''}" style="--gc:${esc(g.colour)}" data-pvgroup="${g.id}"><i></i>As a player in ${esc(g.name)}</button>`).join('')}</div>` : ''}
          <div id="pvmsgs"><p class="muted">Loading the preview…</p></div>
        </section>
      </div>
      <div class="phone"><iframe id="pvframe" title="Player's diary preview" src="../?preview=1"></iframe></div>
    </div>`);
    gfoot({ next: `${UP_ICON}<span>Publish to players</span>`, attr: 'data-publish', disabled: true });
    runPreview();
  }
  // A block that has never been sent is previewed as a draft; Publish marks it ready first.
  async function runPreview() {
    const t = team(), b = block();
    PV = null;
    let j;
    try { j = await call({ action: 'preview', team: teamId, drafts: !b.ready }); }
    catch (e) { $('#pvmsgs').innerHTML = `<div class="msg bad">${esc(e.message)}</div>`; return; }
    if (page !== 'publish' || t !== team()) return;
    PV = j;
    $('#pvmsgs').innerHTML = (j.plan ? `<div class="msg">${esc(j.summary || '')}</div>` : '') + msgList('bad', 'Fix these before publishing', j.errors) + msgList('warn', 'Worth a look', j.warnings);
    sendPreview();
    const can = j.plan && !(j.errors || []).length, fresh = status().publish.done;
    $('#pubbox').innerHTML = fresh
      ? `<div class="msg good" style="margin:0"><b>Published ${esc(ago(t.published_at))}${t.published_by ? ' by ' + esc(t.published_by) : ''}.</b> Players have this block, and nothing has changed since.</div>`
      : `<h2>Publish ${esc(teamShort(t.name))}</h2>
        ${t.published_at ? `<p class="help">Last published ${esc(ago(t.published_at))}${t.published_by ? ' by ' + esc(t.published_by) : ''}.${b.ready ? ' <b>There are changes since then.</b>' : ` <b>${esc(b.name)} has not been sent to players yet.</b>`}</p>` : '<p class="help">Not published yet. Players see “No plan yet” until you do.</p>'}
        <p class="small muted" style="margin:0">Players see exactly the preview on the right from the moment you publish. The Publish button is at the bottom of the page.</p>
        ${can ? '' : '<div class="msg warn" style="margin:12px 0 0">Fix the problems listed below first.</div>'}`;
    gfoot(fresh ? { next: 'Done: back to the block' } : { next: `${UP_ICON}<span>Publish to players</span>`, attr: 'data-publish', disabled: !can });
  }
  function sendPreview() {
    const fr = $('#pvframe');
    if (!fr || !PV || !PV.plan) return;
    const msg = { type: 'diary-preview', plan: PV.plan, team: PV.team, events: PV.events || [], group: pvGroup || (groupsOf(blockId)[0] || {}).id || null, day: (block() && todayIso() < block().start_on) ? block().start_on : null };
    const send = () => { try { fr.contentWindow.postMessage(msg, location.origin); } catch (e) {} };
    send();
    // (No onload resend: the diary asks with diary-preview-ready on every load, and a second
    // message makes it reload itself.)
  }
  // The diary page asks for the plan when it is ready (it may load after the preview).
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'diary-preview-ready') return;
    sendPreview();
  });
  async function publish() {
    const t = team(), b0 = block();
    if (!confirm(`Publish ${teamShort(t.name)}? Players see this plan from now on.`)) return;
    const b = $('[data-publish]'); if (b) { b.disabled = true; b.lastChild.textContent = 'Publishing…'; }
    try {
      if (b0 && !b0.ready) await call({ action: 'block_save', block: { ...b0, ready: true } });
      const j = await call({ action: 'publish', team: teamId });
      await load(true);
      if (!j.published) { toast((j.errors || ['Not published']).join(' '), 8000); return; }
      go('overview');
      toast('Published. Players see it the next time they open the diary.', 6000);
    } catch (e) { toast(e.message, 8000); if (b) { b.disabled = false; b.lastChild.textContent = 'Publish to players'; } }
  }

  // =====================================================================
  // Clicks
  // =====================================================================
  document.addEventListener('click', async e => {
    const t = e.target;
    const q = s => t.closest(s);
    if (q('#out')) { if (!leave()) return; await sb.auth.signOut(); location.reload(); return; }
    if (q('#retry')) { load(); return; }
    if (q('[data-oldlayout]')) store('diary-admin-layout', 'old');
    if (q('[data-headpub]')) {
      if (!(await saveCurrent())) return;
      go('publish'); return;
    }
    const pg = q('[data-page]');
    if (pg) { if ((pg.dataset.page === page && !editSess) || !(await saveCurrent())) return; go(pg.dataset.page); return; }
    // In the session builder a tap inside a section makes it the one the club list adds to.
    const sc = q('.sec2');
    if (sc && F && F._kind === 'session' && +sc.dataset.sec !== F._sec && !q('[data-secdel],[data-secup],[data-addto]')) {
      F._sec = +sc.dataset.sec; $$('.sec2').forEach(x => x.classList.toggle('on', x === sc)); const w = $('#sbwhere'); if (w) w.textContent = secLabel(F._sec);
    }
    if (q('[data-save]')) { if (F && (F._kind === 'block' || F._kind === 'group')) saveBlock(); else if (F && F._kind === 'session') saveSession(); return; }
    if (await stepClicks(q)) return;

    // Programmes
    const bl = q('[data-block]');
    if (q('[data-earlier]')) { earlierPop(); return; }
    if (bl) {
      const ep = bl.closest('.pop');
      if (+bl.dataset.block === blockId || !leave()) { if (ep) ep.remove(); return; }
      if (ep) ep.remove();
      blockId = +bl.dataset.block; sessionId = null; F = null; gtab = null; editSess = false; sel.clear(); PV = null;
      draw(); remember(); return;
    }
    if (q('[data-newblock]')) { if (leave()) newBlock(); return; }
    if (q('[data-copyblock]')) { if (leave()) newBlock(block()); return; }
    const lb = q('#blockform [data-lib]');
    if (lb) { picked = String(picked) === lb.dataset.lib ? null : lb.dataset.lib; redrawBlockForm(); return; }
    if (q('[data-libnew]')) { newSessionPop(true); return; }
    if (q('[data-publish]')) { publish(); return; }
    const pe = q('[data-pedit]'); if (pe) { slotPop(+pe.dataset.pedit); return; }
    const apn = q('[data-addpnote]'); if (apn) { picked = null; slotPop(null, +apn.dataset.addpnote); return; }
    const ds = q('[data-delslot]');
    if (ds) { F.pattern.splice(+ds.dataset.delslot, 1); setDirty(true); redrawBlockForm(); return; }
    const dz = picked && q('#blockform .dz');
    if (dz) { const sid = picked; picked = null; placeSession(+dz.dataset.day, sid); return; }
    const as = q('[data-addslot]');
    if (as) { F.pattern.push({ day: +as.dataset.addslot, time: '', session_id: '', note: '' }); setDirty(true); redrawBlockForm(); return; }
    if (q('[data-delblock]')) {
      const b = block();
      if (!confirm(`Delete ${b.name} and its ${sessionsOf(b.id).length} session(s)? This can't be undone.`)) return;
      try { await call({ action: 'block_delete', id: b.id }); dirty = false; F = null; blockId = null; page = 'overview'; flow = 'home'; await load(true); remember(true); toast('Block deleted.'); } catch (x) { toast(x.message, 7000); }
      return;
    }
    if (q('[data-gosessions]')) { if (!(await saveCurrent())) return; go('sessions'); return; }

    // Sessions
    const se = q('[data-session]');
    if (se) { if (+se.dataset.session === sessionId && F && F.id || !leave()) return; sessionId = +se.dataset.session; F = null; draw(); return; }
    if (q('[data-newsession]')) { if (leave()) newSessionPop(); return; }
    if (q('[data-addsec]')) {
      F.sections.push({ title: '', note: '', rows: [] }); F._sec = F.sections.length - 1; setDirty(true); redrawSession();
      const nt = $(`[data-bind="sections.${F._sec}.title"]`); if (nt) nt.focus(); return;
    }
    const ar = q('[data-addrow]');
    if (ar) { F.sections[+ar.dataset.addrow].rows.push({ exercise: '', rest: '', doses: [] }); setDirty(true); redrawSession(); const ins = $$(`[data-bind^="sections.${ar.dataset.addrow}.rows."][data-live=ex]`); if (ins.length) ins[ins.length - 1].focus(); return; }
    const arp = q('[data-addrowpop]'); if (arp) { rowPop(+arp.dataset.addrowpop); return; }
    const er = q('[data-editrow]'); if (er) { const [si, ri] = er.dataset.editrow.split('.').map(Number); rowPop(si, ri); return; }
    const mv = q('[data-rowup],[data-rowdn],[data-rowdel]');
    if (mv) {
      const k = mv.dataset.rowup || mv.dataset.rowdn || mv.dataset.rowdel;
      const [si, ri] = k.split('.').map(Number), rows = F.sections[si].rows;
      if (mv.dataset.rowdel !== undefined) rows.splice(ri, 1);
      else {
        const to = ri + (mv.dataset.rowup !== undefined ? -1 : 1);
        if (to >= 0 && to < rows.length) [rows[ri], rows[to]] = [rows[to], rows[ri]];
        else if (to < 0 && si > 0) F.sections[si - 1].rows.push(rows.splice(ri, 1)[0]);
        else if (to >= rows.length && si < F.sections.length - 1) F.sections[si + 1].rows.unshift(rows.splice(ri, 1)[0]);
      }
      setDirty(true); redrawSession(); return;
    }
    const su = q('[data-secup]');
    if (su) { const i = +su.dataset.secup; if (i > 0) { [F.sections[i - 1], F.sections[i]] = [F.sections[i], F.sections[i - 1]]; setDirty(true); redrawSession(); } return; }
    const sd = q('[data-secdel]');
    if (sd) {
      const i = +sd.dataset.secdel, sec = F.sections[i];
      if (sec.rows.some(r => r.exercise) && !confirm(`Remove the section ${sec.title || ''} and its ${sec.rows.length} exercise(s)?`)) return;
      F.sections.splice(i, 1); if (!F.sections.length) F.sections.push({ title: '', note: '', rows: [] });
      setDirty(true); redrawSession(); return;
    }
    const cw = q('[data-copyweek]');
    if (cw) { const w = +cw.dataset.copyweek; F.sections.forEach(sec => sec.rows.forEach(r => { r.doses[w] = carried(r.doses, w); })); setDirty(true); redrawSession(); return; }
    const ae = q('[data-addex]');
    if (ae) {
      const name = ae.dataset.addex;
      exercisePop(null, name || (F && F._kind === 'session' ? sbSearch.trim() : ''));
      return;
    }
    if (q('[data-copysession]')) {
      if (!leave()) return;
      try { const j = await call({ action: 'session_copy', id: F.id }); sessionId = j.session.id; F = null; await load(true); window.scrollTo(0, 0); toast('Copied. This is the copy: change what you need.'); } catch (x) { toast(x.message, 7000); }
      return;
    }
    if (q('[data-delsession]')) {
      if (!confirm(`Delete ${F.name}? This can't be undone.`)) return;
      try { await call({ action: 'session_delete', id: F.id }); dirty = false; F = null; sessionId = null; await load(true); go(sessFrom); toast('Session deleted.'); } catch (x) { toast(x.message, 8000); }
      return;
    }

    // Exercises
    const ee = q('[data-editex]'); if (ee) { exercisePop(D.exercises.find(x => x.id === +ee.dataset.editex)); return; }

    // Changes and notes
    const dy = q('[data-day]'); if (dy) { dayPick = dy.dataset.day; draw(); return; }
    if (q('[data-addchange]')) { changePop(null); return; }
    const ec = q('[data-editchange]'); if (ec) { changePop(D.changes.find(c => c.id === +ec.dataset.editchange)); return; }
    if (q('[data-resetday]')) {
      if (!confirm('Remove the changes on this day, so it follows the weekly pattern again?')) return;
      try { for (const c of D.changes.filter(c => c.block_id === blockId && c.day === dayPick)) await call({ action: 'change_delete', id: c.id }); await load(true); toast('Back to the weekly pattern.'); } catch (x) { toast(x.message, 7000); }
      return;
    }
    const an = q('[data-addnote]'); if (an) { notePop(null, an.dataset.addnote); return; }
    const en = q('[data-editnote]'); if (en) { notePop(D.notes.find(n => n.id === +en.dataset.editnote)); return; }

    // Testing
    if (q('[data-addtest]')) { testPop(null); return; }
    const et = q('[data-edittest]'); if (et) { testPop(D.testing.tests.find(x => x.id === +et.dataset.edittest)); return; }
    if (q('[data-addbat]')) { batteryPop(null); return; }
    const eb = q('[data-editbat]'); if (eb) { batteryPop(D.testing.batteries.find(x => x.id === +eb.dataset.editbat)); return; }
    if (q('[data-addday]')) { dayPop(null); return; }
    const ed = q('[data-editday]'); if (ed) { dayPop(D.testing.days.find(x => x.id === +ed.dataset.editday)); return; }

    // Preview
    if (q('[data-publish]')) { publish(); return; }
  });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'team') {
      if (!leave()) { t.value = teamId; return; }
      teamId = +t.value; store('diary-admin-team', String(teamId));
      blockId = null; sessionId = null; F = null; PV = null; gtab = null; editSess = false; sel.clear(); pickBlock(); draw(); loadPlayers(); return;
    }
    if (t.id === 'club') { if (!leave()) { t.value = clubId; return; } clubId = +t.value; teamId = null; blockId = null; load(); return; }
    if (t.id === 'blockpick') {
      if (t.value === 'new') { t.value = blockId || ''; if (leave()) newBlock(); return; }
      if (!leave()) { t.value = blockId; return; } blockId = +t.value; sessionId = null; F = null; gtab = null; editSess = false; sel.clear(); draw(); return;
    }
    if (t.id === 'hinttest') { hintTest = t.value; draw(); return; }
    if (t.id === 'copyweek') {
      const g = D.groups.find(x => String(x.id) === t.value); t.value = '';
      if (!g || !F || F._kind !== 'group') return;
      if (F.pattern.length && !confirm(`Replace ${F.name}'s week with a copy of ${g.name}'s?`)) return;
      F.pattern = clone(g.pattern || []); setDirty(true); redrawBlockForm(); toast(`Copied ${g.name}'s week. Change what you need, then Save.`); return;
    }
    if (t.id === 'pvdrafts') { pvDrafts = t.checked; runPreview(); return; }
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'exsearch') { exSearch = e.target.value; const pos = e.target.selectionStart; library(); const s = $('#exsearch'); s.focus(); s.setSelectionRange(pos, pos); }
    if (e.target.id === 'sbsearch' && F && F._kind === 'session') { sbSearch = e.target.value; $('#sblist').innerHTML = libList(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && picked != null && !$('.pop')) { picked = null; redrawBlockForm(); }
    const ch = e.target.closest && e.target.closest('#blockform [data-lib], [data-pl]');
    if (ch && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ch.click(); }
  });
  // Groups page: drag players between groups (mouse and trackpad; touch uses tap, then tap a group).
  let dragUsers = null;
  document.addEventListener('dragstart', e => {
    const c = e.target.closest && e.target.closest('[data-pl]');
    if (!c) return;
    const u = c.dataset.pl;
    dragUsers = sel.has(u) ? [...sel] : [u];
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'players');
  });
  document.addEventListener('dragend', () => { dragUsers = null; $$('.gcol.over').forEach(x => x.classList.remove('over')); });
  document.addEventListener('dragover', e => {
    const c = dragUsers && e.target.closest && e.target.closest('.gcol[data-moveto]');
    if (!c) return;
    e.preventDefault(); $$('.gcol.over').forEach(x => x !== c && x.classList.remove('over')); c.classList.add('over');
  });
  document.addEventListener('drop', e => {
    const c = dragUsers && e.target.closest && e.target.closest('.gcol[data-moveto]');
    if (!c) return;
    e.preventDefault(); const users = dragUsers; dragUsers = null; movePlayers(users, c.dataset.moveto);
  });

  // Ctrl/Cmd+S saves the form in front of you.
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && dirty) { e.preventDefault(); saveCurrent(); }
  });

  boot();
})();
