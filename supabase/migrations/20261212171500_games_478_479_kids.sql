-- Kids games 478 Moving House and 479 Capture The Flag: new set-up pictures, in-app animations and tidied text.
-- Old YouTube video kept in game_link.
update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/478-moving-house.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=478',
  game_setup = 'Four small grids (houses): two full of balls (the furniture) and two empty ones opposite them. Two teams lined up at a cone about 10m from their full house.',
  game_how_to_play = E'• Relay: one player from each team goes at a time.\n• Run to your full house, pick up a ball on the run and carry it into your empty house.\n• Sprint back and tag the next player, then go to the back of your line.\n• Never stop: the next player goes as soon as they are tagged.\n• The first team to move all its furniture into the new house wins.'
where game_id = 478;

update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/479-capture-the-flag.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=479',
  game_setup = 'A grid about 25-30m long with each team''s home area at its own end and a line of cones marking it. A flag (or large cone) in each team''s half. Two teams, every player with a ball.',
  game_how_to_play = E'• On the coach''s call, players bounce or solo across to the other team''s flag.\n• Steal the flag and bring it back to your own side without being tagged.\n• If you are tagged, go back to your own side before you try again.\n• Defend your own flag too: tag anyone who comes for it.\n• Use decoy runs to pull defenders away so a team mate can get in.\n• Play for a set time, or until a team gets the flag home.'
where game_id = 479;

select public.game_image_to_storage_wake(478);
select public.game_image_to_storage_wake(479);
