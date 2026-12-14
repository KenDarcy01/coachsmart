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
    let D = null, L = null, tab = 'exercises', q = '', busy = false, result = null, dirty = false;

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
        // A session with no exercises yet is allowed (players see its note), as in the sheet.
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
        ${list()}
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
          <ul class="lb-list">${seRows.map(({ s, i }) => `<li><button type="button" data-edit-se="${i}"><b>${esc(s.name)}</b><small>${esc((KINDS.find((k) => k[0] === s.kind) || ['', s.kind])[1])}${s.minutes ? ` · ${s.minutes} min` : ''} · ${s.items.length ? `${s.items.length} ${s.kind === 'test' ? 'test(s)' : 'exercise(s)'}` : 'no exercises yet'}${usedWhere('sessions', s.name).length ? ' · used by ' + esc(usedWhere('sessions', s.name).join(', ')) : ''}</small></button></li>`).join('') || '<li class="wz-muted">None</li>'}</ul>
          ${D.editable ? '<button type="button" class="wz-btn ghost small" data-new-se>+ Add a session</button>' : ''}`}
        ${probs.length ? `<ul class="wz-probs">${probs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${result ? (result.ok ? `<div class="wz-ok"><b>${result.published ? 'Saved and published' : 'Saved'}</b><p>${esc(result.summary || '')}</p>${(result.warnings || []).length ? `<ul>${result.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</div>`
          : `<div class="wz-bad"><b>Not saved</b><ul>${(result.errors || []).map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>`) : ''}
        ${D.editable ? `<div class="wz-save">${dirty ? '<span class="wz-muted lb-dirty">Unsaved changes</span>' : ''}
          ${D.host === 'sheet' ? `<button type="button" class="wz-btn ghost" data-save="0" ${busy || probs.length ? 'disabled' : ''}>Save to the sheet</button>` : ''}
          <button type="button" class="wz-btn" data-save="1" ${busy || probs.length ? 'disabled' : ''}>${busy ? 'Saving…' : D.host === 'sheet' ? 'Save and publish all Live teams' : 'Save and update the diary'}</button></div>` : ''}`;
    }

    // ---------------------------------------------------------------- step-by-step add / edit
    const chip = (key, v, label, cur, extra = '') => `<button type="button" class="wz-chip ${String(cur) === String(v) ? 'on' : ''}" data-pick="${key}" data-v="${esc(v)}" ${extra}>${esc(label)}</button>`;
    const card = (key, v, title, text, cur) => `<label class="wz-choice ${cur === v ? 'on' : ''}"><input type="radio" name="${key}" value="${esc(v)}" ${cur === v ? 'checked' : ''}><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</label>`;
    const field = (key, val, ph, extra = '') => `<input type="text" data-f="${key}" value="${esc(val ?? '')}" placeholder="${esc(ph || '')}" ${extra}>`;
    const blankTest = (name = '') => ({ name, unit: '', better: '', decimals: 1, how: '', target: '', ic_men_avg: '', ic_men_sd: '', ic_women_avg: '', ic_women_sd: '', ic_source: '' });

    function exerciseFlow(kind, i) {
      const adding = i === null, orig = adding ? null : (kind === 'te' ? L.tests : L.exercises)[i];
      const d = adding ? { istest: '', name: '', type: '', video: '', cue: '', ...blankTest() } : { istest: kind === 'te' ? '1' : '0', ...JSON.parse(JSON.stringify(orig)) };
      const isTest = () => d.istest === '1';
      const asItem = () => isTest()
        ? { name: d.name.trim(), unit: d.unit, better: d.better, decimals: +d.decimals || 0, how: d.how || '', target: d.target || '', ic_men_avg: num(d.ic_men_avg), ic_men_sd: num(d.ic_men_sd), ic_women_avg: num(d.ic_women_avg), ic_women_sd: num(d.ic_women_sd), ic_source: d.ic_source || '' }
        : { name: d.name.trim(), type: d.type || '', video: (d.video || '').trim(), cue: d.cue || '' };
      const idx = () => (adding ? null : i);
      const pr = (keys) => () => exerciseProblems(asItem(), isTest(), (isTest() === (kind === 'te')) ? idx() : null).filter((p) => keys.some((k) => p.toLowerCase().includes(k)));
      const inSessions = adding ? [] : usedInSessions(orig.name);
      const types = [...new Set([...TYPES, ...L.exercises.map((e) => e.type).filter(Boolean)])];
      Steps.open({
        title: adding ? 'Add to the library' : `Edit ${orig.name}`, draft: d,
        steps: [
          { title: 'Is it a fitness test?', skip: () => !adding, problems: () => (d.istest ? [] : ['Pick one']),
            html: () => `<div class="wz-choices">${card('istest', '0', 'No, an exercise', 'Something players do in training sessions', d.istest)}${card('istest', '1', 'Yes, a fitness test', 'Measured on test days and scored against the squad', d.istest)}</div>` },
          { title: 'What is it called?', help: isTest() ? 'Short and clear, as players will see it, e.g. "CMJ" or "1 km time trial".' : 'As players will see it in their session, e.g. "Trap bar deadlift".',
            problems: pr(['name', 'already']),
            html: () => field('name', d.name, isTest() ? 'e.g. CMJ' : 'e.g. Trap bar deadlift') + (inSessions.length ? `<p class="st-help">Used in ${esc(inSessions.join(', '))}. Renaming it renames it there too.</p>` : '') },
          // exercise
          { title: 'What type of exercise?', help: 'Helps keep the list tidy. Pick the closest.', skip: () => isTest(), problems: () => (d.type ? [] : ['Pick a type']),
            html: () => `<div class="wz-chips">${types.map((t) => chip('type', t, t, d.type)).join('')}</div>` },
          { title: 'Video and coaching cue', help: 'Both optional. The cue shows under the exercise in the diary; the video opens from it.', skip: () => isTest(), problems: pr(['video']),
            html: () => `<label class="wz-lab">Video link</label>${field('video', d.video, 'https://youtu.be/…', 'inputmode="url"')}<label class="wz-lab">Coaching cue</label>${field('cue', d.cue, 'e.g. Brace before you pull')}` },
          // test
          { title: 'How is it measured?', skip: () => !isTest(), problems: pr(['unit']),
            html: () => `<div class="wz-choices">${UNITS.map(([u, l]) => card('unit', u, u, l, d.unit)).join('')}</div>` },
          { title: 'Which result is better?', skip: () => !isTest(), problems: pr(['better']),
            html: () => `<div class="wz-choices">${[['higher', 'Higher is better', 'e.g. jump height, weight lifted'], ['lower', 'Lower is better', 'e.g. sprint or run time'], ['none', 'Not scored', 'Recorded only, e.g. bodyweight']].map(([v, t, x]) => card('better', v, t, x, d.better)).join('')}</div>` },
          { title: 'How many decimal places?', help: d.unit === 'm:ss' ? 'Times are shown as minutes:seconds; 0 is usual.' : 'How precise results are shown, e.g. 1 for 41.5 cm, 2 for 3.07 s.', skip: () => !isTest(),
            html: () => `<div class="wz-chips">${[0, 1, 2, 3].map((n) => chip('decimals', n, String(n), d.decimals, 'data-num')).join('')}</div>` },
          { title: 'How to do the test', help: 'Players and coaches see this. Keep it to one line. A target is optional.', skip: () => !isTest(),
            html: () => `<label class="wz-lab">How to test</label>${field('how', d.how, 'e.g. Hands on hips, best of 3')}<label class="wz-lab">Target (optional)</label>${field('target', d.target, 'e.g. Sub 3.0')}` },
          { title: 'Inter-county benchmark (optional)', skip: () => !isTest() || d.better === 'none' && false, problems: pr(['average', 'sd']),
            help: `Published average and spread (SD) for inter-county players${d.unit === 'm:ss' ? ', in seconds' : ''}. Leave blank if there are none. Players see a score against it only when both are filled.`,
            html: () => `<div class="wz-row">${[['ic_men_avg', 'Men average'], ['ic_men_sd', 'Men SD'], ['ic_women_avg', 'Women average'], ['ic_women_sd', 'Women SD']].map(([k, l]) => `<label>${l}<input type="text" inputmode="decimal" data-f="${k}" value="${esc(d[k] ?? '')}"></label>`).join('')}</div>
              <label class="wz-lab">Where the figures come from</label>${field('ic_source', d.ic_source, 'e.g. Boyle et al. 2021, 162 inter-county players')}` },
          { title: 'Check it', problems: () => exerciseProblems(asItem(), isTest(), (isTest() === (kind === 'te')) ? idx() : null),
            html: () => { const x = asItem(); return `<dl class="wz-sum">${(isTest() ? [['Test', x.name], ['Measured in', x.unit], ['Better', { higher: 'Higher', lower: 'Lower', none: 'Not scored' }[x.better]], ['Decimals', x.decimals], ['How to', x.how || '–'], ['Target', x.target || '–'],
              ['Men', x.ic_men_avg === null ? '–' : `${x.ic_men_avg}${x.ic_men_sd !== null ? ' ± ' + x.ic_men_sd : ''}`], ['Women', x.ic_women_avg === null ? '–' : `${x.ic_women_avg}${x.ic_women_sd !== null ? ' ± ' + x.ic_women_sd : ''}`]]
              : [['Exercise', x.name], ['Type', x.type], ['Video', x.video || '–'], ['Cue', x.cue || '–']]).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`; } },
        ],
        doneLabel: adding ? 'Add it' : 'Save changes',
        extra: adding ? null : { label: 'Remove', danger: true, disabled: inSessions.length > 0 || (kind === 'te' && usedWhere('tests', orig.name).length > 0),
          run: () => { if (!confirm(`Remove ${orig.name}?`)) return false; (kind === 'te' ? L.tests : L.exercises).splice(i, 1); changed(); return true; } },
        done: () => {
          const x = asItem();
          if (!adding) (kind === 'te' ? L.tests : L.exercises).splice(i, 1);
          (isTest() ? L.tests : L.exercises).splice(adding || (isTest() !== (kind === 'te')) ? (isTest() ? L.tests : L.exercises).length : i, 0, x);
          if (!adding && orig.name !== x.name) L.sessions.forEach((s) => s.items.forEach((it) => { if (it.exercise === orig.name) it.exercise = x.name; }));
          changed();
        },
      });
    }

    function itemFlow(sess, n, after) {
      const adding = n === null, it = adding ? null : sess.items[n];
      const sections = [...new Set(sess.items.map((i) => i.section).filter(Boolean))];
      const d = adding ? { exercise: '', section: sections[sections.length - 1] || '', newsec: '', rest: '', same: '', doses: [] }
        : { exercise: it.exercise, section: it.section || '', newsec: '', rest: it.rest || '', same: (it.doses || []).slice(1).some(Boolean) ? 'no' : 'yes', doses: [...(it.doses || [])] };
      let find = '';
      const sec = () => (d.section === '__new' ? String(d.newsec || '').trim() : d.section);
      Steps.open({
        title: adding ? `Add an exercise to ${sess.name || 'the session'}` : `Edit ${it.exercise}`, draft: d,
        steps: [
          { title: 'Which exercise?', help: 'Not in the list? Add it to the library first (Exercises and tests).', problems: () => (d.exercise ? [] : ['Pick an exercise']),
            html: () => `<input type="search" data-find placeholder="Search" value="${esc(find)}"><div class="st-list">${L.exercises.filter((e) => !find || low(e.name).includes(low(find))).map((e) => card('exercise', e.name, e.name, e.type, d.exercise)).join('') || '<p class="wz-muted">No match.</p>'}</div>`,
            wire: (el, _d, api) => { const f = el.querySelector('[data-find]'); f.addEventListener('input', () => { find = f.value; api.redraw(); const g = document.querySelector('.st-wrap:last-child [data-find]'); g.focus(); g.setSelectionRange(find.length, find.length); }); } },
          { title: 'Which section?', help: 'Sections group a session, e.g. Warm-up, Main, Finisher.', problems: () => (sec() ? [] : ['Pick or name a section']),
            html: () => `<div class="wz-chips">${[...new Set([...sections, 'Warm-up', 'Main', 'Finisher'])].map((x) => chip('section', x, x, d.section)).join('')}${chip('section', '__new', '+ New section', d.section)}</div>${d.section === '__new' ? `<label class="wz-lab">Section name</label>${field('newsec', d.newsec, 'e.g. Power')}` : ''}` },
          { title: 'Rest between sets', help: 'Optional.',
            html: () => `<div class="wz-chips">${['', '30s', '60s', '90s', '2 min', '3 min'].map((x) => chip('rest', x, x || 'None', d.rest)).join('')}</div><label class="wz-lab">Or type it</label>${field('rest', d.rest, 'e.g. 75s')}` },
          { title: 'Is the dose the same every week?', problems: () => (d.same ? [] : ['Pick one']),
            html: () => `<div class="wz-choices">${card('same', 'yes', 'Yes, the same every week', 'e.g. 3 x 5 for the whole block', d.same)}${card('same', 'no', 'No, it changes', 'Set it week by week', d.same)}</div>` },
          { title: d.same === 'no' ? 'Dose each week' : 'The dose', help: d.same === 'no' ? 'Week 1 is needed. A blank week means the same as the week before.' : 'Sets and reps, a time or a distance, e.g. 3 x 5, 20 min, 6 x 30 m.',
            problems: () => (String(d.doses[0] || '').trim() ? [] : ['Give the dose for week 1']),
            html: () => d.same === 'no'
              ? `<div class="st-weeks">${Array.from({ length: L.weeks }, (_, w) => `<label>Week ${w + 1}<input type="text" data-wk="${w}" value="${esc(d.doses[w] || '')}" placeholder="${w ? 'same' : 'e.g. 3 x 5'}"></label>`).join('')}</div><button type="button" class="wz-btn ghost small" data-addwk>+ Add a week</button>`
              : `<input type="text" data-wk="0" value="${esc(d.doses[0] || '')}" placeholder="e.g. 3 x 5">`,
            wire: (el, _d, api) => {
              el.querySelectorAll('[data-wk]').forEach((x) => x.addEventListener('input', () => { d.doses[+x.dataset.wk] = x.value; api.recheck(); }));
              const a = el.querySelector('[data-addwk]'); if (a) a.addEventListener('click', () => { L.weeks = Math.min(52, L.weeks + 1); api.redraw(); });
            } },
        ],
        doneLabel: adding ? 'Add it' : 'Save changes',
        done: () => {
          const doses = d.same === 'no' ? d.doses.map((x) => String(x || '').trim()) : [String(d.doses[0] || '').trim()];
          while (doses.length > 1 && !doses[doses.length - 1]) doses.pop();
          const x = { section: sec(), section_note: adding ? '' : it.section_note || '', exercise: d.exercise, rest: String(d.rest || '').trim(), doses };
          if (adding) sess.items.push(x); else sess.items[n] = x;
          after();
        },
      });
    }

    function sessionFlow(i) {
      const adding = i === null, orig = adding ? null : L.sessions[i];
      const d = adding ? { name: '', kind: '', minutes: '', note: '', items: [] } : JSON.parse(JSON.stringify(orig));
      const usedBy = adding ? [] : usedWhere('sessions', orig.name);
      const pr = (keys) => () => sessionProblems(d, i).filter((p) => keys.some((k) => p.toLowerCase().includes(k)));
      Steps.open({
        title: adding ? 'Add a session' : `Edit ${orig.name}`, draft: d,
        steps: [
          { title: 'What kind of session?', problems: pr(['kind']),
            help: usedBy.length ? `Used by ${esc(usedBy.join(', '))}, so it can't change between a test session and a training one.` : '',
            html: () => `<div class="wz-choices">${KINDS.map(([k, l, t]) => usedBy.length && (k === 'test') !== (orig.kind === 'test') ? '' : card('kind', k, l, t, d.kind)).join('')}</div>`,
            wire: () => {} },
          { title: 'What is it called?', help: usedBy.length ? `Used by ${esc(usedBy.join(', '))}, so the name can't change.` : 'Players see this name in the diary, e.g. "Gym 1 · Block 2".', problems: pr(['name', 'already']),
            html: () => field('name', d.name, 'e.g. Gym 1 · Block 2', usedBy.length ? 'disabled' : '') },
          { title: 'About how long?', help: 'Optional. Shown to players.', problems: pr(['minutes']),
            html: () => `<div class="wz-chips">${[20, 30, 45, 60, 75, 90].map((m) => chip('minutes', m, m + ' min', d.minutes, 'data-num')).join('')}</div><label class="wz-lab">Or type the minutes</label><input type="text" inputmode="numeric" data-f="minutes" data-num value="${esc(d.minutes ?? '')}">
              <label class="wz-lab">A note before they start (optional)</label>${field('note', d.note, 'e.g. 10 min warm-up first')}` },
          { title: d.kind === 'test' ? 'Which tests?' : 'The exercises', problems: () => sessionProblems(d, i).filter((p) => /row|tick|add at least/i.test(p)),
            help: d.kind === 'test' ? 'Tick them in the order they are done.' : 'Add them one at a time. Tap one to change it.',
            html: () => { d.items = d.items.filter((x) => (d.kind === 'test' ? L.tests : L.exercises).some((t) => t.name === x.exercise) || (!x.exercise && d.kind !== 'test')); return d.kind === 'test'
              ? `<div class="st-list">${L.tests.map((t) => { const at = d.items.findIndex((x) => x.exercise === t.name); return `<label class="wz-choice ${at >= 0 ? 'on' : ''}"><input type="checkbox" data-tick="${esc(t.name)}" ${at >= 0 ? 'checked' : ''}><b>${at >= 0 ? `${at + 1}. ` : ''}${esc(t.name)}</b><small>${esc(t.unit)}${t.how ? ' · ' + esc(t.how) : ''}</small></label>`; }).join('') || '<p class="wz-warn">No tests in the library yet.</p>'}</div>`
              : `<ol class="st-items">${d.items.map((x, n) => `<li><button type="button" class="st-item" data-item="${n}"><small>${esc(x.section || '')}</small><b>${esc(x.exercise || 'Pick an exercise')}</b><span>${esc((x.doses || []).filter(Boolean).join(' → ') || 'no dose')}${x.rest ? ' · rest ' + esc(x.rest) : ''}</span></button>
                  <span class="lb-iact"><button type="button" class="wz-x" data-up="${n}" ${n ? '' : 'disabled'} title="Move up">↑</button><button type="button" class="wz-x" data-del="${n}" title="Remove">×</button></span></li>`).join('')}</ol>
                <button type="button" class="wz-btn ghost small" data-additem>+ Add an exercise</button>`; },
            wire: (el, _d, api) => {
              el.querySelectorAll('[data-tick]').forEach((x) => x.addEventListener('change', () => {
                if (x.checked) d.items.push({ section: '', section_note: '', exercise: x.dataset.tick, rest: '', doses: [] });
                else d.items = d.items.filter((y) => y.exercise !== x.dataset.tick);
                api.redraw();
              }));
              const add = el.querySelector('[data-additem]'); if (add) add.addEventListener('click', () => itemFlow(d, null, api.redraw));
              el.querySelectorAll('[data-item]').forEach((x) => x.addEventListener('click', () => itemFlow(d, +x.dataset.item, api.redraw)));
              el.querySelectorAll('[data-del]').forEach((x) => x.addEventListener('click', () => { d.items.splice(+x.dataset.del, 1); api.redraw(); }));
              el.querySelectorAll('[data-up]').forEach((x) => x.addEventListener('click', () => { const k = +x.dataset.up; [d.items[k - 1], d.items[k]] = [d.items[k], d.items[k - 1]]; api.redraw(); }));
            } },
          { title: 'Check it', problems: () => sessionProblems(d, i),
            html: () => `<dl class="wz-sum"><dt>Session</dt><dd>${esc(d.name)}</dd><dt>Kind</dt><dd>${esc((KINDS.find((k) => k[0] === d.kind) || ['', ''])[1])}</dd><dt>Length</dt><dd>${d.minutes ? esc(d.minutes) + ' min' : '–'}</dd>
              <dt>${d.kind === 'test' ? 'Tests' : 'Exercises'}</dt><dd>${d.items.map((x) => esc(x.exercise) + (x.doses && x.doses[0] ? ' (' + esc(x.doses.filter(Boolean).join(' → ')) + ')' : '')).join('<br>')}</dd></dl>` },
        ],
        doneLabel: adding ? 'Add it' : 'Save changes',
        extra: adding ? null : { label: 'Remove', danger: true, disabled: usedBy.length > 0, run: () => { if (!confirm(`Remove ${orig.name}?`)) return false; L.sessions.splice(i, 1); changed(); return true; } },
        done: () => {
          d.name = String(d.name).trim();
          d.minutes = d.minutes === '' || d.minutes === null ? '' : +d.minutes;
          let sec = ''; d.items.forEach((x) => { x.section = String(x.section || '').trim() || sec; sec = x.section; });
          if (adding) L.sessions.push(d); else L.sessions[i] = d;
          L.weeks = Math.max(L.weeks, ...L.sessions.flatMap((s) => s.items.map((x) => (x.doses || []).length)));
          changed();
        },
      });
    }
    function changed() { dirty = true; result = null; draw(); }

    // ---------------------------------------------------------------- events
    function wire() {
      const all = (s) => root.querySelectorAll(s);
      const on = (s, ev, f) => all(s).forEach((el) => el.addEventListener(ev, f));
      on('[data-tab]', 'click', (e) => { tab = e.currentTarget.dataset.tab; draw(); });
      on('[data-q]', 'input', (e) => { q = e.target.value; const pos = e.target.selectionStart; draw(); const el = root.querySelector('[data-q]'); el.focus(); el.setSelectionRange(pos, pos); });
      if (!D.editable) return;
      on('[data-edit-ex]', 'click', (e) => exerciseFlow('ex', +e.currentTarget.dataset.editEx));
      on('[data-edit-te]', 'click', (e) => exerciseFlow('te', +e.currentTarget.dataset.editTe));
      on('[data-edit-se]', 'click', (e) => sessionFlow(+e.currentTarget.dataset.editSe));
      on('[data-new-ex]', 'click', () => exerciseFlow('ex', null));
      on('[data-new-te]', 'click', () => exerciseFlow('te', null));
      on('[data-new-se]', 'click', () => sessionFlow(null));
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
