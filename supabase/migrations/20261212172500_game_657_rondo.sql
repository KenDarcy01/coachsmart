-- 657 Rondo 4 v 1 (soccer starter set): new set-up picture from the original card (no arrows), hand-made animation,
-- tidied text. Ken picked "Put it live" 2026-12-12 (nightly games run dry run).
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/657-rondo-4-v-1.png',
  game_video = 'https://coachsmart.app/drills/play.html?game=657',
  game_setup = $t$• Area: a 10 m square with a cone at each corner
• Players: 5, one on the middle of each side and 1 defender in the middle
• Equipment: 1 ball, 4 cones$t$,
  game_how_to_play = $t$• The 4 on the edges keep the ball away from the defender in the middle
• Pass on the ground and slide along your line to give the passer an angle
• Count passes: 10 in a row scores a point
• If the defender wins it or it leaves the square, the player who lost it swaps into the middle$t$
 where game_id = 657;
select public.game_image_to_storage_wake(657);
