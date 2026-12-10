// Dublin minor camogie diary: an open page, no sign-in and no ticks (Ken, 2026-12-10).
// Every event comes from the coaches' events sheet (published as the plan, loaded by
// load.js); CoachSmart is no longer read. Same look as the signed-in version it
// replaced. "Download PDF" opens the A4 schedule (schedule/) ready to save.
(function () {
  let P = null;

  // The published plan in the shape the rest of this file uses.
  function fromSheet(pub) {
    if (!pub) return null;
    const blocks = (pub.blocks || []).slice().sort((a, b) => a.from.localeCompare(b.from));
    // The diary runs from the first block to the last, or further if an event or note
    // falls outside them.
    const dated = [...Object.keys(pub.extras || {}), ...Object.keys(pub.notes || {})].sort();
    const first = [blocks[0] && blocks[0].from, dated[0]].filter(Boolean).sort()[0];
    const last = [blocks.length && blocks[blocks.length - 1].to, dated[dated.length - 1]].filter(Boolean).sort().pop();
    if (!first) return null;
    return {
      BLOCKS: blocks,
      VIEW_START: first,
      VIEW_END: last,
      extras: d => (pub.extras || {})[d] || [],
      notes: d => (pub.notes || {})[d] || []
    };
  }
  const DAY = 864e5;
  const DOW = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // ---- dates (all ISO yyyy-mm-dd, handled in UTC so days never drift) ----
  const parse = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const add = (d, n) => iso(parse(d) + n * DAY);
  const dow = d => (new Date(parse(d)).getUTCDay() + 6) % 7 + 1; // 1 = Mon
  const within = (d, from, to) => d >= from && d <= to;
  const todayIso = () => { const n = new Date(); return iso(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
  const clamp = d => d < P.VIEW_START ? P.VIEW_START : d > P.VIEW_END ? P.VIEW_END : d;
  const monday = d => add(d, 1 - dow(d));
  const longDate = d => `${DOW[dow(d) - 1]} ${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`;
  const short = d => `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1].slice(0, 3)}`;

  const blockOf = d => P.BLOCKS.find(b => within(d, b.from, b.to));
  const weekOf = (d, b) => Math.floor((parse(d) - parse(b.from)) / DAY / 7) + 1;
  const weeksIn = b => Math.round((parse(b.to) - parse(b.from)) / DAY / 7 + 1 / 7);

  // pitch = camogie or squad training, match = a game, gym and run = S&C.
  // event = something to know about (no tick); extra = an activity from the sheet.
  const CSS = { pitch: 'team', match: 'match', gym: 'snc', speed: 'run', run: 'run', rest: 'rest', event: 'event', extra: 'home' };
  const ICON = { pitch: '◉', match: '★', gym: '◆', speed: '⚡', run: '➜', rest: '☾', event: '●', extra: '✚' };

  function planDay(d) {
    const b = blockOf(d);
    const wk = b ? weekOf(d, b) : null;
    const items = P.extras(d).map(x => ({ ...x, id: x.id || 'e:' + x.title }))
      .sort((x, y) => (/^\d/.test(x.t) ? x.t : '99') .localeCompare(/^\d/.test(y.t) ? y.t : '99'));
    return { d, b, wk, items };
  }
  // ---- drawing ----
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Always open on today. (An old ?d= in a saved link or home-screen icon is ignored.)
  let current = todayIso();
  
  function hero() {
    const today = todayIso(), b = blockOf(today);
    if (b) {
      $('#count').textContent = weekOf(today, b);
      $('#count-label').textContent = `week of ${weeksIn(b)}`;
      $('#phase').textContent = b.name;
    } else {
      $('#count').textContent = '–';
      const firstBlock = P.BLOCKS.length ? P.BLOCKS[0].from : P.VIEW_START, ahead = P.BLOCKS.find(x => x.from > today);
      $('#count-label').textContent = ahead ? 'starts ' + short(ahead.from) : today > firstBlock ? 'next block soon' : 'starts ' + short(firstBlock);
      $('#phase').textContent = '';
    }
  }

  function strip() {
    const mon = monday(current), today = todayIso();
    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = add(mon, i);
      const inRange = within(d, P.VIEW_START, P.VIEW_END);
      const plan = inRange ? planDay(d) : null;
      const dots = plan ? [...new Set(plan.items.map(x => CSS[x.kind]))].slice(0, 3).map(k => `<i class="dot k-${k || 'home'}"></i>`).join('') : '';
      html += `<button class="day${d === current ? ' on' : ''}${d === today ? ' today' : ''}" data-d="${d}" ${inRange ? '' : 'disabled'} aria-label="${longDate(d)}">
        <span class="dw">${DOW[i].slice(0, 3)}</span><span class="dn">${+d.slice(8)}</span><span class="dots">${dots}</span></button>`;
    }
    $('#days').innerHTML = html;
    $('#week-label').textContent = `${short(mon)} to ${short(add(mon, 6))}`;
    $('#prev').disabled = add(mon, -1) < P.VIEW_START;
    $('#next').disabled = add(mon, 7) > P.VIEW_END;
  }

  function dayView() {
    const plan = planDay(current), d = current;
    const notes = P.notes ? P.notes(d) : [];
    const rows = plan.items.map(it => {
      const detail = it.kind === 'event' ? [it.where, it.detail].filter(Boolean).join(' · ') : it.detail;
      return `<li class="row k-${CSS[it.kind] || 'home'}">
        <div class="tm">${esc(it.t)}</div>
        <div class="ev"><div class="ic">${ICON[it.kind] || '✚'}</div><div class="tx">
          <div class="tt">${esc(it.title)}</div>
          ${detail ? `<div class="td">${esc(detail)}</div>` : ''}
          ${it.link ? `<a class="watch" href="${esc(it.link)}" target="_blank" rel="noopener">Open link</a>` : ''}
        </div></div>
      </li>`;
    }).join('');

    // A day in a block with nothing planned still gets a line, so it doesn't look broken.
    const empty = !plan.items.length && plan.b
      ? `<li class="row k-rest"><div class="tm">All day</div><div class="ev"><div class="ic">☾</div><div class="tx"><div class="tt">No team session</div><div class="td">Rest, or do your own recovery.</div></div></div></li>` : '';
    $('#day').innerHTML = `
      <div class="page">
        <div class="ph">
          <div><div class="pd">${esc(longDate(d))}</div>
          <div class="pm">${plan.b ? `${esc(plan.b.name)} · Week ${plan.wk} of ${weeksIn(plan.b)}` : ''}</div></div>
        </div>
        <div class="tags">${plan.items.map(x => `<span class="tag k-${CSS[x.kind] || 'home'}">${esc(x.title)}</span>`).join('')}</div>
        ${plan.b && dow(d) === 1 ? `<p class="aim">${esc(plan.b.aim)}</p>` : ''}
        <ol class="timeline">${rows || empty}</ol>
      </div>
      ${notes.length ? `<section class="card note"><h2>From your coach</h2>${notes.map(n => `<p class="bn">${esc(n)}</p>`).join('')}</section>` : ''}
`;
  }

  function weekView() {
    const mon = monday(current);
    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = add(mon, i);
      if (!within(d, P.VIEW_START, P.VIEW_END)) continue;
      const p = planDay(d);
      html += `<button class="wk${d === current ? ' on' : ''}" data-d="${d}"><span class="wd">${DOW[i].slice(0, 3)} ${+d.slice(8)}</span><span class="wl">${p.items.map(x => `<span class="k-${CSS[x.kind] || 'home'}">${ICON[x.kind] || '✚'} ${esc(x.title)}</span>`).join('')}</span></button>`;
    }
    $('#week').innerHTML = html;
  }

  function render() {
    hero(); strip(); dayView(); weekView();
  }
  if (new URLSearchParams(location.search).has('d')) history.replaceState(null, '', location.pathname);

  // Coming back to the page (app brought forward, or restored from the back/forward
  // cache): jump to today if the date has changed or it was away for 10+ minutes.
  let hiddenAt = Date.now(), shownDay = todayIso();
  const backToToday = () => {
    if (!P) return;
    if (todayIso() !== shownDay || Date.now() - hiddenAt > 10 * 60e3) { current = clamp(todayIso()); }
    shownDay = todayIso(); render();
  };
  document.addEventListener('visibilitychange', () => {
    // Back on the page: fetch the latest plan too, as the coaches may have changed it.
    if (document.hidden) hiddenAt = Date.now();
    else window.ACCOUNT.reload().then(p => { if (p) { const np = fromSheet(p); if (np) P = np; } backToToday(); });
  });
  window.addEventListener('pagehide', () => { hiddenAt = Date.now(); });
  window.addEventListener('pageshow', e => { if (e.persisted) window.ACCOUNT.ready.then(backToToday); });

  document.addEventListener('click', e => {
    if (!P) return;
    const day = e.target.closest('[data-d]');
    if (day && !day.disabled) { current = day.dataset.d; render(); return; }
    if (e.target.closest('#prev')) { current = clamp(add(current, -7)); render(); }
    if (e.target.closest('#next')) { current = clamp(add(current, 7)); render(); }
    if (e.target.closest('#today')) { current = clamp(todayIso()); render(); }
  });
  let x0 = null;
  document.addEventListener('touchstart', e => { if (e.target.closest('.page')) x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (x0 === null || !P) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 70) { current = clamp(add(current, dx < 0 ? 1 : -1)); render(); }
  }, { passive: true });

  window.ACCOUNT.ready.then(() => {
    try { P = fromSheet(window.ACCOUNT.published()); } catch (e) { console.warn('Plan unreadable', e); }
    if (!P) {
      $('#day').innerHTML = '<div class="page"><div class="pd">Plan coming soon</div><p class="aim">Nothing is planned yet. Check back soon.</p></div>';
      return;
    }
    current = clamp(todayIso());
    render();
  });
})();
