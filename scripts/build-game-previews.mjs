// Writes website/g/<id>/index.html for every active game: the shared-link page
// (website/g/index.html) with that game's link-preview tags, so WhatsApp and
// Messages show a card. Public games: name, first set-up line, picture.
// Club games: only "A <club> drill" and the crest (Ken 2026-12-11).
// Run by the Firebase deploy workflow before it deploys (and nightly).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const FN = 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/game-share?list=1';
const tpl = readFileSync('website/g/index.html', 'utf8');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const r = await fetch(FN);
if (!r.ok) { console.log('game-share list failed', r.status, '- keeping the generic page only'); process.exit(0); }
const games = await r.json();
let n = 0;
for (const g of games) {
  if (!Number.isInteger(g.id)) continue;
  const tags = [
    `<title>${esc(g.title)}</title>`,
    `<meta property="og:title" content="${esc(g.title)}">`,
    `<meta property="og:description" content="${esc(g.description || 'A drill on CoachSmart')}">`,
    `<meta property="og:url" content="https://coachsmart.app/g/${g.id}">`,
    g.image ? `<meta property="og:image" content="${esc(g.image)}">` : '',
  ].join('\n');
  const html = tpl.replace(/<!--OG-->[\s\S]*?<!--\/OG-->/, tags);
  mkdirSync(`website/g/${g.id}`, { recursive: true });
  writeFileSync(`website/g/${g.id}/index.html`, html);
  n++;
}
console.log(`Wrote ${n} game preview pages`);
