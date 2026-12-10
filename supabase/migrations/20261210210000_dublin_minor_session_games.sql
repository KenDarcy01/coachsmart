-- Ken (2026-12-10): the Dublin Minor Camogie session plan for 11 Dec 2026 ("Dub Minor Training
-- 11.12.26.docx") needs four drills that are not in the library yet. They go in under Dublin
-- GAA (club 12), like Diagonal Delivery, so only people on a Dublin GAA team see them. The
-- diagrams are served by the website only until game-image-to-storage copies them into
-- coachsmartimages. Also asks Open-Meteo for the session's forecast (Dublin, 8 pm) through
-- pg_net, so the weather can be written into the plan. Re-runnable.
do $$
declare
  v_ken uuid := (select id from auth.users where email = 'ken.darcy@gmail.com' limit 1);
  v_id bigint;
  g record;
begin
  for g in
    select * from (values
      ($q$Circle In, Circle Out$q$, 'circle', array[$q$Warmup$q$],
       array[$q$Catching$q$,$q$Hand Pass$q$,$q$First Touch$q$,$q$Pick Up$q$,$q$Passing$q$],
       $q$A 20m circle of cones with a small box of 4 cones in the middle
Half the group on the outside, one at each cone, each with a sliotar
The other half inside the middle box, hurls in hand$q$,
       $q$1. Inside players go out to any outside player, do the skill the coach calls, then come back through the middle and go out to a different outside player
2. Lifting: the outside player rolls the sliotar along the ground, the inside player lifts it and hands it back
3. Touch: the outside player hand passes, the inside player controls it on the hurl
4. Hand pass: the inside player catches and hand passes back
5. Catch: the outside player lobs the sliotar high, the inside player catches it
6. Stick pass: the outside player stick passes, the inside player controls it and stick passes back
7. Swap inside and outside every 60 to 90 seconds$q$,
       $q$Heads up coming through the middle, there is traffic
Call for the ball and show the outside player where you want it
Quick feet into every touch
Work both sides: left and right hand$q$,
       $q$Two skills in a row before going back in, for example catch then stick pass
Outside players move to a new cone after every ball
Add a second sliotar to each outside player for quicker turnover$q$),
      ($q$4 v 2 Rondo$q$, 'rondo', array[$q$Drill$q$],
       array[$q$Passing$q$,$q$First Touch$q$,$q$Decision Making$q$],
       $q$A 20m x 20m square, a cone at each corner
Groups of 6: 4 on the outside, 2 defenders in the middle
One sliotar per group, spares at a cone$q$,
       $q$1. The 4 keep possession from the 2 defenders using stick passing
2. If the ball is intercepted, the player who passed it goes into the middle straight away
3. If the ball goes out, the player who lost it swaps into the middle
4. The 4 keep moving along their side and keep talking
5. Keep width and use all of the square$q$,
       $q$Fast, accurate stick passing
Always moving, always communicating
Keep width, max the space
Open the body to see the next pass before the ball arrives$q$,
       $q$Two touches at most
Make the square smaller as passing gets sharper
5 v 2 to start with a younger or tired group$q$),
      ($q$4 Goal Game$q$, 'fourgoal', array[$q$Game$q$],
       array[$q$Passing$q$,$q$Shooting$q$,$q$Tackling$q$,$q$Decision Making$q$],
       $q$A square pitch with a goal near each corner, two at each end (cones or poles)
Backs v Forwards, 6 v 6 (two games side by side if numbers allow)
Bibs for one team, sliotars with the coach$q$,
       $q$1. The coach throws the sliotar in to start
2. Both teams can score in any of the four goals
3. If the Backs score, they keep the ball and attack a goal at the other end
4. If the Forwards score, the ball restarts with the Backs
5. Play for a set time and keep the score$q$,
       $q$In possession: move with the ball in hand, heads up
Good decisions on the ball: when to go short, when to go long, when to run or drive through a tackle
Out of possession: tackle with intensity, chase hard, never give up
Always look to block or hook
Apply pressure, force the mistake, win the turnover$q$,
       $q$A goal only counts from a stick pass or a strike
A team must score in a different goal each time
Limit the carry to four steps to move the ball quicker$q$),
      ($q$Backs v Forwards$q$, 'bvf', array[$q$Game$q$],
       array[$q$Shooting$q$,$q$Tackling$q$,$q$Defending$q$,$q$Decision Making$q$],
       $q$Half pitch (or the space available), goal and goalkeeper at one end
Two gates of cones on the 65
Forwards in bibs v Backs, even numbers$q$,
       $q$1. The coach plays the ball in to the Forwards around the 45
2. The Forwards attack the goal for a point or a goal
3. The Backs defend. When they win the ball they work it out and score by carrying or passing it through either gate on the 65
4. After every score or wide, the next ball comes in from the coach
5. Keep the score: Forwards for points and goals, Backs for every gate$q$,
       $q$In possession: heads up, good decisions on when to go short or long
Forwards: move to make space, take the score when it is on
Backs: tackle hard, block and hook, then get the ball moving
Win the turnover and use it quickly$q$,
       $q$The goalkeeper restarts with a puck out to the Backs after every score
Backs must stick pass through the gate
Add a free player who plays for whoever has the ball$q$)
    ) as t(name, slug, gtype, skills, setup, how, tp, vars)
  loop
    select game_id into v_id from public.games where game_name = g.name and club_id = 12 limit 1;
    if v_id is null then
      insert into public.games (game_name, game_image, game_age, game_code, game_skill, game_type,
        game_setup, game_how_to_play, game_variations, game_teaching_points, club_id, created_by, is_active)
      values (g.name, 'https://coachsmart.app/clontarf-gaa/games/dublin-sp-' || g.slug || '.png',
        array[$q$U16$q$,$q$U18$q$,$q$Adult$q$]::text[], array[$q$Hurling$q$,$q$Camogie$q$]::text[],
        g.skills::text[], g.gtype::text[], g.setup, g.how, g.vars, g.tp, 12, v_ken, true)
      returning game_id into v_id;
    end if;
    perform public.game_image_to_storage_wake(v_id);
  end loop;

  perform net.http_get(
    url := 'https://api.open-meteo.com/v1/forecast?latitude=53.35&longitude=-6.26&hourly=temperature_2m,precipitation_probability,windspeed_10m&timezone=Europe%2FDublin&start_date=2026-12-11&end_date=2026-12-11');
end $$;
