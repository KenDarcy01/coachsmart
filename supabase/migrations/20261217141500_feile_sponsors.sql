-- Féile 2027 sponsors page (coachsmart.app/clontarf-gaa/feile27/sponsors/, Ken
-- 2026-12-17). Open to anyone with the link, like the diary: returns the live
-- team sponsors of Clontarf Girls 2012 (team 75) as set on the club Partners
-- page. Only what a sponsor card already shows publicly: name, line under the
-- name, link, colour and logo. Nothing is counted here.
CREATE OR REPLACE FUNCTION public.feile_sponsors()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'name', s.name,
           'tagline', s.tagline,
           'link_url', s.link_url,
           'card_colour', s.card_colour,
           'logo_url', CASE WHEN s.logo_path IS NULL THEN NULL
             ELSE 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/' || s.logo_path END)
         ORDER BY s.sponsor_id), '[]'::jsonb)
    FROM public.club_sponsors s
   WHERE s.team_id = 75
     AND s.status = 'live'
     AND (s.starts_on IS NULL OR s.starts_on <= (now() AT TIME ZONE 'Europe/Dublin')::date)
     AND (s.ends_on IS NULL OR s.ends_on >= (now() AT TIME ZONE 'Europe/Dublin')::date);
$$;
REVOKE ALL ON FUNCTION public.feile_sponsors() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feile_sponsors() TO anon, authenticated;
