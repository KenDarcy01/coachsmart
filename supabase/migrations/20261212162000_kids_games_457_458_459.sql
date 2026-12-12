-- Kids' games 457 Knock The Cone, 458 Shush!, 459 Space Dodgeball: new set-up pictures (from the original cards),
-- hand-made animations, tidied text. Ken 2026-12-12: do the kids' games live without review. YouTube kept in game_link.
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/457-knock-the-cone.png', game_video = 'https://coachsmart.app/drills/play.html?game=457',
  game_setup = $t$• Area: a grid with lots of tall cones scattered inside
• Players: 2 teams, 4 v 4
• Equipment: 1 ball, 10 to 12 tall cones$t$,
  game_how_to_play = $t$• Full playing rules apply except no kicking
• Team A start with the ball and have 3 minutes to knock down as many cones as they can
• Only the player in possession can knock a cone, by touching the ball off it
• If Team B win the ball back or intercept, a cone is put back up
• Swap roles after the set time$t$,
  game_variations = $t$• Allow a kick to knock the cones down
• No set time: play a normal game and the team that knocks down the most cones wins
• Everyone on the team must receive a pass before a cone can be knocked$t$
 where game_id = 457;
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/458-shush.png', game_video = 'https://coachsmart.app/drills/play.html?game=458',
  game_setup = $t$• Area: a small-sided pitch with a goal at each end
• Players: 2 teams, 6 v 6
• Equipment: 1 ball, 2 small goals, cones$t$,
  game_how_to_play = $t$• Play a normal small-sided game, trying to score
• After a few minutes the coach brings in the Shush rule
• No noise: no calling for passes, nothing
• A team that breaks the rule gives away a free to the other team
• The game makes players look up and pass to the player in the best position$t$,
  game_variations = $t$• Make the area bigger or smaller
• Add more rules: 2 touches, everyone must receive a pass, kick passes only, etc.$t$
 where game_id = 458;
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/459-space-dodgeball.png', game_video = 'https://coachsmart.app/drills/play.html?game=459',
  game_setup = $t$• Area: a small circle inside a bigger circle
• Players: 2 passers in the inner circle, everyone else an evader between the circles
• Equipment: lots of balls in the inner circle$t$,
  game_how_to_play = $t$• Passers stay in the inner circle, except to fetch a ball
• Evaders stay between the circles but keep moving around
• Passers try to hit the evaders below the waist with a hand pass
• If you are hit, you swap places with the passer$t$,
  game_variations = $t$• Put more passers in the inner circle
• Build Up: an evader who is hit joins the passers; the last evader left wins
• Two teams against the clock: a hit evader is out, and the team that stays in longest wins$t$
 where game_id = 459;
select public.game_image_to_storage_wake(457);
select public.game_image_to_storage_wake(458);
select public.game_image_to_storage_wake(459);
