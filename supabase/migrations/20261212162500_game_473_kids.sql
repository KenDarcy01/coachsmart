-- 473 Grid Swap (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/473-grid-swap.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=473',
       game_setup = $t$• Area: 2 grids 20m apart, each 5m wide and 10m long, a cone at each corner
• Players: 2 teams, one team inside each grid
• Equipment: lots of balls spread inside both grids$t$,
       game_how_to_play = $t$• The game begins on the coach's call
• Players run to the other team's grid, pick up a ball and bring it back to their own grid
• Only one ball at a time, and keep your head up as you cross the other team
• Keep running back and forth until the time is up
• The team with the most balls in their grid is the winner$t$
 where game_id = 473;
select public.game_image_to_storage_wake(473);
