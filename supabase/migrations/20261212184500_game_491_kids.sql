-- 491 Power Rangers (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/491-power-rangers.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=491',
       game_setup = $t$• Area: a 30m x 30m grid with 5 small circles (pots, about 3m across) inside it, one in the middle
• Players: 2 teams, each lined up outside one end of the grid
• Defenders: one player from each team starts in the grid as the defender against the other team
• Equipment: a ball for every player$t$,
       game_how_to_play = $t$• The game begins on the coach's call
• One player at a time from each team carries a ball (bounce, solo or dribble) to any pot and puts it down
• The defender tries to tag them first; defenders can't go through the pots. Tagged? No point, back to your line
• Ball down in a pot = 1 point; the middle pot is worth 3
• As soon as you put your ball down you become the defender against the next player from the other team; the old defender goes back to their line
• The team with the most points at the end is the winner$t$
 where game_id = 491;
select public.game_image_to_storage_wake(491);
