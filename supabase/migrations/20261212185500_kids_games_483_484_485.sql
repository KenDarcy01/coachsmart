-- Kids' games 483, 484, 485 (CoachSmart library): new set-up pictures in club colour v white, hand-made animations, CoachSmart wording.
-- The old YouTube cartoon is kept in game_link. Undo: game_video = game_link, game_image = '.../game-images/<id>.jpg'.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/483-captain-hook.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=483',
       game_setup = $t$Set out a channel with cones from the end line out towards the 45m line
Split the players into attackers and defenders
Attackers line up at the cone nearest the goal; defenders line up at the cone farthest from goal$t$,
       game_how_to_play = $t$1. The ball is rolled into the middle of the channel (by the defender or the coach)
2. On the coach's call, the attacker races to the ball, jab lifts it and tries to score
3. The defender runs in and tries to hook the attacker
4. After a set time, change the two groups$t$
 where game_id = 483;
select public.game_image_to_storage_wake(483);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/484-race-to-score.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=484',
       game_setup = $t$Place a cone either side of the goal on the end line, and 2 more cones on the 45m line opposite them
Split the players into 2 teams, then split each team in half
Half of each team stand at their end-line cone with all the balls; the other half stand at their cone on the 45m line$t$,
       game_how_to_play = $t$1. On the coach's call, the end-line player plays the ball out to their team-mate on the 45m line
2. The receiving players run onto the ball and race to score
3. The first player to score wins a point for their team
4. Next pair goes. The team with the most points wins$t$
 where game_id = 484;
select public.game_image_to_storage_wake(484);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/485-mirror-mirror.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=485',
       game_setup = $t$Set out a grid 25m x 25m
Players in pairs, every player with a ball
One player is the leader and the other is the follower$t$,
       game_how_to_play = $t$1. The leader moves around the grid doing skills: soloing, bouncing, stopping, changing direction, tossing and catching
2. The follower must react and copy everything the leader does
3. After a set time, switch roles$t$
 where game_id = 485;
select public.game_image_to_storage_wake(485);
