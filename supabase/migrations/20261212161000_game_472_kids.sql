-- 472 Bean Bag Tag (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
-- The old YouTube cartoon moves to game_link.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/472-bean-bag-tag.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=472',
       game_setup = $t$• Area: a 20m x 20m grid with a cone at each corner
• Players: 2 coaches in the grid, each with a pile of bean bags; everyone else spread out in the grid
• Equipment: about 6 bean bags per coach$t$,
       game_how_to_play = $t$• The game begins on the coach's call
• Players keep moving all round the grid
• The coaches throw the bean bags underarm and try to hit the players on the leg
• If a player is hit on the leg they lose a life
• Keep moving, heads up, and dodge the bean bags
• Play for a set time: the player with the fewest lives lost is the winner$t$
 where game_id = 472;
select public.game_image_to_storage_wake(472);
