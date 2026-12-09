-- New club: Dublin GAA (Ken, 2026-12-09).
-- Set up like Clontarf: same sport and the same club-wide codes.
-- Colours from the Dublin flag: navy #022E64 primary, sky blue #71B3E1
-- secondary, no third colour. Crest: Ath Cliath crest with the background
-- removed and a white edge, website/crests/dublin-gaa-510.png; after this runs
-- crest-tool copies it into the `crests` bucket (club-<id>-510.png).
-- Only runs once: does nothing if a club called Dublin GAA already exists.

DO $$
DECLARE
  v_clontarf bigint;
  v_club     bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM public.clubs WHERE public.gaa_key(club_name) = 'dublingaa') THEN
    RAISE NOTICE 'Dublin GAA already exists, nothing to do';
    RETURN;
  END IF;

  SELECT club_id INTO v_clontarf FROM public.lotto_clubs WHERE slug = 'clontarf' LIMIT 1;
  IF v_clontarf IS NULL THEN
    SELECT club_id INTO v_clontarf FROM public.clubs
    WHERE club_name ILIKE 'clontarf gaa%' ORDER BY club_id LIMIT 1;
  END IF;

  INSERT INTO public.clubs (club_name, county, sport_id, crest, primary_colour, secondary_colour)
  SELECT 'Dublin GAA', 'Dublin',
         COALESCE((SELECT sport_id FROM public.clubs WHERE club_id = v_clontarf), 1),
         'https://coachsmart.app/crests/dublin-gaa-510.png', '#022E64', '#71B3E1'
  RETURNING club_id INTO v_club;

  -- Clontarf's club-wide codes (team-only codes like S&C are not copied)
  INSERT INTO public.club_code_link (club_id, code_id)
  SELECT v_club, code_id FROM public.club_code_link
  WHERE club_id = v_clontarf AND team_id IS NULL
  GROUP BY code_id;

  RAISE NOTICE 'Dublin GAA created as club_id %', v_club;
END $$;
