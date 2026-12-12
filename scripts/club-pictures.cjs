// Per-club game pictures from a game's animation engine (Ken 2026-12-12, "picture set per club").
// A game shared with several clubs keeps one engine (website/drills/engine-<game>.js); each club's
// pictures are the engine's set-up frame (t = 0, no arrows) in that club's colour.
//
//   node scripts/club-pictures.cjs <game> <accent> <outdir> [slug]
//
// accent = the club colour play.html would pick: the first of primary/secondary/third colour
// dark enough to read on white (luminance < 0.35). Writes <outdir>/<slug>-p<n>.png per phase
// (1440 px wide) and <outdir>/<slug>.png, the cover: one phase alone, or every phase side by side.
// Then: push the PNGs to website/drills/pictures/clubs/, and a migration sets the
// game_clubs row (or the game's own columns for the home club) and calls game_image_to_storage_wake.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const [game, accent, outdir, slugArg] = process.argv.slice(2);
if (!/^\d+$/.test(game || '') || !/^#[0-9a-f]{6}$/i.test(accent || '') || !outdir) {
  console.error('usage: node scripts/club-pictures.cjs <game> <#accent> <outdir> [slug]');
  process.exit(1);
}
const slug = slugArg || `${game}`;
const engine = path.join(__dirname, '..', 'website', 'drills', `engine-${game}.js`);
fs.mkdirSync(outdir, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 2.4 });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.setContent(`<html><head><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700;800&display=swap" rel="stylesheet">
    <style>body{margin:0;font-family:'DM Sans',sans-serif}svg{display:block;width:600px}</style></head><body><svg id="s"></svg></body></html>`);
  await p.addScriptTag({ path: engine });
  await p.waitForTimeout(800);
  const phases = await p.evaluate((g) => window.DrillEngines[g].phases.map((x) => ({ n: x.n, label: x.label, sub: x.sub })), game);
  const shots = [];
  for (const ph of phases) {
    const size = await p.evaluate(([g, n, acc]) => {
      const svg = document.getElementById('s');
      const r = window.DrillEngines[g].build(svg, { accent: acc }, n, { still: true });
      if (r && r.renderAt) r.renderAt(0);
      const vb = (svg.getAttribute('viewBox') || '0 0 600 600').split(/\s+/).map(Number);
      svg.style.height = `${(600 * vb[3]) / vb[2]}px`;
      return { w: vb[2], h: vb[3] };
    }, [game, ph.n, accent]);
    await p.setViewportSize({ width: 600, height: Math.round((600 * size.h) / size.w) });
    await p.waitForTimeout(250);
    const file = path.join(outdir, `${slug}-p${ph.n}.png`);
    await p.screenshot({ path: file });
    shots.push(file);
  }
  // Cover: the only phase, or all phases side by side on the pitch green.
  const cover = path.join(outdir, `${slug}.png`);
  if (shots.length === 1) fs.copyFileSync(shots[0], cover);
  else {
    const imgs = shots.map((f) => `<img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}">`).join('');
    const w = 320 * shots.length + 16 * (shots.length + 1);
    await p.setViewportSize({ width: w, height: 600 });
    await p.setContent(`<html><body style="margin:0"><div id="c" style="display:inline-flex;gap:16px;padding:16px;background:#2E7D32">${imgs}</div>
      <style>img{width:320px;display:block}</style></body></html>`);
    await p.waitForTimeout(300);
    await (await p.$('#c')).screenshot({ path: cover });
  }
  console.log(JSON.stringify({ game, accent, phases: phases.map((x) => x.label), files: [cover, ...shots], errors: errs }));
  await b.close();
})();
