// node tools/drills-kit/record.js <N> <out.mp4>  Records every phase of play.html?game=N (phase title cards between phases
// are not added here) to a 1080x1920 tilted clip like the live ones. Branding env as check.js. Needs ffmpeg.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const [G, OUT] = process.argv.slice(2);
const play = path.resolve(__dirname, '../../website/drills/play.html');
const q = process.env.CLUB ? `&club=${process.env.CLUB}&name=${encodeURIComponent(process.env.NAME || '')}&c=${encodeURIComponent(process.env.C || '')}` : '';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`file://${play}?game=${G}${q}`);
  await p.waitForFunction(() => window.drillApi); await p.waitForTimeout(1500);
  await p.addStyleTag({ content: '.tabs,.ctl{display:none!important}.pw svg{transition:none!important}.hd{padding-top:26px}.hd b{font-size:28px}.hd img{width:60px;height:60px}.cap{margin:0 18px;height:118px}.cap div{font-size:21px}.cap small{font-size:16px}.ft{font-size:14px;padding:8px 22px 22px}' });
  await p.evaluate(() => { drillApi.stop(); document.getElementById('wrap').classList.add('tilt'); });
  const fps = 30, dir = `/tmp/drills/rec-${G}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  let i = 0;
  for (const ph of await p.evaluate(() => drillApi.phases)) {
    await p.evaluate((ph) => { drillApi.setPhase(ph); drillApi.stop(); }, ph);
    const n = Math.round((await p.evaluate(() => drillApi.duration())) * fps);
    for (let k = 0; k < n; k++, i++) { await p.evaluate((t) => drillApi.show(t), k / fps); await p.screenshot({ path: `${dir}/f${String(i).padStart(5, '0')}.png` }); }
  }
  await b.close(); console.log(i, 'frames; page errors:', errs);
  execSync(`ffmpeg -y -loglevel error -framerate ${fps} -i ${dir}/f%05d.png -vf "scale=1080:1920,tpad=stop_mode=clone:stop_duration=1,format=yuv420p" -c:v libx264 -crf 23 -movflags +faststart "${OUT}"`);
  console.log('wrote', OUT);
})();
