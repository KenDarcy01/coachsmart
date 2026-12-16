-- Plan 147 (Eoghan's Dublin plan): Ken 2026-12-16 wants a normal match to
-- finish, noted like the warm-up, with no CS game. Replaces the 4 Goal Game block.
UPDATE public.session_plans
   SET plan_json = jsonb_set(
         plan_json, '{drills,4}',
         jsonb_build_object(
           'game_name', 'Match',
           'description', 'Normal match to finish',
           'duration_mins', 15))
 WHERE plan_id = 147
   AND plan_json #>> '{drills,4,game_id}' = '708';
