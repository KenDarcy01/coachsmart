-- Two test links for Ken's own plan 134 (U13 Boys Spring Pitch Session), to
-- check the session plan share page end to end (2026-12-13): one for anyone
-- (runs out after 24 hours) and one for club coaches of Dublin GAA (club 12).
-- Ken can turn either off from the plan's Share as a link sheet.
INSERT INTO public.session_plan_shares (token, plan_id, created_by, audience, club_id, expires_at)
SELECT '2snyGLc2tESY', p.plan_id, p.created_by, 'anyone', 12, now() + interval '24 hours'
  FROM public.session_plans p WHERE p.plan_id = 134
ON CONFLICT (token) DO NOTHING;
INSERT INTO public.session_plan_shares (token, plan_id, created_by, audience, club_id)
SELECT '6DpK8QWXjMup', p.plan_id, p.created_by, 'club', 12
  FROM public.session_plans p WHERE p.plan_id = 134
ON CONFLICT (token) DO NOTHING;
