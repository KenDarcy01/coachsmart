-- 674 Overlap 2 v 1 (soccer starter set, no club): redrawn set-up picture (no arrows), hand-made animation, tidied text.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/674-overlap-2-v-1.png',
       game_images = '[]'::jsonb,
       game_video = 'https://coachsmart.app/drills/play.html?game=674',
       game_setup = $t$• Players: 2 attackers (a winger with the ball and a full-back behind and outside) and 1 defender per go
• Area: a wide channel 15m x 30m, a cone at each corner, a small goal on the far end line
• Equipment: balls, cones, small goal$t$,
       game_how_to_play = $t$• The winger dribbles straight at the defender
• The full-back calls "Round!" and overlaps round the outside at full speed
• The winger draws the defender and slips the pass into the runner's stride
• The full-back scores in the small goal or crosses
• If the defender goes with the runner, the winger drives inside and shoots$t$
 where game_id = 674;
select public.game_image_to_storage_wake(674);
