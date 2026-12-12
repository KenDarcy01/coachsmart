-- Games 594 Skills Box, 595 Hook Shot Drill, 602 Hand Pass Team Game, 604 Dynamite (CoachSmart library, football):
-- new pictures in club colour v white, hand-made animations and CoachSmart wording.
-- Undo: game_image = 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/game-images/<id>.jpg', game_video = null.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/594-skills-box.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=594',
       game_setup = $t$A wall with open space in front of it, 30m or more
A ball (or sliotar) for every player$t$,
       game_how_to_play = $t$Phase 1: 1m from the wall
1. Hand pass against the wall and take the rebound
2. Throw it high against the wall and catch it over your head
Phase 2: 5m from the wall
1. Kick against the wall and catch the rebound. Use both feet (hurling and camogie: ground strike)
Phase 3: 30m out
1. With your back to the wall, solo out 30m and turn
2. Run back in and kick against the wall on the run (hurling and camogie: strike)
3. Catch it before it hits the ground and keep going$t$
 where game_id = 594;
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/595-hook-shot-drill.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=595',
       game_setup = $t$Two teams of 4, one in club colour and one in white, in a line on the end line either side of the goals
4 cones down each side, a coach inside each line of cones with footballs$t$,
       game_how_to_play = $t$1. On the coach's call, the next player in each line runs out down the outside of the cones
2. As they curl round the bottom cone, the coach hand passes to them
3. Take it on the run and shoot for a point with a hook kick
4. Jog back up the middle and join the back of your line
5. Keep it going. Use the other foot when the teams swap sides$t$
 where game_id = 595;
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/602-hand-pass-team-game.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=602',
       game_setup = $t$Two small pitches side by side, each with a cone goal at both ends, no keepers
4 teams of 2 (bibs), 2 v 2 on each pitch, one ball per pitch$t$,
       game_how_to_play = $t$1. Hand pass only. Move after every pass and take every pass on the run
2. Score by hand passing the ball through the goal you're attacking
3. After a score, the other team collects it behind the goal and goes straight again
4. First team to 3 wins (or whatever score suits). The winners on Pitch 1 then play the winners on Pitch 2$t$
 where game_id = 602;
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/604-dynamite.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=604',
       game_setup = $t$A pitch with a goal at each end, and a smaller square marked out in the middle
Two teams (club colour v white), each defending one goal$t$,
       game_how_to_play = $t$1. Both teams play a hand passing game inside the small square. Win it back by intercepting or tackling
2. After about a minute the coach blows the whistle. The team with the ball breaks out of the square and attacks the other team's goal
3. The team without the ball turns and defends their goal
4. Back into the square and go again$t$
 where game_id = 604;
select public.game_image_to_storage_wake(594);
select public.game_image_to_storage_wake(595);
select public.game_image_to_storage_wake(602);
select public.game_image_to_storage_wake(604);
