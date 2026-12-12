-- Game 702 Clontarf Athletic Warm Up (Ken 2026-12-11): four phase pictures in one 20 m grid with cones at 10 m
-- (no arrows, no zig zag cones), a 2x2 cover, and How to Play written phase by phase.
-- The old cover is in project files deck-import-video-warm-up/diagrams/athletic-warm-up.png (storage 702-image.png is overwritten).
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/athletic-warm-up.png?v=3',
       game_images = jsonb_build_array(
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/athletic-warm-up-p1.png?v=3', 'label', 'Phase 1: Raise', 'w', 1800, 'h', 1800),
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/athletic-warm-up-p2.png?v=3', 'label', 'Phase 2: Mobilise', 'w', 1800, 'h', 1800),
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/athletic-warm-up-p3.png?v=3', 'label', 'Phase 3: Running mechanics', 'w', 1800, 'h', 1800),
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/athletic-warm-up-p4.png?v=3', 'label', 'Phase 4: Potentiate', 'w', 1800, 'h', 1800)),
       game_setup = $t$Whole squad, no ball, 12 to 15 minutes
One 20 m grid for every phase: a line of cones at the start, at 10 m (halfway) and at 20 m
Players in lines behind the start cones, one line per lane
Four phases in order: raise, mobilise, running mechanics, potentiate (23 exercises; the times show where each one is in the video)$t$,
       game_how_to_play = $t$PHASE 1: RAISE, lift the heart rate (0:00 to 0:40). Out and back over the full 20 m
1. Forward jog: easy jog out to the 20 m cones, jog back (0:02)
2. Backward run: run backwards out, light on the toes, jog back (0:07)
3. Side shuffle: face the same way out and back so both sides work, don't cross the feet (0:11)
4. High knees: quick high knees out, jog back (0:20)
5. Zig zags: weave across the grid from cone to cone, cutting hard off the outside foot (0:31)
PHASE 2: MOBILISE, open the hips and legs (0:40 to 2:08). Walk to the 10 m cones, slow and controlled
6. Open the gates: knee up and round to the side, alternate legs (0:40)
7. Walking lunges with an overhead reach (0:45)
8. Squat walk: stay low, chest up (0:57)
9. Walking quad stretch: heel to backside, reach forward with the other arm (1:04)
10. Walking knee hugs: pull the knee to the chest, up on the toes (1:14)
11. Single leg hinge: flat back, reach down as the back leg lifts, the deadlift shape (1:24)
12. Lateral lunges: step wide, sit into one hip, other leg straight (1:32)
13. Inchworm: hands down, walk out to a press-up, walk the feet in (1:44)
14. World's greatest stretch: lunge, elbow to the instep, rotate and reach up (1:55)
PHASE 3: RUNNING MECHANICS, sharpen the running action (2:08 to 2:45). Over 10 m
15. March on the spot: knee up, toe up, opposite arm (2:08)
16. A-skips to the 10 m cones: the same shape with a skip (2:10)
17. Lateral march on the spot (2:19)
18. Lateral marches, then skips, sideways to the 10 m cones (2:24)
19. Carioca: sideways to the 10 m cones, back leading with the other leg (2:39)
PHASE 4: POTENTIATE, fast and explosive (2:45 to 3:20). Sprint the full 20 m, walk back
20. Lean and fall: lean forward until you have to step, then sprint (2:45)
21. Press-up start: from the press-up position, get up and sprint (2:52)
22. Coach's call: change the start position on the coach's call, then sprint (3:03)
23. Pogo hops on the spot, then sprint (3:09)$t$
 where game_id = 702;

select public.game_image_to_storage_wake(702);
