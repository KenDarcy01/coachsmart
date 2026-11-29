-- Ken pressed "Approve and publish" on Clontarf's edition 3 at 16:24:19 on
-- 2026-11-29. The button then turned into "Make changes" in the same spot and
-- a second tap 3 seconds later unpublished it (reopen). Nothing changed in the
-- stories since the paper was made, so put it back to published with that
-- paper. (The admin now asks twice before unpublishing, away from that spot.)
UPDATE public.newsletter_issues
SET status = 'approved', approved_at = built_at, approved_by = built_by, updated_at = now()
WHERE issue_id = 4 AND club_id = 1 AND status = 'draft' AND pdf_path IS NOT NULL
  AND built_at = timestamptz '2026-11-29 16:24:19.094+00'
  AND NOT EXISTS (SELECT 1 FROM public.newsletter_stories s WHERE s.issue_id = 4 AND s.updated_at > timestamptz '2026-11-29 16:24:19.094+00');
