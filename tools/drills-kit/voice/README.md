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
