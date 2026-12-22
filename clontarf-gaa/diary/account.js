// Club training diary: sign-in with the CoachSmart login, which diary team to
// show, the player's details, and ticks saved to their account per team.
// diary.js waits on ACCOUNT.ready before drawing.
//
// Teams: only CoachSmart teams with the diary switched on (teams.diary), that the
// player is an active member of (or a diary admin for). One team: straight in.
// More than one: pick once (remembered on the phone), then switch from the header.
// The team's newest published plan and its CoachSmart events are loaded here.
window.ACCOUNT = (function () {
  const SUPABASE_URL = 'https://gyfporsbdftvtakdvukt.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.43.4/dist/umd/supabase.min.js';
  const FIELDS = [
    { k: 'first_name', l: 'First name', req: true, ac: 'given-name' },
    { k: 'last_name', l: 'Last name', req: true, ac: 'family-name' },
    { k: 'phone', l: 'Phone', type: 'tel', ac: 'tel' },
    { k: 'date_of_birth', l: 'Date of birth', type: 'date', ac: 'bday' },
    { k: 'emergency_name', l: 'Emergency contact name' },
    { k: 'emergency_phone', l: 'Emergency contact phone', type: 'tel' },
    { k: 'medical_notes', l: 'Injuries or medical notes', area: true }
  ];

  let sb = null, user = null, profile = null, store = {}, published = null, synced = false, done;
  let teams = [], team = null, events = [];
  // Juvenile teams use the diary as information only: ticks and numbers stay on
  // this phone and no details are asked for (the database refuses both too).
  const local = () => !!(team && team.juvenile);
  const ready = new Promise(r => { done = r; });
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const cacheKey = () => `diary:${user.id}:${team.team_id}`;
  // Preview: the admin page (admin/) shows this page in a frame and sends it the plan
  // to draw. Nothing is loaded from or saved to anyone's account.
  const PREVIEW = new URLSearchParams(location.search).has('preview') && window.parent !== window;
  let previewDay = null;
  const pickKey = () => 'diary-team:' + user.id;
  const CREST = 'icons/crest-white-edge.png';

  // ---- screens drawn over the page ----
  function gate(html) {
    let g = $('#gate');
    if (!g) { g = document.createElement('div'); g.id = 'gate'; document.body.appendChild(g); }
    g.innerHTML = `<div class="gate-in">${html}</div>`;
    g.hidden = false;
    document.body.classList.add('gated');
  }
  function ungate() {
    const g = $('#gate'); if (g) g.hidden = true;
    document.body.classList.remove('gated');
  }
  const signOutButton = (label = 'Sign out', cls = 'gbtn') => `<button class="${cls}" data-signout type="button">${label}</button>`;

  function showSignIn(msg = '') {
    gate(`<img src="${CREST}" alt="">
      <h2>Clontarf Training Diary</h2>
      <p class="gm">Use your CoachSmart email and password.</p>
      ${msg ? `<p class="gerr">${esc(msg)}</p>` : ''}
      <form id="signin">
        <label>Email<input name="email" type="email" autocomplete="email" required></label>
        <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
        <button class="gbtn" type="submit">Sign in</button>
      </form>
      <button class="glink" id="forgot" type="button">Forgot your password?</button>`);
    $('#signin').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, b = f.querySelector('button');
      b.disabled = true; b.textContent = 'Signing in…';
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      if (error) showSignIn(/invalid/i.test(error.message) ? 'That email and password did not match a CoachSmart account.' : error.message);
    };
    $('#forgot').onclick = async () => {
      const email = $('#signin').email.value.trim();
      if (!email) { showSignIn('Type your email first, then tap Forgot your password.'); return; }
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      showSignIn(error ? error.message : 'Check your email for a link to set a new password.');
    };
  }

  function showProfile(first) {
    if (local()) {
      gate(`<h2>Your account</h2><p class="gm">${esc(user.email)}</p>
        <p class="gm">This is a juvenile team, so the diary is for information only. Your ticks stay on this phone and no details are collected.</p>
        <button class="glink" id="close" type="button">Back to the diary</button>${signOutButton('Sign out', 'glink')}`);
      $('#close').onclick = ungate;
      return;
    }
    const p = profile || {};
    gate(`<h2>${first ? 'Your details' : 'Your account'}</h2>
      <p class="gm">${first ? 'Just once, so the coaches have what they need.' : esc(user.email)}</p>
      <form id="profile">
        ${FIELDS.map(f => `<label>${f.l}${f.req ? '' : ' <small>(optional)</small>'}${f.area
          ? `<textarea name="${f.k}" rows="3">${esc(p[f.k])}</textarea>`
          : `<input name="${f.k}" type="${f.type || 'text'}" value="${esc(p[f.k])}" ${f.ac ? `autocomplete="${f.ac}"` : ''} ${f.req ? 'required' : ''}>`}</label>`).join('')}
        <button class="gbtn" type="submit">Save</button>
      </form>
      ${first ? '' : `<button class="glink" id="close" type="button">Back to the diary</button>${signOutButton('Sign out', 'glink')}`}`);
    $('#profile').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, b = f.querySelector('button[type=submit]');
      const row = { user_id: user.id, updated_at: new Date().toISOString() };
      FIELDS.forEach(x => { row[x.k] = f[x.k].value.trim() || null; });
      b.disabled = true; b.textContent = 'Saving…';
      const { error } = await sb.from('diary_profiles').upsert(row);
      if (error) { b.disabled = false; b.textContent = 'Save'; alert('Could not save: ' + error.message); return; }
      profile = row; who(); ungate(); done();
    };
    if (!first) $('#close').onclick = ungate;
  }

  // On no diary team. A custom option: nothing to request, so just say so.
  function noDiary() {
    gate(`<img src="${CREST}" alt="">
      <h2>No training diary</h2>
      <p class="gm">There's no training diary for your team.</p>
      ${signOutButton()}`);
  }

  // Two or more diary teams: pick one. Remembered on this phone.
  const teamLine = t => t.programme ? `${esc(t.programme)}${t.plan_to && t.plan_to < today() ? ' · finished' : ''}` : 'No plan yet';
  function showPicker(first) {
    gate(`<img src="${CREST}" alt="">
      <h2>${first ? 'Your teams' : 'Switch team'}</h2>
      ${first ? `<p class="gm">You're on ${teams.length} teams with a diary. Pick one; you can switch at any time from the top of the page.</p>` : ''}
      <ul class="teams">${teams.map(t => `<li><button type="button" data-team="${t.team_id}">
        <span><b>${esc(String(t.team_name).replace(/^clontarf\s+/i, ''))}</b><small>${teamLine(t)}</small></span>
        <i>${team && team.team_id === t.team_id ? '✓' : '›'}</i></button></li>`).join('')}</ul>
      ${first ? '' : '<button class="glink" id="close" type="button">Back to the diary</button>'}`);
    if (!first) $('#close').onclick = ungate;
  }
  function choose(id) {
    try { localStorage.setItem(pickKey(), String(id)); } catch (e) {}
    const url = new URL(location.href); url.searchParams.delete('team');
    location.replace(url.pathname + url.search);   // a fresh start for the new team
  }

  function who() {
    const el = $('#who'); if (!el || !profile) return;
    el.textContent = profile.first_name || 'Account';
    el.hidden = false;
    const sw = $('#switch'); if (sw) sw.hidden = teams.length < 2;
  }

  const today = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())).toISOString().slice(0, 10); };
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

  // ---- after sign-in: which team, then its plan, events, ticks ----
  async function signedIn(u) {
    if (user && user.id === u.id) return;
    user = u;
    gate('<p class="gm">Loading your diary…</p>');
    const { data: list, error: listError } = await sb.rpc('diary_my_teams');
    if (listError) { gate(`<p class="gerr">Could not load your teams: ${esc(listError.message)}</p>${signOutButton()}`); return; }
    teams = list || [];
    if (!teams.length) { noDiary(); return; }
    const asked = new URLSearchParams(location.search).get('team');
    let saved = null; try { saved = localStorage.getItem(pickKey()); } catch (e) {}
    team = teams.find(t => String(t.team_id) === asked) || teams.find(t => String(t.team_id) === saved) || (teams.length === 1 ? teams[0] : null);
    if (!team) { showPicker(true); return; }
    try { store = JSON.parse(localStorage.getItem(cacheKey())) || {}; } catch (e) {}

    const none = Promise.resolve({ data: null, error: null });
    const [{ data: p }, { data: rows, error }, { data: pub }, { data: mine }, { data: groups }] = await Promise.all([
      local() ? none : sb.from('diary_profiles').select('*').eq('user_id', user.id).maybeSingle(),
      local() ? none : sb.from('diary_ticks').select('day, ticks').eq('user_id', user.id).eq('team_id', team.team_id),
      // The plan as last published from the club sheet (none yet = "No plan yet").
      sb.from('diary_plan').select('plan').eq('team_id', team.team_id).order('id', { ascending: false }).limit(1).maybeSingle(),
      // This player's own days from the old senior sheet (RLS: only their email's rows).
      sb.from('diary_player_days').select('*').eq('team_id', team.team_id),
      // Which group this player is in (blocks with groups only; RLS: their own rows).
      local() ? none : sb.from('diary_group_members').select('block_id, from_day, group_id').eq('user_id', user.id).order('from_day')
    ]);
    if (local()) synced = true;
    else if (!error) { store = {}; (rows || []).forEach(r => { store[r.day] = r.ticks; }); keep(); synced = true; }
    if (pub && pub.plan && pub.plan.blocks && pub.plan.blocks.length) {
      const own = {};
      (mine || []).forEach(r => { own[r.day] = { slots: r.slots, notes: r.notes || [], extras: r.extras || [] }; });
      published = { ...pub.plan, own, mygroups: groups || [] };
      // The team's CoachSmart events across the plan (all types; information only).
      const froms = pub.plan.blocks.map(b => b.from).sort(), tos = pub.plan.blocks.map(b => b.to).sort();
      const { data: ev } = await sb.rpc('diary_team_events', { p_team: team.team_id, p_from: froms[0], p_to: tos[tos.length - 1] });
      events = ev || [];
    } else {
      // No plan yet: still show what's coming up in CoachSmart.
      const { data: ev } = await sb.rpc('diary_team_events', { p_team: team.team_id, p_from: today(), p_to: addDays(today(), 28) });
      events = ev || [];
    }
    profile = p;
    if (local()) {
      // Nothing stored for juveniles: just the name CoachSmart already has, for the header.
      const { data: cs } = await sb.from('users').select('first_name').eq('user_id', user.id).maybeSingle();
      profile = { first_name: (cs && cs.first_name) || 'Account' };
      setFoot(); who(); ungate(); done();
      return;
    }
    if (!profile) {
      // First visit: start from the name and phone CoachSmart already has.
      const { data: cs } = await sb.from('users').select('first_name, last_name, phone_number').eq('user_id', user.id).maybeSingle();
      profile = cs ? { first_name: cs.first_name, last_name: cs.last_name, phone: cs.phone_number } : null;
      showProfile(true);
      profile = null;
      return;
    }
    setFoot(); who(); ungate(); done();
  }
  // Anything extra the team has switched on (the server decides; most teams have
  // nothing, and then nothing more is loaded or shown).
  async function extras() {
    let list = [];
    try { const { data } = await sb.rpc('diary_extras', { p_team: team.team_id }); list = data || []; } catch (e) {}
    list.filter(x => /^[a-z]+$/.test(x)).forEach(x => {
      const s = document.createElement('script');
      s.src = `extras/${x}.js?v=20261222a`;
      document.head.appendChild(s);
    });
  }
  ready.then(() => { if (team && !PREVIEW) extras(); });
  function setFoot() {
    const f = $('#saved-where');
    if (f && local()) f.textContent = 'Ticks and numbers stay on this phone only. Nothing is sent to the club.';
  }

  // ---- ticks: kept on the phone for speed, saved to the account a moment later ----
  const keep = () => { if (PREVIEW) return; try { localStorage.setItem(cacheKey(), JSON.stringify(store)); } catch (e) {} };
  // A day is "unsaved" from the moment it changes until the account confirms it;
  // days loaded from the account start out saved. Waiters hear how each save went.
  const pending = new Map(), unsaved = new Set(), waiters = new Map();
  function push(d) {
    if (local()) return Promise.resolve(true);
    unsaved.add(d);
    clearTimeout(pending.get(d));
    const result = new Promise(r => { (waiters.get(d) || waiters.set(d, []).get(d)).push(r); });
    pending.set(d, setTimeout(async () => {
      pending.delete(d);
      let error;
      try {
        ({ error } = await sb.from('diary_ticks').upsert({ user_id: user.id, team_id: team.team_id, day: d, ticks: store[d] || {}, updated_at: new Date().toISOString() }));
      } catch (e) { error = e; }
      if (error) console.warn('Not saved to account', error);
      else if (!pending.has(d)) unsaved.delete(d);
      const w = waiters.get(d) || []; waiters.delete(d);
      w.forEach(r => r(!error));
    }, 600));
    return result;
  }
  const ticked = (d, id) => !!(store[d] && store[d][id]);
  function toggle(d, id) {
    store[d] = store[d] || {};
    if (store[d][id]) delete store[d][id]; else store[d][id] = 1;
    keep(); return push(d);
  }
  // Several boxes at once (a session and its exercises), saved together.
  function setTicks(d, ids, on) {
    store[d] = store[d] || {};
    ids.forEach(id => { if (on) store[d][id] = 1; else delete store[d][id]; });
    keep(); return push(d);
  }
  // Numbers the player types in (bodyweight, best sets), kept with the day's ticks.
  // Resolves true once the account has it, false if the save failed.
  const value = (d, id) => (store[d] && typeof store[d][id] === 'string') ? store[d][id] : '';
  // The latest number typed for this id on a day before d (for "Last time").
  const before = (d, id) => {
    const days = Object.keys(store).filter(x => x < d && store[x] && typeof store[x][id] === 'string' && store[x][id]).sort();
    return days.length ? { day: days[days.length - 1], v: store[days[days.length - 1]][id] } : null;
  };
  function setValue(d, id, v) {
    store[d] = store[d] || {};
    if (v) store[d][id] = v; else delete store[d][id];
    keep(); return push(d);
  }
  const saved = d => synced && !unsaved.has(d);

  async function boot() {
    if (!window.supabase) {
      await new Promise(r => { const s = document.createElement('script'); s.src = SDK; s.onload = s.onerror = r; document.head.appendChild(s); });
    }
    if (!window.supabase) { gate('<p class="gerr">Could not load the sign-in. Please refresh.</p>'); return; }
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') { setNewPassword(); return; }
      if (session && session.user) signedIn(session.user);
    });
    const { data: { session } } = await sb.auth.getSession();
    if (!session) showSignIn();
  }

  function setNewPassword() {
    gate(`<h2>New password</h2><form id="newpw">
      <label>New password<input name="pw" type="password" autocomplete="new-password" minlength="6" required></label>
      <button class="gbtn" type="submit">Save password</button></form>`);
    $('#newpw').onsubmit = async e => {
      e.preventDefault();
      const { error } = await sb.auth.updateUser({ password: e.target.pw.value });
      if (error) { alert(error.message); return; }
      location.replace(location.pathname);
    };
  }

  document.addEventListener('click', async e => {
    if (PREVIEW) return;
    if (e.target.closest('#who')) showProfile(false);
    if (e.target.closest('#switch')) showPicker(false);
    const pick = e.target.closest('[data-team]');
    if (pick) choose(pick.dataset.team);
    if (e.target.closest('[data-signout]')) { await sb.auth.signOut(); location.reload(); }
  });
  function bootPreview() {
    gate('<p class="gm">Loading the preview…</p>');
    let started = false;
    window.addEventListener('message', e => {
      if (e.origin !== location.origin || e.source !== window.parent || !e.data || e.data.type !== 'diary-preview') return;
      if (started) { location.reload(); return; }   // a new preview: start again
      started = true;
      const x = e.data;
      user = { id: 'preview' };
      team = { team_id: x.team.team_id, team_name: x.team.team_name, juvenile: true };
      teams = [team];
      profile = { first_name: 'Preview' };
      published = { ...x.plan, own: {}, mygroups: [], previewGroup: x.group || null };
      events = x.events || [];
      previewDay = x.day || null;
      synced = true;
      const f = $('#saved-where'); if (f) f.textContent = 'Preview: ticks and numbers here are not saved.';
      who(); ungate(); done();
    });
    window.parent.postMessage({ type: 'diary-preview-ready' }, location.origin);
  }
  if (PREVIEW) bootPreview(); else boot();
  return {
    ready, ticked, toggle, setTicks, value, setValue, saved, before,
    published: () => published, team: () => team, events: () => events, local,
    client: () => sb, user: () => user, preview: () => PREVIEW, previewDay: () => previewDay
  };
})();
