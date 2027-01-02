# Uploaded session plans: hourly build run

Ken approved 2026-12-13 (thread "Turn uploaded session docs into branded plans"). Coaches upload photos or a
document of their session plan in v3 (Coaching > Plans > Upload a plan, or an event's Session plan > Upload my
plan). Scheduled tasks wake a thread every 10 minutes from 07:05 to 23:55 Dublin time (Ken 2027-01-01: the :05 task
plus five more at :15 to :55, because one task can't run more often than hourly); the thread follows this file.

**Everything is done by hand in the session, on Ken's Max plan.** Never call a paid API (no drill-anim, Fable,
Claude API, Gemini, import-games, diagram-to-drawio). Never create Supabase branches or anything that adds to a bill.
The model is Ken's Dublin Minor 13 Dec plan (games with phases split, pictures, animations, club branding).

## 0. Start
- Read `website/drills/DRILL-RULES.md`, `tools/drills-kit/NIGHTLY.md` (how a game is built and checked) and this file.
- `git fetch origin main`; work on your dev branch merged with main.

## 1. Claim (Supabase connector, project gyfporsbdftvtakdvukt)
```sql
select id, kind, game_id, user_id, team_id, club_id, event_id, files, note, fix_note, redo_count, plan_id, new_game_ids, worker_token
from public.plan_worker_claim(2);
```
- Nothing back: stop. No commit, no message (empty runs must stay cheap).
- At most 2 uploads a run. Rows a crashed run left over 3 hours ago come back by themselves.
- Context: `select team_name, club_id from teams where team_id=..`; club colours
  `select club_name, primary_colour, secondary_colour, third_colour from clubs where club_id=..`;
  event `select event_title, event_date_time, location_name from events where event_id=..`
  (event_date_time is Irish clock time labelled UTC); the team's code(s) from `club_code_link`/`event_codes`.

## 2. Read the files
`tools/plan-import/fetch.sh <id> <worker_token> /tmp/plan-<id>` (signed links, 1 hour). LOOK at every photo / page.
Word/PowerPoint: unzip or `soffice --headless --convert-to pdf`, then render pages to PNG and look. Read the
coach's `note` and, on a redo, `fix_note` (what they want fixed; the previous plan is `plan_id`, games `new_game_ids`).

Not a session plan, or unreadable: `select public.plan_worker_fail(<id>, '<one plain sentence for the coach>');`
Inappropriate (offensive, explicit, abusive, or nothing to do with coaching, e.g. photos of people):
`select public.plan_worker_fail(<id>, '<neutral sentence, e.g. This upload isn''t a coaching plan, so we couldn''t use it.>', 'inappropriate');`
Never describe the content back to the coach and never open/keep it beyond what's needed to judge it. Every refusal
emails Ken (coach, team, reason); inappropriate files are deleted at once; refusals count towards the weekly limit
and 3 refusals in 7 days pause the coach's uploads (Ken 2026-12-13).
New games from an upload go live PRIVATE to the coach (games.private_to) until they edit one, use it in a plan or
tap "Add to club library" (rpc game_release).
(e.g. "The photos were too blurry to read. Try again in good light, one page per photo."). It does not count
towards their limit. Then go to the next upload.

Progress for the coach's waiting card (do this as you go):
```sql
select public.plan_worker_progress(<id>, 'building', '{"step":"building","blocks":5,"games":3,"reused":1,"new":2}'::jsonb, now() + interval '40 minutes', '<plan title>');
```

## 3. Games: reuse first
For each drill block, look for the same game in the club's and the public library before making one:
```sql
select game_id, game_name, club_id, left(game_how_to_play, 200), game_video
from games where is_active and (club_id is null or club_id = <club_id>) and game_name ilike '%<word>%';
```
Reuse when it really is the same drill (same set-up and aim). Otherwise make a new game. **At most 6 new games per
plan**: more drills than that become text-only blocks with a flag.

Warm-up, cool-down, chat, water breaks, a match/scrimmage with team selection: plan blocks only, never games.
**Never put player names in a game, in drill text, in runs.md or in git.** A team selection goes ONLY in `plan_json.lineup` (see below).

## 4. New games (as in NIGHTLY.md, steps 2 to 6)
1. Create it hidden under the team's club, created by the coach:
   ```sql
   select public.plan_worker_add_game(<id>, $j${"game_name":"...","game_age":["U14"],"game_code":["Football"],
     "game_skill":["Passing"],"game_type":["Drill"],"game_setup":"...","game_how_to_play":"...",
     "game_variations":"...","game_teaching_points":"..."}$j$::jsonb);
   ```
   It returns the game_id (a redo with the same name gets the same game back).
