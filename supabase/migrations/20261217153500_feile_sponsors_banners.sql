-- Féile 2027 pages (Ken 2026-12-17 "Yeah this is perfect"): the sponsor tile
-- at the bottom of every Féile page and the sponsors page read the live
-- Clontarf Girls 2012 (team 75) sponsors from the Partners page, like the app.
-- Adds the banner image, card style and the club's slide time. Drafts never
-- show. Public fields only; nothing is counted.
CREATE OR REPLACE FUNCTION public.feile_sponsors()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT jsonb_build_object(
    'slide_secs', coalesce((SELECT c.sponsor_slide_secs FROM public.clubs c WHERE c.club_id = 1), 5),
    'sponsors', coalesce(jsonb_agg(jsonb_build_object(
           'name', s.name,
           'tagline', s.tagline,
           'link_url', s.link_url,
           'card_colour', s.card_colour,
           'card_style', s.card_style,
           'logo_url', CASE WHEN s.logo_path IS NULL THEN NULL
             ELSE 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/' || s.logo_path END,
           'banner_url', CASE WHEN s.banner_path IS NULL THEN NULL
             ELSE 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/' || s.banner_path END)
         ORDER BY s.sponsor_id) FILTER (WHERE s.sponsor_id IS NOT NULL), '[]'::jsonb))
    FROM public.club_sponsors s
   WHERE s.team_id = 75
     AND s.status = 'live'
     AND (s.starts_on IS NULL OR s.starts_on <= (now() AT TIME ZONE 'Europe/Dublin')::date)
     AND (s.ends_on IS NULL OR s.ends_on >= (now() AT TIME ZONE 'Europe/Dublin')::date);
$$;
REVOKE ALL ON FUNCTION public.feile_sponsors() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feile_sponsors() TO anon, authenticated;
