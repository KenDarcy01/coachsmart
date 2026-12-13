// Writes website/s/<club>/index.html for every club: the shared session plan
// page (website/s/index.html) with link-preview tags that show only
// "A <club> session plan" and the club crest, never the plan (Ken 2026-12-13).
// Links are coachsmart.app/s/<club>?k=<token>; /s/0 (no club) gets the plain page.
// Run by the Firebase deploy workflow before it deploys.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const FN = 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/plan-share?clubs=1';
const tpl = readFileSync('website/s/index.html', 'utf8');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const r = await fetch(FN).catch(() => null);
if (!r || !r.ok) { console.log('plan-share clubs failed', r?.status, '- keeping the generic page only'); process.exit(0); }
const clubs = await r.json();
let n = 0;
for (const c of clubs) {
  if (!Number.isInteger(c.id) || !c.name) continue;
  const title = `A ${c.name} session plan`;
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="Open it to see the session">`,
    `<meta property="og:image" content="${esc(c.crest)}">`,
  ].join('\n');
  mkdirSync(`website/s/${c.id}`, { recursive: true });
  writeFileSync(`website/s/${c.id}/index.html`, tpl.replace(/<!--OG-->[\s\S]*?<!--\/OG-->/, tags));
  n++;
}
console.log(`Wrote ${n} session plan preview pages`);
