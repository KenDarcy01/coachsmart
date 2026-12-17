// Féile 2027 pages: anonymous open counter (Ken 2026-12-17). Sends only the
// page name, whether it was opened from the home screen or a browser, and
// whether this is the first time this phone opened it that way (a flag kept
// on the phone). No cookies, no ids, nothing about the person.
(function () {
  try {
    var m = location.pathname.match(/\/feile27\/([a-z]+)\//);
    var page = m ? m[1] : 'diary';
    var app = matchMedia('(display-mode: standalone)').matches ||
      matchMedia('(display-mode: fullscreen)').matches ||
      matchMedia('(display-mode: minimal-ui)').matches || navigator.standalone === true;
    var mode = app ? 'app' : 'browser';
    var key = 'f27_opened_' + page + '_' + mode, first = false;
    try { if (!localStorage.getItem(key)) { localStorage.setItem(key, '1'); first = true; } } catch (e) {}
    var SB = 'https://gyfporsbdftvtakdvukt.supabase.co';
    var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
    fetch(SB + '/rest/v1/rpc/feile_count', {
      method: 'POST', keepalive: true,
      headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_page: page, p_mode: mode, p_first: first })
    }).catch(function () {});
  } catch (e) {}
})();
