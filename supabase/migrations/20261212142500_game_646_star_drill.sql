-- 646 Star Drill Handpassing (Clontarf): hand-made animation, set-up picture (no arrows) and new text.
update public.games set
  game_image = 'https://coachsmart.app/clontarf-gaa/games/star-drill-handpassing.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=646',
  game_setup = $t$Five cones in a star, about 12 metres between cones.
Number the cones 1 to 5 in passing order, so every pass goes across the star and skips the cone beside it.
A line of 3 behind each cone (add more to each line for bigger groups).
One football, with the front player at cone 1.$t$,
  game_how_to_play = $t$1. The front player at cone 1 hand passes across the star to cone 2.
2. They follow their pass and jog round the side to the back of line 2.
3. The front player at cone 2 steps in off the cone, takes the pass on the run and hand passes straight on across to cone 3.
4. Same again: 3 to 4, 4 to 5, 5 back to 1. Everyone follows their pass to the back of that line.
5. The next player steps up to the cone as soon as the front one goes. Chest-high passes into the space in front, never wait for the ball, keep it moving round the star.$t$
where game_id = 646;
select public.game_image_to_storage_wake(646);
