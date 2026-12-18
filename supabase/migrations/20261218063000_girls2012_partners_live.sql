-- Clontarf Girls 2012 (team 75) team partners live (Ken 2026-12-18 "Turn on
-- the partners for the Clontarf girls 2012"). Intelligent Enterprises (3),
-- Safe-Stride (5) and City Law Solicitors (6) go live and take turns on the
-- card. Per Se (4, alcohol aperitif) stays off pending Ken's OK. City Law row
-- 7 is a duplicate of 6 (same banner) and stays ended.
-- Undo: UPDATE club_sponsors SET status='ended' WHERE sponsor_id IN (3,5,6);
UPDATE public.club_sponsors SET status = 'live', updated_at = now()
WHERE sponsor_id IN (3, 5, 6) AND team_id = 75 AND club_id = 1;
