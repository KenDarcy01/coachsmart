-- 488 Bounce King/Queen (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/488-bounce-king-queen.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=488',
       game_setup = $t$• Area: a 25m x 25m grid with a cone at each corner
• Players: 2 or 3 chasers; everyone else spread out in the grid
• Equipment: a ball for every player except the chasers$t$,
       game_how_to_play = $t$• The game begins on the coach's call
• Players move all round the grid, bouncing the ball every 4 steps
• The chasers try to knock the ball out of the players' hands
• If your ball is knocked to the ground you are out: wait outside the grid
• Keep your head up, find space and keep the ball away from the chasers
• The last player left is the Bounce King or Queen$t$
 where game_id = 488;
select public.game_image_to_storage_wake(488);
