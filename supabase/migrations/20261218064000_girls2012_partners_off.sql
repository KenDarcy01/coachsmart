-- Ken 2026-12-18 06:35: switch the Girls 2012 partners back off
-- (undoes 20261218063000). Back to drafts so officers can still preview them.
UPDATE public.club_sponsors SET status = 'draft', updated_at = now()
WHERE sponsor_id IN (3, 5, 6) AND team_id = 75 AND club_id = 1;
