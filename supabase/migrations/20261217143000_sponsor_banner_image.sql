-- Sponsor banner image (Ken 2026-12-17, thread "Design Intelligent Enterprises
-- sponsor banner": "There should be an option to upload the full image").
-- A sponsor's card is either 'logo' (logo tile + name + tagline, as before) or
-- 'banner': one finished wide image (5:1, e.g. 1500 x 300) shown as the whole
-- card, with a small "Team partner"/"Club partner" tag. Tap and counting as
-- before. The banner is uploaded on the ClubSmart Partners page (sponsors edge
-- function, action logo with kind 'banner') into the public sponsors bucket.
-- get_my_sponsors adds card_style and banner_url; nothing else changes.
-- Undo: supabase/rollbacks/undo_20261217143000_sponsor_banner_image.sql

ALTER TABLE public.club_sponsors ADD COLUMN IF NOT EXISTS banner_path text;
ALTER TABLE public.club_sponsors ADD COLUMN IF NOT EXISTS card_style text NOT NULL DEFAULT 'logo';
DO $$ BEGIN
  ALTER TABLE public.club_sponsors ADD CONSTRAINT club_sponsors_card_style CHECK (card_style IN ('logo', 'banner'));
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
      'card_style', s.card_style,
      'banner_url', CASE WHEN s.banner_path IS NULL THEN ''
                         ELSE 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/' || s.banner_path END,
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
