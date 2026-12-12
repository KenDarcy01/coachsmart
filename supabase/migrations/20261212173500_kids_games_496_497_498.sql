-- Kids' games 496 What A Strike, 497 Pot The Ball, 498 Infiltrate: new set-up pictures (from the original cards),
-- hand-made animations, tidied text. Ken 2026-12-12: kids' games live without review. YouTube kept in game_link.
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/496-what-a-strike.png', game_video = 'https://coachsmart.app/drills/play.html?game=496',
  game_setup = $t$• Area: a big circle of cones with a goal at each end and 2 or 3 cones inside each goal
• Players: 2 teams of 3, never more than 3 v 3
• Equipment: plenty of balls with the coach$t$,
  game_how_to_play = $t$• The coach throws the ball in
• Pass and move to set up a strike
• A goal is 1 point; hitting a cone in the goal is 3 points
• Every time there is a score, the coach throws in another ball
• Play for a set time or until a team has hit all their cones$t$,
  game_variations = $t$• Add more cones along the goal line and in the corners of the goal for corner shots
• Make the circle bigger or smaller
• Always 3 v 3, never more than that$t$
 where game_id = 496;
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/497-pot-the-ball.png', game_video = 'https://coachsmart.app/drills/play.html?game=497',
  game_setup = $t$• Area: a 25m x 25m grid with 6 goals 2m wide round the edge, like the pockets on a pool table
• Players: 2 teams
• Equipment: plenty of balls with the coach$t$,
  game_how_to_play = $t$• The coach throws the ball in
• Teams pass and move and try to score in any of the 6 goals
• Once a team scores in a goal, they can't use that goal again
• After every score the coach throws in another ball
• Play for a set time or until a team has scored in every goal; most goals, or first to score in all 6, wins$t$,
  game_variations = $t$• Keep every goal open: score in any goal you like
• Hand pass through a goal instead of kicking or striking
• Carry the ball through the goal to score$t$
 where game_id = 497;
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/498-infiltrate.png', game_video = 'https://coachsmart.app/drills/play.html?game=498',
  game_setup = $t$• Area: 2 grids 10m wide and 15m long, 15m apart
• Players: 2 teams, one in each grid, every player has a number
• Equipment: a ball for each grid, spare balls with the coach$t$,
  game_how_to_play = $t$• Each team hand passes and moves inside its own grid
• The coach calls a number, e.g. "Number 3, infiltrate!"
• That player from each team runs across to the other team's grid
• The infiltrator has 20 seconds to win the ball: 1 point
• After 20 seconds they go back to their own team and the coach calls another number
• The team with the most points after a set time wins$t$,
  game_variations = $t$• Call more than one number at a time
• Make the grids bigger
• Make the grids big enough to kick or strike the ball to each other$t$
 where game_id = 498;
select public.game_image_to_storage_wake(496);
select public.game_image_to_storage_wake(497);
select public.game_image_to_storage_wake(498);
