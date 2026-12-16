-- Plan 147 (Eoghan's Dublin plan) is for Friday 18 Dec (Ken 2026-12-16).
-- No event exists for team 112, so the date goes in the title (shown on the
-- share page) and in plan_json.date_time (used by the PDF).
UPDATE public.session_plans
   SET session_title = 'Fri 18 Dec: Win it, deliver it, press it',
       plan_json = plan_json
         || jsonb_build_object(
              'session_title', 'Fri 18 Dec: Win it, deliver it, press it',
              'date_time', '2026-12-18')
 WHERE plan_id = 147;
