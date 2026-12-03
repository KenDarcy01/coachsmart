-- Pitch planner (Ken, 2026-12-03), from the club's feedback:
--  1. Groups move up an age group in January. A group keeps its birth
--     year; its "U" number is worked out from the date being looked at
--     (U8 Boys born 2018 shows as U9 Boys on the board from January 2027).
--  2. Friendlies are not on CoachSmart, so the admin adds them by hand:
--     home friendlies wait in "Needs a pitch", away friendlies go straight
--     to Fixtures. Both are unofficial. If the coach later adds the same
--     match to CoachSmart, the two are joined up (same team, same day).
--  3. Admin-entered requests (training or a home friendly) sit in "Needs a
--     pitch" with no pitch until the admin places or declines them.
-- Additive: new columns, a relaxed check, new functions; existing
-- functions keep their signatures.

-- Booking columns first (the snapshot below reads opposition).
ALTER TABLE public.pitch_bookings ADD COLUMN IF NOT EXISTS opposition text;
ALTER TABLE public.pitch_bookings ADD COLUMN IF NOT EXISTS venue text;
ALTER TABLE public.pitch_bookings ADD COLUMN IF NOT EXISTS friendly boolean NOT NULL DEFAULT false;
ALTER TABLE public.pitch_bookings ADD COLUMN IF NOT EXISTS away boolean NOT NULL DEFAULT false;

-- ------------------------------------------------------------ birth years

ALTER TABLE public.pitch_groups ADD COLUMN IF NOT EXISTS birth_year smallint
  CHECK (birth_year IS NULL OR birth_year BETWEEN 1950 AND 2100);

-- "U8 Boys" born 2018 on a date in 2027 -> "U9 Boys". Names without a
-- leading U number get one.
CREATE OR REPLACE FUNCTION public.pitch_group_display(p_name text, p_birth int, p_on date)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = 'public' AS $$
  SELECT CASE
    WHEN p_birth IS NULL OR p_on IS NULL THEN p_name
    WHEN p_name ~* '^U[0-9]+' THEN
      regexp_replace(p_name, '^[Uu][0-9]+', 'U' || (extract(year FROM p_on)::int - p_birth))
    ELSE trim('U' || (extract(year FROM p_on)::int - p_birth) || ' ' || coalesce(p_name, ''))
  END
$$;

-- Backfill: the linked team's year ("Clontarf Boys 2018"), else a
-- U-number up to U16 read as this year's age group. Minor, U21, adult,
-- social, nursery and the like stay fixed.
UPDATE public.pitch_groups g
   SET birth_year = substring(t.team_name FROM '(?:19|20)[0-9]{2}')::int
  FROM public.teams t
 WHERE t.team_id = g.team_id AND g.birth_year IS NULL
   AND t.team_name ~ '(19|20)[0-9]{2}';

UPDATE public.pitch_groups
   SET birth_year = 2026 - substring(name FROM '^[Uu]([0-9]+)')::int
 WHERE birth_year IS NULL
   AND name ~* '^U[0-9]+\M'
   AND substring(name FROM '^[Uu]([0-9]+)')::int BETWEEN 5 AND 16;

-- Groups for the board: the name as it reads in the week asked for.
CREATE OR REPLACE FUNCTION public.pitch_groups_get(p_club bigint, p_monday date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'group_id', g.group_id,
           'name', public.pitch_group_display(g.name, g.birth_year, p_monday),
           'birth_year', g.birth_year,
           'code', g.code, 'team_id', g.team_id,
           'team_name', t.team_name, 'sessions', g.sessions, 'sort', g.sort,
           'booked', (SELECT count(*) FROM pitch_bookings b
                       WHERE b.group_id = g.group_id AND b.kind = 'training' AND b.status = 'confirmed'
                         AND b.starts_at >= p_monday::timestamp
                         AND b.starts_at < p_monday::timestamp + interval '7 days'))
         ORDER BY g.sort, g.name), '[]'::jsonb)
    INTO r
    FROM pitch_groups g LEFT JOIN teams t ON t.team_id = g.team_id
   WHERE g.club_id = p_club AND g.is_active;
  RETURN r;
END $$;

