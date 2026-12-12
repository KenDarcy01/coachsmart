-- Rugby starter games 684, 685, 686, 676 (CoachSmart library): new set-up pictures (CoachSmart green v white), hand-made animations, rugby wording. No YouTube link (Ken removed them 2026-12-12).
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/684-support-lines-pop-pass.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=684',
       game_setup = $t$Groups of 3 (a carrier and 2 support runners) plus a shield holder
A channel 15m x 25m
Balls, a tackle shield and cones$t$,
       game_how_to_play = $t$1. The carrier runs into the shield and turns to present the ball
2. The first support runner hits a short line and takes a pop pass
3. The second runner stays deeper for a second pop or a wider pass
4. Finish with a try$t$
 where game_id = 684;
select public.game_image_to_storage_wake(684);
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/685-grid-passing-warm-up.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=685',
       game_setup = $t$Groups of 4 to 6 in a 10m square
1 ball per group and 4 cones$t$,
       game_how_to_play = $t$1. Players jog around inside the grid, passing to any team-mate
2. The receiver calls their name before the pass
3. Every 30 seconds add a rule: pass left only, then pass right only
4. Finish with dynamic stretches$t$
 where game_id = 685;
select public.game_image_to_storage_wake(685);
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/686-rats-and-rabbits.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=686',
       game_setup = $t$Two teams in pairs, facing each other across a centre line, 1m apart
A safe line 10m behind each team
Cones$t$,
       game_how_to_play = $t$1. One team is the Rats, the other team is the Rabbits
2. The coach calls 'Rats!' or 'Rabbits!'
3. The called team chases; the other team turns and runs to their safe line
4. A tag before the safe line scores a point$t$
 where game_id = 686;
select public.game_image_to_storage_wake(686);
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/676-build-up-from-the-back.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=676',
       game_setup = $t$A goalkeeper, 4 defenders and 2 midfielders against 4 pressing attackers
Half a pitch, with 2 small target gates on halfway
A goal, balls, bibs and cones$t$,
       game_how_to_play = $t$1. The goalkeeper starts with the ball
2. The building team scores by passing or dribbling through a target gate on halfway
3. The pressing team scores in the big goal if they win the ball
4. Reset with the goalkeeper after each score$t$
 where game_id = 676;
select public.game_image_to_storage_wake(676);
