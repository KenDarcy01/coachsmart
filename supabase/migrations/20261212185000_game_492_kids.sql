-- 492 Secret Weapon (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/492-secret-weapon.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=492',
       game_setup = $t$• Area: a 25m x 25m pitch with a goal at each end
• Players: 2 teams (5 v 5 shown), each starting in its own half
• Equipment: 1 ball$t$,
       game_how_to_play = $t$• Each team secretly picks one player to be its secret weapon: the only player who can score
• The other team doesn't know who it is, so they must mark every player
• The attacking team keeps the ball by hand passing and tries to work it to the secret weapon to score
• If the secret weapon scores, the team gets 10 points
• Then the other team gets the ball and attacks the other goal
• The team with the most points when time is up is the winner$t$
 where game_id = 492;
select public.game_image_to_storage_wake(492);
