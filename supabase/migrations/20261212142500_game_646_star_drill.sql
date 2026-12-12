-- 646 Star Drill Handpassing (Clontarf): hand-made 3-phase animation (1, 2 then 3 balls), set-up pictures (no arrows) and new text.
update public.games set
  game_image = 'https://coachsmart.app/clontarf-gaa/games/star-drill-handpassing.png?v=1',
  game_images = jsonb_build_array(
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/star-drill-handpassing-p1.png?v=1', 'label', 'Phase 1: One ball', 'w', 1800, 'h', 1800),
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/star-drill-handpassing-p2.png?v=1', 'label', 'Phase 2: Add a second ball', 'w', 1800, 'h', 1800),
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/star-drill-handpassing-p3.png?v=1', 'label', 'Phase 3: Three balls at once', 'w', 1800, 'h', 1800)),
  game_video = 'https://coachsmart.app/drills/play.html?game=646',
  game_setup = $t$• Five cones in a star, about 12 metres between cones.
• Number the cones 1 to 5 in passing order, so every pass goes across the star and skips the cone beside it.
• A line of 3 behind each cone for Phases 1 and 2 (15 players), a line of 4 for Phase 3 (20 players).
• Footballs: one for Phase 1, two for Phase 2, three for Phase 3.$t$,
  game_how_to_play = $t$PHASE 1: ONE BALL (0:02 to 0:26)
1. The front player at cone 1 hand passes across the star to cone 2.
2. They follow their pass and jog round the side to the back of line 2.
3. The front player at cone 2 steps in off the cone, takes the pass on the run and hand passes straight on across to cone 3.
4. Same again: 3 to 4, 4 to 5, 5 back to 1.
5. The next player steps up to the cone as soon as the front one goes.
PHASE 2: ADD A SECOND BALL (0:26 to 0:45)
1. Start a second ball at cone 3, half a beat after cone 1 passes.
2. Both balls go the same way round: 1, 2, 3, 4, 5.
3. Same rules: step in, take it on the run, give it straight on, follow your pass.
4. Heads up: know where both balls are and call for it as you step in.
PHASE 3: THREE BALLS AT ONCE (0:45 to 1:02)
1. Lines of 4. Balls start at cones 1, 3 and 5, each a third of a beat after the one before.
2. All three go the same way round.
3. Only pass when your receiver has stepped in: ball to chest height, in front of them.
4. Fast hands, step up quickly, keep all three balls moving.$t$
where game_id = 646;
select public.game_image_to_storage_wake(646);
