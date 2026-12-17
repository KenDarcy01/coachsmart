// Féile 2027 pages: sponsor tile at the bottom of every page (Ken 2026-12-17),
// the same card as the app's team partner card. Reads the live Clontarf Girls
// 2012 sponsors from the club Partners page (rpc feile_sponsors); shows nothing
// while none is live. Several take turns (club slide time); a tap opens the
// sponsor's website; "All our sponsors" opens feile27/sponsors/. Nothing is
// counted here.
(function () {
  var SB = 'https://gyfporsbdftvtakdvukt.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd5ZnBvcnNiZGZ0dnRha2R2dWt0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzMzMjkxMjAsImV4cCI6MjA0ODkwNTEyMH0.tuWJT4RCp3b7JHi6cdDogqgInetBHdTjSxhJQMBy5n4';
  var KEY = 'f27_sponsors_v2';
  var PAGE = '/clontarf-gaa/feile27/sponsors/';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function safeColour(c) { return /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : ''; }
  function dark(c) { var h = c.slice(1); if (h.length < 6) h = h.replace(/./g, '$&$&'); var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16); return (r * 299 + g * 587 + b * 114) / 1000 < 150; }
  var css = '.f27-sp{max-width:560px;margin:0 auto;padding:22px 16px 6px;text-align:center;clear:both;box-sizing:border-box}' +
    '.f27-sp *{box-sizing:border-box}' +
    '.f27-sp .t{font-family:Oswald,sans-serif;font-weight:600;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8A93A6;margin-bottom:10px}' +
    '.f27-sp .vw{line-height:0;font-size:0;position:relative;border-radius:14px;overflow:hidden;box-shadow:0 4px 14px rgba(27,35,51,.12);background:transparent}' +
    '.f27-sp .sl{display:none!important;text-decoration:none;color:inherit;margin:0;padding:0;border:0}.f27-sp .sl.on{display:block!important;animation:f27fade .45s ease}' +
    '@keyframes f27fade{from{opacity:0}to{opacity:1}}' +
    '.f27-sp .sl img.bn{display:block;vertical-align:top;margin:0;width:100%;aspect-ratio:5/1;object-fit:cover}' +
    '.f27-sp .lc{line-height:1.3;font-size:16px;display:flex;align-items:center;gap:12px;padding:12px;text-align:left;min-height:72px;background:#1e222b;color:#f1f4f8}' +
    '.f27-sp .lc.lt{color:#1B2333}' +
    '.f27-sp .lc .lg{flex:none;width:96px;height:48px;border-radius:8px;background:#fff;display:flex;align-items:center;justify-content:center;padding:4px;overflow:hidden}' +
    '.f27-sp .lc .lg img{max-width:100%;max-height:100%;object-fit:contain}' +
    '.f27-sp .lc b{display:block;font-family:Oswald,sans-serif;font-weight:600;font-size:17px;line-height:1.15}' +
    '.f27-sp .lc small{display:block;font-size:13px;opacity:.8;line-height:1.3}' +
    '.f27-sp .dots{display:flex;gap:6px;justify-content:center;margin:10px 0 2px}' +
    '.f27-sp .dots button{width:8px;height:8px;border-radius:50%;border:0;padding:0;background:#D5DAE5;cursor:pointer}.f27-sp .dots button.on{background:#ED1B2E}' +
    '.f27-sp a.all{display:inline-block;margin-top:10px;font-family:Oswald,sans-serif;font-weight:500;font-size:14px;letter-spacing:.04em;color:#1B3A6B;text-decoration:none;border:1px solid #E3E7F0;background:#fff;border-radius:999px;padding:6px 14px}' +
    '.f27-sp a.all:hover{border-color:#ED1B2E;color:#C6101F}';
  var timer = null;
  function slide(s) {
    var link = safeUrl(s.link_url), banner = safeUrl(s.banner_url), logo = safeUrl(s.logo_url), bg = safeColour(s.card_colour);
    var inner;
    if (s.card_style === 'banner' && banner) {
      inner = '<img class="bn" src="' + esc(banner) + '" alt="' + esc(s.name) + '">';
    } else {
      inner = '<div class="lc' + (bg && !dark(bg) ? ' lt' : '') + '"' + (bg ? ' style="background:' + bg + '"' : '') + '>' +
        (logo ? '<span class="lg"><img src="' + esc(logo) + '" alt=""></span>' : '') +
        '<span><b>' + esc(s.name) + '</b>' + (s.tagline ? '<small>' + esc(s.tagline) + '</small>' : '') + '</span></div>';
    }
    return link ? '<a class="sl" href="' + esc(link) + '" target="_blank" rel="noopener" aria-label="' + esc(s.name) + ' website">' + inner + '</a>'
      : '<div class="sl" aria-label="' + esc(s.name) + '">' + inner + '</div>';
  }
  function show(data) {
    var old = document.querySelector('.f27-sp');
    if (old) old.remove();
    if (timer) { clearInterval(timer); timer = null; }
    var rows = (data && data.sponsors) || [];
    if (!rows.length) return;
    var secs = Math.min(60, Math.max(2, Number(data.slide_secs) || 5));
    var box = document.createElement('section');
    box.className = 'f27-sp';
    box.setAttribute('aria-label', 'Our sponsors');
    var onSponsorsPage = location.pathname.indexOf(PAGE) === 0;
    box.innerHTML = '<div class="t">Thanks to our sponsors</div><div class="vw">' + rows.map(slide).join('') + '</div>' +
      (rows.length > 1 ? '<div class="dots">' + rows.map(function (_, i) { return '<button type="button" aria-label="Sponsor ' + (i + 1) + '"></button>'; }).join('') + '</div>' : '') +
      (onSponsorsPage ? '' : '<a class="all" href="' + PAGE + '">All our sponsors →</a>');
    var at = document.querySelector('body > footer') || document.querySelector('p.guides') || null;
    if (at) at.parentNode.insertBefore(box, at); else document.body.appendChild(box);
    var slides = box.querySelectorAll('.sl'), dots = box.querySelectorAll('.dots button');
    var i = Math.floor(Math.random() * slides.length);
    function go(n) {
      i = (n + slides.length) % slides.length;
      for (var k = 0; k < slides.length; k++) { slides[k].classList.toggle('on', k === i); if (dots[k]) dots[k].classList.toggle('on', k === i); }
    }
    function start() { if (timer) clearInterval(timer); if (slides.length > 1) timer = setInterval(function () { if (!document.hidden) go(i + 1); }, secs * 1000); }
    for (var d = 0; d < dots.length; d++) (function (n) { dots[n].addEventListener('click', function () { go(n); start(); }); })(d);
    go(i); start();
  }
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c) show(c); } catch (e) {}
  fetch(SB + '/rest/v1/rpc/feile_sponsors', { method: 'POST', cache: 'no-store', headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }, body: '{}' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) { try { localStorage.setItem(KEY, JSON.stringify(data || {})); } catch (e) {} show(data); })
    .catch(function () {});
  try { localStorage.removeItem('f27_sponsors'); } catch (e) {}
})();
