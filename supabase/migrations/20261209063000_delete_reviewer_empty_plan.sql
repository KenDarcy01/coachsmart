-- Delete the empty "Training plan" that the App Review demo login
-- (tester@coachsmart.app) made on 8 Dec 2026. It was shared to club 1,
-- so it showed under Coaching > Plans > Club for everyone there (Ken, 2026-12-09).
-- No other table points at session_plans. Guarded so it only removes that
-- exact row while it is still empty.
DELETE FROM public.session_plans
WHERE plan_id = 129
  AND created_by = '59e2531a-d325-4a16-893c-c1f95fa98abb'
  AND club_id = 1
  AND event_id IS NULL
  AND jsonb_array_length(COALESCE(plan_json->'drills', '[]'::jsonb)) = 0;