2. Engine `tools/drills-kit/games/<game_id>.js` (phases when the coach's plan has progressions), build, check.js,
   still.js, look at frames next to the original. Club colour v white, receivers never stop, no hurleys, no arrows
   on pictures, follow the coach's layout.
3. Commit engine + pictures (`website/drills/engine-<N>.js`, `website/drills/pictures/<N>-<slug>.png` and phase
   pictures) and merge to main; wait for 200 on both URLs.
4. Point the game at them (this also moves the pictures into storage):
   ```sql
   select public.plan_worker_update_game(<id>, <game_id>, $j${"game_image":"https://coachsmart.app/drills/pictures/<N>-<slug>.png",
     "game_images":[{"url":"...p1.png","label":"Phase 1: ...","w":1800,"h":1800}],
     "game_video":"https://coachsmart.app/drills/play.html?game=<N>"}$j$::jsonb);
   ```
   Wait a minute, then read `game_image` back (it becomes a storage URL) for the plan.
The games stay hidden until the coach taps "Looks good, save".

## 5. The plan
Build `plan_json` in generate-session-plan's shape (example: migration `20261210220000_dublin_minor_session_plan.sql`):
`session_title` (short, ~30 chars), `session_objective`, `total_duration_mins`, `pre_session`, `warm_up`,
`drills[]` (`game_id`, `game_name`, `duration_mins`, `setup`, `description` numbered steps, `coaching_points[]`,
`variation`, `game_image` = the game's storage picture, `game_video`), `cool_down`, `post_session`,
`station_setup` null. Keep the coach's times and order.
Always add `team_name`, `event_code` (e.g. "Camogie"), `event_type` ("Training") and, when the doc or event gives
one, `date_time` ("2026-12-11T20:10:00", Irish clock time): the PDF uses them for its header and clock times when
the upload has no event. A reused multi-phase game: copy the game's CURRENT text (all phases) and add
`game_images` ([{url,label}] from games.game_images) so the PDF shows every phase picture.
Use the coach's words, tidied; hurling/camogie never says "kick".
Leave out `player_count` and `coach_count` (Ken 2026-12-13: they only show once the plan is on an event).

**Plans are generic (Ken 2026-12-13): leave out coach names.** "11.30 - <coach>", "Led by <coach> and <coach>" and
the like: drop them (the coach sends who-runs-what on WhatsApp). Keep the activity, the times and the order.

**Multi-phase games:** every phase gets its own picture (`game_images`, one per phase, label "Phase N: title";
set `stillAt` on later phases in the spec so each still differs) and How to play written as "Phase N: title"
lines with steps numbered from 1 under each.

**Match with a team selection (Ken 2026-12-13).** When the doc or a photo picks sides for a match, add
`plan_json.lineup` and the PDF draws a line-up page at the end (names on a pitch, A4 and phone):
```
"lineup": {"title": "Match: Black v Red", "team_id": <plan_imports.team_id>, "pairs": true,
  "teams": [{"name": "Black", "colour": "#14181b", "aim": "work it out and get through a gate", "gk": "<name>",
             "players": ["<name>", ...]},
            {"name": "Red", "colour": "#d62828", "aim": "score in <gk>'s goal", "gk": "<name>", "players": [...]}],
  "notes": ["5 sliotars each goalkeeper. Pairs mark each other.", "Rotate in: <name>."]}
```
- Copy names exactly as written (first name + initial as on the sheet); a name you can't read: best guess + "?".
- `pairs: true` when the sheet lists markers side by side (player i of side 1 marks player i of side 2), in
  the sheet's order; else `false`. Colours: the bib/side colours the coach names, else black and red.
- The match stays a drill block too (rules, minutes, no names): description ends "Line-up on the last page."
- Shared plan links leave the line-up out unless the team is 18+ (`teams.team_juvenile = false`); the coach
  sees why in the Share as a link sheet. Names never go anywhere else (games, drill text, runs.md, git).
No redo: the v3 check screen no longer offers "send it back" (Ken 2026-12-13); coaches change a saved plan with the
usual session plan edit. Old redo rows (`fix_note`) can still come through the claim.

Flags: anything you had to guess, one short sentence each, on the game it belongs to:
`[{"game_id":1234,"text":"Your photo was hard to read here. We took the middle box as a 3 v 2."}]`
(no game_id = shown at the top).

```sql
select public.plan_worker_finish(<id>, $p${...plan_json...}$p$::jsonb, $f$[...flags...]$f$::jsonb);
```
Since Ken 2026-12-13 this puts it LIVE at once (plan active, on its event if any; new games active in the club
library), marks the upload saved and pushes "Your plan is ready". There is no check step any more, so flags are not
shown to the coach: put anything you had to guess as a short line in the drill's own text instead.
Check the branded PDF renders: the coach's check screen has "See the PDF" (generate-session-plan-pdf, plan_id).

## 6. After the run
- Commit `tools/plan-import/runs.md` (one line per upload: date, id, club, title, games reused/new, minutes).
  Never write the coach's plan text, names or notes into git (the repo is public).
- One short message in the thread for Ken: which clubs/teams, the plan titles, new games with a
  `https://coachsmart.app/drills/play.html?game=<N>` link each and one picture inline, any failures and why.

## Game documents (`kind = 'games'`)
Added 2026-12-13 (thread "Remove sketch option from Add Game"): v3 Add Game / Drill has "Upload a document". The
coach sends one PDF, Word or PowerPoint file of games or drills (no event, no plan). It comes through the same
claim: check `kind` (`select kind from plan_imports where id=<id>`; `plan_worker_claim` returns it too).
- Steps 0 to 4 as above, but every game or drill in the document is a game (no plan blocks, no warm-up/cool-down
  unless the document presents them as games). Reuse check (step 3) still applies: a game that is already in the
  club/public library is not made again; say so in a flag instead (no game_id, "Rondo 4 v 1 is already in your
  library."). **At most 6 new games per document**; list any you left out in a flag.
- Progress: `plan_worker_progress(<id>, 'building', '{"step":"building","games":5,"reused":1,"new":4}'::jsonb, ...)`.
- No step 5. Finish with a short card title (e.g. "4 passing games") and the flags:
  ```sql
  select public.plan_worker_finish_games(<id>, '4 passing games', $f$[...flags...]$f$::jsonb);
  ```
  This puts the games live in the club library at once (Ken 2026-12-13) and pushes "Your games are ready". A redo (`fix_note`) updates the same games.
- Not games (e.g. a session plan, a fixture list) or unreadable: `plan_worker_fail` as above, with a sentence that
  says what to send instead ("This looks like a session plan: use Coaching > Plans > Upload a plan.").

## Single games from Add Game (`kind = 'game'`)
Added 2026-12-13 (Ken picked "Queue only, keep voice tidy"): v3 Add Game / Drill no longer drafts with Gemini or
Fable. The coach sends up to 6 photos (one drill, or its phases in order) and/or a description in `note` (typed, or
spoken and already tidied); words alone are allowed. Limits 20 a week per coach (Ken 2027-01-01), 30 per club.
- Build exactly one game (phases when the photos or words have progressions), as in steps 0 to 4: text in the coach's
  words, tidied; picture(s) following the coach's photo layout; animation. DRILL-RULES.md applies.
- **One job (Ken 2027-01-01):** the queue run does the WHOLE game before it finishes: text, engine, set-up picture(s)
  and animation (`game_video` = play.html link), as in NIGHTLY.md steps 2 to 6. Never finish with text only and leave
  the animation to the nightly run; that run now only catches games added by hand outside the queue (it skips any game
  whose `game_video` is already a play.html link). Add the id to `done` in `tools/drills-kit/nightly/state.json`.
  The same applies to every new game from a plan or games document. Voiceover is part of the animation step when
  `website/drills/voice/settings.json` has `"record_new": true`: see `tools/drills-kit/voice/README.md` "Voice for a new game".
- If the same game is already in the club/public library, still make it (the coach asked to add it) but add a flag
  naming the existing one.
- Finish: `select public.plan_worker_finish_games(<id>, '<game name>', $f$[...flags...]$f$::jsonb);` (push says
  "Your game is ready to check"; "Looks good, add to library" makes it live).
- Not a drill (e.g. a fixture list) or unreadable: `plan_worker_fail` with one plain sentence.

## Changes to an uploaded game (`kind = 'change'`)
Added 2027-01-01 (Ken): the coach who uploaded a game taps "Ask for changes" on its game page and types, speaks or
photographs what they want changed. The row has `game_id` (the game) and `new_game_ids = {game_id}`; `note` is the
ask, `files` any photos. Up to 3 rounds per game; they don't count in the weekly upload limits.
- Read the game as it is now (`games` row, `game_images`, and the engine `game_video` points at), then make only the
  changes asked for. DRILL-RULES.md applies. Camogie/hurling wording never says "kick".
- **Keep the old version.** Never overwrite the engine the game uses now: build the new one with the kit, then copy it
  to `website/drills/engine-<game>-c<change id>.js` and set `game_video` to
  `https://coachsmart.app/drills/play.html?game=<game>&e=c<change id>`. New pictures get new file names too.
  Push to main and wait for the engine URL to return 200 before the update below.
- Update with `plan_worker_update_game(<id>, <game>, $j${...}$j$::jsonb)`: the first update of a change saves the
  version before it in `game_versions`, so the coach can tap "Undo changes" (rpc `game_change_undo`).
- Finish with `plan_worker_finish_games(<id>, '<game name>', flags)` (push "Your changes are ready"; who can see the
  game is not changed). If the ask can't be done (not about this game, or unsafe), `plan_worker_fail` with one plain
  sentence; the game stays as it was.