-- Save: birth_year optional; with one, the stored name carries this
-- year's U number.
CREATE OR REPLACE FUNCTION public.pitch_group_save(p_club bigint, p jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  v_id bigint := nullif(p->>'group_id', '')::bigint;
  v_team bigint := nullif(p->>'team_id', '')::bigint;
  v_birth int := nullif(p->>'birth_year', '')::int;
  v_name text := trim(p->>'name');
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  IF coalesce(v_name, '') = '' THEN RAISE EXCEPTION 'Give the group a name'; END IF;
  IF v_team IS NOT NULL AND NOT EXISTS (SELECT 1 FROM teams WHERE team_id = v_team AND club_id = p_club) THEN
    RAISE EXCEPTION 'Team not found';
  END IF;
  IF v_birth IS NOT NULL AND (v_birth < 1950 OR v_birth > 2100) THEN
    RAISE EXCEPTION 'Birth year looks wrong';
  END IF;
  IF v_id IS NULL THEN
    IF v_birth IS NOT NULL THEN
      v_name := public.pitch_group_display(v_name, v_birth, current_date);
    END IF;
    INSERT INTO pitch_groups(club_id, name, code, team_id, sessions, sort, birth_year)
    VALUES (p_club, v_name, coalesce(nullif(p->>'code', ''), 'Other'), v_team,
            coalesce((p->>'sessions')::smallint, 0),
            coalesce((p->>'sort')::int, (SELECT coalesce(max(sort), 0) + 1 FROM pitch_groups WHERE club_id = p_club)),
            v_birth)
    RETURNING group_id INTO v_id;
  ELSE
    IF NOT p ? 'birth_year' THEN
      SELECT birth_year INTO v_birth FROM pitch_groups WHERE group_id = v_id AND club_id = p_club;
    END IF;
    IF v_birth IS NOT NULL THEN
      v_name := public.pitch_group_display(v_name, v_birth, current_date);
    END IF;
    UPDATE pitch_groups SET name = v_name,
           code = coalesce(nullif(p->>'code', ''), code),
           team_id = CASE WHEN p ? 'team_id' THEN v_team ELSE team_id END,
           sessions = coalesce((p->>'sessions')::smallint, sessions),
           sort = coalesce((p->>'sort')::int, sort),
           is_active = coalesce((p->>'is_active')::boolean, is_active),
           birth_year = v_birth
     WHERE group_id = v_id AND club_id = p_club;
    IF NOT FOUND THEN RAISE EXCEPTION 'Group not found'; END IF;
    UPDATE pitch_bookings SET team_id = (SELECT team_id FROM pitch_groups WHERE group_id = v_id)
     WHERE group_id = v_id AND event_id IS NULL;
  END IF;
  RETURN v_id;
END $$;

-- New CoachSmart teams come in with their birth year.
CREATE OR REPLACE FUNCTION public.pitch_groups_sync(p_club bigint)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE n int;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  INSERT INTO pitch_groups(club_id, name, code, team_id, sessions, sort, birth_year)
  SELECT t.club_id,
         public.pitch_group_label(t.team_name, c.club_name, extract(year FROM now())::int),
         CASE WHEN coalesce(t.team_female, false) THEN 'Ladies Football' ELSE 'Football' END,
         t.team_id, 2,
         1000 + row_number() OVER (ORDER BY t.team_name),
         substring(t.team_name FROM '(?:19|20)[0-9]{2}')::int
    FROM teams t JOIN clubs c ON c.club_id = t.club_id
   WHERE t.club_id = p_club
     AND t.team_name !~* 'test'
     AND NOT EXISTS (SELECT 1 FROM pitch_groups g WHERE g.team_id = t.team_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- The published week names groups as they are that week.
CREATE OR REPLACE FUNCTION public.pitch_week_snapshot(p_club bigint, p_monday date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
  SELECT jsonb_build_object(
    'week_start', p_monday,
    'pitches', coalesce((
      SELECT jsonb_agg(jsonb_build_object('pitch_id', p.pitch_id, 'name', p.name, 'venue', v.name,
               'surface', p.surface, 'split', p.split) ORDER BY v.sort, v.venue_id, p.sort, p.pitch_id)
        FROM pitches p JOIN pitch_venues v ON v.venue_id = p.venue_id
       WHERE p.club_id = p_club AND p.is_active AND v.is_active), '[]'::jsonb),
    'closures', coalesce((
      SELECT jsonb_agg(jsonb_build_object('pitch_id', c.pitch_id, 'starts_on', c.starts_on,
               'ends_on', c.ends_on, 'reason', c.reason))
        FROM pitch_closures c JOIN pitches p ON p.pitch_id = c.pitch_id
       WHERE p.club_id = p_club AND c.starts_on <= p_monday + 6 AND c.ends_on >= p_monday), '[]'::jsonb),
    'bookings', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'pitch_id', b.pitch_id, 'part', b.part,
               'starts_at', to_char(b.starts_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
               'ends_at', to_char(b.ends_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
               'kind', b.kind,
               'name', coalesce(public.pitch_group_display(g.name, g.birth_year, b.starts_at::date),
                                nullif(b.title, ''),
                                public.pitch_group_label(t.team_name, c.club_name, extract(year FROM b.starts_at)::int)),
               'code', coalesce(g.code, ''), 'team_id', b.team_id,
               'opposition', coalesce(e.opposition, b.opposition),
               'referee', b.referee, 'dressing_rooms', b.dressing_rooms)
             ORDER BY b.starts_at)
        FROM pitch_bookings b
        JOIN clubs c ON c.club_id = b.club_id
        LEFT JOIN pitch_groups g ON g.group_id = b.group_id
        LEFT JOIN teams t ON t.team_id = b.team_id
        LEFT JOIN events e ON e.event_id = b.event_id
       WHERE b.club_id = p_club AND b.status = 'confirmed'
         AND b.starts_at >= p_monday::timestamp AND b.starts_at < p_monday::timestamp + interval '7 days'), '[]'::jsonb));
$$;

-- ------------------------------------------------ friendlies and requests


-- A request waits with no pitch until it is placed.
ALTER TABLE public.pitch_bookings DROP CONSTRAINT IF EXISTS pitch_bookings_check1;
ALTER TABLE public.pitch_bookings DROP CONSTRAINT IF EXISTS pitch_bookings_pitch_needed;
ALTER TABLE public.pitch_bookings ADD CONSTRAINT pitch_bookings_pitch_needed
  CHECK (status IN ('offsite', 'requested') OR pitch_id IS NOT NULL);

-- Joins a hand-entered friendly to the same match on CoachSmart: same
-- team, same day, a match event with no booking of its own. Returns how
-- many were joined.
CREATE OR REPLACE FUNCTION public.pitch_friendlies_link(p_club bigint)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  b record;
  v_ev bigint;
  n int := 0;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  FOR b IN SELECT * FROM pitch_bookings
            WHERE club_id = p_club AND friendly AND event_id IS NULL AND team_id IS NOT NULL
              AND starts_at > now() - interval '14 days'
            ORDER BY starts_at
  LOOP
    SELECT e.event_id INTO v_ev
      FROM events e LEFT JOIN event_types et ON et.event_type_id = e.event_type_id
     WHERE e.team_id = b.team_id
       AND coalesce(et.event_type, '') ILIKE '%match%'
       AND coalesce(e.status, '') NOT ILIKE '%delete%'
       AND coalesce(e.status, '') NOT ILIKE 'cancel%'
       AND (e.event_date_time AT TIME ZONE 'UTC')::date = b.starts_at::date
       AND NOT EXISTS (SELECT 1 FROM pitch_bookings y WHERE y.event_id = e.event_id)
     ORDER BY abs(extract(epoch FROM (e.event_date_time AT TIME ZONE 'UTC') - b.starts_at))
     LIMIT 1;
    IF v_ev IS NOT NULL THEN
      UPDATE pitch_bookings SET event_id = v_ev, updated_at = now() WHERE booking_id = b.booking_id;
      n := n + 1;
    END IF;
  END LOOP;
  RETURN n;
END $$;

-- Adds or changes a hand-entered request:
--   purpose 'training' -> waits in Needs a pitch
--   purpose 'home'     -> home friendly, waits in Needs a pitch
--   purpose 'away'     -> away friendly, straight to Fixtures (no pitch)
-- p: booking_id?, group_id, purpose, starts_at, ends_at, opposition, venue, note
CREATE OR REPLACE FUNCTION public.pitch_request_save(p_club bigint, p jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  v_id      bigint := nullif(p->>'booking_id', '')::bigint;
  v_group   bigint := nullif(p->>'group_id', '')::bigint;
  v_purpose text := coalesce(nullif(p->>'purpose', ''), 'home');
  v_start   timestamp := (p->>'starts_at')::timestamp;
  v_end     timestamp := (p->>'ends_at')::timestamp;
  v_team    bigint;
  v_old     pitch_bookings%ROWTYPE;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  IF v_purpose NOT IN ('training', 'home', 'away') THEN RAISE EXCEPTION 'Pick training, home or away'; END IF;
  SELECT team_id INTO v_team FROM pitch_groups WHERE group_id = v_group AND club_id = p_club;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pick a group'; END IF;
  IF v_start IS NULL OR v_end IS NULL OR v_end <= v_start THEN RAISE EXCEPTION 'Check the date and time'; END IF;

  IF v_id IS NOT NULL THEN
    SELECT * INTO v_old FROM pitch_bookings WHERE booking_id = v_id AND club_id = p_club;
    IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
    UPDATE pitch_bookings SET
           group_id = v_group, team_id = v_team,
           kind = CASE WHEN v_purpose = 'training' THEN 'training' ELSE 'match' END,
           starts_at = v_start, ends_at = v_end,
           opposition = nullif(trim(p->>'opposition'), ''),
           venue = nullif(trim(p->>'venue'), ''),
           note = nullif(trim(p->>'note'), ''),
           friendly = v_purpose <> 'training',
           away = v_purpose = 'away',
           -- Going away frees the pitch; coming home asks for one again.
           status = CASE WHEN v_purpose = 'away' THEN 'offsite'
                         WHEN v_old.status = 'offsite' THEN 'requested'
                         ELSE v_old.status END,
           pitch_id = CASE WHEN v_purpose = 'away' OR v_old.status = 'offsite' THEN NULL ELSE pitch_id END,
           part = CASE WHEN v_purpose = 'away' OR v_old.status = 'offsite' THEN 15 ELSE part END,
           updated_at = now()
     WHERE booking_id = v_id;
  ELSE
    INSERT INTO pitch_bookings(club_id, pitch_id, part, starts_at, ends_at, kind, team_id, group_id,
                               status, note, opposition, venue, friendly, away, created_by)
    VALUES (p_club, NULL, 15, v_start, v_end,
            CASE WHEN v_purpose = 'training' THEN 'training' ELSE 'match' END,
            v_team, v_group,
            CASE WHEN v_purpose = 'away' THEN 'offsite' ELSE 'requested' END,
            nullif(trim(p->>'note'), ''), nullif(trim(p->>'opposition'), ''),
            nullif(trim(p->>'venue'), ''), v_purpose <> 'training', v_purpose = 'away', auth.uid())
    RETURNING booking_id INTO v_id;
  END IF;
  PERFORM public.pitch_friendlies_link(p_club);
  RETURN v_id;
END $$;

-- The board, with what the planner keeps on a booking itself
-- (opposition, venue, friendly, away). Joins friendlies first.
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
           'opposition', b.opposition, 'venue', b.venue, 'friendly', b.friendly, 'away', b.away)), '{}'::jsonb)
    INTO x
    FROM pitch_bookings b
   WHERE b.club_id = p_club AND (b.friendly OR b.opposition IS NOT NULL OR b.venue IS NOT NULL)
     AND b.starts_at < (p_to + 1)::timestamp AND b.ends_at > p_from::timestamp;
  RETURN r || jsonb_build_object('booking_extras', x);
