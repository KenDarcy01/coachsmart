-- Ken (2026-12-10): his "Dub Minor Training 11.12.26.docx" as a CoachSmart session plan in his
-- plan library: pre-session chat, RAMP warm-up, Circle In Circle Out, 4 v 2 Rondo, 4 Goal Game,
-- Diagonal Delivery (game 704, after the water break), Backs v Forwards, cool down; 90 minutes.
-- No player or coach counts (Ken asked for no player/coach cards). The weather is the Open-Meteo
-- forecast for Dublin at 8 pm on Fri 11 Dec read on 2026-12-10 (9°C, 4% rain, 3 km/h wind).
-- Pictures come from the games themselves (already copied into storage); Diagonal Delivery
-- uses its Phase 1 picture. Private to Ken (club_id null); he can share it with his club in the
-- app. Re-runnable.
do $$
declare
  v_ken uuid := (select id from auth.users where email = 'ken.darcy@gmail.com' limit 1);
  v_plan jsonb := $plan$
{
 "session_title": "Stick passing with pace and movement",
 "session_objective": "Fast, accurate stick passing on the move, good decisions on the ball and hard work off it, finishing with the long diagonal delivery to a score.",
 "total_duration_mins": 90,
 "weather": {
  "summary": "9°C · 4% rain · 3km/h wind — cold — warm layers recommended",
  "temp_c": 9,
  "precip_pct": 4,
  "wind_kmh": 3
 },
 "pre_session": {
  "duration_mins": 5,
  "description": "Quick chat with the girls before training"
 },
 "warm_up": {
  "duration_mins": 10,
  "game_name": "RAMP warm up",
  "description": "Dynamics, physical warm-up and activation",
  "coaching_points": [
   "Raise: easy jog, skips and side steps",
   "Activate and mobilise: lunges, hip openers, leg swings",
   "Potentiate: short sprints building to full pace"
  ]
 },
 "station_setup": null,
 "drills": [
  {
   "game_id": 706,
   "game_name": "Circle In, Circle Out",
   "duration_mins": 10,
   "setup": "A 20m circle of cones with a small box of 4 cones in the middle\nHalf the group on the outside, one at each cone, each with a sliotar\nThe other half inside the middle box, hurls in hand",
   "description": "1. Inside players go out to any outside player, do the skill the coach calls, then come back through the middle and go out to a different outside player\n2. Lifting: the outside player rolls the sliotar along the ground, the inside player lifts it and hands it back\n3. Touch: the outside player hand passes, the inside player controls it on the hurl\n4. Hand pass: the inside player catches and hand passes back\n5. Catch: the outside player lobs the sliotar high, the inside player catches it\n6. Stick pass: the outside player stick passes, the inside player controls it and stick passes back\n7. Swap inside and outside every 60 to 90 seconds",
   "coaching_points": [
    "Heads up coming through the middle, there is traffic",
    "Call for the ball and show the outside player where you want it",
    "Quick feet into every touch",
    "Work both sides: left and right hand"
   ],
   "variation": "Two skills in a row before going back in, for example catch then stick pass\nOutside players move to a new cone after every ball\nAdd a second sliotar to each outside player for quicker turnover",
   "game_image": null,
   "game_video": null
  },
  {
   "game_id": 707,
   "game_name": "4 v 2 Rondo",
   "duration_mins": 6,
   "setup": "A 20m x 20m square, a cone at each corner\nGroups of 6: 4 on the outside, 2 defenders in the middle\nOne sliotar per group, spares at a cone",
   "description": "1. The 4 keep possession from the 2 defenders using stick passing\n2. If the ball is intercepted, the player who passed it goes into the middle straight away\n3. If the ball goes out, the player who lost it swaps into the middle\n4. The 4 keep moving along their side and keep talking\n5. Keep width and use all of the square",
   "coaching_points": [
    "Fast, accurate stick passing",
    "Always moving, always communicating",
    "Keep width, max the space",
    "Open the body to see the next pass before the ball arrives"
   ],
   "variation": "Two touches at most\nMake the square smaller as passing gets sharper\n5 v 2 to start with a younger or tired group",
   "game_image": null,
   "game_video": null
  },
  {
   "game_id": 708,
   "game_name": "4 Goal Game",
   "duration_mins": 14,
   "setup": "A square pitch with a goal near each corner, two at each end (cones or poles)\nBacks v Forwards, 6 v 6 (two games side by side if numbers allow)\nBibs for one team, sliotars with the coach",
   "description": "1. The coach throws the sliotar in to start\n2. Both teams can score in any of the four goals\n3. If the Backs score, they keep the ball and attack a goal at the other end\n4. If the Forwards score, the ball restarts with the Backs\n5. Play for a set time and keep the score",
   "coaching_points": [
    "In possession: move with the ball in hand, heads up",
    "Good decisions on the ball: when to go short, when to go long, when to run or drive through a tackle",
    "Out of possession: tackle with intensity, chase hard, never give up",
    "Always look to block or hook",
    "Apply pressure, force the mistake, win the turnover"
   ],
   "variation": "A goal only counts from a stick pass or a strike\nA team must score in a different goal each time\nLimit the carry to four steps to move the ball quicker",
   "game_image": null,
   "game_video": null
  },
  {
   "game_id": 704,
   "game_name": "Diagonal Delivery",
   "duration_mins": 15,
   "setup": "Full pitch, goal to goal, goalkeeper in the goal the play starts from\nFour stations, two players at each: A and B on the right around the 65, C and D on the left inside the far 45\nSliotars at the goal, one per run. Two defenders in bibs for Phase 2",
   "description": "1. Water break first, then into this one\n2. Phase 1 to set the pattern: goalkeeper stick passes out to A, B takes it off A's shoulder, A pops the hand pass to B\n3. B strikes the long diagonal delivery to C, C catches and gives it to D, D times the run and scores\n4. Time depending, Phase 2: add a defender in each area to intercept and disrupt. The six actions stay the same",
   "coaching_points": [
    "Stick pass: firm, in front of the receiver",
    "Support run: go late, arrive at pace on the shoulder",
    "Pop pass: soft and in front, taken in stride",
    "Delivery: head up, strike early, diagonal into space",
    "Catch and pass: secure it first, then give it in stride",
    "Finisher: hold the run until the catch, then go"
   ],
   "variation": "Set it up off the other wing so the delivery comes from both sides\nPhase 3 if time allows: 2 v 1 in each box with a clock to get the shot away",
   "game_image": null,
   "game_video": null
  },
  {
   "game_id": 709,
   "game_name": "Backs v Forwards",
   "duration_mins": 20,
   "setup": "Half pitch (or the space available), goal and goalkeeper at one end\nTwo gates of cones on the 65\nForwards in bibs v Backs, even numbers",
   "description": "1. The coach plays the ball in to the Forwards around the 45\n2. The Forwards attack the goal for a point or a goal\n3. The Backs defend. When they win the ball they work it out and score by carrying or passing it through either gate on the 65\n4. After every score or wide, the next ball comes in from the coach\n5. Keep the score: Forwards for points and goals, Backs for every gate",
   "coaching_points": [
    "In possession: heads up, good decisions on when to go short or long",
    "Forwards: move to make space, take the score when it is on",
    "Backs: tackle hard, block and hook, then get the ball moving",
    "Win the turnover and use it quickly"
   ],
   "variation": "The goalkeeper restarts with a puck out to the Backs after every score\nBacks must stick pass through the gate\nAdd a free player who plays for whoever has the ball",
   "game_image": null,
   "game_video": null
  }
 ],
 "cool_down": {
  "duration_mins": 10,
  "game_name": "Cool down",
  "description": "Cool-down stretch and chat"
 },
 "post_session": null
}
$plan$::jsonb;
  v_drills jsonb := '[]'::jsonb;
  d jsonb;
begin
  if v_ken is null then raise warning 'Ken not found'; return; end if;
  if exists (select 1 from public.session_plans where created_by = v_ken and is_active
               and session_title = 'Dublin Minor Camogie, Fri 11 Dec') then
    return;
  end if;
  for d in select * from jsonb_array_elements(v_plan->'drills') loop
    d := jsonb_set(d, '{game_image}', to_jsonb((
      select case when g.game_id = 704 then coalesce(g.game_images->0->>'url', g.game_image) else g.game_image end
        from public.games g where g.game_id = (d->>'game_id')::bigint)));
    v_drills := v_drills || jsonb_build_array(d);
  end loop;
  v_plan := jsonb_set(v_plan, '{drills}', v_drills);
  insert into public.session_plans (created_by, plan_json, session_title, is_active, event_id, club_id)
  values (v_ken, v_plan, 'Dublin Minor Camogie, Fri 11 Dec', true, null, null);
end $$;
