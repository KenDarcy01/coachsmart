# Nightly game animation run

A scheduled task wakes the thread "Auto-animate new games nightly" at 2am Dublin time. Ken can also start it by hand
(Run now on the scheduled task, or by asking in that thread). Ken approved this 2026-12-12: games go live without his
review; he checks the morning summary and asks for fixes.

**Everything is done by hand in the session, on Ken's plan.** Never call a paid API: no `drill-anim` edge function,
no Fable/Claude API, no Gemini, no other paid service. Never create Supabase branches or anything that adds to a bill.

## 0. Before you start
- Read `website/drills/DRILL-RULES.md` (Ken's standing rules) and this file. The repo's `CLAUDE.md` has the git flow.
- `git fetch origin main` and work on your dev branch merged with main. Read `tools/drills-kit/nightly/state.json`.

## 1. Find the games
Prod Supabase `gyfporsbdftvtakdvukt`, read-only query (key column is `game_id`, NOT `id`):

```sql
select game_id, game_name, club_id, sport_id, created_at, game_image, game_images, game_video, game_link,
       game_code, game_age, game_setup, game_how_to_play, game_variations, game_teaching_points
from public.games
where is_active
  and coalesce(game_video, '') not like '%drills/play.html%'
  and (game_id > <baseline_game_id> or game_id = any(<queue>))
order by game_id;
```
Drop ids in `done` or `skip`. Do at most **5 games a run** (oldest first); the rest wait for the next run.
If there are none, update `last_run`, commit, and post a one-line "no new games" summary.

Skip (add to `skip` with a reason, report it) when: the game is not a drill or game (a plan, a document, a fitness
sheet), or there is no picture AND too little text to know the set-up. Never change `is_active`, never delete a game.

## 2. Study the original
- Download the original picture (`game_image`, and each `game_images[].url`) with curl and LOOK at it.
- Ken's rule: follow the ORIGINAL layout exactly (cones, grid, where each group starts). Read the text too.
- Club: `select club_name, primary_colour, secondary_colour, third_colour from clubs where club_id = <club_id>`; team
  colour = the first of those dark enough to read on white (same rule as play.html).
  Clontarf red `#e61e28` (red is Clontarf's primary, not blue), Dublin navy `#022E64`. No club = CoachSmart green `#87c232`.
- Code/sport: football, hurling, camogie, LGFA, soccer (`sport_id` 2), rugby (3). Hurling/camogie wording never says
  "kick", and never draw hurleys. Soccer: set `feet: true` and use `'pass'` moves along the ground.

## 3. Build the engine (drills kit)
- Write `tools/drills-kit/games/<N>.js` (see `kit.js` header for the spec; examples 457, 458, 459, 657).
  Canvas 760x960; `view` = square crop for the picture. Team = `'red'` (drawn in club colour), opposition `'white'`,
  coach `'coach'`, waiting/spare team `'grey'`. Multi-phase games use `phases: [{ n, label, sub, ...overrides }]`.
- Movement rules: receivers NEVER stop, they run through every catch; play is continuous; lots of passing and
  give-and-goes before a shot; never hand the ball to the opposition (they win it: tackle, interception); keep play
  inside the grid. Pictures: set-up only, NO arrows.
- `node tools/drills-kit/build.js <N>` writes `website/drills/engine-<N>.js`.
- Harder layouts (queues, lines, follow-your-pass): hand-write an engine like `engine-629.js` / `engine-634.js`.

## 4. Check it
- `node tools/drills-kit/check.js <N> 0 2 4 6 8` (add `CLUB=1 NAME='Clontarf GAA' C=#e61e28` for a club game):
  prints players closer than 58 px and saves frames to `/tmp/drills/`. LOOK at the frames (contact sheet with PIL).
  No page errors, no overlaps that matter, ball goes where the text says.
- `node tools/drills-kit/still.js <N> [phase] [accent]` -> `/tmp/drills/still-<N>.png` (1800 px picture). Look at it next to the original.
- `node tools/drills-kit/record.js <N> /tmp/drills/out/<slug>.mp4` (same env) -> 1080x1920 clip. Not needed to go live
  (the app plays `play.html` live) but copy it to `/mnt/project-files/coachsmart/animations/nightly/` for Ken.

## 5. Rewrite the text
CoachSmart wording, short bullet lines (`• `), matching the animation: `game_setup` (area, players, equipment),
`game_how_to_play` (one line per step, same order as the animation's steps), keep or tidy `game_variations` and
`game_teaching_points`. Keep the creator's meaning; fix only what is wrong or unclear.

## 6. Go live (two pushes, per CLAUDE.md)
1. Commit `website/drills/engine-<N>.js`, `website/drills/pictures/<N>-<slug>.png` (and phase pictures) and
   `tools/drills-kit/games/<N>.js`; merge to main with a descriptive `-m`; push. Wait until
   `curl -sI https://coachsmart.app/drills/pictures/<N>-<slug>.png` and `.../drills/engine-<N>.js` return 200.
2. Migration `supabase/migrations/<YYYYMMDDHHMMSS>_nightly_games_<ids>.sql`. The timestamp must sort AFTER the latest
   file on origin/main (other threads add migrations all day) and must not collide. NEVER rename a migration once pushed.
   ```sql
   update public.games set game_link = coalesce(game_link, game_video),   -- keeps any YouTube link
     game_image = 'https://coachsmart.app/drills/pictures/<N>-<slug>.png',
     game_images = '[]'::jsonb,   -- or jsonb_build_array(jsonb_build_object('url',..,'label','Phase 1: ..','w',1800,'h',1800), ..)
     game_video = 'https://coachsmart.app/drills/play.html?game=<N>',
     game_setup = $t$...$t$, game_how_to_play = $t$...$t$, game_variations = $t$...$t$
   where game_id = <N>;
   select public.game_image_to_storage_wake(<N>);
   ```
   Merge to main and push; the Supabase workflow applies it. Then check with a read-only query that `game_video` is set.
3. Update `state.json`: `last_run` (UTC ISO time), add each game to `done` (`"<N>": "<date> <name>"`), remove it from
   `queue`. Commit and push to main with the run (tools/** triggers no deploy).

4. Voiceover (only if `website/drills/voice/settings.json` has `"record_new": true`): follow
   `tools/drills-kit/voice/README.md` "Voice for a new game".

## 7. Report
One short message to Ken in the thread (he reads on his phone): games done with a link each
(`https://coachsmart.app/drills/play.html?game=<N>`), the new picture inline (attach the PNGs from
`/mnt/project-files/coachsmart/animations/nightly/`), anything skipped and why, how many are still waiting.
Plain sentences, no file paths.
