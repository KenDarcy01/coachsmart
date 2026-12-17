-- City Law Solicitors (Artane, Dublin 5) as a DRAFT team partner of Clontarf
-- Girls 2012 (team 75, club 1). Ken 2026-12-17 (thread "Design Intelligent
-- Enterprises sponsor banner"): add as draft; he uploads the banner on the
-- Partners page and sets it Live himself. Draft = officers only, not counted.
INSERT INTO public.club_sponsors
  (club_id, team_id, name, tagline, link_url, status, card_style,
   on_home, on_events, on_live)
SELECT 1, 75, 'City Law Solicitors', 'Probate, conveyancing and family law',
       'https://citylawsolicitors.ie/', 'draft', 'banner', false, true, true
WHERE EXISTS (SELECT 1 FROM public.teams WHERE team_id = 75 AND club_id = 1)
  AND NOT EXISTS (SELECT 1 FROM public.club_sponsors
                  WHERE club_id = 1 AND team_id = 75 AND name = 'City Law Solicitors');
