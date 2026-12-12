// node tools/drills-kit/still.js <N> [phase] [accent]  ->  /tmp/drills/still-N[-pP].png, 1800x1800 set-up picture (no arrows).
// accent: club colour, default CoachSmart green #87c232 (no-club games). Clontarf #e61e28, Dublin #022E64.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [G, ph = '1', acc = '#87c232'] = process.argv.slice(2);
(async () => {
  fs.mkdirSync('/tmp/drills', { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 3 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.setContent('<html><head><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&display=swap" rel="stylesheet"><style>body{margin:0}svg{width:600px;height:600px;display:block}</style></head><body><svg id="s"></svg></body></html>');
  await p.addScriptTag({ path: path.resolve(__dirname, `../../website/drills/engine-${G}.js`) });
  await p.waitForTimeout(800);
  await p.evaluate(([G, ph, acc]) => DrillEngines[G].build(document.getElementById('s'), { accent: acc }, +ph, { still: true, square: true }), [G, ph, acc]);
  await p.waitForTimeout(300);
  const out = `/tmp/drills/still-${G}${ph === '1' ? '' : '-p' + ph}.png`;
  await p.screenshot({ path: out }); console.log(out, errs); await b.close();
})();
