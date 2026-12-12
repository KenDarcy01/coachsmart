-- Kids games 480 Out around a cone and 481 Guard The North Pole: new set-up pictures, in-app animations and tidied text.
-- Old YouTube video kept in game_link.
update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/480-out-around-a-cone.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=480',
  game_setup = 'A 25m x 25m grid with markers on the corners and spread evenly around the edge. Two teams of 5 marking each other, coach on the side line with the ball.',
  game_how_to_play = E'• The coach throws the ball in to start. Games last 3 minutes.\n• Hand pass only when you have the ball.\n• Every time you pass, sprint out round the nearest marker and straight back into the game.\n• Three passes in a row scores a point.\n• Defenders try to intercept and win the ball; then they go for their three passes.\n• The team with the most points wins.'
where game_id = 480;

update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/481-guard-the-north-pole.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=481',
  game_setup = 'A 25m x 25m grid with 5 to 9 poles spread through it. Two teams in marking pairs: one attacking, one defending. Coach on the side line with the balls.',
  game_how_to_play = E'• The coach plays the ball in to the attacking team. Games last 3 minutes.\n• Attackers hand pass to each other and score by hand passing or touching the ball off any pole.\n• The defending team marks, blocks passes and guards the poles.\n• After a score the coach plays the next ball straight in.\n• Swap roles after a set time. The team that scored more while attacking wins.'
where game_id = 481;

select public.game_image_to_storage_wake(480);
select public.game_image_to_storage_wake(481);
