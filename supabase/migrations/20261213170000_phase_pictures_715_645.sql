-- One picture per phase (Ken 2026-12-13: "Beat your marker is in 3 phases. Separate it out").
-- 715 1 v 1 Beat Your Marker (3 phases) and 645 Shooting Circle (4 phases): set-up stills drawn
-- from website/drills/engine-<id>.js (tools/drills-kit still.js, Clontarf red). 645's How to play
-- is rewritten as "Phase N: title" headings with steps numbered from 1 under each, same words.
-- game_image_to_storage_wake moves the pictures into storage.
update public.games set game_images = jsonb_build_array(
  jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/715-1v1-beat-your-marker-p1.png?v=1', 'label', 'Phase 1: Break past the player', 'w', 1800, 'h', 1800),
  jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/715-1v1-beat-your-marker-p2.png?v=1', 'label', 'Phase 2: Move for the ball played in', 'w', 1800, 'h', 1800),
  jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/715-1v1-beat-your-marker-p3.png?v=1', 'label', 'Phase 3: Lose your marker', 'w', 1800, 'h', 1800))
where game_id = 715;

update public.games set game_images = jsonb_build_array(
  jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/645-shooting-circle-p1.png?v=1', 'label', 'Phase 1: Anticlockwise, point off the right', 'w', 1800, 'h', 1800),
  jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/645-shooting-circle-p2.png?v=1', 'label', 'Phase 2: Clockwise, point off the left', 'w', 1800, 'h', 1800),
  jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/645-shooting-circle-p3.png?v=1', 'label', 'Phase 3: Shadow defender, point off the right', 'w', 1800, 'h', 1800),
  jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/645-shooting-circle-p4.png?v=1', 'label', 'Phase 4: Beat the defender, go for goal', 'w', 1800, 'h', 1800)),
  game_how_to_play = $t$Phase 1: Anticlockwise, point off the right
1. Player 1 handpasses to Player 2 and arcs round the wing cone to take a pop pass back on the move, without stopping.
2. Player 1 handpasses to Player 3 at the top cone and joins the back of Player 3's queue.
3. Player 3 handpasses to Player 4 and arcs round the cone to take a pop pass back at full pace.
4. Player 3 kicks a point off the right while moving at pace.
5. Rotation: Player 3 retrieves the ball and joins the back of the starting queue. Keep it flowing: the next runner sets off just after the player in front takes the pop pass off the first cone.
Phase 2: Clockwise, point off the left
1. Run the same pattern in reverse, starting on the left, so players work off both sides of the body.
Phase 3: Shadow defender, point off the right
1. A shadow defender steps out from the posts to close the shooter down without tackling.
2. Kick the point under pressure.
Phase 4: Beat the defender, go for goal
1. The defender comes out live, with a goalkeeper in the goals.
2. Player 3 dummies to the right, goes left past the defender and shoots for goal.$t$
where game_id = 645;

select public.game_image_to_storage_wake(715);
select public.game_image_to_storage_wake(645);
