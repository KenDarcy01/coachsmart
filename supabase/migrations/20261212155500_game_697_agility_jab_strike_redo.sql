-- 697 Agility Jab and Strike (Clontarf hurling/camogie): redone to the drill rules. Two set-up pictures without arrows,
-- continuous 2-phase animation (next player goes while the one in front works; strike on the run), new text.
update public.games set
  game_image = 'https://coachsmart.app/clontarf-gaa/games/agility-jab-and-strike.png?v=1',
  game_images = jsonb_build_array(
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/agility-jab-and-strike-p1.png?v=1', 'label', 'Phase 1: Sprint, jab lift, strike', 'w', 1800, 'h', 1800),
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/agility-jab-and-strike-p2.png?v=1', 'label', 'Phase 2: Beat the defender', 'w', 1800, 'h', 1800)),
  game_video = 'https://coachsmart.app/drills/play.html?game=697',
  game_setup = $t$• 3 lanes side by side facing the posts
• Each lane: a start cone, a cone straight ahead and a cone diagonally back to the right
• A sliotar on the ground in each lane, past the cones
• A line of 3 behind each start cone (9 players), all with hurleys
• Phase 2: add one defender in each lane, standing past the sliotar (12 players)$t$,
  game_how_to_play = $t$PHASE 1: SPRINT, JAB LIFT, STRIKE (0:02 to 0:23)
1. On the coach's signal, the first player in each lane sprints to the cone straight ahead.
2. Backpedal diagonally to the second cone on the right, staying low.
3. Drive forward out of the turn towards the sliotar.
4. Jab lift the sliotar on the move, never slowing down.
5. Strike on the run towards the posts.
6. The next player goes as soon as the one in front starts to backpedal. After the strike, jog back round the outside of the lane to the end of the line.
PHASE 2: BEAT THE DEFENDER (0:23 to 0:43)
1. Same start: sprint, backpedal, drive to the sliotar and jab lift on the move.
2. A defender waits past the sliotar. Sell a dummy one way and go past the other side.
3. Strike on the run and score before the defender recovers.
4. Swap: the attacker stays on as the next defender, and the defender jogs back to the end of the line.$t$
where game_id = 697;
select public.game_image_to_storage_wake(697);
