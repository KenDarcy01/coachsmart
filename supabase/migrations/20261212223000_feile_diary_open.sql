-- Féile 2027 diary: Ken chose an open link (no login), 2026-12-12. Anyone with
-- the link can read the newest plan published from the coaches' sheet, like
-- the diary itself and its public team-diary events feed. The plan holds no
-- names or anything about the girls. feile_diary_events stays for signed-in
-- users only (the page keeps using the public team-diary feed).
CREATE OR REPLACE FUNCTION public.feile_diary_plan()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT p.plan || jsonb_build_object('published_at', p.published_at)
    FROM public.feile_diary_plan p
   WHERE p.team_id = 75
   ORDER BY p.id DESC
   LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.feile_diary_plan() TO anon, authenticated;
