// node tools/drills-kit/check.js <N> [t1 t2 ...]  Prints player pairs closer than 58px and saves frames to /tmp/drills/N-tT.png.
// Branding: CLUB=<id> NAME='Clontarf GAA' C=#e61e28 (no CLUB = CoachSmart green). Needs Playwright (preinstalled in cloud sessions).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const G = process.argv[2], ts = process.argv.slice(3).map(Number);
const play = path.resolve(__dirname, '../../website/drills/play.html');
const q = process.env.CLUB ? `&club=${process.env.CLUB}&name=${encodeURIComponent(process.env.NAME || '')}&c=${encodeURIComponent(process.env.C || '')}` : '';
(async () => {
  fs.mkdirSync('/tmp/drills', { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`file://${play}?game=${G}${q}`);
  await p.waitForFunction(() => window.drillApi); await p.waitForTimeout(1200);
  await p.evaluate(() => drillApi.stop());
  for (const ph of await p.evaluate(() => drillApi.phases)) {
    const ov = await p.evaluate(([G, ph]) => { const E = DrillEngines[G], ids = Object.keys(E.players), out = {}; drillApi.setPhase(ph); const dur = drillApi.duration();
      for (let t = 0; t <= dur; t += 0.05) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        const a = E.posAt(ids[i], t, ph), c = E.posAt(ids[j], t, ph), d = Math.hypot(a.x - c.x, a.y - c.y);
        if (d < 58) { const k = ids[i] + '-' + ids[j]; const o = (out[k] = out[k] || [t, t, d]); o[1] = t; o[2] = Math.min(o[2], d); } }
      return Object.entries(out).map(([k, [a, z, d]]) => `phase ${ph} ${k} ${a.toFixed(2)}-${z.toFixed(2)} min ${d.toFixed(0)}`); }, [G, ph]);
    console.log(ov.length ? ov.join('\n') : `phase ${ph}: no overlaps`);
    for (const t of ts) { await p.evaluate((t) => drillApi.show(t), t); await p.screenshot({ path: `/tmp/drills/${G}-p${ph}-t${t}.png` }); }
  }
  console.log('page errors:', errs); await b.close();
})();
