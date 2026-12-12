-- Kids games 456 Wrecking Ball and 477 Lilipad Bounce: new set-up pictures, in-app animations and tidied text.
-- Old YouTube video kept in game_link.
update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/456-wrecking-ball.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=456',
  game_setup = 'A 10m x 10m grid with a disc on each corner. A Swiss (exercise) ball or a big ball in the middle. Two teams of 4, one team on each side line, every player with a ball.',
  game_how_to_play = E'• On the call, players kick or strike their ball at the big ball in the middle.\n• Only kick or strike from behind your own line.\n• Run into the grid to fetch your ball, then get straight back behind your line for the next go.\n• Drive the big ball over the other team''s line to win.\n• Accuracy beats power: aim for the middle of the big ball.'
where game_id = 456;

update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/477-lilipad-bounce.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=477',
  game_setup = 'A 25m x 25m grid with lots of disc markers (lily pads) spread all over it. Every player has a ball.',
  game_how_to_play = E'• On the coach''s call everyone runs around the grid with their ball.\n• Every time you reach a lily pad, bounce the ball on it and keep running.\n• Never stop: heads up, find a free pad and go.\n• Try to bounce on as many pads as you can before time is up.\n• Use both hands.'
where game_id = 477;

select public.game_image_to_storage_wake(456);
select public.game_image_to_storage_wake(477);
