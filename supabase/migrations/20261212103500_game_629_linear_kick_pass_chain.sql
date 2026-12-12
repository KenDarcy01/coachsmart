-- Game 629 Linear Kick Pass Chain (Clontarf, Ken 2026-12-12): two players at each end cone, one on each middle cone.
-- New set-up picture (no arrows), hand-made animation, and set-up / how to play rewritten to match.
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/linear-kick-pass-chain.png?v=1',
       game_video = 'https://coachsmart.app/drills/play.html?game=629',
       game_setup = $t$• Area: a 60m channel with 4 cones in a line, 20m apart (Cones 1 to 4)
• Players: 6 per group. 2 at each end cone (Cones 1 and 4), 1 on each middle cone (Cones 2 and 3)
• Equipment: 1 football, spares nearby$t$,
       game_how_to_play = $t$1. The player at Cone 1 kick passes over the player at Cone 2 to the player at Cone 3.
2. The kicker follows the kick and takes Cone 2.
3. As the ball goes over their head, the player at Cone 2 runs on past Cone 3.
4. The player at Cone 3 catches and gives a pop pass to the runner, then stays on Cone 3.
5. The runner takes it in stride and hand passes to the end player at Cone 4, then joins the back of that line.
6. No run round the cone: the end player catches and kick passes straight back over Cone 3 to the player at Cone 2, then takes Cone 3.
7. The player at Cone 3 runs on past Cone 2, takes the pop pass and hand passes to the end player at Cone 1. Keep it going both ways.$t$
 where game_id = 629;
select public.game_image_to_storage_wake(629);
