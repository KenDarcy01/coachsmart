-- Shooting Circle (645), Ken 2026-12-11: shoot for points, pop pass from a little further out,
-- Phase 3 adds a shadow defender on the shot, Phase 4 beat the defender and go for goal
-- (Phases 3 and 4 off the right, as Phase 1).
update public.games set
  game_setup = $s$Set up three positions facing the H-posts: a cone out on the right wing (Player 2), a top cone queue (Player 3), and a cone out on the left wing (Player 4).
Queue remaining players with balls at the starting cone (Player 1 position).
Phase 2: mirror the set-up so the starting queue and the first pass are on the left.
Phases 3 and 4: back to the Phase 1 set-up, plus one defender beside the posts.$s$,
  game_how_to_play = $h$1. Phase 1 (anticlockwise, point off the right): Player 1 handpasses to Player 2 and arcs round the wing cone to take a pop pass back on the move, without stopping.
2. Player 1 handpasses to Player 3 at the top cone and joins the back of Player 3's queue.
3. Player 3 handpasses to Player 4 and arcs round the cone to take a pop pass back at full pace.
4. Player 3 kicks a point off the right while moving at pace.
5. Rotation: Player 3 retrieves the ball and joins the back of the starting queue.
6. Phase 2 (clockwise, point off the left): run the same pattern in reverse, starting on the left, so players work off both sides of the body.
7. Phase 3 (off the right): a shadow defender steps out from the posts to close the shooter down without tackling. Kick the point under pressure.
8. Phase 4 (off the right): the defender comes out live. Player 3 commits him, steps inside and goes for goal.$h$,
  game_teaching_points = $t$• Never stop to receive: take every pass at full pace.
• Leave a gap between the runner and the pop passer so the pass is taken in stride.
• Ensure handpasses are crisp and weighted accurately in front of the runner.
• Maintain head-up awareness and compose yourself before kicking the point.
• Under pressure, keep the same technique; against a live defender, commit him before going for goal.$t$
where game_id = 645;
