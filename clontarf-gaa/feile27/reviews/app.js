// Player reviews and practice groups (Clontarf Girls 2012). Ken only for now.
// Data: player-reviews edge function (one "load", then small saves).
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => PR.esc(s);
  const CODES = [['football', 'Football'], ['camogie', 'Camogie']];
  const COLOURS = ['#1B3A6B', '#2F6FD6', '#ED1B2E', '#E08A00', '#2E9E55', '#7B5CC9', '#0E9AA7', '#C2185B'];

  let D = null;
  let view = { code: 'football', squad: null, idx: 0 };
  try { Object.assign(view, JSON.parse(localStorage.getItem('pr-view')) || {}); } catch (e) {}
  const keepView = () => { try { localStorage.setItem('pr-view', JSON.stringify(view)); } catch (e) {} };

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
  }
  const initials = n => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join('');
  const first = n => String(n || '').split(/\s+/)[0] || '';
  const nameOf = id => (D.players.find(p => p.member_id === id) || {}).name || 'Player';
  const lc = s => String(s || '').toLowerCase();
  const squadsOf = code => D.squads[code] || [];
  const groupsOf = code => D.groups.filter(g => g.code === code);
  const tagList = (code, kind) => D.tags.filter(t => t.code === code && t.kind === kind);
  const reviewOf = (code, id) => D.reviews.find(r => r.code === code && r.member_id === id);
  const isDone = r => !!r && (r.strengths.length || r.workons.length || r.strengths_note || r.workons_note || r.private_note);
  const membersSorted = sq => [...(sq?.members || [])].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));

  // ---------- dialog ----------
  function dialog(title, body, buttons = [{ t: 'Close' }]) {
    const d = $('#dlg');
    d.innerHTML = `<div class="dh"><h3>${esc(title)}</h3></div><div class="db">${body}</div>
      <div class="df">${buttons.map((b, i) => `<button class="btn sm ${b.cls || ''}" data-b="${i}">${esc(b.t)}</button>`).join('')}</div>`;
    d.querySelectorAll('[data-b]').forEach(el => el.onclick = async () => {
      const b = buttons[+el.dataset.b];
      if (b.fn) { el.disabled = true; const keep = await b.fn(d).catch(e => { toast(e.message); return true; }); el.disabled = false; if (keep === true) return; }
      d.close();
    });
    if (!d.open) d.showModal();
    return d;
  }
  function ask(title, label, value = '', okText = 'Save') {
    return new Promise(res => {
      const d = dialog(title, `<label class="small"><b>${esc(label)}</b><input type="text" id="askIn" value="${esc(value)}" style="margin-top:6px"></label>`,
        [{ t: 'Cancel', fn: async () => res(null) }, { t: okText, cls: 'red', fn: async () => res($('#askIn').value.trim()) }]);
      const i = d.querySelector('#askIn'); setTimeout(() => i.focus(), 50);
      i.onkeydown = e => { if (e.key === 'Enter') d.querySelector('[data-b="1"]').click(); };
      d.onclose = () => res(null);
    });
  }
  function confirmBox(title, text, okText) {
    return new Promise(res => {
      const d = dialog(title, `<p>${esc(text)}</p>`, [{ t: 'Cancel', fn: async () => res(false) }, { t: okText, cls: 'red', fn: async () => res(true) }]);
      d.onclose = () => res(false);
    });
  }

  // ---------- routing ----------
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [r, arg] = h.split('/');
    return { r: r || 'review', arg };
  }
  function render() {
    if (!D) return;
    flushReview();
    const { r, arg } = route();
    document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.r === r || (r === 'group' && a.dataset.r === 'groups')));
    $('#tabs').hidden = r === 'group';
    $('.foot')?.remove();
    window.scrollTo(0, 0);
    if (r === 'groups') return groupsPage();
    if (r === 'group') return groupPage(+arg);
    if (r === 'summary') return summaryPage();
    return reviewPage();
  }
  window.addEventListener('hashchange', render);

  const seg = () => `<div class="seg">${CODES.map(([c, n]) => `<button data-code="${c}" class="${view.code === c ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  function bindSeg() {
    document.querySelectorAll('[data-code]').forEach(b => b.onclick = () => {
      if (view.code === b.dataset.code) return;
      flushReview();
      view.code = b.dataset.code; view.squad = null; view.idx = 0; keepView(); render();
    });
  }

  // ---------- review ----------
  let pending = null, saveTimer = null;
  function scheduleSave(r) { pending = r; setSaved('Saving…'); clearTimeout(saveTimer); saveTimer = setTimeout(flushReview, 700); }
  function setSaved(t, ok) { const s = $('#saved'); if (s) { s.textContent = t; s.classList.toggle('ok', !!ok); } }
  function flushReview() {
    clearTimeout(saveTimer);
    if (!pending) return;
    const r = pending; pending = null;
    PR.call('save_review', r).then(j => {
      const i = D.reviews.findIndex(x => x.code === r.code && x.member_id === r.member_id);
      if (i >= 0) D.reviews[i] = j.review; else D.reviews.push(j.review);
      setSaved('Saved', true);
      refreshCounts();
    }).catch(e => { setSaved(''); toast('Not saved: ' + e.message); });
  }

  const chipLabel = s => {
    const d = s.members.filter(g => isDone(reviewOf(view.code, g))).length;
    return `<span class="dot" style="${s.colour ? `background:${esc(s.colour)}` : ''}"></span>${esc(s.name.replace(/ Team$/, ''))} ${d}/${s.members.length}`;
  };
  function refreshCounts() {
    if (route().r !== 'review') return;
    document.querySelectorAll('[data-sq]').forEach(b => { const s = squadsOf(view.code).find(x => x.id === +b.dataset.sq); if (s) b.innerHTML = chipLabel(s); });
    const sq = currentSquad(), el = $('#girlDone');
    if (sq && el) el.textContent = sq.members.filter(g => isDone(reviewOf(view.code, g))).length + ' done';
  }

  function currentSquad() {
    const list = squadsOf(view.code);
    let sq = list.find(s => s.id === view.squad);
    if (!sq) { sq = list[0]; view.squad = sq ? sq.id : null; view.idx = 0; }
    return sq;
  }

  function reviewPage() {
    const sq = currentSquad();
    const main = $('#main');
    if (!sq) { main.innerHTML = seg() + '<p class="muted pad">No players found for this code.</p>'; bindSeg(); return; }
    const girls = membersSorted(sq);
    view.idx = Math.max(0, Math.min(view.idx, girls.length - 1)); keepView();
    const id = girls[view.idx];
    const name = nameOf(id);
    const rv = reviewOf(view.code, id) || { member_id: id, code: view.code, strengths: [], strengths_note: '', workons: [], workons_note: '' };
    const r = { member_id: id, code: view.code, strengths: [...rv.strengths], strengths_note: rv.strengths_note || '', workons: [...rv.workons], workons_note: rv.workons_note || '', private_note: rv.private_note || '' };
    const done = girls.filter(g => isDone(reviewOf(view.code, g))).length;
    const groups = groupsOf(view.code);
    const inGroup = g => g.member_ids.includes(id);

    const tagBlock = (kind, key, cls) => {
      const list = tagList(view.code, kind).map(t => t.tag);
      const extra = r[key].filter(t => !list.some(x => lc(x) === lc(t)));
      const all = [...extra, ...list];
      return all.map(t => `<button class="tag ${cls} ${r[key].some(x => lc(x) === lc(t)) ? 'on' : ''}" data-k="${key}" data-t="${esc(t)}">${r[key].some(x => lc(x) === lc(t)) ? '' : '+ '}${esc(t)}</button>`).join('')
        + `<button class="tag add" data-new="${kind}">+ New</button>`;
    };
    const suggested = g => {
      const w = r.workons.map(lc);
      return g.tags.some(t => w.includes(lc(t))) || w.some(t => t && lc(g.name).includes(t));
    };

    main.innerHTML = `${seg()}
      <div class="chips">${squadsOf(view.code).map(s => `<button class="chip ${s.id === sq.id ? 'on' : ''}" data-sq="${s.id}">${chipLabel(s)}</button>`).join('')}</div>
      <div class="stack ${girls.length > 1 ? 'more' : ''}"><div class="under" id="under" hidden></div><div class="sheet" id="sheet">
      <div class="card head">
        <button class="girl" id="pickGirl"><div class="av">${esc(initials(name))}</div>
          <div><b>${esc(name)}</b><span class="sub">${esc(sq.name)} · ${view.idx + 1} of ${girls.length} · <span id="girlDone">${done} done</span></span></div><span class="chev">⌄</span></button>
        <div class="prog"><i style="width:${Math.round(((view.idx + 1) / girls.length) * 100)}%"></i></div>
      </div>
      <div class="card"><div class="lab">Strengths <button data-edit="strength">Edit list</button></div>
        <div class="tags">${tagBlock('strength', 'strengths', 's')}</div>
        <textarea class="note" id="sNote" placeholder="Anything else about her strengths">${esc(r.strengths_note)}</textarea></div>
      <div class="card"><div class="lab">Work-ons <button data-edit="workon">Edit list</button></div>
        <div class="tags">${tagBlock('workon', 'workons', 'w')}</div>
        <textarea class="note" id="wNote" placeholder="What to work on, and how">${esc(r.workons_note)}</textarea></div>
      <div class="card"><div class="lab">Private note</div>
        <textarea id="pNote" placeholder="Just for you. Never goes on a report card">${esc(r.private_note)}</textarea></div>
      <div class="card"><div class="lab">Practice groups <a href="#/groups">Manage</a></div>
        ${groups.length ? groups.map(g => `<button class="grp ${inGroup(g) ? 'on' : ''}" data-g="${g.id}"><span class="ck">${inGroup(g) ? '✓' : ''}</span><span>${esc(g.name)}</span>${!inGroup(g) && suggested(g) ? '<span class="sug">Suggested</span>' : ''}</button>`).join('')
          : `<p class="muted small" style="margin:0">No ${view.code} groups yet. <a href="#/groups">Make one</a>.</p>`}
      </div>
      </div></div>
      <p class="muted small" style="text-align:center;margin:4px 0">Swipe the card left for the next girl, right to go back. Your keyboard's mic works in the notes.</p>`;

    const foot = document.createElement('div');
    foot.className = 'foot';
    const next = girls[view.idx + 1];
    foot.innerHTML = `<div class="saved" id="saved"></div><div class="foot-in">
      <button class="btn" id="prev" ${view.idx === 0 ? 'disabled' : ''}>‹ Back</button>
      <button class="btn red" id="next" ${next ? '' : 'disabled'}>${next ? `Next: ${esc(first(nameOf(next)))} ›` : 'Last girl in squad'}</button></div>`;
    document.body.appendChild(foot);

    bindSeg();
    main.querySelectorAll('[data-sq]').forEach(b => b.onclick = () => { flushReview(); view.squad = +b.dataset.sq; view.idx = 0; keepView(); render(); });
    main.querySelectorAll('.tag[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k, t = b.dataset.t;
      const has = r[k].findIndex(x => lc(x) === lc(t));
      if (has >= 0) r[k].splice(has, 1); else r[k].push(t);
      const on = has < 0;
      b.classList.toggle('on', on); b.textContent = (on ? '' : '+ ') + t;
      scheduleSave({ ...r });
      if (k === 'workons') refreshSuggest();
    });
    const refreshSuggest = () => main.querySelectorAll('.grp').forEach(b => {
      const g = D.groups.find(x => x.id === +b.dataset.g);
      b.querySelector('.sug')?.remove();
      if (!inGroup(g) && suggested(g)) b.insertAdjacentHTML('beforeend', '<span class="sug">Suggested</span>');
    });
    main.querySelectorAll('[data-new]').forEach(b => b.onclick = async () => {
      const kind = b.dataset.new, key = kind === 'strength' ? 'strengths' : 'workons';
      const t = await ask(kind === 'strength' ? 'New strength' : 'New work-on', 'Tag (it is added to the list for every girl)');
      if (!t) return;
      try {
        if (!tagList(view.code, kind).some(x => lc(x.tag) === lc(t))) {
          const j = await PR.call('tag_add', { code: view.code, kind, tag: t });
          D.tags.push(j.tag);
        }
        if (!r[key].some(x => lc(x) === lc(t))) r[key].push(t);
        pending = { ...r }; flushReview(); reviewPageKeep(r);
      } catch (e) { toast(e.message); }
    });
    main.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editTags(b.dataset.edit));
    $('#sNote').oninput = e => { r.strengths_note = e.target.value; scheduleSave({ ...r }); };
    $('#wNote').oninput = e => { r.workons_note = e.target.value; scheduleSave({ ...r }); };
    $('#pNote').oninput = e => { r.private_note = e.target.value; scheduleSave({ ...r }); };
    main.querySelectorAll('.grp').forEach(b => b.onclick = async () => {
      const g = D.groups.find(x => x.id === +b.dataset.g);
      const mine = groupsOf(view.code).filter(x => x.member_ids.includes(id)).map(x => x.id);
      const want = mine.includes(g.id) ? mine.filter(x => x !== g.id) : [...mine, g.id];
      try {
        await PR.call('set_player_groups', { member_id: id, code: view.code, group_ids: want });
        groupsOf(view.code).forEach(x => {
          x.member_ids = x.member_ids.filter(m => m !== id);
          if (want.includes(x.id)) x.member_ids.push(id);
        });
        const on = want.includes(g.id);
        b.classList.toggle('on', on); b.querySelector('.ck').textContent = on ? '✓' : '';
        refreshSuggest(); setSaved('Saved', true);
      } catch (e) { toast(e.message); }
    });
    $('#pickGirl').onclick = () => pickGirl(sq, girls);
    $('#prev').onclick = () => fly(-1);
    $('#next').onclick = () => fly(1);
    const peek = step => {
      const g = girls[view.idx + step]; if (!g) return '';
      return `<div class="girl ${step > 0 ? 'rt' : ''}"><div class="av">${esc(initials(nameOf(g)))}</div><div><span class="sub">${step > 0 ? 'Next' : 'Back to'}</span><b>${esc(nameOf(g))}</b></div></div>`;
    };
    bindSwipe($('#sheet'), view.idx > 0, view.idx < girls.length - 1, peek);
    if (enterFrom) { const sh = $('#sheet'), f = enterFrom; enterFrom = 0; sh.classList.add(f > 0 ? 'in-r' : 'in-l'); requestAnimationFrame(() => requestAnimationFrame(() => sh.classList.remove('in-r', 'in-l'))); }
  }
  // Card swipe: the card follows the finger, flies off past the line, and the next girl slides in.
  let enterFrom = 0;
  function fly(step, from) {
    const sh = $('#sheet');
    const sq = currentSquad(); if (!sq) return;
    const i = view.idx + step;
    if (i < 0 || i >= sq.members.length) return;
    if (!sh) return go(step);
    const w = window.innerWidth;
    sh.style.transition = 'transform .22s ease-in, opacity .22s ease-in';
    sh.style.transform = `translateX(${step > 0 ? -w * 1.15 : w * 1.15}px) rotate(${step > 0 ? -8 : 8}deg)`;
    sh.style.opacity = '0';
    setTimeout(() => { enterFrom = step; go(step); }, 200);
  }
  function bindSwipe(sh, canBack, canNext, peek) {
    let x0 = 0, y0 = 0, dx = 0, id = null, mode = null, moved = false, side = 0;
    const under = $('#under');
    const reset = () => { sh.style.transition = 'transform .25s cubic-bezier(.2,.9,.3,1.2)'; sh.style.transform = ''; sh.classList.remove('drag'); setTimeout(() => { if (!id) under.hidden = true; side = 0; }, 260); };
    sh.addEventListener('pointerdown', e => {
      if (e.button || $('#dlg').open || e.target.closest('textarea, input, select')) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; mode = null; moved = false;
    });
    sh.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      const ddx = e.clientX - x0, ddy = e.clientY - y0;
      if (!mode) {
        if (Math.abs(ddx) < 8 && Math.abs(ddy) < 8) return;
        mode = Math.abs(ddx) > Math.abs(ddy) * 1.2 ? 'x' : 'y';
        if (mode === 'x') { try { sh.setPointerCapture(id); } catch (err) {} sh.classList.add('drag'); sh.style.transition = 'none'; }
      }
      if (mode !== 'x') return;
      moved = true;
      dx = ddx;
      const blocked = (dx < 0 && !canNext) || (dx > 0 && !canBack);
      const shown = blocked ? dx * 0.25 : dx;
      const want = blocked ? 0 : (dx < 0 ? 1 : -1);
      if (want !== side) { side = want; under.innerHTML = want ? peek(want) : ''; under.hidden = !want; }
      if (side) under.style.transform = `scale(${Math.min(1, 0.94 + Math.abs(dx) / 2000)})`;
      sh.style.transform = `translateX(${shown}px) rotate(${shown / 28}deg)`;
    });
    const end = e => {
      if (e.pointerId !== id) return;
      id = null;
      if (mode !== 'x') return;
      const go_ = Math.abs(dx) > Math.min(110, window.innerWidth * 0.28);
      if (go_ && dx < 0 && canNext) fly(1);
      else if (go_ && dx > 0 && canBack) fly(-1);
      else reset();
    };
    sh.addEventListener('pointerup', end);
    sh.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; reset(); } });
    // A drag is not a tap on whatever was under the finger.
    sh.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  }
  // Re-render the review page keeping unsaved typing (used after adding a tag).
  function reviewPageKeep() { const y = window.scrollY; render(); window.scrollTo(0, y); }
  function go(step) {
    flushReview();
    const sq = currentSquad(); if (!sq) return;
    const n = sq.members.length;
    const i = view.idx + step;
    if (i < 0 || i >= n) return;
    view.idx = i; keepView(); render();
  }
  function pickGirl(sq, girls) {
    const d = dialog(sq.name, girls.map((g, i) => {
      const done = isDone(reviewOf(view.code, g));
      return `<button class="pick ${done ? 'on' : ''}" data-i="${i}"><span class="ck">${done ? '✓' : ''}</span>${esc(nameOf(g))}${i === view.idx ? '<span class="sub">now</span>' : ''}</button>`;
    }).join(''));
    d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { flushReview(); view.idx = +b.dataset.i; keepView(); d.close(); render(); });
  }
  function editTags(kind) {
    const draw = () => {
      const list = tagList(view.code, kind);
      const d = dialog(`${kind === 'strength' ? 'Strengths' : 'Work-ons'} list · ${view.code === 'football' ? 'Football' : 'Camogie'}`,
        `<p class="muted small" style="margin-top:0">Removing a tag from the list keeps it on girls who already have it.</p>
        ${list.map(t => `<div class="tl"><span>${esc(t.tag)}</span><button class="x" data-del="${t.id}" aria-label="Remove">×</button></div>`).join('')}
        <div style="display:flex;gap:8px;margin-top:10px"><input type="text" id="newTag" placeholder="Add a tag"><button class="btn sm navy" id="addTag">Add</button></div>`,
        [{ t: 'Done', cls: 'red' }]);
      d.onclose = () => { if (route().r === 'review') reviewPageKeep(); };
      d.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        try { await PR.call('tag_remove', { id: +b.dataset.del }); D.tags = D.tags.filter(t => t.id !== +b.dataset.del); draw(); } catch (e) { toast(e.message); }
      });
      const add = async () => {
        const t = d.querySelector('#newTag').value.trim(); if (!t) return;
        try { const j = await PR.call('tag_add', { code: view.code, kind, tag: t }); if (!D.tags.some(x => x.id === j.tag.id)) D.tags.push(j.tag); draw(); setTimeout(() => $('#newTag')?.focus(), 30); } catch (e) { toast(e.message); }
      };
      d.querySelector('#addTag').onclick = add;
      d.querySelector('#newTag').onkeydown = e => { if (e.key === 'Enter') add(); };
    };
    draw();
  }

  // ---------- groups ----------
  function groupsPage() {
    const groups = groupsOf(view.code);
    const vids = g => g.media.filter(m => m.kind === 'video').length;
    $('#main').innerHTML = `${seg()}
      ${groups.map(g => `<a class="card gl" href="#/group/${g.id}"><span class="sw" style="background:${esc(g.colour)}"></span>
        <div><b>${esc(g.name)}</b><span class="sub">${esc((g.aim || '').split('\n')[0] || 'No aim yet')}</span></div>
        <div class="n"><b>${g.member_ids.length}</b> girls<br>${g.plan.length ? (vids(g) ? `${vids(g)} video${vids(g) > 1 ? 's' : ''}` : 'plan ready') : 'no plan yet'}</div></a>`).join('')}
      <button class="btn ghost wide" id="newGroup">+ New ${view.code} group</button>
      <p class="muted small" style="text-align:center">A girl can be in as many groups as she needs. Football and camogie have their own lists.</p>`;
    bindSeg();
    $('#newGroup').onclick = async () => {
      const name = await ask('New group', 'Group name', '', 'Create');
      if (!name) return;
      try {
        const j = await PR.call('group_save', { code: view.code, name, colour: COLOURS[groups.length % COLOURS.length] });
        D.groups.push(j.group);
        location.hash = `#/group/${j.group.id}`;
      } catch (e) { toast(e.message); }
    };
  }

  let gTimer = null, gPending = null;
  function saveGroup(g, now) {
    gPending = g; setGSaved('Saving…');
    clearTimeout(gTimer);
    const run = () => {
      const x = gPending; gPending = null; if (!x) return Promise.resolve();
      return PR.call('group_save', x).then(j => {
        const i = D.groups.findIndex(y => y.id === j.group.id);
        if (i >= 0) { D.groups[i].media = j.group.media; D.groups[i].updated_at = j.group.updated_at; }
        setGSaved('Saved', true);
      }).catch(e => { setGSaved(''); toast('Not saved: ' + e.message); });
    };
    if (now) return run();
    gTimer = setTimeout(run, 800);
    return Promise.resolve();
  }
  function setGSaved(t, ok) { const s = $('#gsaved'); if (s) { s.textContent = t; s.classList.toggle('ok', !!ok); } }
  window.addEventListener('beforeunload', () => { flushReview(); if (gPending) { clearTimeout(gTimer); PR.call('group_save', gPending); } });

  const fileIcon = k => ({ video: '▶', doc: '📄', link: '🔗' })[k] || '🔗';
  function groupPage(id) {
    const g = D.groups.find(x => x.id === id);
    if (!g) { $('#main').innerHTML = '<p class="pad">That group is gone. <a href="#/groups">Back to groups</a></p>'; return; }
    view.code = g.code; keepView();
    const codeName = g.code === 'football' ? 'Football' : 'Camogie';
    const workons = tagList(g.code, 'workon').map(t => t.tag);
    const helps = [...g.tags.filter(t => !workons.some(w => lc(w) === lc(t))), ...workons];
    $('#main').innerHTML = `
      <a class="back" href="#/groups">‹ ${codeName} groups</a>
      <div class="hero">
        <div class="lab">Group name</div><input type="text" id="gName" value="${esc(g.name)}">
        <div class="lab" style="margin-top:12px">Aim</div><textarea id="gAim" placeholder="What every girl in this group will be able to do">${esc(g.aim || '')}</textarea>
        <div class="colours" style="margin-top:10px">${COLOURS.map(c => `<button data-col="${c}" class="${c === g.colour ? 'on' : ''}" style="background:${c}" aria-label="Colour"></button>`).join('')}</div>
      </div>
      <div class="card"><div class="lab">Helps with these work-ons</div>
        <div class="tags">${helps.map(t => `<button class="tag w ${g.tags.some(x => lc(x) === lc(t)) ? 'on' : ''}" data-help="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        <p class="muted small" style="margin:8px 0 0">Girls with these work-ons see this group as suggested.</p></div>
      <div class="card"><div class="lab">The plan <button id="addStep">+ Add a step</button></div>
        <div id="plan">${g.plan.length ? g.plan.map((p, i) => `<div class="row"><input type="text" class="when" data-pw="${i}" value="${esc(p.when)}" placeholder="Wk 1-2"><textarea class="grow" data-pt="${i}" rows="2" placeholder="What they do">${esc(p.text)}</textarea><button class="x" data-pdel="${i}" aria-label="Remove">×</button></div>`).join('') : '<p class="muted small" style="margin:0">No plan yet.</p>'}</div></div>
      <div class="card"><div class="lab">Activities</div>
        ${g.activities.map((a, i) => `<div class="item"><span class="ic game">●</span>${a.game_id ? `<a href="https://coachsmart.app/g/${a.game_id}" target="_blank" rel="noopener">${esc(a.name)}</a>` : `<span style="flex:1">${esc(a.name)}</span>`}<input type="number" class="mins" data-am="${i}" value="${a.mins || ''}" placeholder="mins" min="1" max="120"><button class="x" data-adel="${i}" aria-label="Remove">×</button></div>`).join('') || '<p class="muted small" style="margin:0">None yet.</p>'}
        <div class="actions"><button class="btn sm" id="addGame">+ From games library</button><button class="btn sm" id="addOwn">+ Own activity</button></div></div>
      <div class="card"><div class="lab">Videos and documents</div>
        ${g.media.map((m, i) => `<div class="item"><span class="ic ${m.kind}">${fileIcon(m.kind)}</span><a href="${esc(m.url || '#')}" target="_blank" rel="noopener">${esc(m.title || (m.path ? m.path.split('/').pop() : m.url))}</a><button class="x" data-mdel="${i}" aria-label="Remove">×</button></div>`).join('') || '<p class="muted small" style="margin:0">None yet.</p>'}
        <div class="actions"><button class="btn sm" id="addLink">+ Add a link</button><label class="btn sm" for="upFile">+ Upload a file</label><input type="file" id="upFile" hidden></div>
        <p class="muted small" style="margin:8px 0 0">Links can be YouTube, Google Drive or any web page. Uploads up to 50 MB.</p></div>
      <div class="card"><div class="lab">In this group · ${g.member_ids.length} <button id="addGirls">+ Add girls</button></div>
        <div class="mem">${[...g.member_ids].sort((a, b) => nameOf(a).localeCompare(nameOf(b))).map(m => `<span>${esc(nameOf(m))}<button data-rm="${m}" aria-label="Take out">×</button></span>`).join('') || '<span class="muted small" style="background:none;padding:0">Nobody yet. Add girls here or from the Review screen.</span>'}</div></div>
      <div class="saved" id="gsaved"></div>
      <button class="btn danger wide" id="delGroup">Delete this group</button>`;

    const changed = (now) => saveGroup(payload(g), now);
    $('#gName').oninput = e => { g.name = e.target.value; if (g.name.trim()) changed(); };
    $('#gAim').oninput = e => { g.aim = e.target.value; changed(); };
    document.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { g.colour = b.dataset.col; changed(); redraw(); });
    document.querySelectorAll('[data-help]').forEach(b => b.onclick = () => {
      const t = b.dataset.help; const i = g.tags.findIndex(x => lc(x) === lc(t));
      if (i >= 0) g.tags.splice(i, 1); else g.tags.push(t);
      b.classList.toggle('on', i < 0); changed();
    });
    $('#addStep').onclick = () => { g.plan.push({ when: `Wk ${g.plan.length * 2 + 1}-${g.plan.length * 2 + 2}`, text: '' }); changed(); redraw(); setTimeout(() => document.querySelector(`[data-pt="${g.plan.length - 1}"]`)?.focus(), 30); };
    document.querySelectorAll('[data-pw]').forEach(i => i.oninput = e => { g.plan[+i.dataset.pw].when = e.target.value; changed(); });
    document.querySelectorAll('[data-pt]').forEach(i => i.oninput = e => { g.plan[+i.dataset.pt].text = e.target.value; changed(); });
    document.querySelectorAll('[data-pdel]').forEach(b => b.onclick = () => { g.plan.splice(+b.dataset.pdel, 1); changed(); redraw(); });
    document.querySelectorAll('[data-am]').forEach(i => i.oninput = e => { g.activities[+i.dataset.am].mins = +e.target.value || null; changed(); });
    document.querySelectorAll('[data-adel]').forEach(b => b.onclick = () => { g.activities.splice(+b.dataset.adel, 1); changed(); redraw(); });
    $('#addOwn').onclick = async () => { const n = await ask('Own activity', 'What is it?', '', 'Add'); if (n) { g.activities.push({ game_id: null, name: n, mins: null }); changed(); redraw(); } };
    $('#addGame').onclick = () => gamePicker(g, () => { changed(); redraw(); });
    $('#addLink').onclick = () => linkDialog(g, () => { changed(true).then(redraw); redraw(); });
    $('#upFile').onchange = e => upload(g, e.target.files[0]);
    document.querySelectorAll('[data-mdel]').forEach(b => b.onclick = async () => {
      const m = g.media[+b.dataset.mdel];
      if (!(await confirmBox('Remove this?', `Take "${m.title || 'this item'}" off the group?${m.path ? ' The uploaded file is deleted too.' : ''}`, 'Remove'))) return;
      g.media.splice(+b.dataset.mdel, 1);
      await changed(true);
      if (m.path) PR.call('file_remove', { group_id: g.id, path: m.path }).catch(() => {});
      redraw();
    });
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => setMembers(g, g.member_ids.filter(m => m !== +b.dataset.rm)));
    $('#addGirls').onclick = () => girlPicker(g);
    $('#delGroup').onclick = async () => {
      if (!(await confirmBox('Delete group?', `Delete "${g.name}", its plan, activities and files? The girls stay, they just come out of this group.`, 'Delete'))) return;
      try { clearTimeout(gTimer); gPending = null; await PR.call('group_delete', { id: g.id }); D.groups = D.groups.filter(x => x.id !== g.id); toast('Group deleted'); location.hash = '#/groups'; } catch (e) { toast(e.message); }
    };
    function redraw() { const y = window.scrollY; groupPage(id); window.scrollTo(0, y); }
  }
  const payload = g => ({ id: g.id, code: g.code, name: g.name.trim() || 'Group', aim: g.aim, colour: g.colour, tags: g.tags, plan: g.plan, activities: g.activities, media: g.media.map(m => m.path ? { kind: m.kind, title: m.title, path: m.path } : { kind: m.kind, title: m.title, url: m.url }) });

  async function setMembers(g, ids) {
    try {
      await PR.call('group_members', { group_id: g.id, member_ids: ids });
      g.member_ids = ids;
      const y = window.scrollY; groupPage(g.id); window.scrollTo(0, y);
    } catch (e) { toast(e.message); }
  }
  function girlPicker(g) {
    const pick = new Set(g.member_ids);
    const body = squadsOf(g.code).map(s => `<div class="dsec">${esc(s.name)}</div>` + membersSorted(s).map(m =>
      `<button class="pick ${pick.has(m) ? 'on' : ''}" data-m="${m}"><span class="ck">${pick.has(m) ? '✓' : ''}</span>${esc(nameOf(m))}</button>`).join('')).join('');
    const d = dialog(`Girls in ${g.name}`, body, [{ t: 'Cancel' }, { t: 'Save', cls: 'red', fn: async () => { await setMembers(g, [...pick]); } }]);
    d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const m = +b.dataset.m; if (pick.has(m)) pick.delete(m); else pick.add(m);
      b.classList.toggle('on', pick.has(m)); b.querySelector('.ck').textContent = pick.has(m) ? '✓' : '';
    });
  }
  function gamePicker(g, done) {
    const d = dialog('Games library', `<input type="search" id="gq" placeholder="Search ${g.code} games"><div id="gres" style="margin-top:8px"><p class="muted small">Loading…</p></div>`);
    let t = null;
    const search = async () => {
      try {
        const j = await PR.call('games', { code: g.code, q: d.querySelector('#gq').value });
        const res = d.querySelector('#gres');
        res.innerHTML = j.games.map(x => `<button class="pick" data-gid="${x.game_id}" data-n="${esc(x.name)}"><span class="ic game">●</span>${esc(x.name)}<span class="sub">${esc((x.skills || []).slice(0, 2).join(', '))}</span></button>`).join('') || '<p class="muted small">No games found.</p>';
        res.querySelectorAll('[data-gid]').forEach(b => b.onclick = () => { g.activities.push({ game_id: +b.dataset.gid, name: b.dataset.n, mins: null }); d.close(); done(); });
      } catch (e) { toast(e.message); }
    };
    d.querySelector('#gq').oninput = () => { clearTimeout(t); t = setTimeout(search, 300); };
    search();
  }
  function linkDialog(g, done) {
    const d = dialog('Add a link', `<label class="small"><b>Title</b><input type="text" id="lt" placeholder="e.g. Ken: left side strike" style="margin-top:6px"></label>
      <label class="small" style="display:block;margin-top:10px"><b>Link</b><input type="url" id="lu" placeholder="https://" style="margin-top:6px"></label>
      <div class="seg" style="margin-top:12px" id="lk"><button data-k="video" class="on">Video</button><button data-k="doc">Document</button><button data-k="link">Web page</button></div>`,
      [{ t: 'Cancel' }, { t: 'Add', cls: 'red', fn: async () => {
        let u = d.querySelector('#lu').value.trim();
        if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
        if (!/^https:\/\//i.test(u)) { toast('Paste a full https:// link'); return true; }
        const kind = d.querySelector('#lk .on').dataset.k;
        g.media.push({ kind, title: d.querySelector('#lt').value.trim() || u, url: u });
        done();
      } }]);
    d.querySelectorAll('#lk button').forEach(b => b.onclick = () => { d.querySelectorAll('#lk button').forEach(x => x.classList.toggle('on', x === b)); });
  }
  async function upload(g, file) {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) { toast('That file is over 50 MB. Upload it to YouTube or Drive and add the link.'); return; }
    toast('Uploading ' + file.name + '…');
    try {
      const u = await PR.call('upload_url', { group_id: g.id, filename: file.name });
      const fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', file);
      const res = await fetch(u.signedUrl, { method: 'PUT', body: fd, headers: { 'x-upsert': 'false' } });
      if (!res.ok) throw new Error('Upload failed (' + res.status + ')');
      g.media.push({ kind: /^video\//.test(file.type) ? 'video' : 'doc', title: file.name, path: u.path });
      await saveGroup(payload(g), true);
      toast('Uploaded');
      const y = window.scrollY; groupPage(g.id); window.scrollTo(0, y);
    } catch (e) { toast(e.message); }
  }

  // ---------- summary ----------
  function summaryPage() {
    const code = view.code;
    const sqs = squadsOf(code);
    const all = sqs.flatMap(s => s.members);
    const counts = {};
    all.forEach(m => (reviewOf(code, m)?.workons || []).forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const max = top.length ? top[0][1] : 1;
    const groups = groupsOf(code);
    const grouped = new Set(groups.flatMap(g => g.member_ids));
    const loose = all.filter(m => !grouped.has(m) && isDone(reviewOf(code, m)));
    $('#main').innerHTML = `${seg()}
      <div class="card"><div class="lab">Reviewed</div>
        ${sqs.map(s => { const d = s.members.filter(m => isDone(reviewOf(code, m))).length; return `<div class="stat"><span>${esc(s.name)}</span><b>${d} of ${s.members.length}</b></div>`; }).join('')}</div>
      <div class="card"><div class="lab">Most common work-ons</div>
        ${top.map(([t, n]) => `<div style="padding:5px 0"><div class="stat" style="border:0;padding:0"><span>${esc(t)}</span><b>${n}</b></div><div class="bar"><i style="width:${Math.round(n / max * 100)}%"></i></div></div>`).join('') || '<p class="muted small" style="margin:0">None yet.</p>'}</div>
      <div class="card"><div class="lab">Groups</div>
        ${groups.map(g => `<div class="stat"><a href="#/group/${g.id}">${esc(g.name)}</a><b>${g.member_ids.length}</b></div>`).join('') || '<p class="muted small" style="margin:0">No groups yet.</p>'}</div>
      <div class="card"><div class="lab">Reviewed but in no group · ${loose.length}</div>
        <div class="mem">${loose.map(m => `<span style="padding-right:11px"><a href="#" data-go="${m}" style="color:inherit;text-decoration:none">${esc(nameOf(m))}</a></span>`).join('') || '<span class="muted small" style="background:none;padding:0">Nobody.</span>'}</div></div>`;
    bindSeg();
    document.querySelectorAll('[data-go]').forEach(a => a.onclick = e => {
      e.preventDefault();
      const m = +a.dataset.go;
      const s = sqs.find(x => x.members.includes(m));
      view.squad = s.id; view.idx = membersSorted(s).indexOf(m); keepView();
      location.hash = '#/review';
    });
  }

  // ---------- start ----------
  PR.ready.then(async () => {
    try {
      D = await PR.call('load');
      $('#tabs').hidden = false;
      if (!location.hash) location.hash = '#/review';
      render();
    } catch (e) {
      $('#main').innerHTML = `<p class="err">${esc(e.status === 403 ? 'This page is not available for your account.' : e.message)}</p>`;
    }
  });
})();
