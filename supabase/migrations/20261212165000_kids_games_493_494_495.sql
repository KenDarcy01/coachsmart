-- Kids' games 493 Nuts and Squirrels, 494 Numbers, 495 Operation: new set-up pictures (from the original cards),
-- hand-made animations, tidied text. Ken 2026-12-12: kids' games live without review. YouTube kept in game_link.
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/493-nuts-and-squirrels.png', game_video = 'https://coachsmart.app/drills/play.html?game=493',
  game_setup = $t$• Area: 4 semi circles of cones, 2 facing each other 30m apart for each team, and a line of cones half way
• Players: teams of up to 3, one player from each team on the middle line, the rest behind their semi circle
• Equipment: lots of balls (nuts) in each team's semi circle$t$,
  game_how_to_play = $t$• Balls are nuts and players are squirrels
• On the coach's call the 2 middle players run and fetch a nut
• They bring it back to the middle line and kick or strike it, trying to make it stop in the far semi circle
• A ball that stays inside the semi circle scores 10 points
• Rotate who goes from the middle line
• The team with the most points when all the nuts are gone wins$t$,
  game_variations = $t$• Make the semi circles bigger
• Use goals or poles instead of a semi circle of cones
• Add a skill players must do while carrying the ball$t$
 where game_id = 493;
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/494-numbers.png', game_video = 'https://coachsmart.app/drills/play.html?game=494',
  game_setup = $t$• Area: a channel from the goal out to about 35m, cones on the end line 15m either side of the goal
• Players: defenders on the end line either side of the goal, attackers 35m out with the coach
• Equipment: balls with the coach$t$,
  game_how_to_play = $t$• The coach calls a number, for example 3
• 3 defenders come out from the end line and 3 attackers carry the ball in from 35m and try to score
• A score is 1 point to the attackers; a turnover is 1 point to the defenders
• After a set number of turns, swap attackers and defenders$t$,
  game_variations = $t$• Make the carry longer or shorter
• Start a defender and an attacker inside the channel; the coach delivers the ball and calls how many support the play
• Points only or goals only, or uneven numbers, e.g. 2 attackers v 3 defenders$t$
 where game_id = 494;
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/495-operation.png', game_video = 'https://coachsmart.app/drills/play.html?game=495',
  game_setup = $t$• Area: a 25m x 25m grid with 2 or 3 small 5m x 5m squares inside (hospitals)
• Players: 2 teams, every player has a ball; 2 or 3 doctors from one team in the hospitals
• Equipment: a ball each, cones$t$,
  game_how_to_play = $t$• One team carry the ball around the grid, bouncing and soloing
• The other team tag them by throwing their ball and hitting them on the legs
• A tagged player is a patient: they hold the ball over their head and call for an operation
• A doctor can leave the hospital and touch a patient to save them
• If a doctor is hit below the knee, the game is over and the tagging team wins
• Play for 1 to 2 minutes; if no doctor is hit, the team with the fewest patients wins$t$,
  game_variations = $t$• Give the taggers bean bags to throw as well as carrying their ball
• More or fewer doctors, or hand pass instead of throwing to tag
• Give each doctor 2 lives so the game lasts longer$t$
 where game_id = 495;
select public.game_image_to_storage_wake(493);
select public.game_image_to_storage_wake(494);
select public.game_image_to_storage_wake(495);
