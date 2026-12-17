-- New club: St Finbarrs / CLG Naomh Fionnbarra, Cork (Ken, 2026-12-17).
-- Set up like Cobh GAA and Dublin GAA: Clontarf's sport and Clontarf's
-- club-wide codes (-, Football, Hurling, S&C).
-- Name with no apostrophe (as with St Annes). Colours taken from the crest:
-- blue #121070 primary, gold #D0A717 secondary, no third.
-- Not linked to gaa_clubs: the "St Finbarrs" there is Naomh Fionnbarra, Cabra
-- (Dublin), a different club.
-- Crest: from stfinbarrsnhf.ie (230px), redrawn sharp at 1200px with a
-- see-through background, website/crests/st-finbarrs-1200.png. After this
-- runs, crest-tool copies it into the `crests` bucket with the white edge
-- (club-<id>-e.png) and points clubs.crest there.
-- Only runs once: does nothing if a club called St Finbarrs already exists.

DO $$
DECLARE
  v_clontarf bigint;
  v_club     bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM public.clubs WHERE public.gaa_key(club_name) = 'stfinbarrs') THEN
    RAISE NOTICE 'St Finbarrs already exists, nothing to do';
    RETURN;
  END IF;

  SELECT club_id INTO v_clontarf FROM public.lotto_clubs WHERE slug = 'clontarf' LIMIT 1;
  IF v_clontarf IS NULL THEN
    SELECT club_id INTO v_clontarf FROM public.clubs
    WHERE club_name ILIKE 'clontarf gaa%' ORDER BY club_id LIMIT 1;
  END IF;

  INSERT INTO public.clubs (club_name, club_name_translated, county, sport_id, crest, primary_colour, secondary_colour)
  SELECT 'St Finbarrs', 'CLG Naomh Fionnbarra', 'Cork',
         COALESCE((SELECT sport_id FROM public.clubs WHERE club_id = v_clontarf), 1),
         'https://coachsmart.app/crests/st-finbarrs-1200.png', '#121070', '#D0A717'
  RETURNING club_id INTO v_club;

  -- Clontarf's club-wide codes (team-only codes are not copied)
  INSERT INTO public.club_code_link (club_id, code_id)
  SELECT v_club, code_id FROM public.club_code_link
  WHERE club_id = v_clontarf AND team_id IS NULL
  GROUP BY code_id;

  RAISE NOTICE 'St Finbarrs created as club_id %', v_club;
END $$;
