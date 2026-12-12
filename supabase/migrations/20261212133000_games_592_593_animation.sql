-- Games 592 Shooting Game and 593 Shooting Relay (CoachSmart library, football): new pictures in club colour v white,
-- hand-made animations and CoachSmart wording.
-- Undo: game_image = 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/game-images/592.jpg' / '.../593.jpg', game_video = null.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/592-shooting-game.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=592',
       game_setup = $t$Two teams of 4, one in club colour and one in white
A line each on the end line, either side of the goals
4 cones in a line out from each side of the goals, a coach with footballs in front of the goals$t$,
       game_how_to_play = $t$1. On the coach's call, the next player in each line weaves out through the cones
2. As they turn the last cone and face the goals, the coach rolls a ball out in front of them
3. Pick it up on the run and shoot for a point without stopping
4. Jog back round the outside, clear of the cones, and join the back of your line
5. Keep it going so every player gets plenty of shots. First team to 10 points wins$t$
 where game_id = 592;
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/593-shooting-relay.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=593',
       game_setup = $t$Two teams, one in club colour and one in white, each in a line facing the goals
One ball per player on the goal line$t$,
       game_how_to_play = $t$1. On the coach's call, player 1 from each team sprints in and picks up a ball
2. Solo it back out and hand pass to player 2, who runs onto it and shoots without stopping
3. The shooter follows the shot in, picks up the next ball and solos it out for player 3
4. After passing, jog round the outside to the back of your line
5. Keep going until everyone has had a shot. First team finished wins$t$
 where game_id = 593;
select public.game_image_to_storage_wake(592);
select public.game_image_to_storage_wake(593);
