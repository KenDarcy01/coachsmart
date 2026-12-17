-- Intelligent Enterprises as team partner of Clontarf Boys 2016 (team 82,
-- club 1). Ken picked design A on 2026-12-17 (thread "Design Intelligent
-- Enterprises sponsor banner"): slate card #202E35 (their brand colour), logo
-- on the white tile. Shows on that team's events and live scores only.
-- The logo is uploaded on coachsmart.app/club/sponsors.html?club=1 (uploads
-- need a signed-in officer). Undo: UPDATE club_sponsors SET status='ended'.
INSERT INTO public.club_sponsors
  (club_id, team_id, name, tagline, link_url, card_colour, status,
   on_home, on_events, on_live)
SELECT 1, 82, 'Intelligent Enterprises', 'Microsoft & Oracle partner',
       'https://www.intelligent-enterprises.com/', '#202E35', 'live',
       false, true, true
WHERE EXISTS (SELECT 1 FROM public.teams WHERE team_id = 82 AND club_id = 1)
  AND NOT EXISTS (SELECT 1 FROM public.club_sponsors
                  WHERE club_id = 1 AND team_id = 82
                    AND name = 'Intelligent Enterprises');
