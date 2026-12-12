-- Rugby starter games 694, 695, 696 (CoachSmart library): new set-up pictures (CoachSmart green v white), hand-made animations, rugby wording. No YouTube link (Ken removed them 2026-12-12).
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/694-lineout-throw-and-catch.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=694',
       game_setup = $t$A hooker, 3 jumpers (front, middle and back spots) and a scrum-half, with a fly-half to pass to
Work in the 15m channel from the touchline, between the 5m and 15m lines
Balls and cones to mark the jumping spots$t$,
       game_how_to_play = $t$1. The jumpers move to the called spot: front, middle or back
2. The hooker throws in straight down the middle of the lineout
3. The catcher takes it two-handed and delivers it to the scrum-half
4. The scrum-half passes away
5. Make a new call and go again$t$
 where game_id = 694;
select public.game_image_to_storage_wake(694);
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/695-kick-return-counter.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=695',
       game_setup = $t$3 receivers in the back field against 3 chasers
An area 40m x 30m
Balls, cones and tag belts$t$,
       game_how_to_play = $t$1. The coach kicks the ball long to the receivers
2. The receivers catch and counter-attack together
3. The chasers try to tag the ball carrier
4. Score a try over the chasers' end line$t$
 where game_id = 695;
select public.game_image_to_storage_wake(695);
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/696-continuity-waves.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=696',
       game_setup = $t$Teams of 4 attack in waves against 2 defenders
An area 30m x 25m with a try line at each end
Balls, cones and tag belts$t$,
       game_how_to_play = $t$1. The first wave of 4 attacks 2 defenders and scores at the far line
2. As soon as they score, the next wave goes straight back the other way against 2 new defenders
3. A tag means the carrier must pass immediately
4. Keep the waves going for 3 minutes$t$
 where game_id = 696;
select public.game_image_to_storage_wake(696);
