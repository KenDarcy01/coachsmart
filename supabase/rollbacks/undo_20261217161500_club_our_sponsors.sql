-- Undo 20261217161500_club_our_sponsors (run by hand in the SQL editor):
-- 1. Re-run get_my_sponsors from 20261217151000_officers_preview_all_drafts.sql.
-- 2. Re-run sponsor_seen from 20261216093000_sponsor_carousel.sql.
-- 3. Re-run set_club_home_layout from 20261129163000_home_card_sizes_layout.sql.
-- Then:
UPDATE club_home_layout l
   SET sections = (SELECT coalesce(jsonb_agg(e ORDER BY o), '[]'::jsonb)
                     FROM jsonb_array_elements(l.sections) WITH ORDINALITY t(e, o)
                    WHERE e->>'key' <> 'sponsors');
DELETE FROM sponsor_counts WHERE placement = 'sponsors';
ALTER TABLE public.sponsor_counts DROP CONSTRAINT IF EXISTS sponsor_counts_placement_check;
ALTER TABLE public.sponsor_counts ADD CONSTRAINT sponsor_counts_placement_check CHECK (placement IN ('home', 'event', 'live'));
