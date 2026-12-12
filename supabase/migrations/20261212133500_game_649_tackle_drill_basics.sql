-- Game 649 Tackle Drill Basics (Clontarf): three phases per Ken 2026-12-12. Set-up pictures from the original card
-- (no arrows), hand-made animation (play.html tabs per phase), text rewritten.
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/tackle-drill-basics.png?v=1',
       game_images = jsonb_build_array(
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/tackle-drill-basics.png?v=1', 'label', 'Phase 1: Backpedal zigzag', 'w', 1800, 'h', 1800),
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/tackle-drill-basics-p2.png?v=1', 'label', 'Phase 2: 1 v 1 tackle, no ball', 'w', 1800, 'h', 1800),
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/tackle-drill-basics-p3.png?v=1', 'label', 'Phase 3: 1 v 1 tackle with the ball', 'w', 1800, 'h', 1800)),
       game_video = 'https://coachsmart.app/drills/play.html?game=649',
       game_setup = $t$• Players: groups of 4 at most
• Area: 8 cones in two columns of four, about 4m between the columns and 3m between the rows
• Equipment: 8 cones, one ball for phase 3$t$,
       game_how_to_play = $t$Phase 1: Backpedal zigzag
1. Line up behind the top left cone.
2. The first player drops into a low tackling stance: chest up, knees bent, hands up ready to check.
3. Backpedal across to the second cone on the right, then the third cone on the left, then the bottom cone on the right, always facing up the pitch.
4. Chop the feet and drive across with the legs at each cone. Never stop or turn your back.
5. After the last cone, turn and sprint back up the outside to the start.
6. The next player goes as soon as the one ahead reaches the second cone.
Phase 2: 1 v 1 tackle, no ball
1. Attackers line up between the two top cones, one defender 2m in front.
2. The defender touches the attacker's chest to start.
3. The attacker has to get to the bottom cones, staying inside the grid.
4. The defender shuffles over and back, side to side, and uses the body to stop them. Hands up, no grabbing.
5. The attacker dips the shoulder to push past.
6. Once you attack, you defend: the attacker runs back round the outside to become the defender, the defender joins the back of the line. On it goes.
Phase 3: 1 v 1 tackle with the ball
1. Same as phase 2, but the attacker on the line has the ball.
2. The defender touches the attacker's chest to start.
3. The attacker bounces on the way in, then solos going past the defender, ball in the far hand.
4. The defender shuffles over and back and uses the body to stop them. Hands up, no grabbing.
5. The attacker dips the shoulder to push through and gets to the bottom cones, staying inside the grid.
6. Once you attack, you defend: run back round the outside, hand pass to the next attacker and step in as the defender. On it goes.$t$
 where game_id = 649;
select public.game_image_to_storage_wake(649);
