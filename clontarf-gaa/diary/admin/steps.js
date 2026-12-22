// Diary admin, step by step (2026-12-22, Ken: "more sequential and clear", players in groups).
// A fork of admin.js on the same data and edge function: each block is built in numbered
// steps (Block, Groups, Programmes per group, Testing, Check and publish), then run with
// "During the block". The old layout (admin/index.html) still works on the same data.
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
  const PAGES = [['overview', 'Overview'], ['block', 'Block'], ['groups', 'Groups'], ['programmes', 'Programmes'], ['testing', 'Testing'], ['publish', 'Check and publish'], ['during', 'During the block'], ['library', 'Exercises']];
  const STEPS = ['block', 'groups', 'programmes', 'testing', 'publish'];
  let gtab = null, editSess = false, sel = new Set(), hintTest = '', pvGroup = '';
  const PL = {};          // the team's diary players, loaded once per team
  let page = pageFromHash();
  let clubId = null, teamId = null, blockId = null, sessionId = null, dayPick = null;
  let F = null;          // the form being edited on Programmes or Sessions
  let dirty = false;     // F has changes not saved yet
  let PV = null;         // the last preview
  let pvDrafts = false, exSearch = '';
  function pageFromHash() {
    const h = location.hash.replace('#', '');
    return PAGES.some(p => p[0] === h) ? h : 'overview';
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
    const rail = STEPS.filter(k => k !== 'testing' || showTesting()).map((k, i) => {
      const done = st && st[k].done && !(k === 'groups' && st.groups.optional);
      return `<button class="st${page === k ? ' on' : ''}${done ? ' done' : ''}" data-page="${k}"><i>${done && page !== k ? '✓' : i + 1}</i>${esc(PAGES.find(p => p[0] === k)[1])}</button>`;
    }).join('');
    const pubState = !t ? '' : t.unpublished
      ? `<span class="pubnote"><i></i>${t.published_at ? 'Changes not published' : 'Not published yet'}</span>`
      : t.published_at ? `<span class="state ok" title="${esc(t.published_by || '')}">✓ Published ${esc(ago(t.published_at))}</span>` : '';
    $('#app').innerHTML = `
      <header class="top"><div class="top-in">
        <img src="../icons/crest-white-edge.png" alt="">
        <div class="tt"><div class="club">${esc(D.club.name)}</div><h1>Diary admin</h1></div>
        <div class="picker">
          ${D.clubs.length > 1 ? `<select id="club" aria-label="Club">${D.clubs.map(c => `<option value="${c.club_id}"${c.club_id === clubId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}
          ${D.teams.length ? `<label class="hsel"><span>Team</span><select id="team" aria-label="Team">${D.teams.map(x => `<option value="${x.team_id}"${x.team_id === teamId ? ' selected' : ''}>${esc(teamShort(x.name))}${x.unpublished ? ' •' : ''}</option>`).join('')}</select></label>` : ''}
          ${t ? `<label class="hsel"><span>Block</span><select id="blockpick" aria-label="Block">${blocksOf(teamId).map(x => `<option value="${x.id}"${x.id === blockId ? ' selected' : ''}>${esc(x.name)} · ${short(x.start_on)} to ${short(endOf(x))}</option>`).join('')}<option value="new">+ New block…</option></select></label>` : ''}
          ${pubState}
        </div>
        <div class="me"><span class="em">${esc(D.me)}<br></span><a href="../dashboard/">Dashboard</a> · <a href="./" title="The old layout, on the same data">Old layout</a> · <button id="out">Sign out</button></div>
      </div>
      <nav class="rail"><button class="st home${page === 'overview' ? ' on' : ''}" data-page="overview"><i>⌂</i>Overview</button><button class="st home lib${page === 'library' ? ' on' : ''}" data-page="library" title="The club's exercises, shared by every team"><i>☰</i>Exercises</button>${rail}
        <button class="st after${page === 'during' ? ' on' : ''}" data-page="during">During the block: changes and notes</button></nav></header>
      <main class="wrap" id="page"></main>`;
    if (!t) { $('#page').innerHTML = '<div class="card empty">None of your teams has the diary switched on yet.</div>'; return; }
    if (!b && page !== 'library') { noBlock(); return; }
    ({ overview, block: blockStep, groups: groupsPage, programmes, testing, publish: preview, during: changes, library: exercises })[page === 'testing' && !showTesting() ? 'overview' : page]();
    if (st && !['overview', 'library', 'during'].includes(page) && !editSess) {
      const n = nextStep(st);
      if (n && n.page !== page) $('#page').insertAdjacentHTML('afterbegin', nextBar(n));
    }
  }
  const body = html => { $('#page').innerHTML = html; };
  function setDirty(on = true) {
    dirty = on;
    const st = $('.savebar .st');
    if (st) { st.textContent = on ? 'Changes not saved yet' : 'All saved'; st.classList.toggle('dirty', on); }
    const b = $('.savebar [data-save]'); if (b) b.disabled = !on;
  }
  // A failed save says why next to the Save button, and stays until the next change.
  function saveError(e) {
    toast(e.message, 7000);
    const st = $('.savebar .st'); if (st) { st.textContent = 'Not saved: ' + e.message; st.classList.add('dirty'); }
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
    if (p && F && (el.type === 'checkbox' || el.tagName === 'SELECT')) { setPath(F, p, el.type === 'checkbox' ? el.checked : el.value); setDirty(true); }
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
      const notReady = used.filter(s => !s.ready);
      return { ...w, used, notReady, ok: used.length > 0 && !notReady.length };
    });
    const inBlock = showTesting() && D.testing ? D.testing.days.filter(d => d.team_id === teamId && d.day >= b.start_on && d.day <= endOf(b)).sort((x, y) => x.day.localeCompare(y.day)) : [];
    return {
      block: { done: !!b.name, text: `${b.weeks} weeks, ${short(b.start_on)} to ${shortY(endOf(b))}${b.aim ? ` · aim: “${b.aim}”` : ''}` },
      groups: {
        done: !gs.length || (pl !== null && unplaced === 0), unplaced, optional: !gs.length,
        text: !gs.length ? 'No groups: everyone follows one week. Add groups to give players different programmes.'
          : pl === null ? `${gs.length} groups` : `${gs.length} groups · ${placed} of ${pl.length} players placed${unplaced ? ` · ${unplaced} not placed yet (they get ${gs[0].name}'s week)` : ''}`
      },
      programmes: { done: progs.every(p => p.ok), progs, text: progs.map(p => `${p.name}: ${p.ok ? 'ready' : !p.used.length ? 'no week yet' : `${p.notReady.length} session${p.notReady.length === 1 ? '' : 's'} not ready`}`).join(' · ') },
      testing: { done: !showTesting() || inBlock.length > 0, days: inBlock, text: !showTesting() ? 'Testing is off for this team.' : inBlock.length ? `${inBlock.length} test day${inBlock.length === 1 ? '' : 's'} in this block: ${inBlock.map(d => short(d.day)).join(', ')}` : 'No test day in this block yet (optional).' },
      publish: { done: b.ready && !t.unpublished && !!t.published_at, ready: b.ready, text: !b.ready ? 'Not marked ready yet: players won\'t get this block until it is.' : t.unpublished || !t.published_at ? 'Ready. Check the preview, then publish.' : `Published ${ago(t.published_at)}. Nothing changed since.` }
    };
  }
  function nextStep(st) {
    const b = block();
    if (st.groups.unplaced) return { page: 'groups', title: `Place ${st.groups.unplaced} player${st.groups.unplaced === 1 ? '' : 's'} in a group`, sub: 'Until you do, they get the first group\'s week.', btn: 'Open Groups' };
    const p = st.programmes.progs.find(x => !x.ok);
    if (p) return { page: 'programmes', gid: p.id, title: `Next: finish ${p.id ? `the ${p.name} group's` : 'the'} week`, sub: !p.used.length ? 'It has no sessions on any day yet.' : `Not ready yet: ${p.notReady.map(s => s.name).join(', ')}. Open each one and tick Ready.`, btn: p.id ? `Open ${p.name}` : 'Open Programmes' };
    if (!st.publish.ready) return { page: 'publish', title: 'Next: check the preview and mark the block ready', sub: `${b.name} stays a draft until you do.`, btn: 'Check and publish' };
    if (!st.publish.done) return { page: 'publish', title: 'Next: publish', sub: 'Check the preview as a player from each group, then publish once for the whole team.', btn: 'Check and publish' };
    return null;
  }
  const nextBar = n => `<div class="nextbar"><span class="ar">→</span><div><b>${esc(n.title)}</b><small>${esc(n.sub)}</small></div><button class="btn" data-go="${n.page}"${n.gid ? ` data-gid="${n.gid}"` : ''}>${esc(n.btn)}</button></div>`;

  function noBlock() {
    body(`<div class="card empty"><h2>${esc(teamShort(team().name))}</h2><p>No blocks yet. A block is a run of weeks (often 6) with one plan. Start one, then build it step by step.</p>
      <button class="btn navy" data-newblock>+ New block</button></div>`);
  }

  // ---- Overview: the block's home page ----
  function overview() {
    const b = block(), st = status(), n = nextStep(st);
    const row = (k, i, extra = '') => {
      const x = st[k], done = x.done && !(k === 'groups' && x.optional);
      return `<div class="srow"><div class="num${done ? ' d' : n && n.page === k ? ' now' : ''}">${done ? '✓' : i}</div>
        <div><div class="t">${i} · ${esc(PAGES.find(p => p[0] === k)[1])}</div><div class="muted small">${esc(x.text)}</div>${extra}</div>
        <button class="btn ${n && n.page === k ? 'navy' : 'ghost'}" data-page="${k}">${done ? 'Edit' : 'Open'}</button></div>`;
    };
    const progTable = `<table class="g"><thead><tr><th>${groupsOf(b.id).length ? 'Group' : 'Week'}</th><th>Players</th><th>Sessions</th><th>A typical week</th><th></th></tr></thead><tbody>
      ${st.programmes.progs.map(p => {
        const pl = players();
        const count = !pl ? '' : p.id ? pl.filter(x => groupNow(x.user_id, b) === p.id || (!groupNow(x.user_id, b) && p.id === groupsOf(b.id)[0].id)).length : pl.length;
        const days = [1, 2, 3, 4, 5, 6, 7].map(d => { const s = p.pattern.filter(x => +x.day === d && x.session_id).map(x => D.sessions.find(y => y.id === +x.session_id)).filter(Boolean)[0]; return s ? `<span class="kind-${esc(s.kind)}" title="${esc(DOWL[d - 1])}: ${esc(s.name)}">${esc((KINDS[s.kind] || s.kind).slice(0, 3))}</span>` : `<span class="o" title="${esc(DOWL[d - 1])}">–</span>`; }).join('');
        return `<tr><td>${p.id ? `<i class="gdot" style="background:${esc(p.colour)}"></i>` : ''}<b>${esc(p.name)}</b></td><td>${count}</td><td class="small">${p.used.map(s => esc(s.name) + (s.ready ? '' : ' <span class="tag nr">not ready</span>')).join(', ') || '<span class="muted">none yet</span>'}</td>
          <td><div class="wkmini">${days}</div></td><td>${p.ok ? '<span class="badge ready">✓ Ready</span>' : '<span class="badge draft">Not finished</span>'}</td></tr>`;
      }).join('')}</tbody></table>`;
    body(`${n ? nextBar(n) : `<div class="nextbar ok"><span class="ar">✓</span><div><b>All done and published</b><small>For one-off swaps (a match, a holiday) use During the block.</small></div><button class="btn" data-go="during">During the block</button></div>`}
      <section class="card"><div class="ch"><h2>${esc(b.name)}</h2><span class="muted small">${b.weeks} weeks · ${DOWL[0]} ${short(b.start_on)} to ${DOWL[6]} ${shortY(endOf(b))}${b.plan_by ? ' · Plan by ' + esc(b.plan_by) : ''}</span></div>
        <div class="ovsteps">${row('block', 1)}${row('groups', 2)}${row('programmes', 3, progTable)}${showTesting() ? row('testing', 4) : ''}${row('publish', showTesting() ? 5 : 4)}</div>
      </section>`);
  }

  // ---- Step 1: the block's name, dates and aim ----
  function blockStep() {
    const b = block();
    if (!F || F._kind !== 'block' || F.id !== b.id) { F = { _kind: 'block', ...clone(b) }; dirty = false; }
    body(`<section class="card narrowc"><div class="ch"><h2>1 · Block</h2><span class="muted small">${short(F.start_on)} to ${shortY(endOf({ start_on: F.start_on, weeks: +F.weeks || 1 }))}</span></div>
      <div class="grid3">
        <label class="f">Block name<input type="text" data-bind="name" value="${esc(F.name)}" maxlength="80"></label>
        <label class="f">Starts (a Monday)<input type="date" data-bind="start_on" value="${esc(F.start_on)}" step="7"></label>
        <label class="f">Weeks<input type="number" data-bind="weeks" value="${esc(F.weeks)}" min="1" max="52"></label>
      </div>
      <div class="grid2">
        <label class="f">Aim <small>(shown to players on Mondays)</small><input type="text" data-bind="aim" value="${esc(F.aim || '')}" maxlength="300"></label>
        <label class="f">Plan by <small>(e.g. David Hare, Director of Sport)</small><input type="text" data-bind="plan_by" value="${esc(F.plan_by || '')}" maxlength="120"></label>
      </div>
      ${savebar('Save block', `<button class="link" data-copyblock>Copy to next block</button><button class="link danger" data-delblock>Delete block</button>`)}
    </section>
    <p class="muted small" style="max-width:640px">Next, step 2: decide whether players sit in groups with different programmes. Copy to next block copies the sessions, the groups and who is in them.</p>`);
  }

  // ---- Step 2: groups ----
  const COLOURS = ['#1B3A6B', '#B7791F', '#2F855A', '#7B4FA0', '#C53030', '#2B6CB0', '#4A5568', '#D53F8C'];
  function groupsPage() {
    const b = block(), gs = groupsOf(b.id), pl = players();
    const prev = blocksOf(teamId).filter(x => x.start_on < b.start_on && groupsOf(x.id).length).pop();
    if (!gs.length) {
      body(`<section class="card narrowc"><h2>2 · Groups</h2>
        <p>Right now everyone on ${esc(teamShort(team().name))} follows the same week in ${esc(b.name)}.</p>
        <p class="help">Add groups when players need different programmes, for example Strength, Speed and Rehab. Each group gets its own week in step 3, and each player sees only their own group's plan. The first group you add starts with the week you already have.</p>
        <div class="row"><button class="btn navy" data-addgroup>+ Add a group</button>${prev ? `<button class="btn ghost" data-copygroups="${prev.id}">Copy groups from ${esc(prev.name)}</button>` : ''}</div>
      </section>`);
      return;
    }
    if (!pl) { body('<p class="muted">Loading players…</p>'); return; }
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
    body(`<div class="ch top2"><div><h2>2 · Groups in ${esc(b.name)}</h2>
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

  // ---- Step 3: each group's week ----
  function programmes() {
    const b = block(), gs = groupsOf(b.id);
    if (editSess) {
      const s = sessionsOf(b.id).find(x => x.id === sessionId);
      if (!s && !(F && F._kind === 'session')) { editSess = false; return programmes(); }
      if (s && (!F || F._kind !== 'session' || F.id !== s.id)) { F = toForm(s); dirty = false; }
      body(`<section class="card" id="sessform">${sessionForm(b)}</section>`);
      return;
    }
    let g = gs.find(x => String(x.id) === String(gtab)) || gs[0] || null;
    gtab = g ? g.id : null;
    if (g && (!F || F._kind !== 'group' || F.id !== g.id)) { F = { _kind: 'group', ...clone(g) }; dirty = false; }
    if (!g && (!F || F._kind !== 'block' || F.id !== b.id)) { F = { _kind: 'block', ...clone(b) }; dirty = false; }
    const st = status();
    const tabs = gs.length ? `<div class="gtabs">${gs.map(x => { const p = st.programmes.progs.find(y => y.id === x.id); return `<button type="button" class="gt${x.id === g.id ? ' on' : ''}" style="--gc:${esc(x.colour)}" data-gtab="${x.id}"><i></i>${esc(x.name)} <small>${p && p.ok ? '✓' : 'not finished'}</small></button>`; }).join('')}
      ${gs.length > 1 ? `<label class="hint right">Copy another group's week<select id="copyweek"><option value="">Pick a group…</option>${gs.filter(x => x.id !== g.id).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}</div>` : '';
    body(`${tabs}<section class="card" id="blockform">${programmeBoard()}</section>`);
  }
  function programmeBoard() {
    const b = block(), ss = sessionsOf(b.id), isG = F._kind === 'group';
    const who = isG ? `${F.name}'s week` : 'The week';
    return `<div class="ch"><h2>3 · ${esc(who)}</h2><span class="muted small">${isG ? `${esc(F.aim || '')}` : 'Everyone on the team'} · the same every week of the block</span></div>
      <p class="help">Drag a session onto a day, or tap it and then a day. ✎ opens a session to change its exercises, doses and what players log. ${isG ? 'A session can be in more than one group\'s week: change it once and every group gets it.' : 'For different weeks for different players, add groups in step 2.'}</p>
      ${patternBoard(ss)}
      ${savebar(`Save ${isG ? esc(F.name) + "'s" : 'the'} week`, '')}`;
  }

  // ---- clicks for the step pages ----
  async function stepClicks(q) {
    const go = q('[data-go]');
    if (go) { if (!leave()) return true; page = go.dataset.go; if (go.dataset.gid) gtab = +go.dataset.gid; editSess = false; F = null; history.replaceState(null, '', '#' + page); draw(); window.scrollTo(0, 0); return true; }
    const gt = q('[data-gtab]');
    if (gt) { if (String(gtab) === gt.dataset.gtab || !leave()) return true; gtab = +gt.dataset.gtab; F = null; draw(); return true; }
    const es = q('[data-editsess]');
    if (es) { if (!leave()) return true; sessionId = +es.dataset.editsess; editSess = true; F = null; draw(); window.scrollTo(0, 0); return true; }
    if (q('[data-backprog]')) { if (!leave()) return true; editSess = false; F = null; draw(); return true; }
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
    if (q('[data-markready]')) {
      const b = block();
      try { await call({ action: 'block_save', block: { ...b, ready: true } }); await load(true); toast(`${b.name} is ready. Check the preview, then publish.`); } catch (e) { toast(e.message, 7000); }
      return true;
    }
    return false;
  }
  // The preview page reloads itself when a second preview arrives (account.js).
  function sendPreviewReload() { const fr = $('#pvframe'); if (fr) { fr.src = '../?preview=1&g=' + encodeURIComponent(pvGroup); } }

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
        <span class="grip" aria-hidden="true">⋮⋮</span><span class="nm"><b>${esc(s.name)}${s.ready ? '' : '<span class="tag nr">not ready</span>'}</b>
        <small>${esc(KINDS[s.kind] || cap(s.kind || 'gym'))}${+s.minutes ? ` · ${+s.minutes} min` : ''}</small></span>
        <span class="n">${uses(s.id) ? `${uses(s.id)}× a week` : 'not used'}${alsoIn(s.id) ? `<em>also ${esc(alsoIn(s.id))}</em>` : ''}</span>
        <button type="button" class="ed" data-editsess="${s.id}" title="Edit ${esc(s.name)}" aria-label="Edit ${esc(s.name)}">✎</button></div>`).join('') || '<p class="muted small">No sessions yet.</p>'}</div>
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
      } catch (e) { saveError(e); }
      return;
    }
    const x = { ...F, weeks: +F.weeks, pattern: pat(F.pattern) };
    try {
      const j = await call({ action: 'block_save', block: x });
      dirty = false; F = null; blockId = j.block.id;
      await load(true);
      toast(j.warnings && j.warnings.length ? 'Block saved. ' + j.warnings.join(' ') : 'Block saved. Players see it once you publish.', 6000);
    } catch (e) { saveError(e); }
  }
  function newBlock(copyOf) {
    const last = blocksOf(teamId).slice(-1)[0];
    const start = copyOf ? add(endOf(copyOf), 1) : last ? add(endOf(last), 1) : add(monday(todayIso()), 7);
    pop({
      title: copyOf ? `Copy ${copyOf.name}` : 'New block',
      steps: [{ title: 'Name and dates', html: `
        ${copyOf ? `<p class="help">The new block gets a copy of every session in ${esc(copyOf.name)}, with its doses, and the same weekly pattern. Change what you need, then tick Ready to publish.</p>` : '<p class="help">Give the block a name and dates. Then add its sessions on the Sessions page and set its weekly pattern here.</p>'}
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
        toast(copyOf ? 'Block copied. It is a draft until you tick Ready to publish.' : 'Block created. Next, add its sessions.');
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
    if (!secs.length) secs.push({ title: '', note: '', rows: [] });
    return { _kind: 'session', id: s.id, block_id: s.block_id, name: s.name, kind: s.kind, minutes: s.minutes ?? '', note: s.note || '', ready: !!s.ready, sections: secs };
  }
  const toItems = x => x.sections.flatMap(sec => sec.rows.filter(r => (r.exercise || '').trim()).map(r => ({ section: sec.title, section_note: sec.note, exercise: r.exercise.trim(), rest: r.rest, doses: r.doses, log: r.log || null })));
  const LOGS = [['', '–'], ['kgxreps', 'kg × reps'], ['kg', 'kg'], ['cm', 'cm'], ['s', 'seconds'], ['reps', 'reps'], ['time', 'time (m:ss)']];
  const carried = (doses, w) => { let last = ''; for (let i = 0; i < w; i++) last = (doses[i] || '').trim() || last; return last; };

  function sessions() {
    const b = block();
    const list = b ? sessionsOf(b.id) : [];
    if (b && !list.some(s => s.id === sessionId) && !(F && F._kind === 'session' && !F.id)) sessionId = list.length ? list[0].id : null;
    const s = list.find(x => x.id === sessionId);
    if (s && (!F || F._kind !== 'session' || F.id !== s.id)) { F = toForm(s); dirty = false; }
    if (!s && !(F && F._kind === 'session' && !F.id)) { F = null; dirty = false; }
    body(`<div class="cols">
      <section class="card"><div class="ch"><h2>Block</h2></div>
        ${blocksOf(teamId).length ? `<select id="blockpick" style="width:100%">${blocksOf(teamId).map(x => `<option value="${x.id}"${x.id === blockId ? ' selected' : ''}>${esc(x.name)} (${short(x.start_on)}, ${x.weeks} wk)</option>`).join('')}</select>` : '<p class="muted">No blocks yet. Create one on Programmes.</p>'}
        ${b ? `<h3>Sessions in this block</h3><ul class="list">${list.map(x => `<li><button class="item${x.id === sessionId && F && F.id ? ' on' : ''}" data-session="${x.id}"><b><i class="kind ${x.kind}"></i>${esc(x.name)}</b>
          <small>${esc(cap(x.kind))}${x.minutes ? ` · ${x.minutes} min` : ''} · ${x.items.length} exercise${x.items.length === 1 ? '' : 's'}</small><span class="badge ${x.ready ? 'ready' : 'draft'}">${x.ready ? 'Ready' : 'Not ready'}</span></button></li>`).join('') || '<li class="muted small">No sessions yet.</li>'}</ul>
          <div class="row" style="margin-top:10px"><button class="btn navy" data-newsession>+ New session</button></div>` : ''}
      </section>
      <section class="card" id="sessform">${F && F._kind === 'session' ? sessionForm(b) : `<div class="empty">${b ? 'Pick a session, or add one with <b>+ New session</b>.' : 'Create a block on Programmes first.'}</div>`}</section>
    </div>`);
  }
  const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

  function sessionForm(b) {
    const W = b.weeks, names = exerciseNames();
    const wkHead = Array.from({ length: W }, (_, w) => `<th>Wk ${w + 1}${w ? ` <button type="button" class="link" data-copyweek="${w}" title="Same as week ${w}: copy week ${w}'s doses into week ${w + 1}">=${w}</button>` : ''}</th>`).join('');
    const rowsHtml = F.sections.map((sec, si) => {
      const head = `<tr class="sec"><td class="ex"><input type="text" data-bind="sections.${si}.title" value="${esc(sec.title)}" placeholder="Section (e.g. A · Power)"></td>
        <td colspan="${W + 2}"><input type="text" class="secnote" data-bind="sections.${si}.note" value="${esc(sec.note)}" placeholder="Note for this section (once for all its exercises)"></td>
        <td class="acts"><button type="button" data-secup="${si}" title="Move section up">↑</button><button type="button" data-secdel="${si}" title="Remove section">✕</button></td></tr>`;
      const rows = sec.rows.map((r, ri) => {
        const known = !r.exercise || names.has(r.exercise.trim().toLowerCase());
        return `<tr><td class="ex${known ? '' : ' unknown'}"><input type="text" list="exlist" data-bind="sections.${si}.rows.${ri}.exercise" data-live="ex" value="${esc(r.exercise)}" placeholder="Exercise">
          ${known ? '' : `<button type="button" class="link" data-addex="${esc(r.exercise)}">Add “${esc(r.exercise)}” to Exercises</button>`}</td>
          <td class="rest"><input type="text" data-bind="sections.${si}.rows.${ri}.rest" value="${esc(r.rest)}" placeholder="Rest"></td>
          ${Array.from({ length: W }, (_, w) => `<td class="wk"><input type="text" data-bind="sections.${si}.rows.${ri}.doses.${w}" data-live="dose" value="${esc(r.doses[w] || '')}" placeholder="${esc(w ? carried(r.doses, w) : '')}"></td>`).join('')}
          <td class="lgc"><select data-bind="sections.${si}.rows.${ri}.log" class="${r.log ? 'on' : ''}" title="Players type in a number for this exercise">${LOGS.map(([k, l]) => `<option value="${k}"${(r.log || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></td>
          <td class="acts"><button type="button" data-rowup="${si}.${ri}" title="Move up">↑</button><button type="button" data-rowdn="${si}.${ri}" title="Move down">↓</button><button type="button" data-rowdel="${si}.${ri}" title="Remove">✕</button></td></tr>`;
      }).join('');
      return head + rows + `<tr><td class="ex" colspan="${W + 4}"><button type="button" class="addpill" data-addrow="${si}">+ Add exercise${sec.title ? ` to ${esc(sec.title)}` : ''}</button></td></tr>`;
    }).join('');
    const cards = F.sections.map((sec, si) => `<div class="sechead">${esc(sec.title || 'Session')}</div>${sec.note ? `<p class="small muted">${esc(sec.note)}</p>` : ''}
      ${sec.rows.map((r, ri) => `<button type="button" class="cardrow" data-editrow="${si}.${ri}"><span><b>${esc(r.exercise || 'New exercise')}</b><small>${esc(r.doses[0] || '–')}${W > 1 ? ` → Wk ${W}: ${esc(carried(r.doses, W) || '–')}` : ''}${r.rest ? ` · rest ${esc(r.rest)}` : ''}</small></span>›</button>`).join('')}
      <button type="button" class="addpill" data-addrowpop="${si}">+ Add exercise</button>`).join('');
    const usedBy = F.id ? weekUsers(F.id) : [];
    return `<p class="back"><button type="button" class="link" data-backprog>← Back to ${esc(progName())}'s week</button></p>
      <div class="ch"><h2>${esc(F.name || 'New session')}</h2><span class="muted small">${esc(b.name)} · ${W} weeks${usedBy.length ? ` · in the week of ${esc(usedBy.join(', '))}` : ''}</span></div>
      ${usedBy.length > 1 ? `<div class="msg">Shared: ${esc(usedBy.join(' and '))} all use this session, so a change here reaches all of them. For a different version, use <b>Make a copy</b> and put the copy in one group's week.</div>` : ''}
      <div class="grid3">
        <label class="f">Session name<input type="text" data-bind="name" value="${esc(F.name)}" maxlength="60" placeholder="e.g. Gym 1"></label>
        <label class="f">Kind<select data-bind="kind">${['gym', 'speed', 'run'].map(k => `<option value="${k}"${F.kind === k ? ' selected' : ''}>${cap(k)}</option>`).join('')}</select></label>
        <label class="f">Minutes<input type="number" data-bind="minutes" value="${esc(F.minutes)}" min="0" max="600"></label>
      </div>
      <label class="f">Session note <small>(players see this first: warm-up, how hard, equipment)</small><textarea data-bind="note" rows="2" maxlength="1000">${esc(F.note)}</textarea></label>
      <h3>Exercises and doses</h3>
      <p class="help">One row per exercise, weeks across. Leave a week blank to keep last week's dose (shown in grey). “=1” copies a week's doses into the next one. <b>Players log</b>: pick what players type in for that exercise (e.g. kg × reps for their best set). They get a box under it in the diary, with what they logged last time.</p>
      <datalist id="exlist">${D.exercises.map(e => `<option value="${esc(e.name)}">`).join('')}</datalist>
      <div class="gridwrap wide"><table class="sg"><thead><tr><th class="ex">Exercise</th><th>Rest</th>${wkHead}<th class="lgc" title="Players type in a number for this exercise, e.g. their best set">Players log</th><th></th></tr></thead><tbody>${rowsHtml}</tbody></table></div>
      <div class="cards">${cards}</div>
      <div class="gridtools"><button type="button" class="btn ghost" data-addsec>+ Add section</button></div>
      <label class="check"><input type="checkbox" data-bind="ready" ${F.ready ? 'checked' : ''}><span>Ready<small>Unticked: players see only the session note (“details to come”). Handy while a coach is still writing it.</small></span></label>
      ${savebar('Save session', F.id ? `<button class="link" data-copysession>Make a copy</button><button class="link danger" data-delsession>Delete session</button>` : '')}`;
  }
  function redrawSession() { const el = $('#sessform'); if (el) { const y = window.scrollY; el.innerHTML = sessionForm(block()); window.scrollTo(0, y); } }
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
        const row = { exercise: exerciseNames().get(ex.toLowerCase()).name, rest: fv(f, 'rest'), doses: Array.from({ length: Math.max(b.weeks, r.doses.length) }, (_, w) => w < b.weeks ? fv(f, 'w' + w) : r.doses[w] || '') };
        if (isNew) F.sections[si].rows.push(row); else F.sections[si].rows[ri] = row;
        setDirty(true); redrawSession();
      }
    });
  }
  async function saveSession() {
    const x = { id: F.id, block_id: F.block_id, name: F.name, kind: F.kind, minutes: F.minutes, note: F.note, ready: F.ready, items: toItems(F) };
    try {
      const j = await call({ action: 'session_save', session: x });
      dirty = false; F = null; sessionId = j.session.id;
      await load(true);
      toast('Session saved. Players see it once you publish.');
    } catch (e) { saveError(e); }
  }
  function newSessionPop(stay) {
    const b = block();
    pop({
      title: 'New session', steps: [{ title: 'Session', html: `<p class="help">For ${esc(b.name)}. You add its exercises next.</p>
        <label class="f">Name<input type="text" name="name" required maxlength="60" placeholder="e.g. Gym 2"></label>
        <label class="f">Kind<select name="kind"><option value="gym">Gym</option><option value="speed">Speed</option><option value="run">Run</option></select></label>
        <label class="f">Minutes <small>(optional)</small><input type="number" name="minutes" min="0" max="600"></label>` }],
      saveLabel: 'Create',
      onSave: async f => {
        const j = await call({ action: 'session_save', session: { block_id: b.id, name: fv(f, 'name'), kind: fv(f, 'kind'), minutes: fv(f, 'minutes'), ready: false, items: [] } });
        if (stay) { await load(true); toast(`${j.session.name || 'Session'} created. Drag it onto a day, and add its exercises on the Sessions page.`, 6000); return; }
        sessionId = j.session.id; F = null; dirty = false; editSess = true;
        await load(true); toast('Session created. Add its exercises, then Save. Then drag it onto a day.');
      }
    });
  }

  // =====================================================================
  // Exercises
  // =====================================================================
  function exercises() {
    const q = exSearch.toLowerCase();
    const list = D.exercises.filter(e => !q || [e.name, e.type, e.cue].join(' ').toLowerCase().includes(q));
    body(`<section class="card"><div class="ch"><h2>Exercises</h2><div class="row"><input type="search" class="search" id="exsearch" placeholder="Search" value="${esc(exSearch)}"><button class="btn navy" data-addex="">+ Add exercise</button></div></div>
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
      onSave: async f => { await save({ action: 'exercise_save', exercise: { id: e && e.id, name: fv(f, 'name'), type: fv(f, 'type'), cue: fv(f, 'cue'), video: fv(f, 'video') } }, e ? 'Exercise saved.' : 'Exercise added.'); }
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
  function testing() {
    const T = D.testing, t = team();
    const days = T.days.filter(d => d.team_id === teamId);
    const st = t.testing;
    body(`<div class="cols" style="grid-template-columns:1fr 1fr">
      <section class="card"><div class="ch"><h2>4 · Testing</h2></div>
        ${block() ? `<p class="help">Test days in ${esc(block().name)} (${short(block().start_on)} to ${shortY(endOf(block()))}) are shaded. A test day shows in every player's diary on the day, whatever their group.</p>` : ''}
        ${t.juvenile ? '<div class="msg warn">This is a juvenile team. Testing stays off until parental consent is set up.</div>'
          : t.demo ? '<div class="msg warn">This team holds demo testing data (made-up players). It has to be removed before real testing is set up.</div>'
          : `<form id="ttform" class="row" style="align-items:flex-end">
            <label class="f">Testing<select name="live"><option value="1"${st && st.live ? ' selected' : ''}>Live</option><option value="0"${!st || !st.live ? ' selected' : ''}>Off</option></select></label>
            <label class="f">Players see<select name="players_see">${Object.entries(SEE).map(([k, l]) => `<option value="${k}"${(st ? st.players_see : 'own') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
            <button class="btn navy" type="submit" style="margin-bottom:10px">Save</button></form>
            <p class="help">Testing saves straight away: it isn't part of the diary Publish. Teams with testing Off see nothing about it.</p>`}
        <h3>Test days</h3>
        <table class="t"><thead><tr><th>Date</th><th>Name</th><th>Battery</th><th></th></tr></thead><tbody>
          ${days.map(d => `<tr class="${block() && d.day >= block().start_on && d.day <= endOf(block()) ? 'inblock' : ''}"><td>${shortY(d.day)}</td><td>${esc(d.name)}</td><td>${esc(d.session || '')}${d.has_results ? '<br><span class="badge ready">Results in</span>' : ''}</td><td>${t.demo ? '' : `<button class="link" data-editday="${d.id}">Edit</button>`}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">No test days yet.</td></tr>'}
        </tbody></table>
        ${t.demo || t.juvenile ? '' : `<div class="row" style="margin-top:10px"><button class="btn navy" data-addday ${T.batteries.length ? '' : 'disabled title="Add a battery first"'}>+ Test day</button></div>`}
      </section>
      <section class="card"><div class="ch"><h2>Batteries</h2>${D.all ? '<button class="btn navy" data-addbat>+ Battery</button>' : ''}</div>
        <p class="help">A battery is the set of tests done on a test day. Shared by the club.</p>
        <ul class="list">${T.batteries.map(b => `<li><button class="item" ${D.all ? `data-editbat="${b.id}"` : 'disabled'}><b>${esc(b.name)}</b><small>${b.tests.map(esc).join(' · ')}</small></button></li>`).join('') || '<li class="muted small">None yet.</li>'}</ul>
        <div class="ch" style="margin-top:18px"><h2>Tests</h2>${D.all ? '<button class="btn navy" data-addtest>+ Test</button>' : ''}</div>
        <table class="t stack"><thead><tr><th>Test</th><th>Unit</th><th>Better</th><th>Target</th><th></th></tr></thead><tbody>
          ${T.tests.map(x => `<tr><td><b>${esc(x.name)}</b>${x.has_results ? ' <span class="badge">results</span>' : ''}</td><td>${esc(x.unit)}</td><td class="small">${esc(BETTER[x.better] || x.better)}</td><td class="small">${esc(x.target || '')}</td><td>${D.all ? `<button class="link" data-edittest="${x.id}">Edit</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No tests yet.</td></tr>'}
        </tbody></table>
      </section></div>`);
    const f = $('#ttform');
    if (f) f.onsubmit = async e => { e.preventDefault(); try { await save({ action: 'testing_team_save', team: teamId, live: fv(f, 'live') === '1', players_see: fv(f, 'players_see') }, 'Testing saved.'); } catch (x) { toast(x.message, 7000); } };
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
        <label class="f">Date<input type="date" name="day" value="${esc(d ? d.day : '')}" required></label>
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
    const t = team();
    body(`<div class="pv">
      <div>
        <section class="card pubbox" id="pubbox"><p class="muted">Checking the plan…</p></section>
        <section class="card"><div class="ch"><h2>Preview ${esc(teamShort(t.name))}</h2>
          <label class="row small"><input type="checkbox" id="pvdrafts" ${pvDrafts ? 'checked' : ''}> Also show blocks not ready yet</label></div>
          ${groupsOf(blockId).length ? `<div class="gtabs small">${groupsOf(blockId).map(g => `<button type="button" class="gt${String(pvGroup || groupsOf(blockId)[0].id) === String(g.id) ? ' on' : ''}" style="--gc:${esc(g.colour)}" data-pvgroup="${g.id}"><i></i>As a player in ${esc(g.name)}</button>`).join('')}</div>` : ''}
          <p class="help">This is the player's diary, drawn from what is saved now. Tap around it as a player would: ticks here aren't saved.</p>
          <div id="pvmsgs"><p class="muted">Loading the preview…</p></div>
        </section>
      </div>
      <div class="phone"><iframe id="pvframe" title="Player's diary preview" src="../?preview=1"></iframe></div>
    </div>`);
    runPreview();
  }
  async function runPreview() {
    const t = team();
    PV = null;
    let j;
    try { j = await call({ action: 'preview', team: teamId, drafts: pvDrafts }); }
    catch (e) { $('#pvmsgs').innerHTML = `<div class="msg bad">${esc(e.message)}</div>`; return; }
    if (page !== 'publish' || t !== team()) return;
    PV = j;
    $('#pvmsgs').innerHTML = (j.plan ? `<div class="msg">${esc(j.summary || '')}</div>` : '') + msgList('bad', 'Fix before publishing', j.errors) + msgList('warn', 'Worth a look', j.warnings);
    sendPreview();
    const can = j.plan && !(j.errors || []).length && !pvDrafts;
    const why = pvDrafts ? 'Untick “Also show blocks not ready yet” to publish: only blocks marked Ready go to players.'
      : (j.errors || []).length ? 'Fix the problems listed below first.' : !j.plan ? 'There is nothing to publish yet: mark a block Ready first.' : '';
    $('#pubbox').innerHTML = `<div class="pubrow"><div class="pubtxt"><h2>Publish ${esc(teamShort(t.name))}</h2>
      ${t.published_at ? `<p class="help">Last published ${esc(ago(t.published_at))}${t.published_by ? ' by ' + esc(t.published_by) : ''}.${t.unpublished ? ' <b>There are changes since then.</b>' : ' Nothing has changed since.'}</p>` : '<p class="help">Not published yet. Players see “No plan yet” until you do.</p>'}
      <p class="small muted">Players see exactly the preview on the right from the moment you publish.</p></div>
      <button class="btn pub" data-publish ${can ? '' : 'disabled'}>${UP_ICON}<span>Publish to players</span></button></div>
      ${why ? `<div class="msg warn">${esc(why)}</div>` : ''}
      ${block() && !block().ready ? `<div class="msg warn"><b>${esc(block().name)} is not marked ready yet.</b> Players only get blocks marked ready. <button class="btn navy" data-markready>Mark ${esc(block().name)} ready</button></div>` : ''}`;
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
    const t = team();
    if (!confirm(`Publish ${teamShort(t.name)}? Players see this plan from now on.`)) return;
    const b = $('[data-publish]'); if (b) { b.disabled = true; b.lastChild.textContent = 'Publishing…'; }
    try {
      const j = await call({ action: 'publish', team: teamId });
      if (!j.published) { toast((j.errors || ['Not published']).join(' '), 8000); runPreview(); return; }
      await load(true);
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
    if (q('[data-headpub]')) {
      if (!leave()) return;
      page = 'publish'; history.replaceState(null, '', '#publish'); F = null; draw(); window.scrollTo(0, 0); return;
    }
    const pg = q('[data-page]');
    if (pg) { if ((pg.dataset.page === page && !editSess) || !leave()) return; page = pg.dataset.page; editSess = false; history.replaceState(null, '', '#' + page); F = null; draw(); window.scrollTo(0, 0); return; }
    if (q('[data-save]')) { if (F && (F._kind === 'block' || F._kind === 'group')) saveBlock(); else if (F && F._kind === 'session') saveSession(); return; }
    if (await stepClicks(q)) return;

    // Programmes
    const bl = q('[data-block]');
    if (bl) { if (+bl.dataset.block === blockId || !leave()) return; blockId = +bl.dataset.block; F = null; draw(); return; }
    if (q('[data-newblock]')) { if (leave()) newBlock(); return; }
    if (q('[data-copyblock]')) { if (leave()) newBlock(block()); return; }
    const lb = q('#blockform [data-lib]');
    if (lb) { picked = String(picked) === lb.dataset.lib ? null : lb.dataset.lib; redrawBlockForm(); return; }
    if (q('[data-libnew]')) { newSessionPop(true); return; }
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
      try { await call({ action: 'block_delete', id: b.id }); dirty = false; F = null; blockId = null; await load(true); toast('Block deleted.'); } catch (x) { toast(x.message, 7000); }
      return;
    }
    if (q('[data-gosessions]')) { if (!leave()) return; page = 'sessions'; sessionId = null; F = null; history.replaceState(null, '', '#sessions'); draw(); return; }

    // Sessions
    const se = q('[data-session]');
    if (se) { if (+se.dataset.session === sessionId && F && F.id || !leave()) return; sessionId = +se.dataset.session; F = null; draw(); return; }
    if (q('[data-newsession]')) { if (leave()) newSessionPop(); return; }
    if (q('[data-addsec]')) { F.sections.push({ title: '', note: '', rows: [{ exercise: '', rest: '', doses: [] }] }); setDirty(true); redrawSession(); return; }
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
      exercisePop(null, name);
      return;
    }
    if (q('[data-copysession]')) {
      if (!leave()) return;
      try { const j = await call({ action: 'session_copy', id: F.id }); sessionId = j.session.id; F = null; await load(true); toast('Copied. The copy is Not ready until you tick Ready.'); } catch (x) { toast(x.message, 7000); }
      return;
    }
    if (q('[data-delsession]')) {
      if (!confirm(`Delete ${F.name}? This can't be undone.`)) return;
      try { await call({ action: 'session_delete', id: F.id }); dirty = false; F = null; sessionId = null; await load(true); toast('Session deleted.'); } catch (x) { toast(x.message, 8000); }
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
    if (e.target.id === 'exsearch') { exSearch = e.target.value; const pos = e.target.selectionStart; exercises(); const s = $('#exsearch'); s.focus(); s.setSelectionRange(pos, pos); }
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
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && dirty) { e.preventDefault(); $('[data-save]') && $('[data-save]').click(); }
  });
  window.addEventListener('hashchange', () => {
    const p = pageFromHash();
    if (p !== page) { if (!leave()) { history.replaceState(null, '', '#' + page); return; } page = p; F = null; editSess = false; draw(); }
  });

  boot();
})();
