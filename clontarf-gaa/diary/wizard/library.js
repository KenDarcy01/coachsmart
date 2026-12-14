// Library wizard for the club training diary: exercises, fitness tests and sessions.
//
// Two homes, like the team wizard (wizard.js): the club Google Sheet (writes the
// Exercises and Sessions tabs) and the diary dashboard's Set up tab (saves to the
// database; all-team admins only). Each passes an adapter:
//   load()        → { host, editable, lib: Lib, used: { sessions: { name: [where] }, tests: { name: [where] } } }
//   save(lib, publish) → { ok, summary?, warnings?, errors? }
//   handBack?()   → web only: let the sheet's tabs be the library again
// Lib = { weeks, exercises: [{ name, type, video, cue }],
//         tests: [{ name, unit, better: higher|lower|none, decimals, how, target, ic_men_avg, ic_men_sd, ic_women_avg, ic_women_sd, ic_source }],
//         sessions: [{ name, kind: gym|speed|run|test, minutes, note, items: [{ section, section_note, exercise, rest, doses: [] }] }] }
// Every check the publish makes is made here first, so mistakes show as you go.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const low = (s) => String(s || '').trim().toLowerCase();
  const UNITS = [['kg', 'kilograms'], ['cm', 'centimetres'], ['s', 'seconds'], ['reps', 'repetitions'], ['points', 'points, e.g. band chin-ups'], ['m:ss', 'minutes:seconds, e.g. 3:42']];
  const KINDS = [['gym', 'Gym', 'Weights and strength work'], ['speed', 'Speed', 'Sprints, agility, plyometrics'], ['run', 'Run', 'Running and conditioning'], ['test', 'Test', 'A set of fitness tests for a test day']];
  const TYPES = ['Strength', 'Power', 'Speed', 'Plyometric', 'Conditioning', 'Mobility', 'Core', 'Warm-up'];
  const num = (v) => (v === '' || v === null || v === undefined ? null : Number(String(v).replace(',', '.')));

  function mount(root, api) {
    let D = null, L = null, tab = 'exercises', edit = null, q = '', busy = false, result = null, dirty = false;

    async function start() {
      root.innerHTML = '<div class="lb"><p class="wz-muted">Loading…</p></div>';
      try { D = await api.load(); L = JSON.parse(JSON.stringify(D.lib)); L.weeks = Math.max(1, +L.weeks || 1); }
      catch (e) { root.innerHTML = `<div class="lb"><p class="wz-err">${esc(e.message || e)}</p></div>`; return; }
      draw();
    }

    // ---------------------------------------------------------------- checks
    const allNames = () => [...L.exercises.map((e) => e.name), ...L.tests.map((t) => t.name)];
    function exerciseProblems(x, isTest, i) {
      const p = [], name = String(x.name || '').trim();
      if (!name) p.push('Give it a name');
      const others = (isTest ? [...L.exercises.map((e) => e.name), ...L.tests.filter((_, j) => j !== i).map((t) => t.name)]
        : [...L.exercises.filter((_, j) => j !== i).map((e) => e.name), ...L.tests.map((t) => t.name)]).map(low);
      if (name && others.includes(low(name))) p.push(`There is already an exercise or test called ${name}`);
      if (!isTest && x.video && !/^https?:\/\/\S+$/i.test(x.video.trim())) p.push('The video link should start https://');
      if (isTest) {
        if (!UNITS.some((u) => u[0] === x.unit)) p.push('Pick a unit');
        if (!['higher', 'lower', 'none'].includes(x.better)) p.push('Pick whether higher or lower is better');
        for (const [k, l] of [['ic_men_avg', 'Men average'], ['ic_men_sd', 'Men SD'], ['ic_women_avg', 'Women average'], ['ic_women_sd', 'Women SD']]) {
          const v = num(x[k]);
          if (v !== null && (isNaN(v) || v < 0)) p.push(`${l} should be a number${x.unit === 'm:ss' ? ' of seconds' : ''}`);
          if (/sd$/.test(k) && v !== null && v <= 0) p.push(`${l} should be above 0`);
        }
      }
      return p;
    }
    function sessionProblems(s, i) {
      const p = [], name = String(s.name || '').trim();
      if (!name) p.push('Give the session a name');
      if (name && L.sessions.some((x, j) => j !== i && low(x.name) === low(name))) p.push(`There is already a session called ${name}`);
      if (!KINDS.some((k) => k[0] === s.kind)) p.push('Pick the kind of session');
      if (s.minutes !== '' && s.minutes !== null && s.minutes !== undefined && !/^\d+$/.test(String(s.minutes))) p.push('Minutes should be a whole number');
      if (s.kind === 'test') {
        if (!s.items.length) p.push('Tick at least one test');
      } else {
        if (!s.items.length) p.push('Add at least one exercise');
        s.items.forEach((it, n) => {
          if (!it.exercise) p.push(`Row ${n + 1}: pick an exercise`);
          else if (!L.exercises.some((e) => e.name === it.exercise)) p.push(`Row ${n + 1}: ${it.exercise} isn't in the exercise list`);
          if (!String((it.doses || [])[0] || '').trim()) p.push(`Row ${n + 1}: give a dose for week 1`);
        });
      }
      return p;
    }
    function allProblems() {
      const p = [];
      L.exercises.forEach((e, i) => exerciseProblems(e, false, i).forEach((x) => p.push(`Exercise ${e.name || i + 1}: ${x}`)));
      L.tests.forEach((t, i) => exerciseProblems(t, true, i).forEach((x) => p.push(`Test ${t.name || i + 1}: ${x}`)));
      L.sessions.forEach((s, i) => sessionProblems(s, i).forEach((x) => p.push(`Session ${s.name || i + 1}: ${x}`)));
      for (const [name, where] of Object.entries(D.used.sessions || {})) {
        if (!L.sessions.some((s) => s.name === name)) p.push(`Session ${name} is used by ${where.join(', ')}, so it can't be removed or renamed`);
      }
      return [...new Set(p)];
    }
    const usedWhere = (kind, name) => ((D.used[kind] || {})[name] || []);
    const usedInSessions = (name) => L.sessions.filter((s) => s.items.some((i) => i.exercise === name)).map((s) => s.name);

    // ---------------------------------------------------------------- drawing
    function draw() {
      const ro = !D.editable;
      root.innerHTML = `<div class="lb">
        ${ro ? '<p class="wz-note">Only admins for every team can change the club library. You can look.</p>' : ''}
        ${D.host === 'web' && D.managed_on === 'web' ? '<p class="wz-note">The library is managed here: the Google Sheet\'s Exercises and Sessions tabs are not used when it publishes.' + (api.handBack && !ro ? ' <button type="button" class="linkish" data-handback>Hand the library back to the Google Sheet</button>' : '') + '</p>' : ''}
        ${edit ? editor() : list()}
      </div>`;
      wire();
    }

    function list() {
      const f = (s) => !q || low(s).includes(low(q));
      const exRows = L.exercises.map((e, i) => ({ e, i })).filter((x) => f(x.e.name));
      const teRows = L.tests.map((t, i) => ({ t, i })).filter((x) => f(x.t.name));
      const seRows = L.sessions.map((s, i) => ({ s, i })).filter((x) => f(x.s.name));
      const probs = allProblems();
      return `<div class="lb-top">
          <div class="wz-chips">${[['exercises', `Exercises and tests (${L.exercises.length + L.tests.length})`], ['sessions', `Sessions (${L.sessions.length})`]].map(([k, l]) => `<button type="button" class="wz-chip ${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
          <input type="search" data-q placeholder="Search" value="${esc(q)}">
        </div>
        ${tab === 'exercises' ? `
          <h2>Exercises</h2><p class="wz-help">Everything a session can use. A coaching cue shows under the exercise in the diary.</p>
          <ul class="lb-list">${exRows.map(({ e, i }) => `<li><button type="button" data-edit-ex="${i}"><b>${esc(e.name)}</b><small>${esc(e.type || '')}${e.video ? ' · video' : ''}${usedInSessions(e.name).length ? ` · in ${usedInSessions(e.name).length} session(s)` : ''}</small></button></li>`).join('') || '<li class="wz-muted">None</li>'}</ul>
          ${D.editable ? '<button type="button" class="wz-btn ghost small" data-new-ex>+ Add an exercise</button>' : ''}
          <h2 class="lb-h2">Fitness tests</h2><p class="wz-help">Tests are scored against the squad on each test day. Test sessions list them.</p>
          <ul class="lb-list">${teRows.map(({ t, i }) => `<li><button type="button" data-edit-te="${i}"><b>${esc(t.name)}</b><small>${esc(t.unit)} · ${t.better === 'none' ? 'not scored' : t.better + ' is better'}${t.ic_men_avg !== null && t.ic_men_avg !== '' || t.ic_women_avg !== null && t.ic_women_avg !== '' ? ' · inter-county figures' : ''}</small></button></li>`).join('') || '<li class="wz-muted">None</li>'}</ul>
          ${D.editable ? '<button type="button" class="wz-btn ghost small" data-new-te>+ Add a test</button>' : ''}`
        : `
          <h2>Sessions</h2><p class="wz-help">A session is what players do on a day: its exercises in sections, with a dose for each week. Test sessions are the set of tests done on a test day.</p>
          <ul class="lb-list">${seRows.map(({ s, i }) => `<li><button type="button" data-edit-se="${i}"><b>${esc(s.name)}</b><small>${esc((KINDS.find((k) => k[0] === s.kind) || ['', s.kind])[1])}${s.minutes ? ` · ${s.minutes} min` : ''} · ${s.items.length} ${s.kind === 'test' ? 'test(s)' : 'exercise(s)'}${usedWhere('sessions', s.name).length ? ' · used by ' + esc(usedWhere('sessions', s.name).join(', ')) : ''}</small></button></li>`).join('') || '<li class="wz-muted">None</li>'}</ul>
          ${D.editable ? '<button type="button" class="wz-btn ghost small" data-new-se>+ Add a session</button>' : ''}`}
        ${probs.length ? `<ul class="wz-probs">${probs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${result ? (result.ok ? `<div class="wz-ok"><b>${result.published ? 'Saved and published' : 'Saved'}</b><p>${esc(result.summary || '')}</p>${(result.warnings || []).length ? `<ul>${result.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</div>`
          : `<div class="wz-bad"><b>Not saved</b><ul>${(result.errors || []).map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>`) : ''}
        ${D.editable ? `<div class="wz-save">${dirty ? '<span class="wz-muted lb-dirty">Unsaved changes</span>' : ''}
          ${D.host === 'sheet' ? `<button type="button" class="wz-btn ghost" data-save="0" ${busy || probs.length ? 'disabled' : ''}>Save to the sheet</button>` : ''}
          <button type="button" class="wz-btn" data-save="1" ${busy || probs.length ? 'disabled' : ''}>${busy ? 'Saving…' : D.host === 'sheet' ? 'Save and publish all Live teams' : 'Save and update the diary'}</button></div>` : ''}`;
    }

    function editor() {
      const ro = !D.editable;
      if (edit.kind === 'ex' || edit.kind === 'te') {
        const isTest = edit.kind === 'te', x = edit.draft, probs = exerciseProblems(x, isTest, edit.i);
        const inSessions = usedInSessions(edit.orig || '');
        return `<p class="wz-team">${isTest ? 'Fitness test' : 'Exercise'}</p><h2>${edit.i === null ? 'Add' : 'Edit'} ${isTest ? 'a test' : 'an exercise'}</h2>
          <label class="wz-lab">Name</label><input data-x="name" value="${esc(x.name)}" ${ro ? 'disabled' : ''} placeholder="${isTest ? 'e.g. CMJ' : 'e.g. Trap bar deadlift'}">
          ${edit.orig && x.name !== edit.orig && inSessions.length ? `<small class="wz-muted">Sessions using it are renamed too: ${esc(inSessions.join(', '))}</small>` : ''}
          ${edit.i === null ? `<label class="wz-lab">Is this a fitness test?</label><div class="wz-choices">
            <label class="wz-choice ${!isTest ? 'on' : ''}"><input type="radio" name="istest" value="0" ${!isTest ? 'checked' : ''}><b>No, an exercise</b><small>Used in training sessions</small></label>
            <label class="wz-choice ${isTest ? 'on' : ''}"><input type="radio" name="istest" value="1" ${isTest ? 'checked' : ''}><b>Yes, a fitness test</b><small>Measured on test days and scored against the squad</small></label></div>` : ''}
          ${!isTest ? `
            <label class="wz-lab">Type</label><div class="wz-chips">${[...new Set([...TYPES, ...L.exercises.map((e) => e.type).filter(Boolean)])].map((t) => `<button type="button" class="wz-chip ${x.type === t ? 'on' : ''}" data-xtype="${esc(t)}" ${ro ? 'disabled' : ''}>${esc(t)}</button>`).join('')}</div>
            <label class="wz-lab">Video link (optional)</label><input data-x="video" value="${esc(x.video)}" placeholder="https://youtu.be/…" ${ro ? 'disabled' : ''}>
            <label class="wz-lab">Coaching cue (optional)</label><input data-x="cue" value="${esc(x.cue)}" placeholder="e.g. Brace before you pull" ${ro ? 'disabled' : ''}>`
          : `
            <label class="wz-lab">Measured in</label><div class="wz-chips">${UNITS.map(([u, l]) => `<button type="button" class="wz-chip ${x.unit === u ? 'on' : ''}" data-xunit="${u}" title="${l}" ${ro ? 'disabled' : ''}>${u}</button>`).join('')}</div>
            ${x.unit ? `<small class="wz-muted">${esc((UNITS.find((u) => u[0] === x.unit) || [])[1] || '')}</small>` : ''}
            <label class="wz-lab">Which is better?</label><div class="wz-choices">
              ${[['higher', 'Higher is better', 'e.g. jump height, weight lifted'], ['lower', 'Lower is better', 'e.g. sprint or run time'], ['none', 'Not scored', 'Recorded only, e.g. bodyweight']].map(([v, t, s]) => `<label class="wz-choice ${x.better === v ? 'on' : ''}"><input type="radio" name="better" value="${v}" ${x.better === v ? 'checked' : ''} ${ro ? 'disabled' : ''}><b>${t}</b><small>${s}</small></label>`).join('')}</div>
            <label class="wz-lab">Decimal places shown</label><div class="wz-chips">${[0, 1, 2, 3].map((d) => `<button type="button" class="wz-chip ${+x.decimals === d ? 'on' : ''}" data-xdec="${d}" ${ro ? 'disabled' : ''}>${d}</button>`).join('')}</div>
            <label class="wz-lab">How to test (shown to players and coaches)</label><input data-x="how" value="${esc(x.how)}" placeholder="e.g. Hands on hips, best of 3" ${ro ? 'disabled' : ''}>
            <label class="wz-lab">Target (optional)</label><input data-x="target" value="${esc(x.target)}" placeholder="e.g. Sub 3.0" ${ro ? 'disabled' : ''}>
            <label class="wz-lab">Inter-county benchmark (optional)</label>
            <p class="wz-help">Average and spread (SD) for inter-county players${x.unit === 'm:ss' ? ', in seconds' : ''}. Leave blank if there are no published figures. Players see a T-score against it only when both are filled.</p>
            <div class="wz-row">${[['ic_men_avg', 'Men average'], ['ic_men_sd', 'Men SD'], ['ic_women_avg', 'Women average'], ['ic_women_sd', 'Women SD']].map(([k, l]) => `<label>${l}<input inputmode="decimal" data-x="${k}" value="${esc(x[k] ?? '')}" ${ro ? 'disabled' : ''}></label>`).join('')}</div>
            <label class="wz-lab">Where the figures come from</label><input data-x="ic_source" value="${esc(x.ic_source)}" placeholder="e.g. Boyle et al. 2021, 162 inter-county players" ${ro ? 'disabled' : ''}>`}
          ${probs.length && !ro ? `<ul class="wz-probs">${probs.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
          <div class="wz-nav"><button type="button" class="wz-btn ghost" data-cancel>${ro ? 'Back' : 'Cancel'}</button>
            <span>${!ro && edit.i !== null ? `<button type="button" class="wz-btn ghost danger" data-remove ${(!isTest && inSessions.length) || (isTest && (inSessions.length || usedWhere('tests', edit.orig).length)) ? 'disabled title="In use"' : ''}>Remove</button> ` : ''}
            ${!ro ? `<button type="button" class="wz-btn" data-done ${probs.length ? 'disabled' : ''}>Done</button>` : ''}</span></div>
          ${!ro && edit.i !== null && inSessions.length ? `<p class="wz-muted">Used in ${esc(inSessions.join(', '))}, so it can't be removed.</p>` : ''}`;
      }
      // session
      const s = edit.draft, probs = sessionProblems(s, edit.i), isTest = s.kind === 'test';
      const usedBy = usedWhere('sessions', edit.orig || '');
      const weeks = Math.max(L.weeks, ...s.items.map((i) => (i.doses || []).length));
      const exNames = L.exercises.map((e) => e.name);
      const sections = [...new Set(s.items.map((i) => i.section).filter(Boolean))];
      return `<p class="wz-team">Session</p><h2>${edit.i === null ? 'Add' : 'Edit'} a session</h2>
        <label class="wz-lab">Name</label><input data-s="name" value="${esc(s.name)}" placeholder="e.g. Gym 1 · Block 2" ${ro || usedBy.length ? 'disabled' : ''}>
        ${usedBy.length ? `<small class="wz-muted">Used by ${esc(usedBy.join(', '))}, so its name can't change here.</small>` : ''}
        <label class="wz-lab">Kind</label><div class="wz-choices lb-kinds">${KINDS.map(([k, l, t]) => `<label class="wz-choice ${s.kind === k ? 'on' : ''}"><input type="radio" name="kind" value="${k}" ${s.kind === k ? 'checked' : ''} ${ro || (usedBy.length && (k === 'test') !== isTest) ? 'disabled' : ''}><b>${l}</b><small>${t}</small></label>`).join('')}</div>
        <label class="wz-lab">About how long?</label><div class="wz-chips">${[20, 30, 45, 60, 75, 90].map((m) => `<button type="button" class="wz-chip ${+s.minutes === m ? 'on' : ''}" data-smin="${m}" ${ro ? 'disabled' : ''}>${m} min</button>`).join('')}
          <label class="wz-other">Other <input type="number" min="0" max="600" data-s="minutes" value="${esc(s.minutes ?? '')}" ${ro ? 'disabled' : ''}></label></div>
        <label class="wz-lab">Note before they start (optional)</label><input data-s="note" value="${esc(s.note)}" placeholder="e.g. 10 min warm-up first" ${ro ? 'disabled' : ''}>
        ${isTest ? `
          <label class="wz-lab">Tests in this session</label><p class="wz-help">Tick the tests, in the order they're done.</p>
          <div class="lb-ticks">${L.tests.map((t) => { const at = s.items.findIndex((i) => i.exercise === t.name); return `<label class="wz-choice ${at >= 0 ? 'on' : ''}"><input type="checkbox" data-tick="${esc(t.name)}" ${at >= 0 ? 'checked' : ''} ${ro ? 'disabled' : ''}><b>${at >= 0 ? `${at + 1}. ` : ''}${esc(t.name)}</b><small>${esc(t.unit)}${t.how ? ' · ' + esc(t.how) : ''}</small></label>`; }).join('') || '<p class="wz-warn">No tests yet. Add them under Exercises and tests.</p>'}</div>`
        : `
          <label class="wz-lab">Exercises</label>
          <p class="wz-help">Group them in sections (e.g. Warm-up, Main, Finisher). Give each a dose for week 1; a blank later week means the same as the week before.</p>
          <datalist id="lb-sections">${sections.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
          <div class="lb-items" style="--weeks:${weeks}">
            <div class="lb-ihead"><span>Section</span><span>Exercise</span><span>Rest</span>${Array.from({ length: weeks }, (_, w) => `<span>Wk ${w + 1}</span>`).join('')}<span></span></div>
            ${s.items.map((it, n) => `<div class="lb-irow">
              <input list="lb-sections" data-it="${n}" data-k="section" value="${esc(it.section)}" placeholder="${n && s.items[n - 1].section ? esc(s.items[n - 1].section) : 'Main'}" ${ro ? 'disabled' : ''}>
              <select data-it="${n}" data-k="exercise" ${ro ? 'disabled' : ''}><option value="">Pick…</option>${exNames.map((e) => `<option ${e === it.exercise ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select>
              <input data-it="${n}" data-k="rest" value="${esc(it.rest)}" placeholder="e.g. 90s" ${ro ? 'disabled' : ''}>
              ${Array.from({ length: weeks }, (_, w) => `<input data-it="${n}" data-wk="${w}" value="${esc((it.doses || [])[w] || '')}" placeholder="${w ? 'same' : 'e.g. 3x5'}" ${ro ? 'disabled' : ''}>`).join('')}
              <span class="lb-iact">${ro ? '' : `<button type="button" class="wz-x" data-up="${n}" title="Move up" ${n ? '' : 'disabled'}>↑</button><button type="button" class="wz-x" data-del-it="${n}" title="Remove">×</button>`}</span>
            </div>`).join('')}
          </div>
          ${ro ? '' : `<div class="wz-chips"><button type="button" class="wz-btn ghost small" data-add-it>+ Add an exercise</button><button type="button" class="wz-btn ghost small" data-add-wk>+ Add a week</button></div>`}
          ${!exNames.length ? '<p class="wz-warn">No exercises yet. Add them under Exercises and tests.</p>' : ''}`}
        ${probs.length && !ro ? `<ul class="wz-probs">${probs.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
        <div class="wz-nav"><button type="button" class="wz-btn ghost" data-cancel>${ro ? 'Back' : 'Cancel'}</button>
          <span>${!ro && edit.i !== null ? `<button type="button" class="wz-btn ghost danger" data-remove ${usedBy.length ? 'disabled' : ''}>Remove</button> ` : ''}
          ${!ro ? `<button type="button" class="wz-btn" data-done ${probs.length ? 'disabled' : ''}>Done</button>` : ''}</span></div>
        ${!ro && usedBy.length ? `<p class="wz-muted">Used by ${esc(usedBy.join(', '))}, so it can't be removed.</p>` : ''}`;
    }

    // ---------------------------------------------------------------- events
    function wire() {
      const all = (s) => root.querySelectorAll(s);
      const on = (s, ev, f) => all(s).forEach((el) => el.addEventListener(ev, f));
      const quiet = () => { // refresh only the problems and Done button while typing
        const d = root.querySelector('[data-done]');
        const probs = edit ? (edit.kind === 'se' ? sessionProblems(edit.draft, edit.i) : exerciseProblems(edit.draft, edit.kind === 'te', edit.i)) : [];
        if (d) d.disabled = !!probs.length;
        const ul = root.querySelector('.wz-probs');
        if (!probs.length) { if (ul) ul.remove(); return; }
        const html = probs.map((p) => `<li>${esc(p)}</li>`).join('');
        if (ul) ul.innerHTML = html; else root.querySelector('.wz-nav').insertAdjacentHTML('beforebegin', `<ul class="wz-probs">${html}</ul>`);
      };
      on('[data-tab]', 'click', (e) => { tab = e.currentTarget.dataset.tab; draw(); });
      on('[data-q]', 'input', (e) => { q = e.target.value; const pos = e.target.selectionStart; draw(); const el = root.querySelector('[data-q]'); el.focus(); el.setSelectionRange(pos, pos); });
      const open = (kind, i, draft) => { edit = { kind, i, orig: i === null ? null : draft.name, draft: JSON.parse(JSON.stringify(draft)) }; draw(); root.scrollIntoView && root.scrollIntoView({ block: 'start' }); };
      on('[data-edit-ex]', 'click', (e) => { const i = +e.currentTarget.dataset.editEx; open('ex', i, L.exercises[i]); });
      on('[data-edit-te]', 'click', (e) => { const i = +e.currentTarget.dataset.editTe; open('te', i, L.tests[i]); });
      on('[data-edit-se]', 'click', (e) => { const i = +e.currentTarget.dataset.editSe; open('se', i, L.sessions[i]); });
      on('[data-new-ex]', 'click', () => open('ex', null, { name: '', type: '', video: '', cue: '' }));
      on('[data-new-te]', 'click', () => open('te', null, { name: '', unit: '', better: '', decimals: 1, how: '', target: '', ic_men_avg: '', ic_men_sd: '', ic_women_avg: '', ic_women_sd: '', ic_source: '' }));
      on('[data-new-se]', 'click', () => open('se', null, { name: '', kind: 'gym', minutes: '', note: '', items: [{ section: 'Main', section_note: '', exercise: '', rest: '', doses: [] }] }));
      on('input[name=istest]', 'change', (e) => {
        const name = edit.draft.name;
        edit.kind = e.target.value === '1' ? 'te' : 'ex';
        edit.draft = edit.kind === 'te' ? { name, unit: '', better: '', decimals: 1, how: '', target: '', ic_men_avg: '', ic_men_sd: '', ic_women_avg: '', ic_women_sd: '', ic_source: '' } : { name, type: '', video: '', cue: '' };
        draw();
      });
      all('[data-x]').forEach((el) => el.addEventListener('input', () => { edit.draft[el.dataset.x] = el.value; quiet(); }));
      on('[data-xtype]', 'click', (e) => { edit.draft.type = e.currentTarget.dataset.xtype; draw(); });
      on('[data-xunit]', 'click', (e) => { edit.draft.unit = e.currentTarget.dataset.xunit; if (edit.draft.unit === 'm:ss') edit.draft.decimals = 0; draw(); });
      on('[data-xdec]', 'click', (e) => { edit.draft.decimals = +e.currentTarget.dataset.xdec; draw(); });
      on('input[name=better]', 'change', (e) => { edit.draft.better = e.target.value; draw(); });
      all('[data-s]').forEach((el) => el.addEventListener(el.type === 'number' ? 'change' : 'input', () => { edit.draft[el.dataset.s] = el.value; el.type === 'number' ? draw() : quiet(); }));
      on('[data-smin]', 'click', (e) => { edit.draft.minutes = +e.currentTarget.dataset.smin; draw(); });
      on('input[name=kind]', 'change', (e) => {
        const was = edit.draft.kind === 'test'; edit.draft.kind = e.target.value;
        if (was !== (e.target.value === 'test')) edit.draft.items = e.target.value === 'test' ? [] : [{ section: 'Main', section_note: '', exercise: '', rest: '', doses: [] }];
        draw();
      });
      on('[data-tick]', 'change', (e) => {
        const name = e.target.dataset.tick, items = edit.draft.items;
        if (e.target.checked) items.push({ section: '', section_note: '', exercise: name, rest: '', doses: [] });
        else edit.draft.items = items.filter((i) => i.exercise !== name);
        draw();
      });
      all('[data-it]').forEach((el) => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        const it = edit.draft.items[+el.dataset.it];
        if (el.dataset.wk !== undefined) { it.doses = it.doses || []; it.doses[+el.dataset.wk] = el.value; }
        else it[el.dataset.k] = el.value;
        el.tagName === 'SELECT' ? draw() : quiet();
      }));
      on('[data-add-it]', 'click', () => { const its = edit.draft.items, last = its[its.length - 1]; its.push({ section: last ? last.section : 'Main', section_note: '', exercise: '', rest: '', doses: [] }); draw(); });
      on('[data-add-wk]', 'click', () => { L.weeks = Math.min(52, L.weeks + 1); draw(); });
      on('[data-del-it]', 'click', (e) => { edit.draft.items.splice(+e.currentTarget.dataset.delIt, 1); draw(); });
      on('[data-up]', 'click', (e) => { const n = +e.currentTarget.dataset.up, its = edit.draft.items; [its[n - 1], its[n]] = [its[n], its[n - 1]]; draw(); });
      on('[data-cancel]', 'click', () => { edit = null; draw(); });
      on('[data-done]', 'click', () => {
        const d = edit.draft;
        d.name = String(d.name).trim();
        if (edit.kind === 'se') {
          // A blank section carries on the one above, as on the sheet.
          let sec = '';
          d.items.forEach((i) => { i.section = String(i.section || '').trim() || sec; sec = i.section; i.doses = (i.doses || []).map((x) => String(x || '').trim()); });
          d.minutes = d.minutes === '' || d.minutes === null ? '' : +d.minutes;
          if (edit.i === null) L.sessions.push(d); else L.sessions[edit.i] = d;
        } else {
          const list = edit.kind === 'te' ? L.tests : L.exercises;
          if (edit.kind === 'te') for (const k of ['ic_men_avg', 'ic_men_sd', 'ic_women_avg', 'ic_women_sd']) d[k] = num(d[k]);
          if (edit.i === null) list.push(d); else list[edit.i] = d;
          if (edit.orig && edit.orig !== d.name) L.sessions.forEach((s) => s.items.forEach((i) => { if (i.exercise === edit.orig) i.exercise = d.name; }));
        }
        L.weeks = Math.max(L.weeks, ...L.sessions.flatMap((s) => s.items.map((i) => (i.doses || []).length)));
        edit = null; dirty = true; result = null; draw();
      });
      on('[data-remove]', 'click', () => {
        if (!confirm(`Remove ${edit.orig}?`)) return;
        const list = edit.kind === 'se' ? L.sessions : edit.kind === 'te' ? L.tests : L.exercises;
        list.splice(edit.i, 1); edit = null; dirty = true; result = null; draw();
      });
      on('[data-save]', 'click', (e) => save(e.currentTarget.dataset.save === '1'));
      on('[data-handback]', 'click', async () => {
        if (!confirm('Hand the library back to the Google Sheet? Its Exercises and Sessions tabs will then replace what is set up here the next time it publishes.')) return;
        try { await api.handBack(); D.managed_on = 'sheet'; result = { ok: true, summary: 'Handed back. The sheet\'s tabs are the library again.' }; } catch (er) { result = { ok: false, errors: [er.message || String(er)] }; }
        draw();
      });
    }

    async function save(publish) {
      const probs = allProblems();
      if (probs.length) { result = { ok: false, errors: probs }; return draw(); }
      busy = true; result = null; draw();
      try {
        result = await api.save(JSON.parse(JSON.stringify(L)), publish);
        if (result && result.ok) { dirty = false; if (D.host === 'web') D.managed_on = 'web'; }
      } catch (e) { result = { ok: false, errors: [e.message || String(e)] }; }
      busy = false; draw();
    }

    start();
  }

  window.DiaryLibrary = { mount };
})();
