// node tools/drills-kit/video.js <game> <out.mp4> [brand.json]
// Records the downloadable video of a game: a title card, then every phase (with a "Phase N" card
// before each phase when there are several), as a 1080x1920 tilted clip like the live ones.
// Brand JSON: {"club":1,"name":"Clontarf GAA","c":"#e61e28","c2":"#ffffff","c3":"#0357a3"};
// leave it out (or {}) for CoachSmart green. Frames are piped straight into ffmpeg (no PNG files).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const VERSION = 1; // bump when the look of the video changes, so every clip is made again
const FPS = 30, CARD = 3, HOLD = 1;

async function makeVideo(game, out, brand = {}, browser) {
  const own = !browser; if (own) browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const q = new URLSearchParams({ game: String(game) });
  if (brand.club) { q.set('club', brand.club); q.set('name', brand.name || ''); ['c', 'c2', 'c3'].forEach((k) => brand[k] && q.set(k, brand[k])); }
  const play = path.resolve(__dirname, '../../website/drills/play.html');
  await p.goto(`file://${play}?${q}`);
  await p.waitForFunction(() => window.drillApi, null, { timeout: 30000 });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForFunction(() => { const i = document.getElementById('crest'); return i.complete; }, null, { timeout: 15000 }).catch(() => {});
  await p.addStyleTag({ content: `.tabs,.ctl{display:none!important}.pw svg{transition:none!important}.hd{padding-top:26px}.hd b{font-size:28px}.hd img{width:60px;height:60px}.cap{margin:0 18px;height:118px}.cap div{font-size:21px}.cap small{font-size:16px}.ft{font-size:14px;padding:8px 22px 22px}
#vcard{position:fixed;inset:0;background:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 36px;z-index:9}
#vcard.on{display:flex}#vcard img.cr{width:150px;height:150px;object-fit:contain;margin-bottom:34px}#vcard img.cr.cs{border-radius:30px;width:120px;height:120px}
#vcard .big{font-size:56px;font-weight:700;color:var(--acc);line-height:1.05}#vcard .big.ph{font-size:64px}
#vcard .rule{width:70px;height:6px;border-radius:3px;background:#14181b;margin:22px 0}
#vcard .sub{font-size:28px;font-weight:700;line-height:1.2}#vcard .small{font-size:19px;color:#6b7078;margin-top:10px}
#vcard .dots{display:flex;gap:10px;margin-top:40px}#vcard .dots s{display:block;width:40px;height:8px;border-radius:4px;background:#dfe3ea}#vcard .dots s.on{background:var(--acc)}
#vcard .made{position:absolute;bottom:26px;display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600}#vcard .made img{width:22px;height:22px;border-radius:5px}` });
  const info = await p.evaluate((game) => {
    drillApi.stop(); document.getElementById('wrap').classList.add('tilt');
    const E = window.DrillEngines[game], cr = document.getElementById('crest');
    const c = document.createElement('div'); c.id = 'vcard'; document.body.appendChild(c);
    window.vcard = (html) => { c.innerHTML = html; c.classList.toggle('on', !!html); };
    return { title: E.title, code: E.code || '', phases: E.phases.map((x) => ({ n: x.n, sub: x.sub || '' })), crest: cr.src, cs: cr.className === 'cs' };
  }, String(game));
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const crestImg = `<img class="cr${info.cs ? ' cs' : ''}" src="${info.crest}">`;
  const made = '<div class="made"><img src="cs.png">Made with CoachSmart</div>';
  const multi = info.phases.length > 1;
  const titleCard = `${crestImg}<div class="big">${esc(info.title)}</div><div class="rule"></div>`
    + `<div class="sub">${multi ? `${info.phases.length} phases` : esc(info.phases[0].sub)}</div>`
    + `<div class="small">${esc([info.code, brand.club ? brand.name : ''].filter(Boolean).join(' · '))}</div>${made}`;
  const phaseCard = (ph, i) => `${crestImg}<div class="big ph">Phase ${i + 1}</div><div class="rule"></div>`
    + `<div class="sub">${esc(ph.sub.replace(/^Phase\s*\d+\s*[·:-]\s*/i, ''))}</div><div class="small">${esc(info.title)}</div>`
    + `<div class="dots">${info.phases.map((_, k) => `<s class="${k <= i ? 'on' : ''}"></s>`).join('')}</div>${made}`;

  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=1080:1920,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', (c) => (c ? no(new Error('ffmpeg exit ' + c)) : ok())));
  const write = (buf) => new Promise((ok) => (ff.stdin.write(buf) ? ok() : ff.stdin.once('drain', ok)));
  const shot = () => p.screenshot({ type: 'jpeg', quality: 88 });
  let frames = 0;
  const hold = async (buf, secs) => { for (let k = 0; k < Math.round(secs * FPS); k++, frames++) await write(buf); };

  await p.evaluate((h) => vcard(h), titleCard); await p.waitForTimeout(300); await hold(await shot(), CARD);
  for (let i = 0; i < info.phases.length; i++) {
    const ph = info.phases[i];
    if (multi) { await p.evaluate((h) => vcard(h), phaseCard(ph, i)); await p.waitForTimeout(150); await hold(await shot(), CARD); }
    await p.evaluate((n) => { vcard(''); drillApi.setPhase(n); drillApi.stop(); }, ph.n);
    const n = Math.round((await p.evaluate(() => drillApi.duration())) * FPS);
    let last;
    for (let k = 0; k < n; k++, frames++) { await p.evaluate((t) => drillApi.show(t), k / FPS); last = await shot(); await write(last); }
    if (last) await hold(last, HOLD);
  }
  ff.stdin.end(); await done; await p.close(); if (own) await browser.close();
  if (errs.length) throw new Error('page errors: ' + errs.join('; '));
  return { frames, seconds: frames / FPS };
}

module.exports = { makeVideo, VERSION };

if (require.main === module) {
  const [G, OUT, B] = process.argv.slice(2);
  const t0 = Date.now();
  makeVideo(G, OUT, B ? JSON.parse(B) : {}).then((r) => console.log('wrote', OUT, r, ((Date.now() - t0) / 1000).toFixed(0) + 's'))
    .catch((e) => { console.error(e); process.exit(1); });
}
