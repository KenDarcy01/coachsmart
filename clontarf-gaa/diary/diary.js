// Clontarf club training diary: works out each day from the plan published
// for the player's team from the club sheet, adds the team's CoachSmart
// events, then draws it. Ticks and numbers are saved to the player's account
// per team (account.js). Layout follows the Féile 2027 kids diary.
(function () {
  let P = null;
  // "Clontarf Senior Footballers" under "Clontarf GAA" reads as "Senior Footballers".
  const teamName = t => String(t.team_name || '').replace(/^clontarf\s+/i, '');
  const { ticked, toggle, setTicks, value, setValue, saved, before } = window.ACCOUNT;

  // A CoachSmart event as a timeline item: information only, no tick box.
  function csEvent(e) {
    const what = e.title || e.type || 'Event';
    return {
      kind: 'event', id: 'cs:' + e.event_id, t: e.start || 'Any time', type: e.type,
      title: (e.cancelled ? 'Cancelled: ' : '') + what,
      where: e.location || '',
      detail: [e.type && e.type !== what ? e.type : '', e.opposition ? 'v ' + e.opposition : '', e.meet ? 'Meet ' + e.meet : '', e.squad || ''].filter(Boolean).join(' · ')
    };
  }

  // The published sheet plan, in the shape the rest of this file uses.
  // A player's own rows for a day replace the team's slots for that day.
  function fromSheet(pub, events) {
    const blocks = pub.blocks.slice().sort((a, b) => a.from.localeCompare(b.from));
    const own = pub.own || {};
    // The diary runs from the first block to the last block, or further if an
    // event, activity or note falls outside them (e.g. over Christmas).
    const dated = [...Object.keys(pub.extras || {}), ...Object.keys(pub.notes || {}),
      ...Object.keys(own).filter(d => (own[d].extras || []).length || (own[d].notes || []).length)].sort();
    const first = [blocks[0].from, dated[0]].filter(Boolean).sort()[0];
    const last = [blocks[blocks.length - 1].to, dated[dated.length - 1]].filter(Boolean).sort().pop();
    const slot = x => {
      if (x.kind === 'rest' || !x.code) return { t: x.t, kind: 'rest', title: x.title || 'Off', detail: x.detail || '' };
      const s = pub.sessions[x.code];
      return s ? { t: x.t, kind: s.kind, s, note: x.note || '' } : null;
    };
    // Groups: in a block with groups, a player follows their group's days. Their group on a
    // day is the newest row starting on or before it; anyone not placed gets the block's first group.
    const mine = pub.mygroups || [];
    const groupOf = d => {
      const b = blocks.find(x => x.groups && d >= x.from && d <= x.to);
      if (!b || !pub.groups) return null;
      let gid = pub.previewGroup && b.groups.includes(+pub.previewGroup) ? +pub.previewGroup : null;
      if (!gid) { const rows = mine.filter(r => r.block_id === b.id && r.from_day <= d); gid = rows.length ? rows[rows.length - 1].group_id : b.main_group; }
      const g = pub.groups[gid];
      return g ? { id: gid, ...g } : null;
    };
    const cs = {};
    (events || []).filter(e => e.day >= first && e.day <= last).forEach(e => (cs[e.day] = cs[e.day] || []).push(csEvent(e)));
    return {
      BY_BLOCK: !!pub.by_block,
      PROGRAMME: pub.programme || 'Training Diary',
      PLAN_BY: pub.plan_by || '',
      BODYWEIGHT: !!pub.bodyweight,
      FORM: pub.form || '',
      WEIGHTS: pub.weights || '',
      BLOCKS: blocks,
      VIEW_START: first,
      VIEW_END: last,
      group: groupOf,
      slots: d => { const g = groupOf(d); return ((own[d] && own[d].slots) || (g && g.days[d]) || pub.days[d] || []).map(slot).filter(Boolean); },
      // CoachSmart events, then the sheet's events and activities: the squad's, then this player's own.
      extras: d => [...(cs[d] || []), ...((pub.extras || {})[d] || []), ...((own[d] && own[d].extras) || [])],
      notes: d => [...((pub.notes || {})[d] || []), ...((own[d] && own[d].notes) || [])]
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

  // gym and run sessions count towards the week's five; speed counts with its gym.
  // event = something to know about (no tick); extra = an activity from the sheet.
  const CSS = { gym: 'snc', speed: 'match', run: 'run', rest: 'rest', event: 'event', extra: 'home' };
  const ICON = { gym: '◆', speed: '⚡', run: '➜', rest: '☾', event: '●', extra: '✚' };

  function planDay(d) {
    const b = blockOf(d);
    const wk = b ? weekOf(d, b) : null;
    const plan = b ? (P.slots ? P.slots(d) : P.day(dow(d), wk)) : [];
    const items = [
      ...plan.map((x, i) => ({ ...x, id: 'i:' + i, title: x.s ? x.s.name : x.title, detail: x.s ? (x.note || x.s.sub) : x.detail })),
      ...(P.extras ? P.extras(d) : []).map(x => ({ ...x, id: x.id || 'e:' + x.title }))
    ];
    return { d, b, wk, items };
  }
  // The exercise boxes inside a session, with the ids sessionHtml gives them.
  const subIds = it => (it.s.blocks || []).flatMap((b, bi) => b.items.map((_, xi) => `x:${it.id}:${bi}:${xi}`));
  const tickables = plan => plan.items.filter(i => i.s);
  const dayTicks = plan => {
    const ids = tickables(plan).map(i => i.id);
    return { total: ids.length, done: ids.filter(id => ticked(plan.d, id)).length };
  };

  // ---- drawing ----
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Always open on today. (An old ?d= in a saved link or home-screen icon is ignored.)
  let current = todayIso();
  const openSessions = new Set();

  const logsBodyweight = b => !!b && (b.bodyweight || P.BODYWEIGHT);

  function hero() {
    const team = window.ACCOUNT.team();
    const today = todayIso(), b = blockOf(today);
    // Plans from the admin webpage: the heading is the block running now (or the next one).
    const head = P.BY_BLOCK ? (b || P.BLOCKS.find(x => x.from > today) || P.BLOCKS[P.BLOCKS.length - 1]) : null;
    const title = head ? head.name : P.PROGRAMME;
    const by = (head && head.plan_by) || P.PLAN_BY;
    $('#club').textContent = 'Clontarf GAA · ' + teamName(team);
    $('#prog').textContent = title;
    document.title = `${title} · ${teamName(team)}`;
    $('#by').textContent = by ? `Plan by ${by}. ` : '';
    if (b) {
      $('#count').textContent = `Week ${weekOf(today, b)}`;
      $('#count-label').textContent = `of ${weeksIn(b)}`;
      $('#phase').textContent = P.BY_BLOCK ? `${short(b.from)} to ${short(b.to)}` : b.name;
    } else {
      $('#count').textContent = '';
      const firstBlock = P.BLOCKS[0].from, ahead = P.BLOCKS.find(x => x.from > today);
      $('#count-label').textContent = ahead ? 'Starts ' + short(ahead.from) : today > firstBlock ? 'Next block soon' : 'Starts ' + short(firstBlock);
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
      const t = plan ? dayTicks(plan) : null;
      const done = t && t.total && t.done === t.total;
      html += `<button class="day${d === current ? ' on' : ''}${d === today ? ' today' : ''}${done ? ' done' : ''}" data-d="${d}" ${inRange ? '' : 'disabled'} aria-label="${longDate(d)}">
        <span class="dw">${DOW[i].slice(0, 3)}</span><span class="dn">${+d.slice(8)}</span><span class="dots">${dots}</span></button>`;
    }
    $('#days').innerHTML = html;
    $('#week-label').textContent = `${short(mon)} to ${short(add(mon, 6))}`;
    $('#prev').disabled = add(mon, -1) < P.VIEW_START;
    $('#next').disabled = add(mon, 7) > P.VIEW_END;
  }

  const CSS_ESC = s => (window.CSS && window.CSS.escape) ? window.CSS.escape(s) : String(s).replace(/"/g, '\\"');
  const watchLink = url => url ? `<a class="watch" href="${esc(url)}" target="_blank" rel="noopener">▶ Watch</a>` : '';

  function sessionHtml(d, sess, idx) {
    return sess.blocks.map((b, bi) => `<div class="block"><div class="bh"><b>${esc(b.title)}</b></div>
      ${b.note ? `<p class="bn">${esc(b.note)}</p>` : ''}
      <ul>${b.items.map((x, xi) => { const id = `x:${idx}:${bi}:${xi}`; return `<li><label><input type="checkbox" data-tick="${id}" ${ticked(d, id) ? 'checked' : ''}><span><b>${esc(x.n)}</b><small>${esc(x.d)}</small></span></label>${watchLink(x.v)}${x.lg ? logBox(d, x) : ''}</li>`; }).join('')}</ul></div>`).join('');
  }

  // A number the coach asked players to log on an exercise (kg x reps, one number, a time).
  // Kept with the day's ticks under lg:<exercise>, so "Last time" finds it on any day.
  const lgKey = x => 'lg:' + String(x.n).toLowerCase();
  const UNIT = { kg: 'kg', cm: 'cm', s: 'seconds', reps: 'reps', time: 'm:ss' };
  const estMax = v => { const m = /^(\d+(?:\.\d+)?)x(\d+)$/.exec(v || ''); if (!m || +m[2] < 1 || +m[2] > 12) return null; return Math.round(+m[1] * (1 + +m[2] / 30)); };
  function logBox(d, x) {
    const k = lgKey(x), v = value(d, k), last = before(d, k);
    const lastTxt = [v && x.lg === 'kgxreps' && estMax(v) ? `Today's est. max ${estMax(v)} kg` : '',
      last ? `Last time ${esc(last.v)}${x.lg === 'kgxreps' && estMax(last.v) ? ` (est. max ${estMax(last.v)} kg)` : ''}` : 'Not logged before'].filter(Boolean).join(' · ');
    const ok = v && saved(d);
    let boxes;
    if (x.lg === 'kgxreps') {
      const [kg, reps] = v ? v.split('x') : ['', ''];
      boxes = `<input type="text" inputmode="decimal" data-lgk="${esc(k)}" data-part="kg" value="${esc(kg || '')}" placeholder="kg" aria-label="${esc(x.n)} kg"><span>kg ×</span>
        <input type="text" inputmode="numeric" data-lgk="${esc(k)}" data-part="reps" value="${esc(reps || '')}" placeholder="reps" aria-label="${esc(x.n)} reps"><span>reps</span>`;
    } else boxes = `<input type="text" inputmode="${x.lg === 'time' ? 'text' : 'decimal'}" data-lgk="${esc(k)}" value="${esc(v)}" placeholder="${x.lg === 'time' ? '3:15' : '—'}" aria-label="${esc(x.n)}"><span>${esc(UNIT[x.lg] || '')}</span>`;
    return `<div class="lg"><b>${x.lg === 'kgxreps' ? 'Best set' : 'Your number'}</b>${boxes}
      <small>${lastTxt}</small><i class="sv${ok ? ' ok' : ''}" data-sv="${esc(k)}" aria-live="polite">${ok ? '✓ Saved' : ''}</i></div>`;
  }

  const numField = (d, id, label, hint) => `<label class="num"><span><b>${esc(label)}</b><small>${esc(hint)}</small></span>
    <input type="text" inputmode="decimal" enterkeyhint="done" data-val="${id}" value="${esc(value(d, id))}" placeholder="—">
    <i class="sv${value(d, id) && saved(d) ? ' ok' : ''}" data-sv="${id}" aria-live="polite">${value(d, id) && saved(d) ? (window.ACCOUNT.local() ? '✓ Saved on this phone' : '✓ Saved') : ''}</i></label>`;

  // Under a number: "Saving…", then "✓ Saved" only once the account has it, or an error.
  function showSave(id, state) {
    const el = document.querySelector(`[data-sv="${id.replace(/"/g, '\\"')}"]`); if (!el) return;
    el.className = 'sv' + (state ? ' ' + state : '');
    el.textContent = { busy: 'Saving…', ok: window.ACCOUNT.local() ? '✓ Saved on this phone' : '✓ Saved', err: 'Not saved. Check your signal, then tap the box to try again' }[state] || '';
  }

  // Sunday: the week's numbers in one place, ready for David's form.
  function checkIn(plan) {
    const mon = monday(plan.d);
    let done = 0, total = 0;
    const best = {}, lifts = [];
    for (let i = 0; i < 7; i++) {
      const d = add(mon, i), p = planDay(d);
      p.items.filter(x => x.kind === 'gym' || x.kind === 'run').forEach(x => { total++; if (ticked(d, x.id)) done++; });
      p.items.forEach(x => { if (x.s && x.s.track && !lifts.some(l => l.id === x.s.track.id)) lifts.push(x.s.track); });
      lifts.forEach(l => { if (value(d, 'lift:' + l.id)) best[l.id] = value(d, 'lift:' + l.id); });
    }
    const bw = value(mon, 'bodyweight');
    const row = (l, v) => `<li><span>${l}</span><b>${v ? esc(v) : '<i>not logged</i>'}</b></li>`;
    const coach = P.PLAN_BY ? P.PLAN_BY.split(',')[0].split(' ')[0] : 'your coach';
    return `<section class="card ci"><h2>Sunday check-in · Week ${plan.wk}</h2>
      <p>Count only sessions you fully completed. If one was partly done, tell ${esc(coach)} what changed.</p>
      <ul class="sum">${row('Sessions done', `${done} of ${total}`)}${logsBodyweight(plan.b) ? row('Monday bodyweight', bw && bw + ' kg') : ''}${lifts.map(l => row(esc(l.n), best[l.id])).join('')}</ul>
      ${P.FORM ? `<a class="gbtn" href="${esc(P.FORM)}" target="_blank" rel="noopener">Log your week</a>` : ''}</section>`;
  }

  function dayView() {
    const plan = planDay(current), d = current;
    const notes = P.notes ? P.notes(d) : [];
    let tracked = '';
    const rows = plan.items.map(it => {
      const okey = d + ':' + it.id;
      const open = it.s && openSessions.has(okey);
      if (it.s && it.s.track) tracked = numField(d, 'lift:' + it.s.track.id, `Best ${it.s.track.n} set`, 'Best clean work set, total kg x reps incl. the bar, e.g. 80x8');
      const more = it.s && it.s.blocks && it.s.blocks.length;
      const sub = it.kind === 'event' ? (it.end ? `to ${it.end}` : '') : it.s && it.s.mins ? `${it.s.mins} min` : '';
      const detail = it.kind === 'event' ? [it.where, it.detail].filter(Boolean).join(' · ') : it.detail;
      return `<li class="row k-${CSS[it.kind] || 'home'}">
        <div class="tm">${esc(it.t)}${sub ? `<small>${esc(sub)}</small>` : ''}</div>
        <div class="ev"><div class="ic">${ICON[it.kind] || '✚'}</div><div class="tx">
          <div class="tt">${esc(it.title)}</div>
          ${detail ? `<div class="td">${esc(detail)}</div>` : ''}
          ${it.link ? `<a class="watch" href="${esc(it.link)}" target="_blank" rel="noopener">Open link</a>` : ''}
          ${more ? `<button class="more" data-open="${okey}">${open ? 'Hide' : 'Show what to do'}</button>` : ''}
        </div>
        ${it.s ? `<label class="chk" title="Done"><input type="checkbox" data-tick="${it.id}" ${ticked(d, it.id) ? 'checked' : ''}><span></span></label>` : ''}</div>
        ${open && more ? `<div class="sess">${sessionHtml(d, it.s, it.id)}</div>` : ''}
      </li>`;
    }).join('');

    const t = dayTicks(plan);
    const grp = P.group ? P.group(d) : null;
    const log = [logsBodyweight(plan.b) && dow(d) === 1 ? numField(d, 'bodyweight', 'Morning bodyweight (kg)', 'After the toilet, before breakfast, same scales') : '', tracked].join('');
    $('#day').innerHTML = `
      <div class="page">
        <div class="ph">
          <div><div class="pd">${esc(longDate(d))}</div>
          <div class="pm">${plan.b ? `${esc(plan.b.name)} · Week ${plan.wk} of ${weeksIn(plan.b)}` : ''}</div>
          ${grp ? `<div class="grp" style="--gc:${esc(grp.colour)}"><i></i>${esc(grp.name)} group</div>` : ''}</div>
          ${t.total ? `<div class="score" aria-label="${t.done} of ${t.total} done"><b>${t.done}</b>/${t.total}</div>` : ''}
        </div>
        <div class="tags">${plan.items.map(x => `<span class="tag k-${CSS[x.kind] || 'home'}">${esc(x.title)}</span>`).join('')}</div>
        ${plan.b && dow(d) === 1 ? `<p class="aim">${esc(plan.b.aim)}</p>` : ''}
        <ol class="timeline">${rows}</ol>
      </div>
      ${notes.length ? `<section class="card note"><h2>From your coach</h2>${notes.map(n => `<p class="bn">${esc(n)}</p>`).join('')}</section>` : ''}
      ${log ? `<section class="card"><h2>Log it</h2>${log}</section>` : ''}
      ${P.WEIGHTS && plan.items.some(x => x.kind === 'gym') ? `<section class="card"><h2>Weights</h2><p class="bn">${esc(P.WEIGHTS)}</p></section>` : ''}
      ${dow(d) === 7 && plan.b && (P.FORM || logsBodyweight(plan.b)) ? checkIn(plan) : ''}
      ${window.DIARY.cards.map(f => { try { return f(d) || ''; } catch (e) { return ''; } }).join('')}`;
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
  // For extras a team has switched on (account.js loads them): more cards on a day.
  window.DIARY = { cards: [], redraw: () => { if (P) dayView(); } };
  if (new URLSearchParams(location.search).has('d')) history.replaceState(null, '', location.pathname);

  // Coming back to the page (app brought forward, or restored from the back/forward
  // cache): jump to today if the date has changed or it was away for 10+ minutes.
  let hiddenAt = Date.now(), shownDay = todayIso();
  const backToToday = () => {
    if (todayIso() !== shownDay || Date.now() - hiddenAt > 10 * 60e3) { current = clamp(todayIso()); openSessions.clear(); }
    shownDay = todayIso(); render();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now(); else window.ACCOUNT.ready.then(() => P && backToToday());
  });
  window.addEventListener('pagehide', () => { hiddenAt = Date.now(); });
  window.addEventListener('pageshow', e => { if (e.persisted) window.ACCOUNT.ready.then(() => P && backToToday()); });

  document.addEventListener('click', e => {
    const day = e.target.closest('[data-d]');
    if (day && !day.disabled) { current = day.dataset.d; render(); return; }
    const more = e.target.closest('[data-open]');
    if (more) { const k = more.dataset.open; openSessions.has(k) ? openSessions.delete(k) : openSessions.add(k); dayView(); return; }
    if (e.target.closest('#prev')) { current = clamp(add(current, -7)); render(); }
    if (e.target.closest('#next')) { current = clamp(add(current, 7)); render(); }
    if (e.target.closest('#today')) { current = clamp(todayIso()); render(); }
  });
  document.addEventListener('change', e => {
    const lk = e.target.dataset && e.target.dataset.lgk;
    if (lk) {
      const parts = [...document.querySelectorAll(`[data-lgk="${CSS_ESC(lk)}"]`)];
      const num = s => s.trim().replace(',', '.');
      const val = parts.length === 2
        ? ((a, b) => a || b ? `${a}x${b}` : '')(num(parts.find(p => p.dataset.part === 'kg').value), num(parts.find(p => p.dataset.part === 'reps').value))
        : e.target.value.trim();
      const d = current;
      showSave(lk, val ? 'busy' : '');
      setValue(d, lk, val).then(ok => { if (d === current) showSave(lk, ok ? (val ? 'ok' : '') : 'err'); });
      return;
    }
    const v = e.target.dataset && e.target.dataset.val;
    if (v) {
      const d = current, val = e.target.value.trim(), input = e.target;
      showSave(v, val ? 'busy' : '');
      setValue(d, v, val).then(ok => {
        if (d !== current || input.value.trim() !== val) return;
        showSave(v, ok ? (val ? 'ok' : '') : 'err');
      });
      return;
    }
    const id = e.target.dataset && e.target.dataset.tick;
    if (!id) return;
    const plan = planDay(current), on = e.target.checked;
    const sess = plan.items.find(it => it.s && it.id === id);
    const parent = !sess && id.startsWith('x:') && plan.items.find(it => it.s && id.startsWith('x:' + it.id + ':'));
    if (sess && subIds(sess).length) {
      // Ticking a session ticks every exercise in it; unticking clears them.
      const ids = [id, ...subIds(sess)];
      setTicks(current, ids, on);
      ids.forEach(x => { const b = document.querySelector(`[data-tick="${x}"]`); if (b) b.checked = on; });
    } else if (parent && on && !ticked(current, parent.id) && subIds(parent).every(x => x === id || ticked(current, x))) {
      // The last exercise ticked: the session is done too.
      setTicks(current, [id, parent.id], true);
      const b = document.querySelector(`[data-tick="${parent.id}"]`); if (b) b.checked = true;
    } else toggle(current, id);
    const t = dayTicks(plan);
    const s = document.querySelector('.score'); if (s) s.innerHTML = `<b>${t.done}</b>/${t.total}`;
    strip();
  });
  // After a failed save, tapping the box and leaving it again retries, even unchanged.
  document.addEventListener('focusout', e => {
    const v = e.target.dataset && e.target.dataset.val;
    const sv = v && document.querySelector(`[data-sv="${v.replace(/"/g, '\\"')}"]`);
    if (sv && sv.classList.contains('err')) setTimeout(() => { if (sv.classList.contains('err')) e.target.dispatchEvent(new Event('change', { bubbles: true })); }, 0);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.val) e.target.blur(); });
  let x0 = null;
  document.addEventListener('touchstart', e => { if (e.target.closest('.page')) x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (x0 === null || !P) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 70) { current = clamp(add(current, dx < 0 ? 1 : -1)); render(); }
  }, { passive: true });

  // The team has the diary but nothing published yet: say so, and show what's
  // coming up in CoachSmart.
  function noPlan() {
    const team = window.ACCOUNT.team(), evs = window.ACCOUNT.events();
    $('#club').textContent = 'Clontarf GAA · ' + teamName(team);
    $('#prog').textContent = 'Training Diary';
    document.body.classList.add('noplan');
    const list = evs.slice(0, 8).map(e => { const x = csEvent(e); return `<li class="row k-event"><div class="tm">${esc(x.t)}<small>${esc(short(e.day))}</small></div>
      <div class="ev"><div class="ic">●</div><div class="tx"><div class="tt">${esc(x.title)}</div>${[x.where, x.detail].filter(Boolean).length ? `<div class="td">${esc([x.where, x.detail].filter(Boolean).join(' · '))}</div>` : ''}</div></div></li>`; }).join('');
    $('#day').innerHTML = `<div class="page empty"><div class="pd">No plan yet</div>
      <p class="pm">Your coaches haven't published a plan for ${esc(teamName(team))} yet. Check back soon.</p></div>
      ${list ? `<section class="card"><h2>Coming up</h2><ol class="timeline">${list}</ol></section>` : ''}`;
  }

  window.ACCOUNT.ready.then(() => {
    const pub = window.ACCOUNT.published();
    if (pub) { try { P = fromSheet(pub, window.ACCOUNT.events()); } catch (e) { console.warn('Published plan unreadable', e); } }
    if (!P) { noPlan(); return; }
    current = clamp(window.ACCOUNT.previewDay && window.ACCOUNT.previewDay() || todayIso());
    render();
  });
})();
