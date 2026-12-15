-- Club diary admin webpage (Ken, 2026-12-15): the plan is built around the block
-- a team is doing, edited item by item on coachsmart.app/<club>/diary/admin/, and
-- published per team after a preview. The Google Sheet becomes import only.
--
--   diary_blocks         a team's block: name, start (a Monday), weeks, weekly pattern.
--                        ready = included when the team is next published.
--   diary_sessions       now belong to a block (block_id), copied with it for the next
--                        block. Test batteries (kind 'test') stay club-wide (block_id NULL).
--   diary_session_items  unchanged (exercise by name, section + section note, doses per week).
--   diary_exercises      still shared by the club.
--   diary_changes        one-off swaps inside a block (a date: another session, or Off).
--   diary_team_notes     notes and events per team; ready = shown once published.
--
-- Players still read only diary_plan (the newest row per team), which is written
-- only by Publish. Saving anything here changes nothing players see.
--
-- Existing plans: each team's current programme (diary_programmes) becomes its first
-- block, marked ready, with its own copy of the sessions it uses ("Gym 1 · Block 2"
-- becomes "Gym 1" in that block). The published plans are not touched, so players
-- see exactly what they saw until the team is next published.
-- RLS on, no policies: only the diary-admin and diary-sheet-publish edge functions
-- (service role) read or write these tables.

-- ---------------------------------------------------------------- blocks
CREATE TABLE IF NOT EXISTS public.diary_blocks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  team_id bigint NOT NULL REFERENCES public.teams (team_id) ON DELETE CASCADE,
  name text NOT NULL,
  start_on date NOT NULL CHECK (extract(isodow FROM start_on) = 1),
  weeks int NOT NULL CHECK (weeks BETWEEN 1 AND 52),
  aim text,
  plan_by text,
  pattern jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{day: 1-7, time, session_id, note}]
  ready boolean NOT NULL DEFAULT false,
  copied_from bigint REFERENCES public.diary_blocks (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);
CREATE INDEX IF NOT EXISTS diary_blocks_team ON public.diary_blocks (team_id, start_on);
ALTER TABLE public.diary_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.diary_blocks FROM anon, authenticated;

-- ---------------------------------------------------------------- sessions belong to a block
ALTER TABLE public.diary_sessions ADD COLUMN IF NOT EXISTS block_id bigint REFERENCES public.diary_blocks (id) ON DELETE CASCADE;
ALTER TABLE public.diary_sessions ADD COLUMN IF NOT EXISTS ready boolean NOT NULL DEFAULT true;
ALTER TABLE public.diary_sessions ADD COLUMN IF NOT EXISTS pos int NOT NULL DEFAULT 0;
ALTER TABLE public.diary_sessions ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.diary_sessions ADD COLUMN IF NOT EXISTS updated_by text;
ALTER TABLE public.diary_sessions DROP CONSTRAINT IF EXISTS diary_sessions_club_id_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS diary_sessions_block_name ON public.diary_sessions (block_id, lower(name)) WHERE block_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS diary_sessions_club_name ON public.diary_sessions (club_id, lower(name)) WHERE block_id IS NULL;
CREATE INDEX IF NOT EXISTS diary_session_items_session ON public.diary_session_items (session_id, pos);

ALTER TABLE public.diary_exercises ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.diary_exercises ADD COLUMN IF NOT EXISTS updated_by text;

-- ---------------------------------------------------------------- one-off changes in a block
CREATE TABLE IF NOT EXISTS public.diary_changes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  block_id bigint NOT NULL REFERENCES public.diary_blocks (id) ON DELETE CASCADE,
  day date NOT NULL,
  time text,
  session_id bigint REFERENCES public.diary_sessions (id) ON DELETE CASCADE,   -- NULL = Off
  note text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);
CREATE INDEX IF NOT EXISTS diary_changes_block ON public.diary_changes (block_id, day);
ALTER TABLE public.diary_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.diary_changes FROM anon, authenticated;

-- ---------------------------------------------------------------- notes and events: drafts allowed
ALTER TABLE public.diary_team_notes ADD COLUMN IF NOT EXISTS ready boolean NOT NULL DEFAULT true;
ALTER TABLE public.diary_team_notes ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.diary_team_notes ADD COLUMN IF NOT EXISTS updated_by text;

-- ---------------------------------------------------------------- unpublished changes per team
-- Touched by every save or delete that changes what a team's players would see, so the
-- webpage can say "changes not published yet" (edited_at later than the newest diary_plan).
CREATE TABLE IF NOT EXISTS public.diary_team_edits (
  team_id bigint PRIMARY KEY REFERENCES public.teams (team_id) ON DELETE CASCADE,
  edited_at timestamptz NOT NULL DEFAULT now(),
  edited_by text
);
ALTER TABLE public.diary_team_edits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.diary_team_edits FROM anon, authenticated;

