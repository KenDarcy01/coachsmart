-- Pitch planner on the club website (Ken, 2026-12-18): the published week
-- as a public, signed-out page for an iframe on the club's own site
-- (coachsmart.app/club/pitch-week.html?club=ID). Off by default per club;
-- switched on for Clontarf (club 1) at Ken's request.
-- Team names and times only: no referee, no people.
ALTER TABLE public.pitch_club_settings
  ADD COLUMN IF NOT EXISTS public_week boolean NOT NULL DEFAULT false;

-- UPDATE only: an insert would take write_events' default (true) and end
-- Clontarf's trial mode.
UPDATE public.pitch_club_settings SET public_week = true WHERE club_id = 1;

CREATE OR REPLACE FUNCTION public.pitch_public_week(p_club bigint, p_monday date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  w pitch_weeks%ROWTYPE;
  v_today date := (now() AT TIME ZONE 'Europe/Dublin')::date;
  v_this date := date_trunc('week', v_today::timestamp)::date;
  v_week date;
  v_weeks jsonb;
  v_brand jsonb;
BEGIN
  IF NOT coalesce((SELECT s.public_week FROM pitch_club_settings s WHERE s.club_id = p_club), false) THEN
    RAISE EXCEPTION 'This club''s pitch plan is not public' USING ERRCODE = '42501';
  END IF;
  SELECT coalesce(jsonb_agg(x.week_start ORDER BY x.week_start), '[]'::jsonb) INTO v_weeks
    FROM pitch_weeks x
   WHERE x.club_id = p_club AND x.published_at IS NOT NULL
     AND x.week_start >= v_this - 28;
  -- No week asked for: this week if published, else the next published one,
  -- else the latest.
  v_week := CASE WHEN p_monday IS NOT NULL THEN date_trunc('week', p_monday::timestamp)::date
    ELSE coalesce(
      (SELECT min(x.week_start) FROM pitch_weeks x
        WHERE x.club_id = p_club AND x.published_at IS NOT NULL AND x.week_start >= v_this),
      (SELECT max(x.week_start) FROM pitch_weeks x
        WHERE x.club_id = p_club AND x.published_at IS NOT NULL),
      v_this) END;
  v_brand := public.club_brand(p_club);
  SELECT * INTO w FROM pitch_weeks
   WHERE club_id = p_club AND week_start = v_week AND published_at IS NOT NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('week_start', v_week, 'published_at', NULL,
      'weeks', v_weeks, 'club', v_brand);
  END IF;
  RETURN jsonb_build_object(
    'week_start', v_week,
    'published_at', w.published_at,
    'weeks', v_weeks,
    'club', v_brand,
    'pitches', coalesce((
      SELECT jsonb_agg(jsonb_build_object('pitch_id', p->'pitch_id', 'name', p->'name',
               'venue', p->'venue'))
        FROM jsonb_array_elements(w.snapshot->'pitches') p), '[]'::jsonb),
    'closures', coalesce(w.snapshot->'closures', '[]'::jsonb),
    'bookings', coalesce((
      SELECT jsonb_agg(jsonb_build_object('pitch_id', b->'pitch_id', 'starts_at', b->'starts_at',
               'ends_at', b->'ends_at', 'name', b->'name', 'kind', b->'kind', 'code', b->'code',
               'opposition', b->'opposition', 'dressing_rooms', b->'dressing_rooms'))
        FROM jsonb_array_elements(w.snapshot->'bookings') b), '[]'::jsonb));
END $$;

REVOKE ALL ON FUNCTION public.pitch_public_week(bigint, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pitch_public_week(bigint, date) TO anon, authenticated;
