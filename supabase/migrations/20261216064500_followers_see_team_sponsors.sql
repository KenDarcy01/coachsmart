-- Club followers see team sponsors (Ken 2026-12-16: "Followers should be able to see the
-- teams sponsor. That's the point of it").
-- 1. Followers of a club (followers_open) may read that club's events rows, so the v3 live
--    page can find the event's team (attendance and other event data stay members-only).
-- 2. get_my_sponsors returns a followed club's team sponsors too, not only its club-wide one.
-- Undo: supabase/rollbacks/undo_20261216064500_followers_see_team_sponsors.sql

CREATE OR REPLACE FUNCTION public.cs_followed_club_ids()
RETURNS bigint[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(f.club_id), '{}') FROM club_followers f
    JOIN clubs c ON c.club_id = f.club_id AND c.followers_open
   WHERE f.user_id = auth.uid();
$$;
REVOKE EXECUTE ON FUNCTION public.cs_followed_club_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cs_followed_club_ids() TO authenticated, service_role;

CREATE POLICY events_read_followed ON public.events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM teams t WHERE t.team_id = events.team_id
                    AND t.club_id = ANY ((SELECT public.cs_followed_club_ids())::bigint[])));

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
           OR s.club_id IN (SELECT club_id FROM user_followed_clubs(v_uid)))
      AND (s.starts_on IS NULL OR s.starts_on <= v_today)
      AND (s.ends_on IS NULL OR s.ends_on >= v_today)
      AND (s.status = 'live' OR (s.status = 'draft' AND sponsor_can_manage(v_uid, s.club_id)))
    ORDER BY s.club_id, coalesce(s.team_id, 0), (s.status = 'live') DESC, s.sponsor_id DESC
  ) q;

  RETURN jsonb_build_object('teams', v_teams, 'sponsors', v_sponsors);
END $function$;
