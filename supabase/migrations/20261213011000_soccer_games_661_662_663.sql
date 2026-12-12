-- Soccer starter set 661 Shooting from the Edge, 662 Triangle Passing, 663 Crossing and Finishing: new set-up pictures
-- (following the original cards, no arrows), hand-made animations, tidied text. Ken 2026-12-12: live without review.
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/661-shooting-from-the-edge.png', game_video = 'https://coachsmart.app/drills/play.html?game=661',
  game_setup = $t$• Area: the penalty area and 10m outside it, a cone each side outside the box
• Players: 3 players plus a goalkeeper
• Equipment: goal, balls, 2 cones$t$,
  game_how_to_play = $t$• Player 3 passes to Player 1 at the left cone
• Player 2 runs from the right cone to the edge of the box
• Player 1 passes into Player 2's run
• Player 2 shoots first time or after one touch
• Rotate one place after each shot$t$,
  game_variations = $t$• Shoot with the weaker foot
• Add a defender chasing Player 2
• Player 1 lays it back for a shot from distance$t$
 where game_id = 661;
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/662-triangle-passing.png', game_video = 'https://coachsmart.app/drills/play.html?game=662',
  game_setup = $t$• Area: 3 cones in a triangle, 10m apart (A, B and C)
• Players: groups of 4 to 6, 2 at the first cone
• Equipment: 1 ball per group, 3 cones$t$,
  game_how_to_play = $t$• Pass from A to B, then follow your pass round the outside
• B receives, turns and passes to C, then follows
• C passes back to A and follows
• Time your run to arrive as the ball arrives; keep the ball moving
• Change direction after 2 minutes$t$,
  game_variations = $t$• One-touch passing
• Receive on the back foot and pass with the other foot
• Add a second ball$t$
 where game_id = 662;
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/663-crossing-and-finishing.png', game_video = 'https://coachsmart.app/drills/play.html?game=663',
  game_setup = $t$• Area: half a pitch, a cone out on each wing
• Players: a wide player on each wing, 2 strikers and a goalkeeper
• Equipment: goal, balls, cones$t$,
  game_how_to_play = $t$• The wide player dribbles down the wing to the cone
• Both strikers attack the box: one to the near post, one to the far post
• The wide player crosses
• The strikers finish first time
• Then the other wing goes$t$,
  game_variations = $t$• Add a defender in the box
• Cut-back cross from the byline only
• 2 points for a first-time finish$t$
 where game_id = 663;
select public.game_image_to_storage_wake(661);
select public.game_image_to_storage_wake(662);
select public.game_image_to_storage_wake(663);
