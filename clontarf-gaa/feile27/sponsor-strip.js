// Féile 2027 pages: "Thanks to our sponsors" logo row at the bottom (Ken
// 2026-12-17). Shows the sponsors listed in feile27/sponsors.json (show: true);
// shows nothing while there are none.
// Each logo opens the sponsor's own website. Nothing is counted here.
(function () {
  var KEY = 'f27_sponsors';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function safeColour(c) { return /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : ''; }
  var css = '.f27-sp{text-align:center;padding:22px 16px 6px;clear:both}' +
    '.f27-sp .t{font-family:Oswald,sans-serif;font-weight:600;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8A93A6;margin-bottom:10px}' +
    '.f27-sp .r{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}' +
    '.f27-sp a,.f27-sp span.l{width:108px;height:54px;border:1px solid #E3E7F0;border-radius:10px;background:#fff;display:flex;align-items:center;justify-content:center;padding:6px 10px;text-decoration:none;box-sizing:border-box}' +
    '.f27-sp img{max-width:100%;max-height:100%;object-fit:contain;display:block}' +
    '.f27-sp b{font-family:Oswald,sans-serif;font-weight:600;font-size:13px;color:#1B3A6B;line-height:1.1;text-transform:uppercase}';
  function show(rows) {
    var old = document.querySelector('.f27-sp');
    if (old) old.remove();
    if (!rows || !rows.length) return;
    var html = rows.map(function (s) {
      var link = safeUrl(s.link_url), logo = safeUrl(s.logo_url), bg = safeColour(s.card_colour);
      var inner = logo ? '<img src="' + esc(logo) + '" alt="' + esc(s.name) + '" loading="lazy">' : '<b>' + esc(s.name) + '</b>';
      var st = bg && logo ? ' style="background:' + bg + '"' : '';
      return link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener" title="' + esc(s.name) + '"' + st + '>' + inner + '</a>' : '<span class="l"' + st + '>' + inner + '</span>';
    }).join('');
    var box = document.createElement('section');
    box.className = 'f27-sp';
    box.setAttribute('aria-label', 'Our sponsors');
    box.innerHTML = '<div class="t">Thanks to our sponsors</div><div class="r">' + html + '</div>';
    var at = document.querySelector('body > footer') || document.querySelector('p.guides') || null;
    if (at) at.parentNode.insertBefore(box, at); else document.body.appendChild(box);
  }
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c) show(c); } catch (e) {}
  fetch('/clontarf-gaa/feile27/sponsors.json', { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) { return ((d && d.sponsors) || []).filter(function (s) { return s.show; }).map(function (s) { return { name: s.name, tagline: s.tagline, link_url: s.link_url, card_colour: s.card_colour, logo_url: s.logo ? location.origin + '/clontarf-gaa/feile27/' + s.logo : '' }; }); })
    .then(function (rows) { try { localStorage.setItem(KEY, JSON.stringify(rows || [])); } catch (e) {} show(rows); })
    .catch(function () {});
})();