-- ---------------------------------------------------------------- existing programmes become blocks
DO $$
DECLARE
  p record;
  s record;
  v_block bigint;
  v_new bigint;
  v_map jsonb;
  v_pos int;
  v_name text;
BEGIN
  FOR p IN
    SELECT dp.*, t.club_id FROM public.diary_programmes dp JOIN public.teams t ON t.team_id = dp.team_id
     WHERE extract(isodow FROM dp.start_on) = 1
       AND NOT EXISTS (SELECT 1 FROM public.diary_blocks b WHERE b.team_id = dp.team_id)
  LOOP
    INSERT INTO public.diary_blocks (team_id, name, start_on, weeks, plan_by, ready, updated_by)
    VALUES (p.team_id, p.name, p.start_on, LEAST(GREATEST(p.weeks, 1), 52), p.plan_by, true, 'moved from the sheet setup')
    RETURNING id INTO v_block;

    -- The block's own copy of each session its pattern or changes use.
    v_map := '{}'::jsonb;
    v_pos := 0;
    FOR s IN
      SELECT ds.* FROM public.diary_sessions ds
       WHERE ds.club_id = p.club_id AND ds.block_id IS NULL AND ds.kind <> 'test'
         AND ds.name IN (SELECT x ->> 'session' FROM jsonb_array_elements(p.pattern || p.changes) x)
       ORDER BY ds.id
    LOOP
      v_pos := v_pos + 1;
      v_name := btrim(regexp_replace(s.name, '\s*·\s*Block\s*\d+\s*$', '', 'i'));
      IF v_name = '' OR EXISTS (SELECT 1 FROM public.diary_sessions x WHERE x.block_id = v_block AND lower(x.name) = lower(v_name)) THEN
        v_name := s.name;
      END IF;
      INSERT INTO public.diary_sessions (club_id, block_id, name, kind, minutes, note, ready, pos, updated_by)
      VALUES (s.club_id, v_block, v_name, s.kind, s.minutes, s.note,
              EXISTS (SELECT 1 FROM public.diary_session_items i WHERE i.session_id = s.id), v_pos, 'moved from the sheet setup')
      RETURNING id INTO v_new;
      INSERT INTO public.diary_session_items (session_id, pos, section, section_note, exercise, rest, doses)
      SELECT v_new, i.pos, i.section, i.section_note, i.exercise, i.rest, i.doses
        FROM public.diary_session_items i WHERE i.session_id = s.id;
      v_map := v_map || jsonb_build_object(s.name, v_new);
    END LOOP;

    UPDATE public.diary_blocks SET pattern = COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'day', (x ->> 'day')::int,
               'time', CASE WHEN x ->> 'time' = 'Any time' THEN '' ELSE COALESCE(x ->> 'time', '') END,
               'session_id', (v_map ->> (x ->> 'session'))::bigint,
               'note', COALESCE(x ->> 'note', '')) ORDER BY o)
        FROM jsonb_array_elements(p.pattern) WITH ORDINALITY q(x, o)
       WHERE (v_map ? (x ->> 'session')) OR COALESCE(x ->> 'note', '') <> ''), '[]'::jsonb)
     WHERE id = v_block;

    INSERT INTO public.diary_changes (block_id, day, time, session_id, note, updated_by)
    SELECT v_block, (x ->> 'date')::date,
           CASE WHEN x ->> 'time' = 'Any time' THEN NULL ELSE NULLIF(x ->> 'time', '') END,
           (v_map ->> (x ->> 'session'))::bigint, NULLIF(x ->> 'note', ''), 'moved from the sheet setup'
      FROM jsonb_array_elements(p.changes) x
     WHERE (x ->> 'date') ~ '^\d{4}-\d{2}-\d{2}$'
       AND ((v_map ? (x ->> 'session')) OR lower(COALESCE(x ->> 'session', '')) IN ('off', 'rest'));
  END LOOP;

  -- The old club-wide training sessions now live in their blocks. Test batteries stay.
  DELETE FROM public.diary_sessions WHERE block_id IS NULL AND kind <> 'test';
END $$;

-- The sheet publish replaced a club's whole library and every listed team's plan in one
-- go. Nothing calls it now: the sheet imports into the tables above instead.
DROP FUNCTION IF EXISTS public.diary_publish_club(bigint, jsonb, jsonb, text);