END $$;

-- Fixtures for a week, with hand-entered friendlies in the unofficial list
-- (those not yet joined to a CoachSmart match).
CREATE OR REPLACE FUNCTION public.pitch_fixtures_week_v2(p_club bigint, p_monday date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  v_from timestamp := date_trunc('week', p_monday::timestamp);
  v_to   timestamp := date_trunc('week', p_monday::timestamp) + interval '7 days';
  r jsonb;
  f jsonb;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  PERFORM public.pitch_friendlies_link(p_club);
  r := public.pitch_fixtures_week(p_club, p_monday);
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'event_id', NULL, 'friendly_id', b.booking_id, 'group_id', b.group_id,
           'team_id', b.team_id,
           'team_name', public.pitch_group_display(g.name, g.birth_year, b.starts_at::date),
           'female', g.code IN ('Ladies Football', 'Camogie') OR g.name ~* '(girls|ladies|camogie)',
           'code', g.code, 'opposition', b.opposition,
           'home_away', CASE WHEN b.away THEN 'Away' ELSE 'Home' END,
           'location', coalesce(b.venue, ''), 'status', NULL, 'note', b.note,
           'starts_at', to_char(b.starts_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
           'ends_at', to_char(b.ends_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
           'matched_pitch_id', NULL,
           'booking', jsonb_build_object('booking_id', b.booking_id, 'status', b.status,
                                         'pitch', p.name,
                                         'starts_at', to_char(b.starts_at, 'YYYY-MM-DD"T"HH24:MI:SS')))
         ORDER BY b.starts_at), '[]'::jsonb)
    INTO f
    FROM pitch_bookings b
    LEFT JOIN pitch_groups g ON g.group_id = b.group_id
    LEFT JOIN pitches p ON p.pitch_id = b.pitch_id
   WHERE b.club_id = p_club AND b.friendly AND b.event_id IS NULL
     AND b.starts_at >= v_from AND b.starts_at < v_to;
  RETURN r || jsonb_build_object('unofficial', coalesce((
    SELECT jsonb_agg(u ORDER BY u->>'starts_at')
      FROM jsonb_array_elements(coalesce(r->'unofficial', '[]'::jsonb) || f) u), '[]'::jsonb));
END $$;

GRANT EXECUTE ON FUNCTION public.pitch_group_display(text, int, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pitch_friendlies_link(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pitch_request_save(bigint, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pitch_board_v3(bigint, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pitch_fixtures_week_v2(bigint, date) TO authenticated;
