// Diary admins only (diary_extras() says 'admin'): an Admin button in the header
// that opens the set-up wizards (teams, exercises, tests, sessions) on the
// dashboard's Set up tab, inside the installed app. Nothing shows for anyone else.
(function () {
  if (document.getElementById('admin-btn')) return;
  const side = document.querySelector('header.hero .side');
  if (!side) return;
  const a = document.createElement('a');
  a.id = 'admin-btn';
  a.className = 'who admin-btn';
  a.href = 'dashboard/#setup';
  a.textContent = 'Admin';
  a.style.cssText = 'text-decoration:none;text-align:center;background:#ED1B2E;border-color:#ED1B2E';
  side.insertBefore(a, side.firstChild);
})();
