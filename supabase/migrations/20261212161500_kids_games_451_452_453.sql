-- Kids' games 451, 452, 453 (CoachSmart library): new set-up pictures in club colour v white, hand-made animations, CoachSmart wording.
-- The old YouTube cartoon is kept in game_link. Undo: game_video = game_link, game_image = '.../game-images/<id>.jpg'.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/451-pass-the-guard.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=451',
       game_setup = $t$A 15m x 15m grid with a cone at each corner
2 or 3 guards (or a coach) in the middle, each in their own lane
Everyone else on one side of the grid with a football each$t$,
       game_how_to_play = $t$1. On the call, everyone solos across to the other side without being tagged
2. Solo (bounce or toe-tap) every 4 steps
3. Guards stay in their lane and move up and down it to tag
4. Tagged? You're out
5. Turn and go back the other way on the next call
6. The last player not tagged wins$t$
 where game_id = 451;
select public.game_image_to_storage_wake(451);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/452-knock-the-castle.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=452',
       game_setup = $t$A 25m x 25m grid with a castle of cones in the middle
4 players protect the castle inside the grid
Everyone else outside the grid with plenty of balls around the edge$t$,
       game_how_to_play = $t$1. The 4 defenders protect the castle from inside the grid
2. The attackers roll balls along the ground from outside the grid to knock the castle down
3. Defenders block the ball and roll it back out
4. Knock a cone over: 1 point
5. Play for 2 minutes, then swap
6. The team with the most points wins$t$
 where game_id = 452;
select public.game_image_to_storage_wake(452);
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/453-touchdown.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=453',
       game_setup = $t$A large grid, 30m x 30m
2 defenders in the middle
Everyone else on one end line with a ball each$t$,
       game_how_to_play = $t$1. On the coach's call "Hike!", everyone sets off, soloing every 4 steps
2. The defenders try to tackle and knock the ball away
3. Make it to the far line without losing the ball: touchdown!
4. Then go back the other way
5. Most touchdowns wins. After a set time, swap the defenders$t$
 where game_id = 453;
select public.game_image_to_storage_wake(453);
