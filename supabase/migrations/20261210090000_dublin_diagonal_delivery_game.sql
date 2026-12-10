-- Ken (2026-12-10): add the three phase drill "Diagonal Delivery" (from his sketches for the
-- Dublin Minor Camogie) to the games library under Dublin GAA (club 12), so only people on a
-- Dublin GAA team see it (games_select policy). One combined picture of the three phases for
-- now: a game holds a single picture. The picture is served by the website only long enough
-- for game-image-to-storage to copy it into coachsmartimages (all images live in storage).
-- Re-runnable.
do $$
declare
  v_id bigint;
begin
  select game_id into v_id from public.games where game_name = 'Diagonal Delivery' and club_id = 12 limit 1;
  if v_id is null then
    insert into public.games (game_name, game_image, game_age, game_code, game_skill, game_type,
      game_setup, game_how_to_play, game_variations, game_teaching_points, club_id, created_by, is_active)
    values ($q$Diagonal Delivery$q$, $q$https://coachsmart.app/clontarf-gaa/games/dublin-diagonal-delivery.png$q$,
      array[$q$U16$q$,$q$U18$q$,$q$Adult$q$]::text[], array[$q$Hurling$q$,$q$Camogie$q$]::text[],
      array[$q$Strike$q$,$q$Hand Pass$q$,$q$Catching$q$,$q$Shooting$q$,$q$Decision Making$q$]::text[], array[$q$Drill$q$]::text[],
      $q$Full pitch, goal to goal, goalkeeper in the goal the play starts from
Four stations, two players at each: A and B on the right around the 65, C and D on the left inside the far 45
A receives, B supports from behind, C is the inside target, D is the finisher
Sliotars at the goal, one per run. The next player at each station steps in after every run
Phase 2: two defenders in bibs. Phase 3: cones for the two boxes and a stopwatch$q$,
      $q$1. Phase 1, the pattern: goalkeeper stick passes out to A
2. B runs to take the ball off A's shoulder
3. A pops the hand pass to B
4. B strikes the long diagonal delivery to C
5. C catches and passes to D, the forward
6. D times the run, takes the pass and scores
7. Phase 2: add a defender in each area to try to intercept and disrupt. The six actions stay the same
8. Phase 3, game: 2 v 1 in each box with a time clock to get a shot away. Everyone has to stay within their box$q$,
      $q$Set it up off the other wing so the delivery comes from both sides
Shorten the clock as the group gets sharper
A defender who wins the sliotar and clears it scores for the defence$q$,
      $q$Stick pass: firm, in front of the receiver
Support run: go late, arrive at pace on the shoulder
Pop pass: soft and in front, taken in stride
Delivery: head up, strike early, diagonal into space
Catch and pass: secure it first, then give it in stride
Finisher: hold the run until the catch, then go
With defenders: use the spare player early$q$,
      12, (select id from auth.users where email = 'ken.darcy@gmail.com' limit 1), true)
    returning game_id into v_id;
  end if;
  perform public.game_image_to_storage_wake(v_id);
end $$;
