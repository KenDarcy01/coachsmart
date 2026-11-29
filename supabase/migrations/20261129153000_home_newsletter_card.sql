-- An Tarbh Times card on v3 club Home (Ken approved 2026-11-29, thread
-- "Make Home partner and fundraiser images bigger"). Read-only: the newest
-- approved edition per club, only while it is the latest approved and was
-- approved in the last 7 days. The edition is public anyway (share page
-- coachsmart.app/club/news.html?i=<token>), so any signed-in user may read it.
-- Nothing in v2 calls this.
CREATE OR REPLACE FUNCTION public.get_club_newsletters(p_club_ids bigint[])
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH latest AS (
    SELECT DISTINCT ON (i.club_id) i.*
      FROM newsletter_issues i
     WHERE i.club_id = ANY (p_club_ids)
       AND i.status = 'approved'
       AND i.approved_at IS NOT NULL
     ORDER BY i.club_id, i.approved_at DESC, i.issue_id DESC
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'issue_id', l.issue_id, 'club_id', l.club_id, 'issue_no', l.issue_no,
           'title', l.title, 'week_start', l.week_start, 'week_end', l.week_end,
           'approved_at', l.approved_at, 'share_token', l.share_token,
           'headline', s.headline, 'photo_path', s.photo_path)
         ORDER BY l.club_id), '[]'::jsonb)
    FROM latest l
    LEFT JOIN LATERAL (
      SELECT st.headline, st.photo_path
        FROM newsletter_stories st
       WHERE st.issue_id = l.issue_id AND st.included
       ORDER BY (st.placement = 'lead') DESC, (st.photo_path IS NOT NULL) DESC, st.position
       LIMIT 1) s ON true
   WHERE l.approved_at > now() - interval '7 days';
$$;
REVOKE ALL ON FUNCTION public.get_club_newsletters(bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_club_newsletters(bigint[]) TO authenticated;
