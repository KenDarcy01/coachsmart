-- Ken (2026-12-12): his "Dub Minor Training 13.12.26.docx" (Dublin Minor Camogie, Sun 13 Dec)
-- as a session plan, every drill saved as a Dublin GAA (club 12) game as it is made.
-- Two new games: "First Touch Low Ball" (2 phases: 1 opposite 1, then 2 opposite 2) and
-- "High Catch" (3 phases: long delivery, contested high ball, 2 v 2 off a puck out). Ken said
-- the match at the end is just a game, not a DB game. Saved hidden (is_active false) until
-- their pictures and animations are live in a follow-up migration. Also asks Open-Meteo for
-- Sunday's Dublin forecast through pg_net for the plan. Re-runnable.
do $$
declare
  v_ken uuid := (select id from auth.users where email = 'ken.darcy@gmail.com' limit 1);
  g record;
begin
  for g in
    select * from (values
      ($q$First Touch Low Ball$q$, array[$q$Drill$q$],
       array[$q$First Touch$q$,$q$Pick Up$q$,$q$Passing$q$,$q$Strike$q$],
       $q$Three lanes side by side, about 30 m long (judge it on the pitch)
Phase 1: one player at each end of a lane, facing each other, about 20 m apart
Phase 2: two at each end of a lane, one behind the other, about 30 m apart
One sliotar per lane, spares at the side$q$,
       $q$Phase 1: 1 opposite 1 (2 to 3 mins). Low ball, tight control
1. Strike a low ball along the ground to the player opposite
2. She attacks the ball and takes her first touch into the hand on the run
3. She delivers it low straight back and stays on her own side
4. Keep it going: tight control, quick hands, always moving on to the ball
Phase 2: 2 opposite 2, about 30 m (2 mins flat out, break and repeat)
1. The front player strikes a low ball across to the pair opposite
2. The front player opposite attacks the ball, first touch into the hand on the run
3. She delivers it low back across, then peels off behind her partner
4. Her partner steps up and attacks the next ball. Everyone stays on their own side
5. Always going forward on to the ball, looking for good tight control$q$,
       $q$Attack the ball: never wait for it to come to you
Get the body behind the ball, eyes on it into the hand
Soft hands, tight first touch, ball straight into the hand
Strike it low and true so the next touch is easy$q$,
       $q$Left side only, then right side only
Make the lanes longer as the touch gets sharper
Two touches at most: control, then strike$q$),
      ($q$High Catch$q$, array[$q$Drill$q$],
       array[$q$Catching$q$,$q$Strike$q$,$q$Fielding$q$,$q$Shooting$q$,$q$Decision Making$q$],
       $q$Same lanes as First Touch Low Ball: two at each end, about 30 m apart
Phase 2: the two at each end now compete for the ball
Phase 3: a goal with two goalkeepers and a supply of sliotars; put two pairs together so it is 2 v 2, three groups spread out in front of the goal$q$,
       $q$Phase 1: High catch, long delivery (2 to 3 mins). Same set-up as the low ball
1. Strike a high delivery across to the pair opposite
2. The front player attacks it and takes the high catch on the run
3. She strikes a high ball straight back, then peels off behind her partner
4. Alternate the strike: one side, then the other
Phase 2: Contested high ball (2 to 3 mins). The 2 girls at each end contest the catch
1. The delivery is not contested, so every ball across is good quality
2. Both girls at the far end attack the ball and contest the high catch
3. Whoever wins it delivers the next high ball back across
4. Both drop back to their end, ready for the next ball
Phase 3: 2 v 2 off a puck out. Put two groups together
1. The goalkeepers take turns to puck out to one of the 2 v 2 groups
2. Both pairs attack the puck out: win it, or break it to your partner
3. The pair that wins it attacks the goal and shoots on the run
4. Next puck out goes to the next group. Keep the score$q$,
       $q$Judge the flight early and attack the ball at pace
Hands up high, catch at the highest point, protect it on landing
Strike early and high so the catch is a real contest
In the contest: body position first, eyes on the ball, strong hands$q$,
       $q$Phase 3: a point counts double if it comes straight from a catch
The pair that loses the puck out must win it back before it reaches the goal
Change the pairs after every three puck outs$q$)
    ) as t(name, gtype, skills, setup, how, tp, vars)
  loop
    if not exists (select 1 from public.games where game_name = g.name and club_id = 12) then
      insert into public.games (game_name, game_age, game_code, game_skill, game_type,
        game_setup, game_how_to_play, game_variations, game_teaching_points, club_id, created_by, is_active)
      values (g.name, array[$q$U16$q$,$q$U18$q$,$q$Adult$q$]::text[], array[$q$Hurling$q$,$q$Camogie$q$]::text[],
        g.skills::text[], g.gtype::text[], g.setup, g.how, g.vars, g.tp, 12, v_ken, false);
    end if;
  end loop;

  perform net.http_get(
    url := 'https://api.open-meteo.com/v1/forecast?latitude=53.35&longitude=-6.26&hourly=temperature_2m,precipitation_probability,windspeed_10m&timezone=Europe%2FDublin&start_date=2026-12-13&end_date=2026-12-13');
end $$;
