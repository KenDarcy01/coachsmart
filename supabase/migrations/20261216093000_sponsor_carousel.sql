-- Sponsor carousel (Ken 2026-12-16, "Build it. Make the amount of time before it
-- slides configurable in the admin option").
-- 1. Several live sponsors per slot (club-wide, or one team). The sponsors edge
--    function no longer ends the other live sponsor when one goes live.
-- 2. clubs.sponsor_slide_secs: seconds each sponsor stays on the card before it
--    slides to the next one; set on the ClubSmart Partners page. Default 5.
-- 3. get_my_sponsors returns every live sponsor of a slot (oldest first) plus
--    slide_secs on each sponsor. A club officer still previews the newest draft
--    of a slot that has nothing live. Same clubs/teams/followers as before.
-- 4. sponsor_seen also counts views and taps from followers of the club, who
--    have seen team sponsors since 20261216091500 but were never counted.
-- Undo: supabase/rollbacks/undo_20261216093000_sponsor_carousel.sql

ALTER TABLE public.clubs ADD COLUMN IF NOT EXISTS sponsor_slide_secs smallint NOT NULL DEFAULT 5;
DO $$ BEGIN
  ALTER TABLE public.clubs ADD CONSTRAINT clubs_sponsor_slide_secs_range CHECK (sponsor_slide_secs BETWEEN 2 AND 60);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.get_my_sponsors()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_today date := (now() AT TIME ZONE 'Europe/Dublin')::date;
  v_teams jsonb;
  v_sponsors jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('teams', '[]'::jsonb, 'sponsors', '[]'::jsonb);
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object('team_id', team_id, 'club_id', club_id)), '[]'::jsonb)
  INTO v_teams FROM sponsor_user_teams(v_uid);

  IF sponsor_is_child_login(v_uid) THEN
    RETURN jsonb_build_object('teams', v_teams, 'sponsors', '[]'::jsonb);
  END IF;

  WITH c AS (
    SELECT s.*,
           bool_or(s.status = 'live') OVER (PARTITION BY s.club_id, coalesce(s.team_id, 0)) AS slot_live,
           row_number() OVER (PARTITION BY s.club_id, coalesce(s.team_id, 0), s.status
                              ORDER BY s.sponsor_id DESC) AS rn
      FROM club_sponsors s
     WHERE (s.club_id IN (SELECT club_id FROM sponsor_user_teams(v_uid))
            OR s.club_id IN (SELECT club_id FROM user_followed_clubs(v_uid)))
       AND (s.starts_on IS NULL OR s.starts_on <= v_today)
       AND (s.ends_on IS NULL OR s.ends_on >= v_today)
       AND s.status IN ('live', 'draft')
  )
  SELECT coalesce(jsonb_agg(x ORDER BY (x->>'club_id')::bigint, coalesce((x->>'team_id')::bigint, 0),
                                       (x->>'sponsor_id')::bigint), '[]'::jsonb) INTO v_sponsors
  FROM (
    SELECT jsonb_build_object(
      'sponsor_id', s.sponsor_id, 'club_id', s.club_id, 'team_id', s.team_id, 'name', s.name,
      'tagline', coalesce(s.tagline, ''), 'link_url', coalesce(s.link_url, ''),
      'logo_url', CASE WHEN s.logo_path IS NULL THEN ''
                       ELSE 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/' || s.logo_path END,
      'card_colour', coalesce(s.card_colour, ''), 'status', s.status, 'home_size', s.home_size,
      'slide_secs', coalesce(cl.sponsor_slide_secs, 5),
      'on_home', s.on_home AND s.team_id IS NULL, 'on_events', s.on_events, 'on_live', s.on_live) AS x
    FROM c s JOIN clubs cl ON cl.club_id = s.club_id
    WHERE s.status = 'live'
       OR (NOT s.slot_live AND s.rn = 1 AND sponsor_can_manage(v_uid, s.club_id))
  ) q;

  RETURN jsonb_build_object('teams', v_teams, 'sponsors', v_sponsors);
END $function$;
REVOKE ALL ON FUNCTION public.get_my_sponsors() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_sponsors() TO authenticated;

-- As 20261125230000, plus followers of the club count.
CREATE OR REPLACE FUNCTION public.sponsor_seen(
  p_sponsor_id bigint, p_placement text, p_kind text DEFAULT 'view',
  p_event_id bigint DEFAULT NULL, p_team_id bigint DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_s club_sponsors;
  v_team bigint := 0;
  v_day date := (now() AT TIME ZONE 'Europe/Dublin')::date;
  v_month date := date_trunc('month', (now() AT TIME ZONE 'Europe/Dublin'))::date;
  v_n integer;
BEGIN
  IF v_uid IS NULL OR p_placement NOT IN ('home', 'event', 'live') OR p_kind NOT IN ('view', 'tap') THEN
    RETURN false;
  END IF;
  SELECT * INTO v_s FROM club_sponsors WHERE sponsor_id = p_sponsor_id;
  IF NOT FOUND OR v_s.status <> 'live' THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM sponsor_user_teams(v_uid) WHERE club_id = v_s.club_id)
     AND NOT EXISTS (SELECT 1 FROM user_followed_clubs(v_uid) WHERE club_id = v_s.club_id) THEN
    RETURN false;
  END IF;
  IF sponsor_is_child_login(v_uid) THEN RETURN false; END IF;

  IF p_event_id IS NOT NULL THEN
    SELECT e.team_id INTO v_team FROM events e JOIN teams t ON t.team_id = e.team_id
    WHERE e.event_id = p_event_id AND t.club_id = v_s.club_id;
  ELSIF p_team_id IS NOT NULL AND p_team_id > 0 THEN
    SELECT t.team_id INTO v_team FROM teams t WHERE t.team_id = p_team_id AND t.club_id = v_s.club_id;
  END IF;
  v_team := coalesce(v_team, 0);

  IF v_s.team_id IS NOT NULL THEN
    IF p_placement = 'home' OR (p_event_id IS NOT NULL AND v_team <> v_s.team_id) THEN
      RETURN false;
    END IF;
    v_team := v_s.team_id;
  END IF;

  IF p_kind = 'view' THEN
    INSERT INTO sponsor_viewers AS v (sponsor_id, month, viewer, day, day_views)
    VALUES (v_s.sponsor_id, v_month, md5(v_uid::text || ':' || v_s.sponsor_id || ':' || v_month), v_day, 1)
    ON CONFLICT (sponsor_id, month, viewer) DO UPDATE
      SET day_views = CASE WHEN v.day = EXCLUDED.day THEN v.day_views + 1 ELSE 1 END,
          day = EXCLUDED.day
    RETURNING day_views INTO v_n;
    IF v_n > 100 THEN RETURN false; END IF;
  END IF;

  INSERT INTO sponsor_counts AS c (sponsor_id, day, team_id, placement, views, taps)
  VALUES (v_s.sponsor_id, v_day, v_team, p_placement,
          CASE WHEN p_kind = 'view' THEN 1 ELSE 0 END, CASE WHEN p_kind = 'tap' THEN 1 ELSE 0 END)
  ON CONFLICT (sponsor_id, day, team_id, placement) DO UPDATE
    SET views = c.views + EXCLUDED.views, taps = c.taps + EXCLUDED.taps;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.sponsor_seen(bigint, text, text, bigint, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sponsor_seen(bigint, text, text, bigint, bigint) TO authenticated;
