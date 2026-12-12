-- 670 Goalkeeper Shot Stopping (soccer starter set, no club): redrawn set-up picture (no arrows), hand-made animation, tidied text.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/670-goalkeeper-shot-stopping.png',
       game_images = '[]'::jsonb,
       game_video = 'https://coachsmart.app/drills/play.html?game=670',
       game_setup = $t$• Players: 1 goalkeeper, 3 shooters with a few balls each, the coach behind the shooters
• Area: the penalty area; 3 cones 12m out: left, centre and right
• Equipment: goal, 6 to 10 balls, 3 cones$t$,
       game_how_to_play = $t$• Shooters stand at the three cones, 12m out
• The coach calls a number and that player takes a touch and shoots
• The keeper sets their feet before the shot and gets their body behind the ball
• Hold the save, or push it away wide of the posts
• The keeper gets back to the middle of the goal before the next shot$t$
 where game_id = 670;
select public.game_image_to_storage_wake(670);
