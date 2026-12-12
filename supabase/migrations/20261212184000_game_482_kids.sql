-- Kids game 482 Formula 1 (hurling): new set-up picture, in-app animation and tidied text. Old YouTube video kept in game_link.
update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/482-formula-1.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=482',
  game_setup = 'A line of cones about 2m apart, with another cone opposite each one 10 to 12 metres away. A pair of players at each cone (no more than 2), each with a hurley and ball.',
  game_how_to_play = E'• On the coach''s call, the first player in each pair runs out balancing the ball on the hurley.\n• Round the cone opposite and back to your partner.\n• Your partner goes as soon as you are back.\n• Keep the ball balanced on the hurley the whole way; if it falls, stop and balance it again.\n• The first pair to finish 3 turns each wins.'
where game_id = 482;

select public.game_image_to_storage_wake(482);
