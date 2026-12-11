-- Shooting Circle (645), Ken 2026-12-11: side cones out on the wings, receivers take every
-- pass at pace (never stop), Phase 2 is the same pattern clockwise, shooting off the left.
update public.games set
  game_setup = $s$Set up three positions facing the H-posts: a cone out on the right wing (Player 2), a top cone queue (Player 3), and a cone out on the left wing (Player 4).
Queue remaining players with balls at the starting cone (Player 1 position).
Phase 2: mirror the set-up so the starting queue and the first pass are on the left.$s$,
  game_how_to_play = $h$1. Phase 1 (anticlockwise, shoot off the right): Player 1 handpasses to Player 2 and runs past to take a pop pass back on the move, without stopping.
2. Player 1 handpasses to Player 3 at the top cone and joins the back of Player 3's queue.
3. Player 3 handpasses to Player 4 and runs past to take a pop pass back at full pace.
4. Player 3 shoots on goal off the right while moving at pace.
5. Rotation: Player 3 retrieves the ball and joins the back of the starting queue.
6. Phase 2 (clockwise, shoot off the left): run the same pattern in reverse, starting on the left, so players work off both sides of the body.$h$,
  game_teaching_points = $t$• Never stop to receive: take every pass at full pace.
• Time runs so you receive pop passes at full pace without stopping.
• Ensure handpasses are crisp and weighted accurately in front of the runner.
• Maintain head-up awareness and compose yourself before taking the final shot.$t$
where game_id = 645;
