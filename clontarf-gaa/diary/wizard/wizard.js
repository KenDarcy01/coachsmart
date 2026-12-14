// Team setup wizard for the club training diary.
//
// One wizard, two homes:
//   - the club Google Sheet (Diary > Team setup wizard), which saves into the team's tab
//   - the diary dashboard's Set up tab (diary admins only), which saves straight to the diary
// Each home passes an adapter:
//   load()            → { host: 'sheet'|'web', teams: [Team], sessions: { training: [name], test: [{ name, tests: [name] }] } }
//   loadTeam(team)    → { pattern: [{ day 1-7, time, session, note }], changes: [...], notes: [...], test_days: [...] }
//   save(setup, publish) → { ok, summary?, warnings?, errors? }
//   handBack?(team)   → web only: let the sheet manage the team again
// Team = { name, code, programme, start, weeks, plan_by, status: 'live'|'draft', testing: 'live'|'off'|'', players_see: 'own'|'rank'|'leaderboard', managed_on?: 'web'|'sheet', can_test?: bool }
(function () {
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMonday = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + 'T12:00:00Z').getUTCDay() === 1;
  const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const nice = (d) => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
  const nextMonday = () => { const t = new Date(); const d = t.toISOString().slice(0, 10); const dow = (t.getUTCDay() + 6) % 7; return addDays(d, dow ? 7 - dow : 7); };

  function mount(root, api) {
    let data = null, team = null, S = null, step = 0, busy = false, result = null, err = '';

    const steps = () => [
      { id: 'team', title: 'Team' },
      { id: 'programme', title: 'Programme' },
      { id: 'pattern', title: 'Weekly pattern' },
      { id: 'changes', title: 'One-off changes' },
      { id: 'notes', title: 'Notes and events' },
      ...(showTesting() ? [{ id: 'testing', title: 'Fitness testing' }] : []),
      { id: 'review', title: 'Check and save' },
    ];

    // The web dashboard hides testing from admins of single teams that aren't testing
    // (data.testing === false); the sheet is for the directors and always shows it.
    const showTesting = () => !(data && data.testing === false && !(team && team.testing === 'live'));

    async function start() {
      root.innerHTML = '<div class="wz"><p class="wz-muted">Loading…</p></div>';
      try { data = await api.load(); } catch (e) { root.innerHTML = `<div class="wz"><p class="wz-err">${esc(e.message || e)}</p></div>`; return; }
      draw();
    }

    async function pickTeam(t) {
      busy = true; draw();
      try {
        const tab = t.isNew ? { pattern: [], changes: [], notes: [], test_days: [] } : await api.loadTeam(t);
        team = t;
        S = {
          isNew: !!t.isNew, team_id: t.team_id, name: t.name || '', code: t.code || '', programme: t.programme || '', start: t.start || nextMonday(),
          weeks: +t.weeks || 6, plan_by: t.plan_by || '', status: t.status || 'draft',
          testing: t.testing || '', players_see: t.players_see || 'own',
          pattern: DAYS.map((_, i) => Object.assign({ day: i + 1, time: '', session: '', note: '' }, (tab.pattern || []).find((p) => +p.day === i + 1) || {})),
          changes: (tab.changes || []).map((x) => ({ ...x })),
          notes: (tab.notes || []).map((x) => ({ ...x })),
          test_days: (tab.test_days || []).map((x) => ({ ...x })),
        };
        step = 1; err = ''; result = null;
      } catch (e) { err = e.message || String(e); }
      busy = false; draw();
    }

    // ---- what each step needs before Next ----
    function problems(id) {
      const p = [];
      if (!S) return ['Pick a team first'];
      if (id === 'programme') {
        if (S.isNew && !S.name.trim()) p.push('Give the team a name');
        if (S.isNew && !/^[A-Z0-9]{4,12}$/.test(S.code.trim().toUpperCase())) p.push('Type the team code from CoachSmart, e.g. TMAAN74');
        if (!S.programme.trim()) p.push('Give the programme a name');
        if (!isMonday(S.start)) p.push('The programme has to start on a Monday');
        if (!(S.weeks >= 1 && S.weeks <= 52)) p.push('Weeks must be 1 to 52');
      }
      if (id === 'changes') S.changes.forEach((c, i) => {
        if (!c.date) p.push(`Change ${i + 1}: pick a date`);
        if (!c.session) p.push(`Change ${i + 1}: pick a session or Off`);
      });
      if (id === 'notes') S.notes.forEach((n, i) => {
        if (!n.from) p.push(`Item ${i + 1}: pick a date`);
        if (n.to && n.to < n.from) p.push(`Item ${i + 1}: the end date is before the start`);
        if (!String(n.message || '').trim()) p.push(`Item ${i + 1}: write the message`);
      });
      if (id === 'testing' && S.testing === 'live') {
        if (!S.test_days.length) p.push('Add at least one test day, or choose No');
        S.test_days.forEach((d, i) => {
          if (!d.date) p.push(`Test day ${i + 1}: pick a date`);
          if (!d.session) p.push(`Test day ${i + 1}: pick the test session`);
        });
        const dates = S.test_days.map((d) => d.date).filter(Boolean);
        if (new Set(dates).size !== dates.length) p.push('Two test days are on the same date');
      }
      return p;
    }

    // ---- drawing ----
    function draw() {
      const list = steps(), cur = list[step];
      const body = !data ? '' : cur.id === 'team' ? teamStep() : cur.id === 'programme' ? programmeStep() : cur.id === 'pattern' ? patternStep()
        : cur.id === 'changes' ? changesStep() : cur.id === 'notes' ? notesStep() : cur.id === 'testing' ? testingStep() : reviewStep();
      const probs = step > 0 && cur.id !== 'review' ? problems(cur.id) : [];
      root.innerHTML = `<div class="wz">
        <ol class="wz-steps">${list.map((s, i) => `<li class="${i === step ? 'on' : i < step ? 'done' : ''}"><button type="button" data-go="${i}" ${!S && i ? 'disabled' : ''}><span>${i + 1}</span>${esc(s.title)}</button></li>`).join('')}</ol>
        <div class="wz-main">
          ${S && step ? `<p class="wz-team">${esc(S.isNew ? S.name || 'New team' : team.name)}${S.isNew ? ' · new' : ''}</p>` : ''}
          ${body}
          ${err ? `<p class="wz-err">${esc(err)}</p>` : ''}
          ${probs.length ? `<ul class="wz-probs">${probs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          <div class="wz-nav">
            ${step > 0 ? '<button type="button" class="wz-btn ghost" data-back>Back</button>' : '<span></span>'}
            ${step > 0 && cur.id !== 'review' ? `<button type="button" class="wz-btn" data-next ${probs.length ? 'disabled' : ''}>Next</button>` : ''}
          </div>
        </div></div>`;
      wire();
    }

    const choice = (name, value, on, title, text) => `<label class="wz-choice ${on ? 'on' : ''}"><input type="radio" name="${name}" value="${esc(value)}" ${on ? 'checked' : ''}><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</label>`;
    const sel = (attr, opts, v, blank) => `<select ${attr}>${blank !== undefined ? `<option value="">${esc(blank)}</option>` : ''}${opts.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}${v && !opts.includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>`;

    function teamStep() {
      const ts = data.teams || [];
      return `<h2>Which team are you setting up?</h2>
        <p class="wz-help">Everything in this wizard is for one team: its programme, its week, one-off changes, notes${data.testing === false ? '' : ' and fitness testing'}. You can come back and change it any time.</p>
        <div class="wz-cards">${ts.map((t, i) => `<button type="button" class="wz-card" data-team="${i}" ${busy ? 'disabled' : ''}>
            <b>${esc(t.name)}</b><small>${t.programme ? `${esc(t.programme)} · ${t.weeks} weeks from ${esc(nice(t.start))}` : 'No programme yet'}</small>
            <span class="wz-pill ${t.status === 'live' ? 'live' : ''}">${t.status === 'live' ? 'Live' : 'Draft'}</span>
            ${t.managed_on === 'web' && data.host === 'sheet' ? '<small class="wz-warn">Now managed on the diary dashboard</small>' : ''}
            ${t.managed_on === 'sheet' && data.host === 'web' && t.programme ? '<small>Last set up in the Google Sheet</small>' : ''}
          </button>`).join('')}
          ${data.host === 'sheet' ? `<button type="button" class="wz-card add" data-team="new" ${busy ? 'disabled' : ''}><b>+ Add a new team</b><small>You'll need the team's code from CoachSmart</small></button>` : ''}
        </div>
        ${!ts.length && data.host === 'web' ? '<p class="wz-help">No teams with the diary switched on for you yet. Ken switches the diary on for a team.</p>' : ''}`;
    }

    function programmeStep() {
      const end = isMonday(S.start) && S.weeks ? addDays(S.start, S.weeks * 7 - 1) : '';
      return `<h2>The programme</h2>
        <p class="wz-help">A programme is a block of training, for example "Off-season Block 2". It always starts on a Monday and runs for whole weeks. Players see its name at the top of the diary.</p>
        ${S.isNew ? `<div class="wz-row"><label>Team name<input data-f="name" value="${esc(S.name)}" placeholder="e.g. U16 Football"></label>
          <label>Team code in CoachSmart<input data-f="code" value="${esc(S.code)}" placeholder="e.g. TMAAN74" style="text-transform:uppercase"><small>Team settings in CoachSmart. Ken switches the diary on for the team.</small></label></div>` : ''}
        <div class="wz-row"><label>Programme name<input data-f="programme" value="${esc(S.programme)}" placeholder="e.g. Off-season Block 2"></label>
          <label>Planned by<input data-f="plan_by" value="${esc(S.plan_by)}" placeholder="e.g. David Hare"><small>Shown to players</small></label></div>
        <label class="wz-lab">Starts on (a Monday)</label><input type="date" data-f="start" value="${esc(S.start)}" step="7" min="2024-01-01">
        ${S.start && !isMonday(S.start) ? '<small class="wz-warn">That isn\'t a Monday.</small>' : ''}
        <label class="wz-lab">How many weeks?</label>
        <div class="wz-chips">${[2, 3, 4, 5, 6, 7, 8, 10, 12].map((w) => `<button type="button" class="wz-chip ${+S.weeks === w ? 'on' : ''}" data-weeks="${w}">${w}</button>`).join('')}
          <label class="wz-other">Other <input type="number" min="1" max="52" data-f="weeks" value="${esc(S.weeks)}"></label></div>
        ${end ? `<p class="wz-note">Runs ${esc(nice(S.start))} to ${esc(nice(end))}.</p>` : ''}`;
    }

    function patternStep() {
      const opts = data.sessions.training;
      return `<h2>A normal week</h2>
        <p class="wz-help">Pick what players do on each day. This repeats every week of the programme. Sessions come from the Sessions ${data.host === 'sheet' ? 'tab' : 'list in the club sheet'}; "Rest" is a day off. The time is optional.</p>
        <div class="wz-week">${S.pattern.map((p, i) => `<div class="wz-day">
          <b>${DAYS[i]}</b>
          ${sel(`data-pat="${i}" data-k="session"`, opts, p.session, 'Rest')}
          <input type="time" data-pat="${i}" data-k="time" value="${esc(p.time)}" title="Time (optional)">
          <input data-pat="${i}" data-k="note" value="${esc(p.note)}" placeholder="Note (optional)">
        </div>`).join('')}</div>
        ${!opts.length ? '<p class="wz-warn">There are no training sessions yet. Add them on the Sessions tab first.</p>' : ''}`;
    }

    function changesStep() {
      return `<h2>One-off changes</h2>
        <p class="wz-help">For a single date, swap the normal day for a different session, or "Off" to cancel it (a match, a holiday). Leave this empty if the week never changes.</p>
        <ol class="st-items">${S.changes.map((c, i) => `<li><button type="button" class="st-item" data-edit-ch="${i}"><small>${esc(nice(c.date))}${c.time ? ' · ' + esc(c.time) : ''}</small><b>${esc(c.session === 'Off' ? 'Off (no session)' : c.session)}</b>${c.note ? `<span>${esc(c.note)}</span>` : ''}</button><span class="lb-iact"><button type="button" class="wz-x" data-del-ch="${i}" title="Remove">×</button></span></li>`).join('')}</ol>
        ${S.changes.length ? '' : '<p class="wz-muted">No changes.</p>'}
        ${S.changes.length < 20 ? '<button type="button" class="wz-btn ghost small" data-add-ch>+ Add a change</button>' : ''}`;
    }

    // ---- step-by-step popups for adding or changing one item ----
    const chip = (key, v, label, cur) => `<button type="button" class="wz-chip ${String(cur) === String(v) ? 'on' : ''}" data-pick="${key}" data-v="${esc(v)}">${esc(label)}</button>`;
    const card = (key, v, title, text, cur) => `<label class="wz-choice ${cur === v ? 'on' : ''}"><input type="radio" name="${key}" value="${esc(v)}" ${cur === v ? 'checked' : ''}><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</label>`;
    const inRange = (d) => isMonday(S.start) && d >= S.start && d <= addDays(S.start, S.weeks * 7 - 1);
    const dateStep = (key, title, help, extra) => ({ title, help,
      problems: (d) => (!d[key] ? ['Pick a date'] : extra ? extra(d) : []),
      html: (d) => `<input type="date" data-f="${key}" value="${esc(d[key])}">${d[key] ? `<p class="st-help">${esc(nice(d[key]))}${S.programme && !inRange(d[key]) ? ' · outside the programme, so players won\'t see it' : ''}</p>` : ''}` });
    const timeStep = (key, title) => ({ title, help: 'Optional.', html: (d) => `<input type="time" data-f="${key}" value="${esc(d[key] || '')}"><p><button type="button" class="wz-btn ghost small" data-pick="${key}" data-v="">No time</button></p>` });

    function changeFlow(i) {
      const d = i === null ? { date: '', session: '', time: '', note: '' } : { ...S.changes[i] };
      Steps.open({ title: i === null ? 'Add a one-off change' : 'Change it', draft: d, doneLabel: i === null ? 'Add it' : 'Save',
        steps: [
          dateStep('date', 'Which date?', 'The change is for this one day only.', (x) => (S.changes.some((c, j) => j !== i && c.date === x.date) ? ['There is already a change on that date'] : [])),
          { title: 'What happens that day?', problems: (x) => (x.session ? [] : ['Pick a session, or Off']),
            html: (x) => `<div class="wz-choices">${card('session', 'Off', 'Off', 'No session that day (a match, a holiday)', x.session)}${data.sessions.training.map((n) => card('session', n, n, '', x.session)).join('')}</div>` },
          { ...timeStep('time', 'What time?'), skip: (x) => x.session === 'Off' },
          { title: 'A note for players', help: 'Optional, e.g. "League match, no gym".', html: (x) => `<input type="text" data-f="note" value="${esc(x.note)}" placeholder="Note (optional)">` },
        ],
        done: (x) => { if (x.session === 'Off') x.time = ''; if (i === null) S.changes.push(x); else S.changes[i] = x; S.changes.sort((a, b) => a.date.localeCompare(b.date)); draw(); } });
    }
    function noteFlow(i) {
      const d = i === null ? { type: '', from: '', to: '', message: '', time: '', where: '', status: 'live', days: 'one' } : { ...S.notes[i], days: S.notes[i].to && S.notes[i].to !== S.notes[i].from ? 'more' : 'one' };
      Steps.open({ title: i === null ? 'Add a note or event' : 'Change it', draft: d, doneLabel: i === null ? 'Add it' : 'Save',
        steps: [
          { title: 'Is it a note or an event?', problems: (x) => (x.type ? [] : ['Pick one']),
            html: (x) => `<div class="wz-choices">${card('type', 'note', 'A note', 'A message in the "From your coach" box, e.g. "Bring a skipping rope"', x.type)}${card('type', 'event', 'An event', 'Something on a date to know about, e.g. "Squad meeting"', x.type)}</div>` },
          dateStep('from', 'Which date?', ''),
          { title: 'Just that day, or several?', html: (x) => `<div class="wz-choices">${card('days', 'one', 'Just that day', '', x.days)}${card('days', 'more', 'Several days', 'It shows on every day up to an end date', x.days)}</div>` },
          { ...dateStep('to', 'Until which date?', 'It shows on every day up to and including this one.', (x) => (x.to < x.from ? ['The end date is before the start'] : [])), skip: (x) => x.days !== 'more' },
          { title: 'What should it say?', problems: (x) => (String(x.message || '').trim() ? [] : ['Write the message']),
            html: (x) => `<input type="text" data-f="message" value="${esc(x.message)}" placeholder="${x.type === 'event' ? 'e.g. Squad meeting' : 'e.g. Bring a skipping rope'}">` },
          { ...timeStep('time', 'What time is the event?'), skip: (x) => x.type !== 'event' },
          { title: 'Where is it?', help: 'Optional.', skip: (x) => x.type !== 'event', html: (x) => `<input type="text" data-f="where" value="${esc(x.where)}" placeholder="e.g. Clubhouse">` },
          { title: 'Show it to players now?', html: (x) => `<div class="wz-choices">${card('status', 'live', 'Yes, show it', 'Players see it once this is saved', x.status)}${card('status', 'draft', 'Not yet', 'Kept here, hidden from players', x.status)}</div>` },
        ],
        done: (x) => { if (x.days !== 'more') x.to = ''; if (x.type !== 'event') { x.time = ''; x.where = ''; } delete x.days; if (i === null) S.notes.push(x); else S.notes[i] = x; S.notes.sort((a, b) => a.from.localeCompare(b.from)); draw(); } });
    }
    function testDayFlow(i) {
      const ts = data.sessions.test;
      const d = i === null ? { date: '', session: ts.length === 1 ? ts[0].name : '', name: '' } : { ...S.test_days[i] };
      Steps.open({ title: i === null ? 'Add a test day' : 'Change the test day', draft: d, doneLabel: i === null ? 'Add it' : 'Save',
        steps: [
          dateStep('date', 'Which date?', 'Coaches enter results on this day.', (x) => (S.test_days.some((t, j) => j !== i && t.date === x.date) ? ['There is already a test day on that date'] : [])),
          { title: 'Which tests?', help: 'Pick the test session (set of tests) for the day.', problems: (x) => (x.session ? [] : ['Pick a test session']),
            html: (x) => `<div class="wz-choices">${ts.map((t) => card('session', t.name, t.name, t.tests.join(' · '), x.session)).join('') || '<p class="wz-warn">No test sessions yet. Add one in the Library.</p>'}</div>` },
          { title: 'Give it a name?', help: 'Optional. Players see it on the day, e.g. "Pre-season testing". Blank uses the test session\'s name.', html: (x) => `<input type="text" data-f="name" value="${esc(x.name)}" placeholder="${esc(x.session || 'Name')}">` },
        ],
        done: (x) => { if (i === null) S.test_days.push(x); else S.test_days[i] = x; S.test_days.sort((a, b) => a.date.localeCompare(b.date)); draw(); } });
    }

    function notesStep() {
      return `<h2>Notes and events</h2>
        <p class="wz-help"><b>Note</b>: a message in the "From your coach" box on those days. <b>Event</b>: something on a date players should know about, with no tick box. Hidden ones are kept here but players don't see them.</p>
        <ol class="st-items">${S.notes.map((n, i) => `<li><button type="button" class="st-item" data-edit-n="${i}"><small>${n.type === 'event' ? 'Event' : 'Note'} · ${esc(nice(n.from))}${n.to && n.to !== n.from ? ' to ' + esc(nice(n.to)) : ''}${n.time ? ' · ' + esc(n.time) : ''}${n.status !== 'live' ? ' · hidden' : ''}</small><b>${esc(n.message)}</b>${n.where ? `<span>${esc(n.where)}</span>` : ''}</button><span class="lb-iact"><button type="button" class="wz-x" data-del-n="${i}" title="Remove">×</button></span></li>`).join('')}</ol>
        ${S.notes.length ? '' : '<p class="wz-muted">Nothing yet.</p>'}
        ${S.notes.length < 44 ? '<button type="button" class="wz-btn ghost small" data-add-n>+ Add a note or event</button>' : ''}`;
    }

    function testingStep() {
      const ts = data.sessions.test;
      const tests = (name) => ((ts.find((x) => x.name === name) || {}).tests || []);
      const can = team && team.can_test === false && !S.isNew;
      return `<h2>Fitness testing</h2>
        <p class="wz-help">Players are tested every month or so. Coaches enter each player's best result on a tablet on the day, and players see their results once a coach approves them. Teams that don't test see nothing about it.</p>
        ${can ? '<p class="wz-warn">This is a juvenile team. Testing isn\'t available for juvenile teams yet (parental consent first).</p>' : ''}
        <label class="wz-lab">Does this team do fitness testing?</label>
        <div class="wz-choices">${choice('testing', 'live', S.testing === 'live', 'Yes, test this team', 'Test days show in the diary and coaches get the results screen')}
          ${choice('testing', 'off', S.testing !== 'live', 'No', 'Nothing about testing shows for this team')}</div>
        ${S.testing === 'live' ? `
        <label class="wz-lab">What can players see?</label>
        <div class="wz-choices">${choice('see', 'own', S.players_see === 'own', 'Their own results', 'Each player sees only their own scores and how they changed')}
          ${choice('see', 'rank', S.players_see === 'rank', 'Their own results and rank', 'Also "5th of 22", but not anyone else\'s results')}
          ${choice('see', 'leaderboard', S.players_see === 'leaderboard', 'A squad leaderboard', 'Everyone\'s overall score, ranked, with names')}</div>
        <label class="wz-lab">Test days</label>
        <ol class="st-items">${S.test_days.map((d, i) => `<li><button type="button" class="st-item" data-edit-td="${i}"><small>${esc(nice(d.date))}</small><b>${esc(d.name || d.session)}</b><span>${esc(tests(d.session).join(' · '))}</span></button><span class="lb-iact"><button type="button" class="wz-x" data-del-td="${i}" title="Remove">×</button></span></li>`).join('')}</ol>
        ${S.test_days.length ? '' : '<p class="wz-muted">No test days yet.</p>'}
        ${S.test_days.length < 20 ? '<button type="button" class="wz-btn ghost small" data-add-td>+ Add a test day</button>' : ''}
        ${!ts.length ? `<p class="wz-warn">There are no test sessions yet. ${data.host === 'sheet' ? 'Run Diary > Set up testing, or add a session with Kind "Test" on the Sessions tab.' : 'Add a session with Kind "Test" in the club sheet.'}</p>` : ''}` : ''}`;
    }

    function reviewStep() {
      const end = addDays(S.start, S.weeks * 7 - 1);
      const days = S.pattern.map((p, i) => `${DAYS[i].slice(0, 3)}: ${p.session ? esc(p.session) + (p.time ? ' ' + esc(p.time) : '') : 'Rest'}`).join(' · ');
      const res = result ? (result.ok
        ? `<div class="wz-ok"><b>${result.published ? 'Saved and published' : 'Saved'}</b><p>${esc(result.summary || '')}</p>${(result.warnings || []).length ? `<ul>${result.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</div>`
        : `<div class="wz-bad"><b>${result.saved ? 'Saved, but not published' : 'Not saved'}</b><ul>${(result.errors || []).map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>`) : '';
      return `<h2>Check and save</h2>
        <dl class="wz-sum">
          <dt>Team</dt><dd>${esc(S.isNew ? `${S.name} (${S.code.toUpperCase()})` : team.name)}</dd>
          <dt>Programme</dt><dd>${esc(S.programme)}: ${S.weeks} weeks, ${esc(nice(S.start))} to ${esc(nice(end))}${S.plan_by ? `, by ${esc(S.plan_by)}` : ''}</dd>
          <dt>Normal week</dt><dd>${days}</dd>
          <dt>Changes</dt><dd>${S.changes.length ? S.changes.map((c) => `${esc(nice(c.date))}: ${esc(c.session)}`).join(' · ') : 'None'}</dd>
          <dt>Notes and events</dt><dd>${S.notes.length ? `${S.notes.filter((n) => n.status === 'live').length} showing, ${S.notes.filter((n) => n.status !== 'live').length} hidden` : 'None'}</dd>
          ${!showTesting() ? '' : `<dt>Fitness testing</dt><dd>${S.testing === 'live' ? `Yes: ${S.test_days.length} test day(s); players see ${{ own: 'their own results', rank: 'their results and rank', leaderboard: 'a leaderboard' }[S.players_see]}` : 'No'}</dd>`}
        </dl>
        <label class="wz-lab">Can players see this programme?</label>
        <div class="wz-choices">${choice('status', 'live', S.status === 'live', 'Yes, it\'s ready', 'Players see it as soon as it\'s published')}
          ${choice('status', 'draft', S.status !== 'live', 'Not yet, keep it as a draft', 'Saved, but players don\'t see it')}</div>
        ${data.host === 'web' && team && team.managed_on !== 'web' && !S.isNew ? '<p class="wz-note">After you save here, this team is managed on the dashboard: the Google Sheet\'s Publish will skip it until you hand it back.</p>' : ''}
        ${res}
        <div class="wz-save">
          ${data.host === 'sheet' ? `<button type="button" class="wz-btn ghost" data-save="0" ${busy ? 'disabled' : ''}>Save to the sheet only</button>` : ''}
          <button type="button" class="wz-btn" data-save="1" ${busy ? 'disabled' : ''}>${busy ? 'Saving…' : S.status === 'live' ? 'Save and publish' : 'Save'}</button>
        </div>
        ${data.host === 'web' && team && team.managed_on === 'web' && api.handBack ? '<p class="wz-note"><button type="button" class="linkish" data-handback>Hand this team back to the Google Sheet</button></p>' : ''}`;
    }

    // ---- events ----
    function wire() {
      const q = (s) => root.querySelectorAll(s);
      const on = (s, ev, f) => q(s).forEach((el) => el.addEventListener(ev, f));
      on('[data-go]', 'click', (e) => {
        const to = +e.currentTarget.dataset.go;
        if (to > step) for (let i = step; i < to; i++) { const id = steps()[i].id; if (i > 0 && problems(id).length) { step = i; return draw(); } }
        step = to; draw();
      });
      on('[data-back]', 'click', () => { step--; draw(); });
      on('[data-next]', 'click', () => { step++; draw(); });
      on('[data-team]', 'click', (e) => {
        const v = e.currentTarget.dataset.team;
        pickTeam(v === 'new' ? { isNew: true, status: 'draft' } : data.teams[+v]);
      });
      const live = (el, f) => el.addEventListener(el.tagName === 'SELECT' || el.type === 'date' || el.type === 'time' ? 'change' : 'input', f);
      const redrawSoon = (el) => { if (el.tagName === 'SELECT' || el.type === 'date' || el.type === 'time' || el.type === 'number') draw(); else refreshProblems(); };
      q('[data-f]').forEach((el) => live(el, () => { const k = el.dataset.f; S[k] = k === 'weeks' ? +el.value : k === 'code' ? el.value.toUpperCase() : el.value; redrawSoon(el); }));
      on('[data-weeks]', 'click', (e) => { S.weeks = +e.currentTarget.dataset.weeks; draw(); });
      q('[data-pat]').forEach((el) => live(el, () => { S.pattern[+el.dataset.pat][el.dataset.k] = el.value; }));
      q('[data-ch]').forEach((el) => live(el, () => { S.changes[+el.dataset.ch][el.dataset.k] = el.value; redrawSoon(el); }));
      q('[data-n]').forEach((el) => live(el, () => { S.notes[+el.dataset.n][el.dataset.k] = el.value; redrawSoon(el); }));
      q('[data-td]').forEach((el) => live(el, () => { S.test_days[+el.dataset.td][el.dataset.k] = el.value; redrawSoon(el); }));
      on('[data-add-ch]', 'click', () => changeFlow(null));
      on('[data-add-n]', 'click', () => noteFlow(null));
      on('[data-add-td]', 'click', () => testDayFlow(null));
      on('[data-edit-ch]', 'click', (e) => changeFlow(+e.currentTarget.dataset.editCh));
      on('[data-edit-n]', 'click', (e) => noteFlow(+e.currentTarget.dataset.editN));
      on('[data-edit-td]', 'click', (e) => testDayFlow(+e.currentTarget.dataset.editTd));
      on('[data-del-ch]', 'click', (e) => { S.changes.splice(+e.currentTarget.dataset.delCh, 1); draw(); });
      on('[data-del-n]', 'click', (e) => { S.notes.splice(+e.currentTarget.dataset.delN, 1); draw(); });
      on('[data-del-td]', 'click', (e) => { S.test_days.splice(+e.currentTarget.dataset.delTd, 1); draw(); });
      on('input[name=testing]', 'change', (e) => { S.testing = e.target.value; draw(); });
      on('input[name=see]', 'change', (e) => { S.players_see = e.target.value; draw(); });
      on('input[name=status]', 'change', (e) => { S.status = e.target.value; result = null; draw(); });
      on('[data-save]', 'click', (e) => save(e.currentTarget.dataset.save === '1'));
      on('[data-handback]', 'click', async () => {
        if (!confirm('Hand ' + team.name + ' back to the Google Sheet? The sheet\'s Publish will then replace what was set up here.')) return;
        try { await api.handBack(team); team.managed_on = 'sheet'; result = { ok: true, summary: 'Handed back. The sheet now manages this team.' }; } catch (er) { result = { ok: false, errors: [er.message || String(er)] }; }
        draw();
      });
    }
    function refreshProblems() {
      const cur = steps()[step], probs = cur.id !== 'review' ? problems(cur.id) : [];
      const ul = root.querySelector('.wz-probs'), next = root.querySelector('[data-next]');
      if (next) next.disabled = !!probs.length;
      if (ul && !probs.length) ul.remove();
      else if (probs.length) {
        const html = probs.map((x) => `<li>${esc(x)}</li>`).join('');
        if (ul) ul.innerHTML = html; else root.querySelector('.wz-nav').insertAdjacentHTML('beforebegin', `<ul class="wz-probs">${html}</ul>`);
      }
    }

    async function save(publish) {
      const all = steps().slice(1, -1).flatMap((s) => problems(s.id));
      if (all.length) { result = { ok: false, errors: all }; return draw(); }
      busy = true; result = null; draw();
      const setup = JSON.parse(JSON.stringify(S));
      setup.code = setup.code.trim().toUpperCase();
      if (setup.testing !== 'live') setup.testing = team && team.testing ? 'off' : '';
      try {
        result = await api.save(setup, publish && S.status === 'live');
        if (result && result.ok) {
          if (S.isNew) { S.isNew = false; team = { name: S.name, code: setup.code }; }
          Object.assign(team, { programme: S.programme, start: S.start, weeks: S.weeks, status: S.status, testing: setup.testing, players_see: S.players_see });
          if (data.host === 'web') team.managed_on = 'web';
        }
      } catch (e) { result = { ok: false, errors: [e.message || String(e)] }; }
      busy = false; draw();
    }

    start();
  }

  window.DiaryWizard = { mount };
})();
