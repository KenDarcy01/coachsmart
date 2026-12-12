// node tools/drills-kit/videos-job.js [--plan]
// Makes the downloadable drill videos (run by .github/workflows/drill-videos.yml every 15 minutes).
// Wanted: every active animated game (games.game_video -> drills/play.html?game=<engine>) in
//   - club games: the home club's colours and each club it is shared with (game_clubs);
//   - public games: CoachSmart green and every club someone has as their default club;
//   - plus anything coaches asked for (drill_video_requests not done).
// A video is made again when its engine, the player, the look (video.js VERSION) or the club's
// name/colours change (drill_videos.hash). Requests go first, then missing, then out of date.
// Env: SUPABASE_URL, SUPABASE_SERVICE_KEY; BUDGET_MIN (default 300) stops starting new videos
// after that many minutes; WORKERS (default 3). --plan only prints the work list (writes todo=N
// to $GITHUB_OUTPUT), without a browser.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');

const URL_ = process.env.SUPABASE_URL || 'https://gyfporsbdftvtakdvukt.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_KEY;
const PLAN = process.argv.includes('--plan');
const BUDGET = (+process.env.BUDGET_MIN || 300) * 60000;
const WORKERS = +process.env.WORKERS || 3;
const DRILLS = path.resolve(__dirname, '../../website/drills');
const VERSION = 1; // keep in step with video.js VERSION (read below when not planning)

if (!KEY) { console.error('SUPABASE_SERVICE_KEY missing'); process.exit(1); }
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };

