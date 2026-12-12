// Clontarf Girls 2012 · Féile 2027 diary: sign-in with the CoachSmart login,
// then the newest plan published from the coaches' sheet and the team's
// CoachSmart events. diary.js waits on FEILE_ACCOUNT.ready.
//
// Only active members of Girls 2012 (team 75) and Féile diary admins get in:
// checked in the database (feile_diary_ok), not just here. The girls are
// juveniles, so nothing about them is sent or stored: ticks and groups stay on
// this phone. Opened from the v3 app as ...?token=<jwt>: no sign-in screen.
window.FEILE_ACCOUNT = (function () {
  const SUPABASE_URL = 'https://gyfporsbdftvtakdvukt.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.43.4/dist/umd/supabase.min.js';
  const TOKEN = new URLSearchParams(location.search).get('token') || '';
  const SEEN = 'feile27:in'; // this phone has been let in before (works offline from the saved copy)
  let sb = null, done;
  const ready = new Promise(r => { done = r; });
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function gate(html) {
    let g = $('#gate');
    if (!g) { g = document.createElement('div'); g.id = 'gate'; document.body.appendChild(g); }
    g.innerHTML = `<div class="gate-in">${html}</div>`;
    g.hidden = false;
    document.body.classList.add('gated');
  }
  function ungate() { const g = $('#gate'); if (g) g.hidden = true; document.body.classList.remove('gated'); }

  function showSignIn(msg = '') {
    gate(`<img src="../images/clontarf-crest.png" alt="">
      <h2>Road to Féile</h2>
      <p class="gm">Clontarf Girls 2012. Sign in with your family's CoachSmart email and password.</p>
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

  function notOnTeam(email) {
    try { localStorage.removeItem(SEEN); } catch (e) {}
    gate(`<img src="../images/clontarf-crest.png" alt="">
      <h2>Not on the team</h2>
      <p class="gm">${esc(email || 'This account')} isn't linked to Clontarf Girls 2012 in CoachSmart.</p>
      <p class="gm">Sign in with the account you use for the team in CoachSmart, or ask a coach to add you.</p>
      <button class="gbtn" id="out" type="button">Sign out</button>`);
    $('#out').onclick = signOut;
  }

  async function load(email) {
    const { data: ok, error } = await sb.rpc('feile_diary_ok');
    if (error) throw error;
    if (!ok) { notOnTeam(email); return; }
    try { localStorage.setItem(SEEN, '1'); } catch (e) {}
    const F = window.FEILE;
    const [plan, events] = await Promise.all([
      sb.rpc('feile_diary_plan'),
      sb.rpc('feile_diary_events', { p_from: F.VIEW_START, p_to: F.FEILE_END })
    ]);
    if (plan.error) throw plan.error;
    if (events.error) throw events.error;
    ungate();
    done({ plan: plan.data || null, events: events.data || [] });
  }

  async function signOut() { try { localStorage.removeItem(SEEN); } catch (e) {} if (sb) await sb.auth.signOut(); location.reload(); }

  // A phone let in before can carry on from its saved copy while offline.
  const offline = () => { if (localStorage.getItem(SEEN)) { ungate(); done(null); } else gate('<p class="gerr">Could not reach CoachSmart. Check your connection and try again.</p><button class="gbtn" onclick="location.reload()">Try again</button>'); };

  function start() {
    const s = document.createElement('script');
    s.src = SDK;
    s.onload = async () => {
      sb = TOKEN
        ? window.supabase.createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: 'Bearer ' + TOKEN } }, auth: { persistSession: false } })
        : window.supabase.createClient(SUPABASE_URL, ANON);
      if (TOKEN) { load('').catch(offline); return; }
      let started = false;
      const go = session => { if (started) return; started = true; load(session.user.email).catch(e => { console.warn(e); offline(); }); };
      sb.auth.onAuthStateChange((ev, session) => {
        if (ev === 'PASSWORD_RECOVERY') {
          gate(`<h2>New password</h2><form id="np"><label>New password<input name="pw" type="password" minlength="6" autocomplete="new-password" required></label><button class="gbtn">Save</button></form>`);
          $('#np').onsubmit = async e => { e.preventDefault(); const { error } = await sb.auth.updateUser({ password: e.target.pw.value }); if (error) alert(error.message); else go(session); };
          return;
        }
        if (session) go(session);
      });
      const { data: { session } } = await sb.auth.getSession();
      if (session) go(session); else showSignIn();
    };
    s.onerror = offline;
    document.head.appendChild(s);
  }

  // Until someone signs in on this phone, the page waits behind the sign-in.
  if (!localStorage.getItem(SEEN)) gate('<p class="gm">Loading…</p>');
  start();
  return { ready, signOut, inApp: !!TOKEN };
})();
