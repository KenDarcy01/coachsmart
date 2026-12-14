// Step-by-step popup used by the set-up wizards for every add or edit: one question
// per screen, and Next only works once that screen is right. Popups can stack
// (e.g. adding an exercise inside a session).
//
// Steps.open({
//   title, draft,                       // draft: the object being filled in (a copy)
//   steps: [{ title, help?, html(d), problems?(d) → [text], skip?(d) → bool, wire?(el, d, api) }],
//   done(d), doneLabel?, extra?: { label, danger?, run(d) → bool (true closes) }
// })
// Generic bindings inside a step's html:
//   <input data-f="key">                text into d[key] (data-num: a number or '')
//   <button data-pick="key" data-v="x">  sets d[key] = x (data-num for numbers), then redraws
//   <input type="radio" name="key">     sets d[key] = value, then redraws
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stack = [];

  function open(cfg) {
    const d = cfg.draft;
    const st = { cfg, d, i: 0, el: document.createElement('div') };
    st.el.className = 'st-wrap';
    st.el.innerHTML = '<div class="st-back"></div><div class="st-sheet" role="dialog" aria-modal="true"></div>';
    document.body.appendChild(st.el);
    stack.push(st);
    document.documentElement.classList.add('st-open');
    const steps = () => cfg.steps.filter((s) => !s.skip || !s.skip(d));
    const probs = (s) => (s.problems ? s.problems(d) : []);
    const close = () => {
      st.el.remove(); stack.splice(stack.indexOf(st), 1);
      if (!stack.length) document.documentElement.classList.remove('st-open');
    };
    const draw = (keepFocus) => {
      const list = steps();
      if (st.i >= list.length) st.i = list.length - 1;
      const s = list[st.i], p = probs(s), last = st.i === list.length - 1;
      const focus = keepFocus && document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null;
      const sheet = st.el.querySelector('.st-sheet');
      sheet.innerHTML = `
        <div class="st-head"><b>${esc(cfg.title)}</b><button type="button" class="st-close" data-st="cancel" aria-label="Close">×</button></div>
        <div class="st-prog"><span style="width:${((st.i + 1) / list.length) * 100}%"></span></div>
        <p class="st-count">Step ${st.i + 1} of ${list.length}</p>
        <div class="st-body"><h3>${esc(s.title)}</h3>${s.help ? `<p class="st-help">${s.help}</p>` : ''}${s.html(d)}</div>
        <ul class="st-probs" ${p.length ? '' : 'hidden'}>${p.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <div class="st-foot">
          <button type="button" class="wz-btn ghost" data-st="${st.i ? 'back' : 'cancel'}">${st.i ? 'Back' : 'Cancel'}</button>
          <span>${last && cfg.extra ? `<button type="button" class="wz-btn ghost ${cfg.extra.danger ? 'danger' : ''}" data-st="extra" ${cfg.extra.disabled ? 'disabled' : ''}>${esc(cfg.extra.label)}</button> ` : ''}
          <button type="button" class="wz-btn" data-st="${last ? 'done' : 'next'}" ${p.length ? 'disabled' : ''}>${last ? esc(cfg.doneLabel || 'Done') : 'Next'}</button></span>
        </div>`;
      wire(sheet, s);
      if (focus) { const f = sheet.querySelector(`[data-f="${focus}"]`); if (f) { f.focus(); const v = f.value; if (f.setSelectionRange && f.type === 'text') f.setSelectionRange(v.length, v.length); } }
      else { const f = sheet.querySelector('.st-body input[type=text], .st-body input:not([type]), .st-body input[type=search]'); if (f && !keepFocus) f.focus({ preventScroll: true }); }
    };
    const recheck = () => {
      const s = steps()[st.i], p = probs(s), sheet = st.el.querySelector('.st-sheet');
      const ul = sheet.querySelector('.st-probs'), btn = sheet.querySelector('[data-st=next],[data-st=done]');
      ul.hidden = !p.length; ul.innerHTML = p.map((x) => `<li>${esc(x)}</li>`).join('');
      if (btn) btn.disabled = !!p.length;
    };
    function wire(sheet, s) {
      sheet.querySelectorAll('[data-f]').forEach((el) => {
        const set = () => { d[el.dataset.f] = el.hasAttribute('data-num') ? (el.value === '' ? '' : Number(el.value.replace(',', '.'))) : el.value; };
        el.addEventListener('input', () => { set(); recheck(); });
        el.addEventListener('change', () => { set(); if (el.type === 'date' || el.type === 'time' || el.tagName === 'SELECT') draw(true); });
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && el.tagName === 'INPUT') { e.preventDefault(); const b = sheet.querySelector('[data-st=next],[data-st=done]'); if (b && !b.disabled) b.click(); } });
      });
      sheet.querySelectorAll('[data-pick]').forEach((el) => el.addEventListener('click', () => {
        d[el.dataset.pick] = el.hasAttribute('data-num') ? Number(el.dataset.v) : el.dataset.v; draw();
      }));
      sheet.querySelectorAll('.st-body input[type=radio]').forEach((el) => el.addEventListener('change', () => { d[el.name] = el.value; draw(); }));
      if (s.wire) s.wire(sheet, d, { redraw: () => draw(), recheck });
      sheet.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.st;
        if (a === 'cancel') return close();
        if (a === 'back') { st.i--; return draw(); }
        if (a === 'next') { st.i++; return draw(); }
        if (a === 'done') { close(); return cfg.done(d); }
        if (a === 'extra' && cfg.extra.run(d) !== false) close();
      }));
    }
    st.el.querySelector('.st-back').addEventListener('click', () => {});
    draw();
    return { close, redraw: () => draw() };
  }

  window.Steps = { open, esc };
})();
