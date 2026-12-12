-- 668 Press in Threes (soccer starter set, no club): redrawn set-up picture (no arrows), hand-made animation, tidied text.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/668-press-in-threes.png',
       game_images = '[]'::jsonb,
       game_video = 'https://coachsmart.app/drills/play.html?game=668',
       game_setup = $t$• Area: 25m x 20m, a cone at each corner
• Players: 2 teams of 3 inside the area, plus a neutral player on the middle of each end line
• Equipment: 1 ball, bibs, 4 cones$t$,
       game_how_to_play = $t$• The team with the ball keeps possession, using the neutral players at each end (neutrals play for whoever has the ball)
• Keep the ball on the ground and keep moving to give angles
• The defending team holds a compact shape until a trigger: a bad touch or a pass to the side line
• On the trigger, press as a unit of three: the nearest player goes to the ball, the other two cut off the passes
• Win it and you keep it: now the other team presses$t$
 where game_id = 668;
select public.game_image_to_storage_wake(668);
