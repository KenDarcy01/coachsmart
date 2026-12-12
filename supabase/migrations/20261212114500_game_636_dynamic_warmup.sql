-- Game 636 GAA 15 Dynamic Warmup (Clontarf): picture as the original card (both lines in club colour, no arrows),
-- hand-made 3-phase animation, setup and how to play rewritten to match.
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/gaa-15-dynamic-warmup.png?v=3',
       game_video = 'https://coachsmart.app/drills/play.html?game=636',
       game_setup = $t$• Two channels side by side, each about 20m long and 5m wide, with a cone at each corner (8 cones)
• Players: two lines of 6, each behind the inside bottom cone of a channel
• Equipment: 8 cones. Footballs optional for later phases$t$,
       game_how_to_play = $t$PHASE 1: RUNNING AND DYNAMIC STRETCHES
1. Jog up the inside of your channel doing the movement the coach calls: high knees, heel flicks, groin openers, arm circles.
2. At the top cone, cross over and jog back down the outside to the end of your line.
3. The next player goes when the one in front is halfway up.
PHASE 2: BODY CONTROL AND STRENGTH
1. Go up the inside slowly and under control: walking lunges, bodyweight squats, single-leg hops.
2. Hold a side plank at the top cone if the coach calls it.
3. Jog back down the outside to the end of your line.
PHASE 3: ACCELERATIONS AND CUTTING
1. Sprint hard up the inside of the channel.
2. Plant on the outside foot and cut sharply at the top cone.
3. Decelerate under control down the outside and rejoin your line.$t$
 where game_id = 636;
select public.game_image_to_storage_wake(636);
