-- 486 4 Goal Games (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/486-4-goal-games.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=486',
       game_setup = $t$• Area: a 25m x 25m grid with a small goal (2 cones) in the middle of each side
• Players: 2 teams, each player marks a player from the other team
• Equipment: a few balls with the coach outside the grid$t$,
       game_how_to_play = $t$• The game begins with the coach throwing the ball in
• Hand pass the ball to keep possession; keep moving into space and run onto every pass
• Score by hand passing the ball through any of the 4 goals
• After a goal, your team's next goal must be in a different goal
• The coach throws a new ball in to the other team after each goal
• The game ends after a set time: the team with the most goals wins$t$
 where game_id = 486;
select public.game_image_to_storage_wake(486);
