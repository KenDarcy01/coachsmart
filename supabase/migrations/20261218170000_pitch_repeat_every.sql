-- Pitch planner: "Every 2 weeks" repeat (Ken 2026-12-18, "Yes. Build it").
-- pitch_bookings.repeat_every = weeks between copies (1 = every week, the
-- old behaviour). Two groups swap a slot by booking each every 2 weeks,
-- a week apart. Additive: existing bookings stay every week.

ALTER TABLE public.pitch_bookings
  ADD COLUMN IF NOT EXISTS repeat_every int NOT NULL DEFAULT 1
  CHECK (repeat_every BETWEEN 1 AND 4);

-- Repeat: same as before, with p_every weeks between copies. Copies on the
-- weeks in between are removed.
DROP FUNCTION IF EXISTS public.pitch_booking_repeat(bigint, bigint, boolean, date);
CREATE OR REPLACE FUNCTION public.pitch_booking_repeat(p_club bigint, p_booking bigint, p_weekly boolean,
                                                       p_until date DEFAULT NULL, p_every int DEFAULT 1)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  b      pitch_bookings%ROWTYPE;
  d      pitch_bookings%ROWTYPE;
  v_last pitch_bookings%ROWTYPE;
  v_at   timestamp;
  v_prev bigint;
  v_n    int := 0;
  v_ev   int := CASE WHEN p_weekly THEN greatest(1, least(4, coalesce(p_every, 1))) ELSE 1 END;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  SELECT * INTO b FROM pitch_bookings WHERE booking_id = p_booking AND club_id = p_club;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF p_weekly AND p_until IS NOT NULL AND p_until < b.starts_at::date THEN
    RAISE EXCEPTION 'The end date is before the booking';
  END IF;

  -- This booking and its later copies.
  CREATE TEMP TABLE IF NOT EXISTS _pb_chain(booking_id bigint) ON COMMIT DROP;
  DELETE FROM _pb_chain WHERE true;
  INSERT INTO _pb_chain
  WITH RECURSIVE chain AS (
    SELECT booking_id FROM pitch_bookings WHERE booking_id = p_booking
    UNION ALL
    SELECT c.booking_id FROM pitch_bookings c JOIN chain ON c.rolled_from = chain.booking_id)
  SELECT booking_id FROM chain;

  UPDATE pitch_bookings x SET weekly = p_weekly, repeat_every = v_ev,
         repeat_until = CASE WHEN p_weekly THEN p_until END, updated_at = now()
    FROM _pb_chain ch WHERE x.booking_id = ch.booking_id;

  -- Remove copies past the end (all later ones for "this week only") and
  -- copies on the weeks in between, putting back the coach's own location
  -- on any linked event.
  FOR d IN
    DELETE FROM pitch_bookings x USING _pb_chain ch
     WHERE x.booking_id = ch.booking_id AND x.booking_id <> p_booking
       AND (NOT p_weekly
            OR (p_until IS NOT NULL AND x.starts_at::date > p_until)
            OR ((date_trunc('week', x.starts_at)::date - date_trunc('week', b.starts_at)::date) / 7) % v_ev <> 0)
    RETURNING x.*
  LOOP
    IF d.event_id IS NOT NULL AND d.status = 'confirmed'
       AND (d.prev_location IS NOT NULL OR d.prev_pin IS NOT NULL) THEN
      UPDATE events SET location_name = d.prev_location, location_pin = d.prev_pin
       WHERE event_id = d.event_id AND public.pitch_event_writes_on(d.event_id);
    END IF;
  END LOOP;

  -- Fill every N weeks up to the end date.
  IF p_weekly AND p_until IS NOT NULL THEN
    SELECT x.* INTO v_last FROM pitch_bookings x JOIN _pb_chain ch ON ch.booking_id = x.booking_id
     ORDER BY x.starts_at DESC LIMIT 1;
    v_prev := v_last.booking_id;
    v_at := v_last.starts_at + make_interval(weeks => v_ev);
    WHILE v_at::date <= p_until AND v_at <= b.starts_at + interval '52 weeks' LOOP
      IF NOT EXISTS (
          SELECT 1 FROM pitch_bookings x
           WHERE x.club_id = p_club AND x.kind = b.kind AND x.starts_at = v_at
             AND x.pitch_id IS NOT DISTINCT FROM v_last.pitch_id
             AND x.group_id IS NOT DISTINCT FROM v_last.group_id
             AND x.team_id IS NOT DISTINCT FROM v_last.team_id
             AND coalesce(x.title, '') = coalesce(v_last.title, '')) THEN
        INSERT INTO pitch_bookings(club_id, pitch_id, part, starts_at, ends_at, kind, title, team_id,
                                   group_id, status, note, referee, dressing_rooms, rolled_from,
                                   weekly, repeat_until, repeat_every, opposition, venue, friendly, away, created_by)
        VALUES (p_club, v_last.pitch_id, v_last.part, v_at, v_at + (v_last.ends_at - v_last.starts_at),
                v_last.kind, v_last.title, v_last.team_id, v_last.group_id, v_last.status, v_last.note,
                v_last.referee, v_last.dressing_rooms, v_prev, true, p_until, v_ev,
                v_last.opposition, v_last.venue, v_last.friendly, v_last.away, auth.uid())
        RETURNING booking_id INTO v_prev;
        v_n := v_n + 1;
      END IF;
      v_at := v_at + make_interval(weeks => v_ev);
    END LOOP;
  END IF;
  RETURN v_n;
