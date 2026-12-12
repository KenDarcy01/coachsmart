-- 489 Tag Team (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/489-tag-team.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=489',
       game_setup = $t$• Area: a 30m x 30m grid with 4 small boxes (5m x 5m) inside it
• Players: 1 player resting in each small box, 2 chasers, everyone else in the big grid
• Equipment: a ball for every player in the big grid (not the chasers)$t$,
       game_how_to_play = $t$• The game begins on the coach's call
• Players with a ball move all round the grid: bounce, solo or dribble
• The chasers try to knock the balls out of the grid: each ball knocked out is a point
• Need a rest? Run to a small box and tag the player in it: they take your ball and you rest in the box
• Players who lose their ball wait outside the grid
• The game ends when every ball has been knocked out of the grid$t$
 where game_id = 489;
select public.game_image_to_storage_wake(489);
