-- "Kickout won" / "Kickout lost" were cut off on the score keeper buttons
-- of the apps already on phones ("Kickout w..."). Short names fit every
-- version; the newest v3 shows them in full on two lines.
UPDATE public.match_stat_types SET score_type = 'KO won'  WHERE sport_id = 1 AND score_type = 'Kickout won';
UPDATE public.match_stat_types SET score_type = 'KO lost' WHERE sport_id = 1 AND score_type = 'Kickout lost';
