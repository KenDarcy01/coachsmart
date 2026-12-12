-- Soccer starter set 664 3 v 2 Counter Attack, 666 Heading Pairs, 667 4 Goal Game: new set-up pictures (following the
-- original cards, no arrows), hand-made animations, tidied text. Ken 2026-12-12: live without review.
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/664-3-v-2-counter-attack.png', game_video = 'https://coachsmart.app/drills/play.html?game=664',
  game_setup = $t$• Area: half a pitch, 30m wide, with a goal
• Players: 3 attackers at halfway, 2 defenders and a keeper in the half, coach behind the attackers
• Equipment: goal, balls, cones$t$,
  game_how_to_play = $t$• The coach plays the ball to the attackers
• The 3 attackers have 10 seconds to score against the 2 defenders
• Use the extra player: draw a defender, pass, give-and-go, find the free player
• If the defenders win it, they score by dribbling over halfway
• Rotate roles after each attack$t$,
  game_variations = $t$• Add a recovering defender who starts 5m behind
• Cut the time to 8 seconds
• Make it 4 v 3$t$
 where game_id = 664;
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/666-heading-pairs.png', game_video = 'https://coachsmart.app/drills/play.html?game=666',
  game_setup = $t$• Players: in pairs, 5m apart, one ball per pair
• Equipment: soft or size 4 balls for younger groups
• Keep repetitions low: about 10 headers per player$t$,
  game_how_to_play = $t$• Player A throws the ball underarm to Player B's forehead
• Player B steps in and heads it back into A's hands
• Swap after 5 headers
• Progress to heading it back down to the thrower's feet$t$,
  game_variations = $t$• Jumping header from a higher throw
• Head it down into a target zone
• Defensive header: high and far$t$
 where game_id = 666;
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/667-4-goal-game.png', game_video = 'https://coachsmart.app/drills/play.html?game=667',
  game_setup = $t$• Area: 30m x 30m with a small goal (2 cones 2m apart) in each corner
• Players: two teams of 3 or 4
• Equipment: 1 ball, 8 cones, bibs$t$,
  game_how_to_play = $t$• Each team attacks the 2 goals at the far end and defends the 2 at their end
• Score by passing or dribbling through either goal
• If one goal is crowded, switch play to the other
• No goalkeepers
• After a score, the other team restarts from their own end line$t$,
  game_variations = $t$• Only score through the goal on the far side from where you won the ball
• Must switch play before scoring
• Add a neutral player who plays for the team in possession$t$
 where game_id = 667;
select public.game_image_to_storage_wake(664);
select public.game_image_to_storage_wake(666);
select public.game_image_to_storage_wake(667);
