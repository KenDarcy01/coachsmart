-- Undo migration 20261216091500: followers back to club-wide sponsors only, events members-only.
DROP POLICY IF EXISTS events_read_followed ON public.events;
DROP FUNCTION IF EXISTS public.cs_followed_club_ids();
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

  SELECT coalesce(jsonb_agg(x ORDER BY x->>'club_id', x->>'team_id'), '[]'::jsonb) INTO v_sponsors
  FROM (
    SELECT DISTINCT ON (s.club_id, coalesce(s.team_id, 0)) jsonb_build_object(
      'sponsor_id', s.sponsor_id, 'club_id', s.club_id, 'team_id', s.team_id, 'name', s.name,
      'tagline', coalesce(s.tagline, ''), 'link_url', coalesce(s.link_url, ''),
      'logo_url', CASE WHEN s.logo_path IS NULL THEN ''
                       ELSE 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/' || s.logo_path END,
      'card_colour', coalesce(s.card_colour, ''), 'status', s.status, 'home_size', s.home_size,
      'on_home', s.on_home AND s.team_id IS NULL, 'on_events', s.on_events, 'on_live', s.on_live) AS x
    FROM club_sponsors s
    WHERE (s.club_id IN (SELECT club_id FROM sponsor_user_teams(v_uid))
           OR (s.team_id IS NULL AND s.club_id IN (SELECT club_id FROM user_followed_clubs(v_uid))))
      AND (s.starts_on IS NULL OR s.starts_on <= v_today)
      AND (s.ends_on IS NULL OR s.ends_on >= v_today)
      AND (s.status = 'live' OR (s.status = 'draft' AND sponsor_can_manage(v_uid, s.club_id)))
    ORDER BY s.club_id, coalesce(s.team_id, 0), (s.status = 'live') DESC, s.sponsor_id DESC
  ) q;

  RETURN jsonb_build_object('teams', v_teams, 'sponsors', v_sponsors);
END $function$;
