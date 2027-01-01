-- Club Home "Coming up" Fixtures tab shows official fixtures only (Ken
-- 2027-01-01: "The fixtures here should only show official fixtures. Not
-- CS fixtures"). get_club_home_results now also returns 'fixtures': the
-- club's upcoming games from the season store (gaa_games), soonest first,
-- for the next p_days days. Results are unchanged. The extra key is ignored
-- by app builds that don't read it. Read-only; v2 never calls it.

CREATE OR REPLACE FUNCTION public.get_club_home_results(p_club_ids bigint[], p_days integer DEFAULT 14)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH cl AS (
    SELECT c.club_id, c.gaa_club_id, c.primary_colour
      FROM clubs c WHERE c.club_id = ANY (p_club_ids)
  ),
  days AS (SELECT make_interval(days => greatest(1, least(coalesce(p_days, 14), 60))) AS d),
  ours AS (
    SELECT cl.club_id, g.*, (g.home_club_id = cl.gaa_club_id) AS home,
           comp.name AS comp_name, comp.age, coalesce(nullif(comp.code, ''), g.code) AS code_name
      FROM cl
      JOIN gaa_games g ON cl.gaa_club_id IS NOT NULL
                      AND (g.home_club_id = cl.gaa_club_id OR g.away_club_id = cl.gaa_club_id)
      JOIN gaa_competitions comp ON comp.comp_id = g.comp_id
     WHERE lower(g.home_team) <> 'bye' AND lower(g.away_team) <> 'bye'
  ),
  r AS (
    SELECT o.*,
           CASE WHEN home THEN o.home_pts ELSE o.away_pts END AS us_pts,
           CASE WHEN home THEN o.away_pts ELSE o.home_pts END AS opp_pts
      FROM ours o, days
     WHERE o.status = 'result' AND coalesce(o.home_score, '') <> ''
       AND o.start_at > now() - days.d AND o.start_at <= now()
  ),
  f AS (
    SELECT o.* FROM ours o, days
     WHERE o.status <> 'result'
       AND o.start_at > now() - interval '3 hours' AND o.start_at <= now() + days.d
  )
  SELECT jsonb_build_object(
    'colours', coalesce((SELECT jsonb_object_agg(cl.club_id::text, cl.primary_colour)
                           FROM cl WHERE coalesce(cl.primary_colour, '') <> ''), '{}'::jsonb),
    'results', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'club_id', r.club_id,
        'start', r.start_at,
        'age', r.age,
        'code', r.code_name,
        'competition', r.comp_name,
        'opposition', CASE WHEN r.home THEN r.away_team ELSE r.home_team END,
        'home', r.home,
        'outcome', CASE WHEN r.us_pts > r.opp_pts THEN 'won'
                        WHEN r.us_pts < r.opp_pts THEN 'lost' ELSE 'drew' END,
        'us_score', CASE WHEN r.home THEN r.home_score ELSE r.away_score END,
        'opp_score', CASE WHEN r.home THEN r.away_score ELSE r.home_score END)
        ORDER BY r.start_at DESC, r.game_id) FROM r), '[]'::jsonb),
    'fixtures', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'club_id', f.club_id,
        'start', f.start_at,
        'age', f.age,
        'code', f.code_name,
        'competition', f.comp_name,
        'opposition', CASE WHEN f.home THEN f.away_team ELSE f.home_team END,
        'home', f.home,
        'venue', f.venue)
        ORDER BY f.start_at, f.game_id) FROM f), '[]'::jsonb));
$$;
REVOKE ALL ON FUNCTION public.get_club_home_results(bigint[], integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_club_home_results(bigint[], integer) TO authenticated;
