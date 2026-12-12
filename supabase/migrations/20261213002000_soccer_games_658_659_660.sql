-- Soccer starter set 658 Passing Through Gates, 659 Cone Slalom Dribble, 660 1 v 1 to Goal: new set-up pictures
-- (following the original cards, no arrows), hand-made animations, tidied text. Ken 2026-12-12: soccer/rugby set
-- goes live without review. No YouTube links (Ken 2026-12-12).
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/658-passing-through-gates.png', game_video = 'https://coachsmart.app/drills/play.html?game=658',
  game_setup = $t$• Area: 30m x 30m with 6 to 8 gates (2 cones 1m apart) spread around
• Players: in pairs
• Equipment: 1 ball per pair, 12 to 16 cones$t$,
  game_how_to_play = $t$• Pairs move round the area together
• Pass on the ground through a gate to your partner: 1 point
• The receiver runs onto the pass and dribbles on to find another gate
• You can't use the same gate twice in a row
• Play for 60 seconds: the pair with the most points wins$t$,
  game_variations = $t$• Weaker foot only
• One-touch passes through the gate
• Add a defending pair who try to block the gates$t$
 where game_id = 658;
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/659-cone-slalom-dribble.png', game_video = 'https://coachsmart.app/drills/play.html?game=659',
  game_setup = $t$• Players: groups of 3 or 4 behind a start cone
• Area: a line of 6 cones, 2m apart, for each group
• Equipment: 1 ball per group, 7 cones$t$,
  game_how_to_play = $t$• The first player dribbles in and out of the cones to the end
• Turn at the last cone and dribble straight back
• Pass to the next player, who is already moving and goes straight away
• Join the back of your line; run it as a relay against the other groups$t$,
  game_variations = $t$• Inside of the foot only, then outside only
• Use the sole to roll the ball across at each cone
• Race: the first group to finish 3 full rounds wins$t$
 where game_id = 659;
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/660-1-v-1-to-goal.png', game_video = 'https://coachsmart.app/drills/play.html?game=660',
  game_setup = $t$• Area: 20m x 15m with a goal at one end
• Players: attackers at the far end, defenders beside the goal
• Equipment: goal, balls, 4 cones$t$,
  game_how_to_play = $t$• The defender passes the ball to the attacker and steps out to defend
• The attacker takes them on and tries to score
• If the defender wins the ball, they dribble out over the attacker's line
• Swap lines after each go$t$,
  game_variations = $t$• Add a goalkeeper
• Give the attacker 6 seconds to score
• Go 2 v 1 to work on combining$t$
 where game_id = 660;
select public.game_image_to_storage_wake(658);
select public.game_image_to_storage_wake(659);
select public.game_image_to_storage_wake(660);
