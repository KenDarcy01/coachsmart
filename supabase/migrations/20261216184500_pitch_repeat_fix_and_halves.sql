-- Pitch planner fix (2026-12-16, from Clontarf's club admin via Ken).
-- "Repeat weekly" with an until date never saved: Supabase's safe-update
-- guard refuses a DELETE with no WHERE, and pitch_booking_repeat cleared its
-- scratch table with a bare "DELETE FROM _pb_chain". Every call failed after
-- the booking itself had saved, so only the first week was there.
-- Same function, with "WHERE true" on that line.

CREATE OR REPLACE FUNCTION public.pitch_booking_repeat(p_club bigint, p_booking bigint,
                                                       p_weekly boolean, p_until date DEFAULT NULL)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  b      pitch_bookings%ROWTYPE;
  d      pitch_bookings%ROWTYPE;
  v_last pitch_bookings%ROWTYPE;
  v_at   timestamp;
  v_prev bigint;
  v_n    int := 0;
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

  UPDATE pitch_bookings x SET weekly = p_weekly,
         repeat_until = CASE WHEN p_weekly THEN p_until END, updated_at = now()
    FROM _pb_chain ch WHERE x.booking_id = ch.booking_id;

  -- Remove copies past the end (all later ones for "this week only"),
  -- putting back the coach's own location on any linked event.
  FOR d IN
    DELETE FROM pitch_bookings x USING _pb_chain ch
     WHERE x.booking_id = ch.booking_id AND x.booking_id <> p_booking
       AND (NOT p_weekly OR (p_until IS NOT NULL AND x.starts_at::date > p_until))
    RETURNING x.*
  LOOP
    IF d.event_id IS NOT NULL AND d.status = 'confirmed'
       AND (d.prev_location IS NOT NULL OR d.prev_pin IS NOT NULL) THEN
      UPDATE events SET location_name = d.prev_location, location_pin = d.prev_pin
       WHERE event_id = d.event_id AND public.pitch_event_writes_on(d.event_id);
    END IF;
  END LOOP;

  -- Fill every week up to the end date.
  IF p_weekly AND p_until IS NOT NULL THEN
    SELECT x.* INTO v_last FROM pitch_bookings x JOIN _pb_chain ch ON ch.booking_id = x.booking_id
     ORDER BY x.starts_at DESC LIMIT 1;
    v_prev := v_last.booking_id;
    v_at := v_last.starts_at + interval '7 days';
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
                                   weekly, repeat_until, opposition, venue, friendly, away, created_by)
        VALUES (p_club, v_last.pitch_id, v_last.part, v_at, v_at + (v_last.ends_at - v_last.starts_at),
                v_last.kind, v_last.title, v_last.team_id, v_last.group_id, v_last.status, v_last.note,
                v_last.referee, v_last.dressing_rooms, v_prev, true, p_until,
                v_last.opposition, v_last.venue, v_last.friendly, v_last.away, auth.uid())
        RETURNING booking_id INTO v_prev;
        v_n := v_n + 1;
      END IF;
      v_at := v_at + interval '7 days';
    END LOOP;
  END IF;
  RETURN v_n;
END $$;

REVOKE EXECUTE ON FUNCTION public.pitch_booking_repeat(bigint, bigint, boolean, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pitch_booking_repeat(bigint, bigint, boolean, date) TO authenticated;

-- Half pitches (club admin 2026-12-16): DCC Astro and Rugby Club AWP can be
-- booked as left or right halves, like the Clubhouse Astro. Existing
-- bookings stay whole-pitch. Admins can change this in Setup > edit pitch.
UPDATE public.pitches SET split = 2
 WHERE club_id = 1 AND pitch_id IN (2, 4) AND name IN ('DCC Astro', 'Rugby Club AWP') AND split = 1;
