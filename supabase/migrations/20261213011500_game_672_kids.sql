-- 672 Ball Warm-up (soccer starter set, no club): redrawn set-up picture (no arrows), hand-made animation, tidied text.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/672-ball-warm-up.png',
       game_images = '[]'::jsonb,
       game_video = 'https://coachsmart.app/drills/play.html?game=672',
       game_setup = $t$• Players: whole group, one ball each
• Area: 20m x 20m, a cone at each corner; the coach on the edge
• Equipment: balls, 4 cones$t$,
       game_how_to_play = $t$• Players dribble freely around the area with small touches
• On the coach's call: "Sole!" (roll the ball with the sole), "Turn!" (change direction), "Stop!" (stop the ball dead)
• Then swap to pairs with one ball: pass on the ground and move after every pass
• Finish with light dynamic stretches$t$
 where game_id = 672;
select public.game_image_to_storage_wake(672);
