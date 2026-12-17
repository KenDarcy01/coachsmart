// Féile 2027 diary (copied from the club diary's install.js): make it an app on the phone.
// Registers the service worker, and when the diary is open in a browser tab
// (not from the home screen) shows a red bar saying it isn't installed, with
// add-to-home-screen steps for the phone and browser it detects. Where the
// browser offers its own install prompt (Android Chrome, Edge, Samsung,
// desktop Chrome) the bar's button uses that instead.
(function () {
  if ('serviceWorker' in navigator) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  const standalone = () => ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay', 'tabbed']
    .some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
  if (standalone()) { document.documentElement.classList.add('is-app'); return; }
  // On a computer the diary is fine as it is (installed as a desktop app or in a
  // tab), so the install bar is only for phones and tablets (Ken, 17 Dec).
  const uaM = navigator.userAgent;
  const onPhone = /iPhone|iPad|iPod|Android|Mobi/.test(uaM) || (/Macintosh/.test(uaM) && navigator.maxTouchPoints > 1);
  if (!onPhone) return;
  // Opened inside the CoachSmart app: no install bar.
  if (new URLSearchParams(location.search).get('token')) return;

  // ---- which phone and browser ----
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const mobile = ios || android || /Mobi/.test(ua);
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|WhatsApp|TikTok|musical_ly|LinkedInApp|Twitter|GSA\//.test(ua) ||
    (android && /; wv\)/.test(ua));
  const appName = /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook' : /Instagram/.test(ua) ? 'Instagram' :
    /WhatsApp/.test(ua) ? 'WhatsApp' : /Snapchat/.test(ua) ? 'Snapchat' : /GSA\//.test(ua) ? 'the Google app' : 'this app';
  let browser;
  if (ios) browser = /CriOS/.test(ua) ? 'chrome' : /FxiOS/.test(ua) ? 'firefox' : /EdgiOS/.test(ua) ? 'edge' : /OPiOS|OPT\//.test(ua) ? 'opera' : 'safari';
  else browser = /SamsungBrowser/.test(ua) ? 'samsung' : /EdgA?\//.test(ua) ? 'edge' : /Firefox/.test(ua) ? 'firefox' :
    /OPR\/|Opera/.test(ua) ? 'opera' : /Chrome/.test(ua) ? 'chrome' : 'other';
  const safariMajor = +((ua.match(/Version\/(\d+)/) || [])[1] || 0);
  const device = ipad ? 'iPad' : ios ? 'iPhone' : android ? 'Android phone' : 'computer';
  const browserName = { safari: 'Safari', chrome: 'Chrome', firefox: 'Firefox', edge: 'Edge', opera: 'Opera', samsung: 'Samsung Internet', other: 'your browser' }[browser];

  // ---- small pictures of the buttons to look for ----
  const svg = (p, vb = '0 0 24 24') => `<svg class="ib" viewBox="${vb}" aria-hidden="true">${p}</svg>`;
  const SHARE = svg('<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>');
  const DOTS_H = svg('<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>');
  const DOTS_V = svg('<circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>');
  const BARS = svg('<path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>');
  const PLUS = svg('<rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>');
  const b = s => `<b>${s}</b>`;

  function steps() {
    if (inApp) return {
      intro: `You've opened the diary inside ${appName}, which can't add it to your home screen. Open it in ${ios ? 'Safari' : 'Chrome'} first.`,
      list: [
        ios ? `Tap ${DOTS_H} or ${SHARE} in ${appName}'s screen (often top or bottom right).` : `Tap ${DOTS_V} in ${appName}'s screen (usually top right).`,
        `Choose ${b(ios ? 'Open in Safari' : 'Open in Chrome')} (or ${b('Open in browser')}).`,
        `The diary opens there with the steps for that browser.`
      ],
      copy: true
    };
    if (ios) {
      if (browser === 'safari') return {
        list: safariMajor >= 26 ? [
          `Tap ${DOTS_H} at the bottom right, beside the web address.`,
          `Tap ${SHARE} ${b('Share')}.`,
          `Scroll down and tap ${PLUS} ${b('Add to Home Screen')}. If you don't see it, tap ${b('View More')} first.`,
          `Leave ${b('Open as Web App')} switched on, then tap ${b('Add')}.`
        ] : [
          `Tap the ${SHARE} ${b('Share')} button ${ipad ? 'at the top right' : 'at the bottom of the screen'}. (Can't see it? Tap ${DOTS_H} first.)`,
          `Scroll down and tap ${PLUS} ${b('Add to Home Screen')}.`,
          `Tap ${b('Add')} at the top right.`
        ]
      };
      if (browser === 'chrome' || browser === 'edge') return {
        list: [
          `Tap the ${SHARE} ${b('Share')} button ${browser === 'chrome' ? 'in the address bar at the top right' : `(in the ${DOTS_H} menu)`}.`,
          `Scroll down and tap ${PLUS} ${b('Add to Home Screen')}. If it's not there, tap ${b('More')} or ${b('Edit Actions')}.`,
          `Tap ${b('Add')}.`
        ],
        note: `Doesn't work? Your iPhone may need updating, or open the diary in Safari and follow the steps there.`,
        copy: true
      };
      return {
        intro: `${browserName} on ${device} can't always add apps to the home screen. Safari is the surest way.`,
        list: [
          `Tap the ${SHARE} ${b('Share')} button (or the ${DOTS_H} menu, then ${b('Share')}).`,
          `Tap ${PLUS} ${b('Add to Home Screen')}, then ${b('Add')}.`,
          `Not there? Copy the link below, paste it into Safari and follow the steps there.`
        ],
        copy: true
      };
    }
    if (android) {
      if (browser === 'samsung') return { list: [
        `Tap ${BARS} at the bottom right.`,
        `Tap ${b('Add page to')}, then ${b('Home screen')}.`,
        `Tap ${b('Add')}.`
      ] };
      if (browser === 'firefox') return { list: [
        `Tap ${DOTS_V} (top or bottom right).`,
        `Tap ${b('Add app to Home screen')} (on some phones it's ${b('Install')} or ${b('Add to Home screen')}).`,
        `Tap ${b('Add')}.`
      ] };
      if (browser === 'edge') return { list: [
        `Tap ${DOTS_H} at the bottom.`,
        `Tap ${b('Add to phone')}.`,
        `Tap ${b('Install')}.`
      ] };
      return { list: [
        `Tap ${DOTS_V} at the top right.`,
        `Tap ${b('Add to home screen')} (or ${b('Install app')}).`,
        `Tap ${b('Install')}.`
      ], note: browser === 'chrome' ? '' : `Not there? Open the diary in Chrome and follow these steps.` };
    }
    return {
      intro: `The diary is made for your phone. Open this link on your phone and add it to the home screen there.`,
      list: [
        `On your phone, open ${b(location.host + location.pathname)}.`,
        `You'll get the steps for your phone.`
      ],
      copy: true
    };
  }

  // ---- the bar and the steps sheet ----
  let prompt = null;
  const key = 'feile27-install-later';
  const later = () => { try { return sessionStorage.getItem(key) === '1'; } catch (e) { return false; } };

  const bar = document.createElement('div');
  bar.id = 'install-bar';
  bar.setAttribute('role', 'alert');
  document.body.appendChild(bar);
  document.body.classList.add('has-install-bar');

  function drawBar() {
    if (later()) { bar.innerHTML = `<button class="ib-mini" data-how>⚠ Not installed · Add to home screen</button>`; bar.classList.add('mini'); return; }
    bar.classList.remove('mini');
    bar.innerHTML = `<div class="ib-in">
      <div class="ib-t"><b>⚠ Diary not installed</b><span>${mobile ? `Add it to your ${device === 'computer' ? 'phone' : device}'s home screen so it opens like an app, full screen, in one tap.` : 'Best used as an app on your phone.'}</span></div>
      <div class="ib-b"><button class="ib-go" ${prompt ? 'data-install' : 'data-how'}>${prompt ? 'Install' : 'Show me how'}</button>
      <button class="ib-x" data-later aria-label="Not now">Not now</button></div></div>`;
  }

  function showHow() {
    const s = steps();
    let m = document.getElementById('install-how');
    if (!m) { m = document.createElement('div'); m.id = 'install-how'; document.body.appendChild(m); }
    m.innerHTML = `<div class="ih-in" role="dialog" aria-modal="true" aria-labelledby="ih-h">
      <button class="ih-close" data-close aria-label="Close">✕</button>
      <img src="icons/icon-192.png" alt="" class="ih-icon">
      <h2 id="ih-h">Add the diary to your home screen</h2>
      <p class="ih-dev">We think you're on ${b(device)}${device === 'computer' ? '' : inApp ? ` inside ${b(appName)}` : ` using ${b(browserName)}`}.</p>
      ${s.intro ? `<p class="ih-intro">${s.intro}</p>` : ''}
      ${prompt ? `<button class="gbtn" data-install>Install now</button><p class="ih-or">or do it yourself:</p>` : ''}
      <ol class="ih-steps">${s.list.map(x => `<li>${x}</li>`).join('')}</ol>
      ${s.note ? `<p class="ih-note">${s.note}</p>` : ''}
      ${s.copy ? `<button class="ih-copy" data-copy>Copy the diary link</button>` : ''}
      <p class="ih-after">Then open the diary from the <img src="icons/icon-192.png" alt="" class="ih-tiny"> ${b('Féile')} icon on your home screen.${ios ? ' You may need to sign in once more there.' : ''}</p>
      <button class="glink" data-close>Close</button>
    </div>`;
    m.hidden = false;
  }
  const closeHow = () => { const m = document.getElementById('install-how'); if (m) m.hidden = true; };

  async function install() {
    if (!prompt) { showHow(); return; }
    const p = prompt; prompt = null;
    p.prompt();
    try { await p.userChoice; } catch (e) {}
    closeHow(); drawBar();
  }

  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-how]')) showHow();
    else if (t.closest('[data-install]')) install();
    else if (t.closest('[data-later]')) { try { sessionStorage.setItem(key, '1'); } catch (err) {} drawBar(); }
    else if (t.closest('[data-close]') || t.id === 'install-how') closeHow();
    else if (t.closest('[data-copy]')) {
      const btn = t.closest('[data-copy]'), url = location.origin + location.pathname;
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
        .then(() => { btn.textContent = 'Link copied'; })
        .catch(() => { btn.textContent = url; });
    }
  });

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; drawBar(); });
  addEventListener('appinstalled', () => { bar.remove(); closeHow(); document.body.classList.remove('has-install-bar'); });
  drawBar();
})();
