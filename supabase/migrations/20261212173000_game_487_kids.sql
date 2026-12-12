-- 487 Switch On (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/487-switch-on.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=487',
       game_setup = $t$• Area: 2 grids 15m x 15m, 10m apart
• Players: 2 teams (3 v 3 shown), everyone starts in one grid, each player marking one from the other team
• Equipment: a few balls with the coach, who stands between the grids$t$,
       game_how_to_play = $t$• The game begins with the coach throwing the ball in
• Hand pass to keep possession; keep moving and run onto every pass
• When the coach shouts "Switch On!", the team with the ball must get to the other grid and keep the ball
• Pass and run together across the gap; the other team chases and tries to win it back
• Made it across with the ball? That's a point
• The coach throws in a new ball and play goes on in the new grid
• The game ends after a set time: the team that made it across the most times wins$t$
 where game_id = 487;
select public.game_image_to_storage_wake(487);