async function rest(q, opt = {}) {
  const r = await fetch(`${URL_}/rest/v1/${q}`, { ...opt, headers: { ...H, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  if (!r.ok) throw new Error(`${q.split('?')[0]} ${r.status} ${await r.text()}`);
  return r.status === 204 || r.headers.get('content-length') === '0' ? null : r.json().catch(() => null);
}
async function all(q) { // page past the 1000-row cap
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${URL_}/rest/v1/${q}`, { headers: { ...H, Range: `${from}-${from + 999}` } });
    if (!r.ok) throw new Error(`${q.split('?')[0]} ${r.status} ${await r.text()}`);
    const rows = await r.json(); out.push(...rows); if (rows.length < 1000) return out;
  }
}

const sha = (s) => crypto.createHash('sha1').update(s).digest('hex');
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const engineOf = (url) => { const m = /drills\/play\.html\?(?:.*&)?game=(\d+)/.exec(url || ''); return m ? m[1] : null; };

async function plan() {
  const [games, shares, users, clubs, have, reqs] = await Promise.all([
    all('games?select=game_id,game_name,club_id,game_video,is_active&game_video=like.*drills/play.html*'),
    all('game_clubs?select=game_id,club_id'),
    all('users?select=default_club&default_club=not.is.null'),
    all('clubs?select=club_id,club_name,primary_colour,secondary_colour,third_colour'),
    all('drill_videos?select=game_id,brand,hash'),
    all('drill_video_requests?select=id,game_id,brand&done_at=is.null&failed=is.null'),
  ]);
  const clubById = new Map(clubs.map((c) => [c.club_id, c]));
  const defaults = [...new Set(users.map((u) => u.default_club))].filter((c) => clubById.has(c));
  const haveHash = new Map(have.map((v) => [`${v.game_id}|${v.brand}`, v.hash]));
  const player = read(path.join(DRILLS, 'play.html')) + read(path.join(__dirname, 'video.js'));
  const brandOf = (b) => {
    if (b === 'cs') return {};
    const c = clubById.get(+b.replace('club-', '')); if (!c) return null;
    return { club: c.club_id, name: c.club_name || '', c: c.primary_colour || '', c2: c.secondary_colour || '', c3: c.third_colour || '' };
  };
  const gameById = new Map(games.map((g) => [g.game_id, g]));
  const want = new Map(); // key -> task
  const add = (g, b, why) => {
    const k = `${g.game_id}|${b}`; if (want.has(k)) { if (why === 'request') want.get(k).why = 'request'; return; }
    const eng = engineOf(g.game_video); const src = eng && read(path.join(DRILLS, `engine-${eng}.js`));
    const brand = brandOf(b); if (!src || !brand) return;
    const hash = sha([VERSION, src, player, JSON.stringify(brand)].join('\n'));
    const old = haveHash.get(k);
    if (old === hash && why !== 'request') return;
    want.set(k, { game: g.game_id, engine: eng, name: g.game_name, brandKey: b, brand, hash, why: old === hash ? 'request' : why === 'request' ? 'request' : old ? 'stale' : 'missing', ready: old === hash });
  };
  for (const g of games) {
    if (!g.is_active) continue;
    if (g.club_id) { add(g, `club-${g.club_id}`, 'want'); shares.filter((s) => s.game_id === g.game_id).forEach((s) => add(g, `club-${s.club_id}`, 'want')); }
    else { add(g, 'cs', 'want'); defaults.forEach((c) => add(g, `club-${c}`, 'want')); }
  }
  for (const r of reqs) { const g = gameById.get(r.game_id); if (g) add(g, r.brand, 'request'); }
  const order = { request: 0, missing: 1, stale: 2 };
  const tasks = [...want.values()].sort((a, b) => order[a.why] - order[b.why] || a.game - b.game);
  return { tasks, reqs };
}

async function upload(objPath, file) {
  const r = await fetch(`${URL_}/storage/v1/object/drill-videos/${objPath}`, {
    method: 'POST', headers: { ...H, 'Content-Type': 'video/mp4', 'x-upsert': 'true', 'cache-control': 'max-age=300' }, body: fs.readFileSync(file),
  });
  if (!r.ok) throw new Error(`upload ${objPath} ${r.status} ${await r.text()}`);
}

async function notify(ids) {
  if (!ids.length) return;
  const r = await fetch(`${URL_}/functions/v1/drill-video`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'notify', ids }) });
  console.log('  notify', ids.join(','), r.status, (await r.text()).slice(0, 200));
}

(async () => {
  const t0 = Date.now();
  const { tasks, reqs } = await plan();
  const count = (w) => tasks.filter((t) => t.why === w).length;
  console.log(`work: ${tasks.length} (requests ${count('request')}, missing ${count('missing')}, out of date ${count('stale')})`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `todo=${tasks.length}\n`);
  if (PLAN) { tasks.slice(0, 40).forEach((t) => console.log(' ', t.why, t.game, t.brandKey, t.name)); return; }
  if (!tasks.length) return;

  const { makeVideo, VERSION: V } = require('./video.js');
  if (V !== VERSION) throw new Error('VERSION in video.js and videos-job.js differ');
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dv-'));
  const reqIds = (t) => reqs.filter((r) => r.game_id === t.game && r.brand === t.brandKey).map((r) => r.id);
  let made = 0, failed = 0;
  const worker = async () => {
    for (;;) {
      if (Date.now() - t0 > BUDGET) return;
      const t = tasks.shift(); if (!t) return;
      const ids = reqIds(t);
      if (t.ready) { await notify(ids); continue; } // made by an earlier run, only the push was left
      const out = path.join(tmp, `${t.game}-${t.brandKey}.mp4`); const s = Date.now();
      try {
        const r = await makeVideo(t.engine, out, t.brand, browser);
        const objPath = `${t.game}/${t.brandKey}.mp4`;
        await upload(objPath, out);
        await rest('drill_videos?on_conflict=game_id,brand', {
          method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ game_id: t.game, brand: t.brandKey, path: objPath, hash: t.hash, bytes: fs.statSync(out).size, seconds: Math.round(r.seconds * 10) / 10, made_at: new Date().toISOString() }),
        });
        made++; console.log(`made ${t.game} ${t.brandKey} (${t.why}) ${r.seconds.toFixed(0)}s video in ${((Date.now() - s) / 1000).toFixed(0)}s, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
        fs.rmSync(out, { force: true });
        await notify(ids);
      } catch (e) {
        failed++; console.error(`FAILED ${t.game} ${t.brandKey}: ${e.message}`);
        if (ids.length) await rest(`drill_video_requests?id=in.(${ids.join(',')})`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ failed: String(e.message).slice(0, 300) }) }).catch(() => {});
      }
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, worker));
  await browser.close();
  console.log(`done: made ${made}, failed ${failed}, left ${tasks.length}, ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  if (failed) process.exitCode = 1;
})().catch((e) => { console.error(e); process.exit(1); });
