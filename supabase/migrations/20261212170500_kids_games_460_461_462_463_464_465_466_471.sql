-- Kids' games 460, 461, 462, 463, 464, 465, 466, 471 (CoachSmart library): new set-up pictures in club colour v white, hand-made animations, CoachSmart wording.
-- The old YouTube cartoon is kept in game_link. Undo: game_video = game_link, game_image = '.../game-images/<id>.jpg'.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/460-traffic-warden.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=460',
       game_setup = $t$One player is the traffic warden, standing at a cone
Everyone else on a start line 30m away with a ball each$t$,
       game_how_to_play = $t$1. On "Green light!", solo and bounce towards the warden's cone
2. On "Red light!", freeze perfectly still
3. If the warden catches you moving after "Red light!", take 3 steps back
4. The first player to touch the cone wins and becomes the next warden$t$
 where game_id = 460;
select public.game_image_to_storage_wake(460);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/461-croke-parks-extreme-tunnel.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=461',
       game_setup = $t$Mark out a tunnel about 20m long and 15m wide with cones
Team 1 stand in pairs on both sides of the tunnel, a ball between each pair
Team 2 line up at the start of the tunnel with a ball each$t$,
       game_how_to_play = $t$1. Team 1 roll their balls across the tunnel to their partner, along the ground
2. Team 2 run through the tunnel one at a time, bouncing and soloing
3. Every time a runner is hit by a rolling ball, their team loses 10 points
4. When all of Team 2 are through, swap roles
5. The team with the most points wins$t$
 where game_id = 461;
select public.game_image_to_storage_wake(461);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/462-alligators-in-the-swamp.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=462',
       game_setup = $t$Mark out a grid 25m x 25m with a swamp (a channel) down the middle and a den beside it
Split the players into 3 even teams
One team are the alligators in the swamp; the other two teams stand on each side of the grid with plenty of balls$t$,
       game_how_to_play = $t$1. The outside teams strike the balls along the ground across the swamp to the other side
2. The alligators try to stop every ball crossing the swamp
3. When an alligator stops a ball, they bring it to the den and get straight back into the swamp
4. Play for a set time, then swap so every team has a go in the middle
5. The team with the most balls in the den wins$t$
 where game_id = 462;
select public.game_image_to_storage_wake(462);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/463-triple-threat.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=463',
       game_setup = $t$Set up a grid in front of a goal
Split the players into 3 teams
Coaches stand at different points around the outside of the grid with balls, ready to feed them in$t$,
       game_how_to_play = $t$1. A coach plays a ball into the grid, at random
2. Whichever team wins the ball are the attacking team; the other 2 teams defend
3. The attacking team try to score a goal
4. Play until a team scores 3 goals, then switch teams$t$
 where game_id = 463;
select public.game_image_to_storage_wake(463);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/464-through-the-circle.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=464',
       game_setup = $t$Mark out a big circle, 20m wide, with a small circle in the middle of it
A third of the players stand in the small circle with a ball each
The rest of the players stand around the outside of the big circle$t$,
       game_how_to_play = $t$1. On the coach's call, the players in the middle solo out to a player on the outside, hand pass to them and run on to get it back
2. Solo back into the small circle for a point, then go again to a different player
3. Players have 2 minutes to get as many points as they can, then a new group goes into the middle$t$
 where game_id = 464;
select public.game_image_to_storage_wake(464);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/465-bullseye.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=465',
       game_setup = $t$Split the group into pairs, one ball per pair
Partners stand facing each other about 15m apart with a cone halfway between them$t$,
       game_how_to_play = $t$1. Strike the ball from your hands and try to hit the cone
2. Your partner collects the ball and takes the next turn
3. Keep taking turns; the player who hits the cone the most times wins
4. Change the pairs around so everyone plays against a different partner$t$
 where game_id = 465;
select public.game_image_to_storage_wake(465);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/466-goals-goals-goals.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=466',
       game_setup = $t$Mark out a grid 30m x 30m and use cones to make lots of small goals spread around it
Players work in pairs, one ball per pair$t$,
       game_how_to_play = $t$1. Pairs move around the grid with the ball
2. On the coach's call, pairs have 1 minute to score through as many goals as they can
3. To score, hand pass the ball through a goal to your partner on the other side, then find a new goal
4. The pair who pass through the most goals wins$t$
 where game_id = 466;
select public.game_image_to_storage_wake(466);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/471-rob-the-nest.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=471',
       game_setup = $t$Set out a grid 25m x 25m with a cone at each corner
Make a circle of cones in the middle of the grid and fill it with lots of balls
Split the players into 4 teams, one team at each corner$t$,
       game_how_to_play = $t$1. On the coach's call, one player from each team runs into the middle and takes one ball from the nest
2. They bring it back to their team, and the next player goes
3. Keep going until all the balls are gone from the nest
4. The team with the most balls wins$t$
 where game_id = 471;
select public.game_image_to_storage_wake(471);
