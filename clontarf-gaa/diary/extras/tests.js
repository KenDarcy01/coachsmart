// Fitness testing in the club diary, for players (and their coaches) on a team that
// is Live on the club testing sheet. account.js loads this file only when the
// server says the team has testing; other teams never see any of it.
//   * a Test day card on each test day (coaches also get a link to enter results)
//   * a "My tests" tab: an Overview (charts/ft.js: card, SWOT, profile, where you sit,
//     strength for size) and By test day (approved results, T-scores, TSA, trend, ranks).
//     Players only ever get their own results plus squad averages and spreads.
// Scores come from the diary-tests edge function (see supabase/functions/diary-tests).
(function () {
  const FN = 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/diary-tests';
  const A = window.ACCOUNT;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const short = d => `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`;
  const today = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())).toISOString().slice(0, 10); };

  const ord = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  let T = null, tab = 'diary', dayId = null, memberId = null, xview = 'overview', ftLoading = null;

  // A result as it was typed: 3:12 for timed runs, else the test's decimals.
  function fmt(v, t) {
    if (v === null || v === undefined || v === '') return '';
    if (t.unit === 'm:ss') { const s = Math.round(v); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    return Number(v).toFixed(t.decimals);
  }
  const unit = t => t.unit === 'm:ss' || t.unit === 'points' || t.unit === 'reps' ? (t.unit === 'm:ss' ? '' : ' ' + t.unit) : ' ' + t.unit;
  function change(now, before, t) {
    if (typeof now !== 'number' || typeof before !== 'number') return null;
    const d = now - before;
    if (Math.abs(d) < 1e-9) return { text: 'same', good: null };
    const good = t.better === 'none' ? null : (t.better === 'lower' ? d < 0 : d > 0);
    const abs = Math.abs(d);
    const text = t.unit === 'm:ss' ? (d < 0 ? '−' : '+') + (abs >= 60 ? fmt(abs, t) : Math.round(abs) + ' s') : (d < 0 ? '−' : '+') + abs.toFixed(t.decimals);
    return { text, good };
  }

  async function call(body) {
    const { data: { session } } = await A.client().auth.getSession();
    const res = await fetch(FN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session && session.access_token) },
      body: JSON.stringify({ team: A.team().team_id, ...body })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || 'Error ' + res.status);
    return out;
  }

  // The overview charts are shared with the coach dashboard; fetched when first needed.
  function loadCharts() {
    if (ftLoading) return;
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'charts/ft.css?v=20261215a'; document.head.appendChild(css);
    ftLoading = document.createElement('script'); ftLoading.src = 'charts/ft.js?v=20261215a';
    ftLoading.onload = () => { if (tab === 'tests') drawTests(); };
    document.head.appendChild(ftLoading);
  }

  function addStyles() {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'extras/tests.css?v=20261222a';
    document.head.appendChild(l);
  }

  // ---- the two tabs under the header ----
  function addTabs() {
    const nav = document.createElement('nav');
    nav.className = 'xtabs';
    nav.setAttribute('aria-label', 'Diary or tests');
    nav.innerHTML = '<button type="button" data-xtab="diary" class="on">Diary</button><button type="button" data-xtab="tests">My tests</button>';
    $('header.hero').after(nav);
    const sec = document.createElement('main');
    sec.id = 'tests'; sec.className = 'wrap'; sec.hidden = true;
    $('main.wrap').after(sec);
  }
  function show(which) {
    tab = which;
    document.querySelectorAll('[data-xtab]').forEach(b => b.classList.toggle('on', b.dataset.xtab === which));
    document.body.classList.toggle('xt-tests', which === 'tests');
    $('#tests').hidden = which !== 'tests';
    if (which === 'tests') { drawTests(); window.scrollTo(0, 0); }
  }

  // ---- the card on a test day ----
  function card(d) {
    if (!T) return '';
    const day = T.days.find(x => x.day === d);
    if (!day) return '';
    const team = A.team();
    const coachLink = T.coach ? `<a class="gbtn xt-coach" href="tests/?team=${team.team_id}&amp;day=${day.id}">Enter results (coaches)</a>` : '';
    const tests = T.tests.filter(t => !day.tests || day.tests.includes(t.id));
    const draft = T.draft && T.draft[day.id];
    const own = draft ? T.members.filter(m => draft[m.member_id]) : [];
    // From the test day until a coach approves it, players type their own results here.
    if (own.length) {
      return `<section class="card xt-card"><div class="xt-head"><small>Test day</small><h2>${esc(day.name)}</h2></div>
        ${own.map(m => mineForm(day, m, tests, draft[m.member_id], own.length > 1)).join('')}
        <p class="xt-note">Type your results as you go; each one saves on its own. You can change them until your coach approves the day, then they show in My tests.</p>${coachLink}</section>`;
    }
    const note = day.approved ? 'Results are in. See <button type="button" class="linkish" data-xtab="tests">My tests</button>.'
      : day.day > today() ? 'On the day you can type your own results here, or your coach enters them. They show in My tests once a coach approves them.'
      : 'Your coach enters results on the day. They show in My tests once a coach approves them.';
    return `<section class="card xt-card"><div class="xt-head"><small>Test day</small><h2>${esc(day.name)}</h2></div>
      <ol class="xt-list">${tests.map(t => `<li><b>${esc(t.name)}</b>${t.how ? `<small>${esc(t.how)}</small>` : ''}</li>`).join('')}</ol>
      <p class="xt-note">${note}</p>${coachLink}</section>`;
  }
  function mineForm(day, m, tests, mine, named) {
    const away = mine.away ? `<p class="xt-away">Your coach has you down as ${esc(mine.away)}. Typing a result takes that off.</p>` : '';
    return `<div class="xt-mine">${named ? `<h3>${esc(m.name)}</h3>` : ''}${away}
      <ol class="xt-list xt-in">${tests.map(t => {
        const v = mine.values[t.id];
        const timed = t.unit === 'm:ss';
        return `<li><label><b>${esc(t.name)}</b>${t.how ? `<small>${esc(t.how)}</small>` : ''}</label>
          <span class="xt-box"><input type="text" ${timed ? 'inputmode="text" placeholder="m:ss"' : 'inputmode="decimal" placeholder="–"'} autocomplete="off"
            value="${esc(fmt(v, t))}" data-xmine="${day.id}:${m.member_id}:${t.id}" aria-label="${esc(t.name)}">${timed ? '' : `<i>${esc(t.unit)}</i>`}</span>
          <em class="xt-st" data-xst="${day.id}:${m.member_id}:${t.id}"></em></li>`;
      }).join('')}</ol></div>`;
  }
  async function saveMine(input) {
    const [day, member, test] = input.dataset.xmine.split(':').map(Number);
    const st = document.querySelector(`[data-xst="${input.dataset.xmine}"]`);
    const t = T.tests.find(x => x.id === test);
    st.className = 'xt-st'; st.textContent = 'Saving…';
    try {
      const out = await call({ action: 'mine', day, member, test, value: input.value });
      const mine = T.draft[day][member];
      if (out.value === null) delete mine.values[test]; else mine.values[test] = out.value;
      mine.away = null;
      input.value = fmt(out.value, t);
      st.className = 'xt-st ok'; st.textContent = out.value === null ? 'Cleared' : 'Saved';
    } catch (err) {
      st.className = 'xt-st bad'; st.textContent = err.message;
    }
  }

  // ---- My tests ----
  const resultFor = (r, m) => r && r.mine && r.mine[m];
  function drawTests() {
    const el = $('#tests');
    if (!T) { el.innerHTML = '<div class="page empty"><p class="pm">Loading…</p></div>'; return; }
    const members = T.members;
    if (memberId === null || !members.some(m => m.member_id === memberId)) {
      const withRes = members.find(m => T.results.some(r => resultFor(r, m.member_id) && !resultFor(r, m.member_id).away));
      memberId = (withRes || members[0] || {}).member_id ?? null;
    }
    const mine = T.results.filter(r => resultFor(r, memberId) && !resultFor(r, memberId).away);
    const next = T.days.find(x => x.day >= today() && !x.approved);
    const pickMember = members.length > 1 ? `<label class="xt-pick">Player<select data-xmember>${members.map(m => `<option value="${m.member_id}" ${m.member_id === memberId ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></label>` : '';
    const coachLink = T.coach ? `<p class="xt-note"><a href="tests/?team=${A.team().team_id}">Coaches: enter and approve results</a></p>` : '';
    if (!memberId && T.demo) {
      el.innerHTML = `<div class="page empty"><div class="pd">Demo data</div><p class="pm">${esc(A.team().team_name || 'This team')} is holding made-up demo test results so coaches can try testing out, so real players' results are hidden for now. Your own results show here once the demo data is removed (admin page, Testing) and real test days are entered.</p></div>${coachLink}`;
      return;
    }
    if (!memberId && T.coach) {
      el.innerHTML = `<div class="page empty"><div class="pd">Testing</div><p class="pm">You're a coach on this team, not a player, so there are no results of your own.</p></div>${coachLink}`;
      return;
    }
    if (!mine.length) {
      el.innerHTML = `${pickMember}<div class="page empty"><div class="pd">No results yet</div>
        <p class="pm">${next ? `Next test day: ${esc(next.name)}, ${esc(short(next.day))}. Results show here once a coach approves them.` : 'Results show here once a coach approves them.'}</p></div>${coachLink}`;
      return;
    }
    const views = `<div class="xt-views" role="tablist">${[['overview', 'Overview'], ['days', 'By test day']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${xview === k}" data-xview="${k}">${l}</button>`).join('')}</div>`;
    if (xview === 'overview') {
      el.innerHTML = `${pickMember}${views}<div id="xt-ft" class="ft"></div>${coachLink}`;
      if (window.FTCharts) window.FTCharts.player(document.getElementById('xt-ft'), window.FTCharts.fromMe(T, memberId), {});
      else loadCharts();
      return;
    }
    if (!mine.some(r => r.day_id === dayId)) dayId = mine[mine.length - 1].day_id;
    const i = mine.findIndex(r => r.day_id === dayId), r = mine[i], me = resultFor(r, memberId), prev = mine[i - 1] ? resultFor(mine[i - 1], memberId) : null;
    const tsaChange = prev && me.tsa !== null && prev.tsa !== null && prev.count === me.count ? me.tsa - prev.tsa : null;
    const dayTests = T.tests.filter(t => !r.tests || r.tests.includes(t.id));
    const scored = dayTests.filter(t => t.scored);

    const rows = dayTests.map(t => {
      const v = me.values[t.id];
      if (typeof v !== 'number') return `<li class="xt-row"><div class="xt-top"><span class="xt-n">${esc(t.name)}</span><span class="xt-v muted">not done</span></div></li>`;
      const ch = change(v, prev && prev.values ? prev.values[t.id] : null, t);
      const sq = r.squad[t.id];
      const Tv = me.t[t.id], ic = me.ic[t.id];
      const pos = x => Math.max(2, Math.min(98, (x - 20) / 60 * 100));
      const bits = [sq ? `squad ${fmt(sq.mean, t)}` : '', t.target ? `target ${t.target}` : ''].filter(Boolean).join(' · ');
      return `<li class="xt-row"><div class="xt-top"><span class="xt-n">${esc(t.name)}${t.scored ? '' : ' <small>not scored</small>'}</span>
        <span class="xt-v">${esc(fmt(v, t))}${esc(unit(t))}</span>
        <span class="xt-ch${ch && ch.good === true ? ' up' : ch && ch.good === false ? ' down' : ''}">${ch ? esc(ch.text) : ''}</span></div>
        ${typeof Tv === 'number' ? `<div class="xt-bar" role="img" aria-label="T-score ${Tv}${typeof ic === 'number' ? ', v inter-county ' + ic : ''}">
          <i class="xt-fill" style="width:${pos(Tv)}%"></i><i class="xt-mid"></i>${typeof ic === 'number' ? `<i class="xt-ic" style="left:calc(${pos(ic)}% - 5px)"></i>` : ''}</div>` : ''}
        <div class="xt-sub"><span>${typeof Tv === 'number' ? `T ${Tv}${typeof ic === 'number' ? ` · v inter-county ${ic}` : ''}` : ''}</span><span>${esc(bits)}</span></div></li>`;
    }).join('');

    // TSA over time (same tests each time only, so the line is fair).
    const pts = mine.map(x => ({ d: x.day, v: resultFor(x, memberId).tsa, n: resultFor(x, memberId).count })).filter(p => p.v !== null);
    let trend = '';
    if (pts.length > 1) {
      const W = 320, H = 70, lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v)), span = Math.max(hi - lo, 10);
      const xy = pts.map((p, k) => [10 + k * (W - 20) / (pts.length - 1), 12 + (H - 30) * (1 - (p.v - lo) / span)]);
      trend = `<svg class="xt-trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="TSA over time: ${pts.map(p => short(p.d) + ' ' + p.v).join(', ')}">
        <polyline points="${xy.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="2.5"/>
        ${xy.map((p, k) => `<circle cx="${p[0]}" cy="${p[1]}" r="${k === xy.length - 1 ? 5 : 3.5}" fill="${k === xy.length - 1 ? '#ED1B2E' : '#fff'}" stroke="#fff" stroke-width="1.5"/>
          <text x="${p[0]}" y="${H - 2}" text-anchor="${k === 0 ? 'start' : k === xy.length - 1 ? 'end' : 'middle'}">${esc(short(pts[k].d))} ${pts[k].v}</text>`).join('')}</svg>`;
    }

    const board = r.board ? `<section class="card"><h2>Leaderboard · ${esc(r.name)}</h2><ol class="xt-board">${r.board.map(b =>
      `<li class="${b.me ? 'me' : ''}"><span>${b.rank}</span><b>${esc(b.name)}</b><i>avg T ${b.avg}</i><i>TSA ${b.tsa}</i></li>`).join('')}</ol></section>` : '';

    el.innerHTML = `${pickMember}${views}
      <label class="xt-pick">Test day<select data-xday>${mine.slice().reverse().map(x => `<option value="${x.day_id}" ${x.day_id === dayId ? 'selected' : ''}>${esc(short(x.day))} · ${esc(x.name)}</option>`).join('')}</select></label>
      <section class="xt-hero">
        <div class="xt-hl"><small>Total athletic score</small><b>${me.tsa ?? '–'}</b><span>${me.count} of ${scored.length} tests · squad average ${50 * me.count}</span></div>
        <div class="xt-hr">${me.rank ? `<span class="xt-rank">${ord(me.rank)} of ${r.ranked}</span>` : ''}
          <span>Avg T-score <b>${me.avg ?? '–'}</b></span>
          ${tsaChange !== null ? `<span class="${tsaChange >= 0 ? 'up' : 'down'}">${tsaChange >= 0 ? '+' : '−'}${Math.abs(tsaChange)} since ${esc(short(mine[i - 1].day))}</span>` : ''}</div>
        ${trend}
      </section>
      <div class="xt-key"><span><i class="k-fill"></i>Your T-score</span><span><i class="k-mid"></i>Squad average (50)</span><span><i class="k-ic"></i>Inter-county</span></div>
      <section class="card xt-tests"><ul>${rows}</ul></section>
      ${board}
      <p class="foot">T-score: 50 is the squad average on the day, and every 10 points is one standard deviation. Faster times score higher. TSA adds up your T-scores; the average T compares fairly if a test was missed.</p>
      ${coachLink}`;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-xtab]');
    if (b) show(b.dataset.xtab);
    const v = e.target.closest('[data-xview]');
    if (v) { xview = v.dataset.xview; drawTests(); }
  });
  document.addEventListener('change', e => {
    if (e.target.matches('[data-xmine]')) saveMine(e.target);
    if (e.target.matches('[data-xday]')) { dayId = +e.target.value; drawTests(); }
    if (e.target.matches('[data-xmember]')) { memberId = +e.target.value; dayId = null; drawTests(); }
  });

  addStyles();
  addTabs();
  window.DIARY.cards.push(card);
  call({ action: 'me' }).then(out => {
    T = out;
    window.DIARY.redraw();
    if (tab === 'tests') drawTests();
  }).catch(err => {
    console.warn('Tests not loaded', err);
    T = null;
    $('#tests').innerHTML = `<div class="page empty"><p class="pm">Could not load your tests. Check your signal and reopen the diary.</p></div>`;
  });
})();
