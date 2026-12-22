// Club diary fitness testing · coaches' screen (tablet first). Sign in with
// CoachSmart; the diary-tests edge function answers only coaches of a team that is
// Live on the club testing sheet (Coach/Admin on the team, or a diary admin).
//   Entry: pick a station (a test), go down the squad typing each best effort.
//          Each value saves when you leave the box. Absent / Injured leave a player
//          out of that day's averages.
//   Squad: results and T-scores for the day, sorted by average T, then
//          "Approve & publish to players" (players see nothing before that).
// Opened from the diary's Test day card: ?team=<id>&day=<id>.
(function () {
  const SUPABASE_URL = 'https://gyfporsbdftvtakdvukt.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.43.4/dist/umd/supabase.min.js';
  const FN = SUPABASE_URL + '/functions/v1/diary-tests';
  const CREST = '../icons/crest-white-edge.png';

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayLabel = d => `${DOW[new Date(d + 'T00:00:00Z').getUTCDay()]} ${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`;
  const time = ts => { const d = new Date(ts); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} on ${d.getDate()} ${MON[d.getMonth()]}`; };
  const params = new URLSearchParams(location.search);
  const teamId = params.get('team');

  let sb = null, D = null, view = 'entry', station = 0, msg = '';
  const saveState = {};   // "member:test" -> 'ok' | 'bad'

  function fmt(v, t) {
    if (typeof v !== 'number') return '';
    if (t.unit === 'm:ss') { const s = Math.round(v); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    return Number(v).toFixed(t.decimals);
  }
  const unitLabel = t => t.unit === 'm:ss' ? 'm:ss' : t.unit;

  async function call(body) {
    const { data: { session } } = await sb.auth.getSession();
    const res = await fetch(FN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session && session.access_token) },
      body: JSON.stringify({ team: teamId, ...body })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(out.error || 'Error ' + res.status); e.status = res.status; throw e; }
    return out;
  }

  // ---- screens ----
  function box(html) { $('#app').innerHTML = `<div class="centre"><div class="box">${html}</div></div>`; }
  function signIn(err = '') {
    box(`<img src="${CREST}" alt=""><h2>Test day</h2><p class="muted">Sign in with your CoachSmart email and password.</p>
      ${err ? `<p class="err">${esc(err)}</p>` : ''}
      <form id="si"><label>Email<input name="email" type="email" autocomplete="email" required></label>
      <label>Password<input name="pw" type="password" autocomplete="current-password" required></label>
      <button class="btn navy" type="submit">Sign in</button></form>`);
    $('#si').onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pw.value });
      if (error) signIn(/invalid/i.test(error.message) ? 'That email and password did not match a CoachSmart account.' : error.message);
    };
  }

  async function load(dayId) {
    try {
      D = await call({ action: 'coach', day: dayId });
      if (!D.days.length) { box(`<h2>No test days yet</h2><p class="muted">Add test days on the club testing sheet and publish.</p>`); return; }
      draw();
    } catch (e) {
      if (e.status === 401) { signIn(); return; }
      box(`<img src="${CREST}" alt=""><h2>Not available</h2><p class="muted">${e.status === 404 || e.status === 403
        ? 'This page is for the coaches of a testing team. Open it from the Test day card in the diary.' : esc(e.message)}</p>
        <button class="btn" data-signout type="button">Sign out</button>`);
    }
  }

  const away = id => D.away[id];
  const val = (id, t) => (D.values[id] || {})[t.id];
  const present = () => D.roster.filter(p => !away(p.member_id));
  const countFor = t => present().filter(p => typeof val(p.member_id, t) === 'number').length;

  function header() {
    const d = D.day;
    return `<header class="top"><div class="top-in">
      <img src="${CREST}" alt="Clontarf GAA crest">
      <div class="tt"><div class="club">Test day · coaches</div><h1>${esc(String(D.team.team_name).replace(/^clontarf\s+/i, ''))}</h1></div>
      <select id="day" aria-label="Test day">${D.days.map(x => `<option value="${x.id}" ${x.id === d.id ? 'selected' : ''}>${esc(dayLabel(x.day))} · ${esc(x.name)}${x.approved_at ? ' ✓' : ''}</option>`).join('')}</select>
      <div class="state">${d.approved_at ? 'Published to players' : 'Not yet visible to players'}</div>
      <div class="views"><button type="button" data-view="entry" class="${view === 'entry' ? 'on' : ''}">Enter</button><button type="button" data-view="squad" class="${view === 'squad' ? 'on' : ''}">Squad &amp; approve</button></div>
    </div></header>`;
  }

  function entry() {
    const t = D.tests[station] || D.tests[0];
    const n = present().length;
    const pills = D.tests.map((x, i) => { const c = countFor(x); return `<button type="button" data-station="${i}" class="${i === station ? 'on' : ''}">${esc(x.name)}<i class="${c >= n && n ? 'full' : ''}">${c >= n && n ? '✓' : c + '/' + n}</i></button>`; }).join('');
    const rows = D.roster.map(p => {
      const a = away(p.member_id), k = p.member_id + ':' + t.id;
      const field = a ? `<span class="away">${a === 'injured' ? 'Injured' : 'Absent'}</span>`
        : `<input aria-label="${esc(p.name)} ${esc(t.name)}" inputmode="${t.unit === 'm:ss' ? 'text' : 'decimal'}" enterkeyhint="next" data-m="${p.member_id}" value="${esc(fmt(val(p.member_id, t), t))}" placeholder="–"><span class="u">${esc(unitLabel(t))}</span><span class="ok${saveState[k] === 'bad' ? ' bad' : ''}" data-ok="${k}">${saveState[k] === 'ok' ? '✓' : saveState[k] === 'bad' ? '!' : ''}</span>`;
      const byp = !a && ((D.by_player || {})[p.member_id] || []).includes(t.id) && val(p.member_id, t) !== undefined;
      return `<div class="pl"><span class="nm">${esc(p.name)}${byp ? '<small class="byp">Typed by player</small>' : ''}</span>${field}
        <button type="button" class="tog abs${a === 'absent' ? ' on' : ''}" data-away="absent" data-m="${p.member_id}">Absent</button>
        <button type="button" class="tog inj${a === 'injured' ? ' on' : ''}" data-away="injured" data-m="${p.member_id}">Injured</button></div>`;
    }).join('');
    return `<div class="stations"><span class="lab">Station</span>${pills}</div>
      <div class="how"><h2>${esc(t.name)}</h2><span>${esc(t.how || '')}${t.how ? ' · ' : ''}best effort in ${esc(unitLabel(t))}${t.unit === 'm:ss' ? ' (e.g. 3:12)' : ''}</span><span class="saves">Saves when you leave each box</span></div>
      ${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
      ${D.roster.length ? `<div class="roster">${rows}</div>` : '<p class="muted">No players on this team in CoachSmart yet.</p>'}`;
  }

  function squad() {
    const d = D.day, n = present().length;
    const missing = D.tests.reduce((s, t) => s + (n - countFor(t)), 0);
    const injured = Object.values(D.away).filter(x => x === 'injured').length, absent = Object.values(D.away).filter(x => x === 'absent').length;
    const bar = d.approved_at
      ? `<div class="bar live"><p><b>Published</b> by ${esc(d.approved_by || 'a coach')} at ${esc(time(d.approved_at))}. Players see their results in My tests.</p><button class="btn" type="button" data-approve="0">Unpublish</button></div>`
      : `<div class="bar draft"><p><b>Draft.</b> Players can't see these yet. ${missing} result${missing === 1 ? '' : 's'} missing, ${absent} absent, ${injured} injured. Check for typos, then approve.</p><button class="btn main" type="button" data-approve="1">Approve &amp; publish to players</button></div>`;
    const scored = D.tests;
    const order = [...D.roster].sort((a, b) => {
      const ra = D.rank[a.member_id] ?? 1e6, rb = D.rank[b.member_id] ?? 1e6;
      return ra - rb || a.name.localeCompare(b.name);
    });
    const rows = order.map(p => {
      const s = D.scores[p.member_id], a = away(p.member_id);
      const cells = scored.map(t => {
        const v = val(p.member_id, t);
        if (a) return `<td class="muted">${t === scored[0] ? (a === 'injured' ? 'Injured' : 'Absent') : ''}</td>`;
        if (typeof v !== 'number') return '<td class="muted">–</td>';
        const T = s && s.t[t.id];
        const cls = typeof T === 'number' ? (T >= 60 ? 'hi' : T <= 40 ? 'lo' : '') : '';
        return `<td class="${cls}"><b>${esc(fmt(v, t))}</b>${typeof T === 'number' ? `<small>T ${T}</small>` : ''}</td>`;
      }).join('');
      return `<tr><th scope="row"><span>${D.rank[p.member_id] ?? ''}</span>${esc(p.name)}</th>${cells}<td class="tsa">${s && s.tsa !== null ? s.tsa : ''}</td><td>${s && s.avg !== null ? s.avg : ''}</td></tr>`;
    }).join('');
    const foot = scored.map(t => { const q = D.squad[t.id]; return `<td>${q ? `${esc(fmt(q.mean, t))} ± ${t.unit === 'm:ss' ? Math.round(q.sd) + ' s' : q.sd.toFixed(Math.max(1, t.decimals))}` : ''}</td>`; }).join('');
    return `${bar}
      <div class="key"><span><i style="background:var(--hi)"></i>T 60 or more</span><span><i style="background:var(--lo)"></i>T 40 or less</span><span>T: 50 = squad average, 10 = one SD. Ranked by average T.</span>
        <button class="btn noprint" type="button" id="print" style="margin-left:auto">Print or save PDF</button></div>
      <div class="scroll"><table class="sq"><thead><tr><th scope="col" style="text-align:left">Player</th>${scored.map(t => `<th scope="col">${esc(t.name)}<br><small>${esc(unitLabel(t))}${t.scored ? '' : ' · not scored'}</small></th>`).join('')}<th scope="col">TSA</th><th scope="col">Avg T</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th scope="row">Squad avg ± SD</th>${foot}<td></td><td></td></tr></tfoot></table></div>`;
  }

  function draw() {
    $('#app').innerHTML = `${header()}<main class="wrap">${view === 'entry' ? entry() : squad()}</main>`;
  }

  // ---- saving ----
  async function save(input) {
    const t = D.tests[station], m = +input.dataset.m, k = m + ':' + t.id;
    const raw = input.value.trim();
    if (raw === fmt(val(m, t), t)) return;
    const ok = document.querySelector(`[data-ok="${k}"]`);
    if (ok) { ok.textContent = '…'; ok.className = 'ok'; }
    try {
      const out = await call({ action: 'set', day: D.day.id, member: m, test: t.id, value: raw });
      D.values[m] = D.values[m] || {};
      if (out.value === null) delete D.values[m][t.id]; else D.values[m][t.id] = out.value;
      if (D.by_player && D.by_player[m]) D.by_player[m] = D.by_player[m].filter(x => x !== t.id);
      saveState[k] = 'ok'; msg = '';
      if (ok) { ok.textContent = '✓'; ok.className = 'ok'; }
      if (document.activeElement !== input) input.value = fmt(val(m, t), t);
      document.querySelectorAll('[data-station]').forEach((b, i) => {
        const c = countFor(D.tests[i]), n = present().length, full = c >= n && n;
        b.querySelector('i').textContent = full ? '✓' : c + '/' + n; b.querySelector('i').className = full ? 'full' : '';
      });
    } catch (e) {
      saveState[k] = 'bad';
      if (ok) { ok.textContent = '!'; ok.className = 'ok bad'; }
      const p = D.roster.find(x => x.member_id === m);
      msg = `${p ? p.name : 'A player'}: ${e.message}. Not saved.`;
      const old = $('.msg'); if (old) old.textContent = msg; else $('.how').insertAdjacentHTML('afterend', `<p class="msg">${esc(msg)}</p>`);
    }
  }

  document.addEventListener('change', e => {
    if (e.target.id === 'day') { msg = ''; load(+e.target.value); }
  });
  document.addEventListener('focusout', e => { if (e.target.matches('.pl input')) save(e.target); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('.pl input')) {
      const all = [...document.querySelectorAll('.pl input')], i = all.indexOf(e.target);
      (all[i + 1] || e.target).focus();
      if (!all[i + 1]) e.target.blur();
    }
  });
  document.addEventListener('click', async e => {
    const st = e.target.closest('[data-station]');
    if (st) { station = +st.dataset.station; msg = ''; draw(); return; }
    const v = e.target.closest('[data-view]');
    if (v) { view = v.dataset.view; if (view === 'squad') await load(D.day.id); else draw(); return; }
    const aw = e.target.closest('[data-away]');
    if (aw) {
      const m = +aw.dataset.m, status = D.away[m] === aw.dataset.away ? null : aw.dataset.away;
      aw.disabled = true;
      try {
        await call({ action: 'away', day: D.day.id, member: m, status });
        if (status) D.away[m] = status; else delete D.away[m];
        draw();
      } catch (err) { aw.disabled = false; msg = err.message; draw(); }
      return;
    }
    const ap = e.target.closest('[data-approve]');
    if (ap) {
      const on = ap.dataset.approve === '1';
      if (!on && !confirm('Take these results back from players?')) return;
      ap.disabled = true;
      try { await call({ action: 'approve', day: D.day.id, on }); await load(D.day.id); }
      catch (err) { ap.disabled = false; alert(err.message); }
      return;
    }
    if (e.target.closest('#print')) { window.print(); return; }
    if (e.target.closest('[data-signout]')) { await sb.auth.signOut(); location.reload(); }
  });

  async function boot() {
    if (!window.supabase) await new Promise(r => { const s = document.createElement('script'); s.src = SDK; s.onload = s.onerror = r; document.head.appendChild(s); });
    if (!window.supabase) { box('<p class="err">Could not load the sign-in. Please refresh.</p>'); return; }
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    if (!teamId) { box(`<img src="${CREST}" alt=""><h2>Test day</h2><p class="muted">Open this from the Test day card in the diary.</p>`); return; }
    let started = false;
    sb.auth.onAuthStateChange((ev, session) => { if (session && session.user && !started) { started = true; load(params.get('day')); } });
    const { data: { session } } = await sb.auth.getSession();
    if (!session) signIn();
  }
  boot();
})();
