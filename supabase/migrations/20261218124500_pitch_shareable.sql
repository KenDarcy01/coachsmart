-- Pitch planner (Ken 2026-12-18): a "Can be shared" setting per pitch
-- replaces halves. On a shareable pitch several training groups can use one
-- slot together; on any other pitch two trainings at once are flagged (not
-- blocked); a match never shares. No booking ever used a half, so every
-- pitch goes back to whole-pitch only (split 1) and the halves choice leaves
-- the app. Clontarf: every pitch shareable except Clubhouse Astro and Pitch 30.

ALTER TABLE public.pitches ADD COLUMN IF NOT EXISTS shareable boolean NOT NULL DEFAULT true;

UPDATE public.pitches SET shareable = false
 WHERE club_id = 1 AND pitch_id IN (1, 9) AND name IN ('Clubhouse Astro', 'Pitch 30');

UPDATE public.pitches SET split = 1 WHERE split <> 1;
UPDATE public.pitch_bookings SET part = 15 WHERE part <> 15;

CREATE OR REPLACE FUNCTION public.pitch_setup(p_club bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  SELECT jsonb_build_object(
    'durations', coalesce((SELECT durations FROM pitch_club_settings WHERE club_id = p_club),
        '{"u12":50,"u16":60,"adult":90,"training":60,"other":60,"changeover":15}'::jsonb),
    'venues', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'venue_id', v.venue_id, 'name', v.name, 'address', v.address,
               'location_pin', v.location_pin, 'rented', v.rented, 'sort', v.sort,
               'pitches', coalesce((
                 SELECT jsonb_agg(jsonb_build_object(
                          'pitch_id', p.pitch_id, 'venue_id', p.venue_id, 'name', p.name,
                          'surface', p.surface, 'floodlit', p.floodlit, 'split', p.split, 'shareable', p.shareable,
                          'aliases', to_jsonb(p.aliases), 'sort', p.sort,
                          'hours', coalesce((SELECT jsonb_agg(jsonb_build_object(
                                     'weekday', h.weekday, 'opens', to_char(h.opens, 'HH24:MI'),
                                     'closes', to_char(h.closes, 'HH24:MI')) ORDER BY h.weekday, h.opens)
                                     FROM pitch_hours h WHERE h.pitch_id = p.pitch_id), '[]'::jsonb))
                        ORDER BY p.sort, p.pitch_id)
                   FROM pitches p WHERE p.venue_id = v.venue_id AND p.is_active), '[]'::jsonb))
             ORDER BY v.sort, v.venue_id)
        FROM pitch_venues v WHERE v.club_id = p_club AND v.is_active), '[]'::jsonb),
    -- Event locations (last 120 days, next 60) that match no pitch yet.
    'unmatched', coalesce((
      SELECT jsonb_agg(jsonb_build_object('location', x.loc, 'events', x.n) ORDER BY x.n DESC)
        FROM (SELECT min(trim(e.location_name)) AS loc, count(*) AS n
                FROM events e JOIN teams t ON t.team_id = e.team_id
               WHERE t.club_id = p_club
                 AND e.event_date_time BETWEEN now() - interval '120 days' AND now() + interval '60 days'
                 AND public.pitch_norm(e.location_name) <> ''
                 AND coalesce(e.home_away, '') <> 'Away'
                 AND public.pitch_match(p_club, e.location_name) IS NULL
               GROUP BY public.pitch_norm(e.location_name)
               ORDER BY count(*) DESC
               LIMIT 25) x), '[]'::jsonb))
  INTO r;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.pitch_save(p_club bigint, p jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  v_id bigint := nullif(p->>'pitch_id', '')::bigint;
  v_venue bigint := (p->>'venue_id')::bigint;
  v_aliases text[];
  h jsonb;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  IF NOT EXISTS (SELECT 1 FROM pitch_venues WHERE venue_id = v_venue AND club_id = p_club) THEN
    RAISE EXCEPTION 'Venue not found';
  END IF;
  IF coalesce(trim(p->>'name'), '') = '' THEN RAISE EXCEPTION 'Give the pitch a name'; END IF;
  SELECT coalesce(array_agg(DISTINCT trim(a)) FILTER (WHERE trim(a) <> ''), '{}')
    INTO v_aliases FROM jsonb_array_elements_text(coalesce(p->'aliases', '[]'::jsonb)) a;

  IF v_id IS NULL THEN
    INSERT INTO pitches(venue_id, club_id, name, surface, floodlit, split, aliases, sort, shareable)
    VALUES (v_venue, p_club, trim(p->>'name'), coalesce(p->>'surface', 'grass'),
            coalesce((p->>'floodlit')::boolean, false), coalesce((p->>'split')::smallint, 1), v_aliases,
            coalesce((p->>'sort')::int, (SELECT coalesce(max(sort), 0) + 1 FROM pitches WHERE venue_id = v_venue)),
            coalesce((p->>'shareable')::boolean, true))
    RETURNING pitch_id INTO v_id;
  ELSE
    UPDATE pitches SET venue_id = v_venue, name = trim(p->>'name'),
           surface = coalesce(p->>'surface', surface),
           floodlit = coalesce((p->>'floodlit')::boolean, floodlit),
           split = coalesce((p->>'split')::smallint, split),
           shareable = coalesce((p->>'shareable')::boolean, shareable),
           aliases = CASE WHEN p ? 'aliases' THEN v_aliases ELSE aliases END,
           sort = coalesce((p->>'sort')::int, sort),
           is_active = coalesce((p->>'is_active')::boolean, is_active)
     WHERE pitch_id = v_id AND club_id = p_club;
    IF NOT FOUND THEN RAISE EXCEPTION 'Pitch not found'; END IF;
  END IF;

  IF p ? 'hours' THEN
    DELETE FROM pitch_hours WHERE pitch_id = v_id;
    FOR h IN SELECT * FROM jsonb_array_elements(coalesce(p->'hours', '[]'::jsonb)) LOOP
      INSERT INTO pitch_hours(pitch_id, weekday, opens, closes)
      VALUES (v_id, (h->>'weekday')::smallint, (h->>'opens')::time, (h->>'closes')::time);
    END LOOP;
  END IF;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.pitch_board_v3(p_club bigint, p_from date, p_to date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  r jsonb;
  x jsonb;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  PERFORM public.pitch_friendlies_link(p_club);
  r := public.pitch_board_v2(p_club, p_from, p_to);
  SELECT coalesce(jsonb_object_agg(b.booking_id::text, jsonb_build_object(
           'opposition', b.opposition, 'venue', b.venue, 'friendly', b.friendly, 'away', b.away,
           'weekly', b.weekly, 'repeat_until', b.repeat_until)), '{}'::jsonb)
    INTO x
    FROM pitch_bookings b
   WHERE b.club_id = p_club
     AND (b.friendly OR b.opposition IS NOT NULL OR b.venue IS NOT NULL
          OR b.weekly IS NOT NULL OR b.repeat_until IS NOT NULL)
     AND b.starts_at < (p_to + 1)::timestamp AND b.ends_at > p_from::timestamp;
  RETURN r || jsonb_build_object('booking_extras', x,
    'shareable', coalesce((SELECT jsonb_object_agg(p.pitch_id::text, p.shareable)
                             FROM pitches p WHERE p.club_id = p_club), '{}'::jsonb));
END $$;
