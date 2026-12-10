// Dublin minor camogie diary: an open page (Ken, 2026-12-10: "no ticks, no login, just
// an open link"). Loads the plan the coaches publish from their events sheet through
// the public camogie_diary_public() function, and keeps the last copy on the phone so a
// bad signal still shows the diary. diary.js waits on ACCOUNT.ready before drawing.
window.ACCOUNT = (function () {
  const SUPABASE_URL = 'https://gyfporsbdftvtakdvukt.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  const KEY = 'camogie-diary:plan';
  let published = null;
  async function load() {
    try {
      const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/camogie_diary_public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY },
        body: '{}'
      });
      const j = await r.json();
      if (!r.ok || !j || !j.blocks) throw new Error((j && j.message) || 'No plan');
      try { localStorage.setItem(KEY, JSON.stringify(j)); } catch (e) {}
      return j;
    } catch (e) {
      console.warn('Plan not loaded', e);
      try { return JSON.parse(localStorage.getItem(KEY)); } catch (x) { return null; }
    }
  }
  const ready = load().then(p => { published = p; });
  return { ready, published: () => published, reload: () => load().then(p => { if (p) published = p; return p; }) };
})();
