-- Club diary (Ken, 2026-12-11): the plan moves from the seniors to the new
-- Clontarf Junior Football team (113).
--   * Diary switched on for Clontarf Junior Football.
--   * Senior plan cleared: every published senior plan (incl. the old Block 1
--     and its Christmas test items), the senior programme and notes, and the
--     senior ticks (one tick, Ken's own test). The seniors keep the diary
--     switched on and will see "No plan yet" until something is published.
UPDATE public.teams SET diary = true WHERE team_id = 113 AND team_name = 'Clontarf Junior Football';

DELETE FROM public.diary_plan        WHERE team_id = 110;
DELETE FROM public.diary_programmes  WHERE team_id = 110;
DELETE FROM public.diary_team_notes  WHERE team_id = 110;
DELETE FROM public.diary_player_days WHERE team_id = 110;
DELETE FROM public.diary_ticks       WHERE team_id = 110;
