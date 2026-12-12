-- 476 Prisoners (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/476-prisoners.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=476',
       game_setup = $t$• Area: a grid about 30m long split in two halves, with a 5m wide prison at each end
• Players: 2 teams; each team starts with 2 or 3 players in the other team's prison and the rest in its own half
• Equipment: a few balls for the runners$t$,
       game_how_to_play = $t$• The game begins on the coach's call
• Players try to run through the other team's half to their prison and free a team-mate
• Defenders tag anyone who comes into their half
• If you are tagged, go back to your own half and try again
• Reach the prison and your team-mate is free: they walk back round the outside to join the team
• The team that rescues the most prisoners in the set time is the winner$t$
 where game_id = 476;
select public.game_image_to_storage_wake(476);
