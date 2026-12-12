-- Kids' games 500, 501 (CoachSmart library): new set-up pictures in club colour v white, hand-made animations, CoachSmart wording.
-- The old YouTube cartoon is kept in game_link. Undo: game_video = game_link, game_image = '.../game-images/<id>.jpg'.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/500-stuck-with-you.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=500',
       game_setup = $t$Set out a grid 30m x 30m with a goal at each end and two cones standing in each goal
Split the players into 2 teams, then pair up the players on each team
Partners link arms (or tie their legs together with a piece of cloth)$t$,
       game_how_to_play = $t$1. The coach plays a ball in to start
2. Pairs must stay linked for the whole game while they pass, move and defend
3. Score by hitting the cones in the other team's goal
4. Switch sides on the coach's call
5. The team with the most goals after a set time wins$t$
 where game_id = 500;
select public.game_image_to_storage_wake(500);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/501-captain-ball-2.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=501',
       game_setup = $t$Set out a grid 25m x 25m with a goal at each end and a semicircle of cones in front of each goal
Split the players into 2 teams
Each team has a captain standing in the semicircle at one end$t$,
       game_how_to_play = $t$1. The coach starts the game by throwing a ball in
2. The team that wins possession try to get the ball to their captain in the semicircle
3. Get it to your captain: 1 point
4. The coach throws a new ball in to restart
5. The team with the most points at the end of the set time wins$t$
 where game_id = 501;
select public.game_image_to_storage_wake(501);