END $$;
REVOKE EXECUTE ON FUNCTION public.pitch_booking_repeat(bigint, bigint, boolean, date, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pitch_booking_repeat(bigint, bigint, boolean, date, int) TO authenticated;

-- Roll a week forward: every-week bookings copy from the latest week as
-- before; every-N bookings copy from the latest week N, 2N... weeks back.
CREATE OR REPLACE FUNCTION public.pitch_roll_week(p_club bigint, p_monday date)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  v_week timestamp := date_trunc('week', p_monday::timestamp);
  v_src  timestamp;
  v_n    int := 0;
  b      pitch_bookings%ROWTYPE;
  v_sh   interval;
  v_new  bigint;
  v_ev   bigint;
  v_loc  text;
  v_pin  text;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  IF v_week < date_trunc('week', (now() AT TIME ZONE 'Europe/Dublin')) THEN RETURN 0; END IF;
  IF EXISTS (SELECT 1 FROM pitch_weeks WHERE club_id = p_club AND week_start = v_week::date) THEN RETURN 0; END IF;

  SELECT max(date_trunc('week', starts_at)) INTO v_src
    FROM pitch_bookings
   WHERE club_id = p_club AND status = 'confirmed' AND repeat_every = 1
     AND ((kind = 'training' AND weekly IS DISTINCT FROM false) OR weekly)
     AND starts_at >= v_week - interval '8 weeks' AND starts_at < v_week;

  FOR b IN SELECT * FROM pitch_bookings x
            WHERE x.club_id = p_club AND x.status = 'confirmed'
              AND ((x.repeat_every = 1 AND v_src IS NOT NULL
                    AND ((x.kind = 'training' AND x.weekly IS DISTINCT FROM false) OR x.weekly)
                    AND x.starts_at >= v_src AND x.starts_at < v_src + interval '1 week')
                OR (x.repeat_every > 1 AND x.weekly
                    AND date_trunc('week', x.starts_at) = (
                      SELECT max(date_trunc('week', y.starts_at)) FROM pitch_bookings y
                       WHERE y.club_id = p_club AND y.status = 'confirmed' AND y.weekly
                         AND y.repeat_every = x.repeat_every
                         AND y.starts_at >= v_week - make_interval(weeks => 8 * x.repeat_every)
                         AND y.starts_at < v_week
                         AND ((v_week::date - date_trunc('week', y.starts_at)::date) / 7) % x.repeat_every = 0)))
            ORDER BY x.starts_at
  LOOP
    v_sh := v_week - date_trunc('week', b.starts_at);
    CONTINUE WHEN b.repeat_until IS NOT NULL AND (b.starts_at + v_sh)::date > b.repeat_until;
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM pitch_bookings x
       WHERE x.club_id = p_club AND x.kind = b.kind
         AND x.starts_at = b.starts_at + v_sh
         AND x.pitch_id IS NOT DISTINCT FROM b.pitch_id
         AND x.team_id IS NOT DISTINCT FROM b.team_id
         AND x.group_id IS NOT DISTINCT FROM b.group_id
         AND coalesce(x.title, '') = coalesce(b.title, ''));
    v_ev := NULL;
    IF b.team_id IS NOT NULL AND b.kind = 'training' THEN
      SELECT e.event_id INTO v_ev
        FROM events e LEFT JOIN event_types et ON et.event_type_id = e.event_type_id
       WHERE e.team_id = b.team_id
         AND coalesce(et.event_type, 'Training') <> 'Match'
         AND coalesce(e.status, '') NOT ILIKE 'cancel%'
         AND abs(extract(epoch FROM (e.event_date_time AT TIME ZONE 'UTC') - (b.starts_at + v_sh))) <= 2700
         AND NOT EXISTS (SELECT 1 FROM pitch_bookings y WHERE y.event_id = e.event_id)
       ORDER BY abs(extract(epoch FROM (e.event_date_time AT TIME ZONE 'UTC') - (b.starts_at + v_sh)))
       LIMIT 1;
    END IF;
    INSERT INTO pitch_bookings(club_id, pitch_id, part, starts_at, ends_at, kind, title, team_id,
                               group_id, event_id, status, note, referee, dressing_rooms,
                               rolled_from, weekly, repeat_until, repeat_every, created_by)
    VALUES (p_club, b.pitch_id, b.part, b.starts_at + v_sh, b.ends_at + v_sh,
            b.kind, b.title, b.team_id, b.group_id, v_ev, 'confirmed', b.note, b.referee, b.dressing_rooms,
            b.booking_id, b.weekly, b.repeat_until, b.repeat_every, auth.uid())
    RETURNING booking_id INTO v_new;
    IF v_ev IS NOT NULL THEN
      SELECT p.name || ', ' || v.name, v.location_pin INTO v_loc, v_pin
        FROM pitches p JOIN pitch_venues v ON v.venue_id = p.venue_id WHERE p.pitch_id = b.pitch_id;
      UPDATE pitch_bookings x SET prev_location = e.location_name, prev_pin = e.location_pin
        FROM events e WHERE x.booking_id = v_new AND e.event_id = v_ev;
      UPDATE events SET location_name = v_loc, location_pin = coalesce(v_pin, location_pin)
       WHERE event_id = v_ev AND public.pitch_event_writes_on(v_ev);
    END IF;
    v_n := v_n + 1;
  END LOOP;

  INSERT INTO pitch_weeks(club_id, week_start, rolled_by, copied)
  VALUES (p_club, v_week::date, auth.uid(), v_n) ON CONFLICT DO NOTHING;
  RETURN v_n;
END $$;

-- Board: booking_extras carries repeat_every.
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
           'weekly', b.weekly, 'repeat_until', b.repeat_until, 'repeat_every', b.repeat_every)), '{}'::jsonb)
    INTO x
    FROM pitch_bookings b
   WHERE b.club_id = p_club
     AND (b.friendly OR b.opposition IS NOT NULL OR b.venue IS NOT NULL
          OR b.weekly IS NOT NULL OR b.repeat_until IS NOT NULL OR b.repeat_every <> 1)
     AND b.starts_at < (p_to + 1)::timestamp AND b.ends_at > p_from::timestamp;
  RETURN r || jsonb_build_object('booking_extras', x,
    'shareable', coalesce((SELECT jsonb_object_agg(p.pitch_id::text, p.shareable)
                             FROM pitches p WHERE p.club_id = p_club), '{}'::jsonb));
END $$;
