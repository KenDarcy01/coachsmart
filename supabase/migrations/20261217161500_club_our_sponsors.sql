-- Club "Our sponsors" (Ken 2026-12-17, thread "Plan a sponsors page for the
-- Féile pack": "Add an Our Sponsors option to the home page that opens up a
-- sponsors page for the club" + "make it a carousel" + "can be included on the
-- home screen and moved up/down like the other sections").
-- 1. get_my_sponsors also returns team_name, so the v3 Our sponsors page can
--    group team partners under their team. Otherwise as 20261217151000.
-- 2. New placement 'sponsors' (the Our sponsors carousel on club Home and the
--    Our sponsors page). Team sponsors count there too, against their team.
-- 3. Home layout gets a 'sponsors' section. Clubs with a saved layout get it
--    switched on, just under the club partner card.
-- Undo: supabase/rollbacks/undo_20261217161500_club_our_sponsors.sql

-- 1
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
      'card_style', s.card_style,
      'banner_url', CASE WHEN s.banner_path IS NULL THEN ''
                         ELSE 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/' || s.banner_path END,
      'slide_secs', coalesce(cl.sponsor_slide_secs, 5),
      'on_home', s.on_home AND s.team_id IS NULL, 'on_events', s.on_events, 'on_live', s.on_live,
      'team_name', tm.team_name) AS x
    FROM c s JOIN clubs cl ON cl.club_id = s.club_id
    LEFT JOIN teams tm ON tm.team_id = s.team_id
    WHERE s.status = 'live'
       OR (NOT s.slot_live AND sponsor_can_manage(v_uid, s.club_id))
  ) q;

  RETURN jsonb_build_object('teams', v_teams, 'sponsors', v_sponsors);
END $function$;
REVOKE ALL ON FUNCTION public.get_my_sponsors() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_sponsors() TO authenticated;

-- 2
ALTER TABLE public.sponsor_counts DROP CONSTRAINT IF EXISTS sponsor_counts_placement_check;
ALTER TABLE public.sponsor_counts ADD CONSTRAINT sponsor_counts_placement_check CHECK (placement IN ('home', 'event', 'live', 'sponsors'));

CREATE OR REPLACE FUNCTION public.sponsor_seen(p_sponsor_id bigint, p_placement text, p_kind text DEFAULT 'view'::text, p_event_id bigint DEFAULT NULL::bigint, p_team_id bigint DEFAULT NULL::bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_s club_sponsors;
  v_team bigint := 0;
  v_day date := (now() AT TIME ZONE 'Europe/Dublin')::date;
  v_month date := date_trunc('month', (now() AT TIME ZONE 'Europe/Dublin'))::date;
  v_n integer;
BEGIN
  IF v_uid IS NULL OR p_placement NOT IN ('home', 'event', 'live', 'sponsors') OR p_kind NOT IN ('view', 'tap') THEN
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
END $function$;
REVOKE ALL ON FUNCTION public.sponsor_seen(bigint, text, text, bigint, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sponsor_seen(bigint, text, text, bigint, bigint) TO authenticated;

-- 3
CREATE OR REPLACE FUNCTION public.set_club_home_layout(p_club bigint, p_sections jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_keys text[] := ARRAY['partner', 'sponsors', 'fundraisers', 'newsletter', 'notices', 'socials', 'matches'];
  v_clean jsonb := '[]'::jsonb;
  v_seen text[] := '{}';
  v_e jsonb;
  v_k text;
BEGIN
  IF NOT (coalesce(public.is_app_super_user(), false)
          OR EXISTS (SELECT 1 FROM club_officers o WHERE o.club_id = p_club
                       AND o.user_id = auth.uid() AND o.is_active AND o.can_messages)) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF p_sections IS NULL THEN
    DELETE FROM club_home_layout WHERE club_id = p_club;
    RETURN NULL;
  END IF;
  -- Known keys once each, in the order given; any missing go on the end, on.
  FOR v_e IN SELECT * FROM jsonb_array_elements(coalesce(p_sections, '[]'::jsonb)) LOOP
    v_k := v_e->>'key';
    IF v_k = ANY (v_keys) AND NOT v_k = ANY (v_seen) THEN
      v_clean := v_clean || jsonb_build_array(jsonb_build_object('key', v_k, 'on', coalesce((v_e->>'on')::boolean, true)));
      v_seen := v_seen || v_k;
    END IF;
  END LOOP;
  FOREACH v_k IN ARRAY v_keys LOOP
    IF NOT v_k = ANY (v_seen) THEN
      v_clean := v_clean || jsonb_build_array(jsonb_build_object('key', v_k, 'on', true));
    END IF;
  END LOOP;
  INSERT INTO club_home_layout (club_id, sections, updated_at, updated_by)
  VALUES (p_club, v_clean, now(), auth.uid())
  ON CONFLICT (club_id) DO UPDATE SET sections = EXCLUDED.sections, updated_at = now(), updated_by = auth.uid();
  RETURN v_clean;
END $function$;

-- Saved layouts: put Our sponsors (on) just after the club partner card, or
-- first if a layout somehow has no partner entry.
UPDATE club_home_layout l
   SET sections = (
     SELECT CASE WHEN bool_or(e->>'key' = 'partner') THEN
              (SELECT jsonb_agg(x ORDER BY o, sub)
                 FROM (SELECT e2 AS x, o2 AS o, 0 AS sub FROM jsonb_array_elements(l.sections) WITH ORDINALITY t2(e2, o2)
                       UNION ALL
                       SELECT jsonb_build_object('key', 'sponsors', 'on', true),
                              (SELECT o3 FROM jsonb_array_elements(l.sections) WITH ORDINALITY t3(e3, o3) WHERE e3->>'key' = 'partner' LIMIT 1), 1) q)
            ELSE jsonb_build_array(jsonb_build_object('key', 'sponsors', 'on', true)) || l.sections END
       FROM jsonb_array_elements(l.sections) e)
 WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(l.sections) e WHERE e->>'key' = 'sponsors');
