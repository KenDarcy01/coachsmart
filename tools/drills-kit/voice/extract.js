const { chromium } = require('playwright'); const fs = require('fs');
const ids = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file:///home/user/coachsmart/website/drills/play.html?game=0');
  const out = {};
  for (const id of ids) {
    await p.addScriptTag({ path: `/home/user/coachsmart/website/drills/engine-${id}.js` });
    out[id] = await p.evaluate((id) => {
      const E = window.DrillEngines[id]; const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); document.body.appendChild(svg);
      return { title: E.title, code: E.code, phases: E.phases.map((ph) => { const d = E.build(svg, { accent: '#87c232' }, ph.n); return { n: ph.n, label: ph.label, sub: ph.sub, steps: d.steps, stepStart: d.stepStart, dur: d.duration }; }) };
    }, id);
  }
  fs.writeFileSync('/tmp/vo/steps.json', JSON.stringify(out, null, 1)); await b.close();
})();
