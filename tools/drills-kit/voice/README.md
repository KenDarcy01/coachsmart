# Drill voiceover (Ken 2027-01-02)

Spoken step lines for every animated drill, read once by Gemini TTS (gemini-3.8-flash-tts, voice
en-ie-training-8, "older Dublin man"), played by website/drills/play.html behind a Voice button.

- Master switch: website/drills/voice/settings.json {"on": true|false} hides/shows the Voice button everywhere.
- Per game: website/drills/voice/<game>/meta.json {voice, v, phases: {"1": {file, starts[], total, steps}}} + p<phase>.mp3.
  The button only shows when the phase's step count matches the engine (so edited animations go silent until re-recorded).
- Scripts: public.drill_voice_lines (migration 20270102113000), made by xf.py from the engine captions (extract.js), hand-checked.
- Recording: edge fn drill-voice-sample action "phase" (whole phase, <long pause> between lines) returns WAV + a Gemini
  transcript; recph.py records + split.py cuts at the pauses; check.py compares transcripts to the script; build.py makes mp3s + meta.
- Google limit: 100 TTS requests per day (Tier 1), 10 a minute. Cost about 1 cent a drill phase. Fn cap $4 (ai_usage feature drill-voice).
- Work files (wav clips) also in /mnt/project-files/coachsmart/voiceover/work/.

## Voice for a new game (Ken 2027-01-02: part of the animation step, with an off switch)
Do this at the end of NIGHTLY.md step 6 / the plan-import "One job", only when
`website/drills/voice/settings.json` has `"record_new": true` (Ken's switch: false = skip, costs nothing;
`"on": false` hides every Voice button). Coach changes (`engine-<N>-c<id>.js`, `&e=cN`) read `voice/<N>-cN/` and show no Voice button until it exists:
update only the changed lines in drill_voice_lines, re-record those clips (`recline.py` skips clips that exist), then
`SUFFIX=-cN python3 build.py <N>`.
1. `mkdir -p /tmp/vo/clips /tmp/vo/ph && cp tools/drills-kit/voice/*.py tools/drills-kit/voice/extract.js tools/drills-kit/voice/lines.json /tmp/vo/`
2. `node /tmp/vo/extract.js <N>` then `python3 /tmp/vo/xf.py <N>`; read every line of `/tmp/vo/lines.json` for `<N>/*`
   and fix by hand (spoken, not written: no "A kicks" for player A, digits fine, hurling/camogie never "kick").
3. Add the lines to the game's migration: `insert into public.drill_voice_lines (game, phase, step, code, line) values ...
   on conflict (game, phase, step) do update set line = excluded.line, code = excluded.code, updated_at = now();`
   Push; wait for the Supabase deploy.
4. `ONLY=<N>/1,<N>/2 python3 -I /tmp/vo/recgrp.py 3` (one request for up to 3 phases; Google allows 100 a day).
   On SPLITFAIL retry with group size 1. Check the transcript in `/tmp/vo/ph/G*.json` against the script (check.py).
5. `python3 /tmp/vo/build.py <N>` -> `website/drills/voice/<N>/`; copy `/tmp/vo/lines.json` back to
   `tools/drills-kit/voice/lines.json`; commit both, merge to main. The Voice button appears on that game.
About 1 to 2 cent a game (ai_usage feature drill-voice; edge fn cap $4 total, raise it with Ken's OK).
