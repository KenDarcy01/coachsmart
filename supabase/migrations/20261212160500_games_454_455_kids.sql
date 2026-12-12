-- Kids games 454 Pirates Of The Caribbean and 455 Fill The Volcano: new set-up pictures,
-- in-app animations and tidied text. Old YouTube video kept in game_link.
update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/454-pirates-of-the-caribbean.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=454',
  game_setup = 'A 20m x 20m grid with a cone point at one end to make a ship shape. Every player has a ball. Name each part of the ship: bow (front), stern (back), port (left) and starboard (right).',
  game_how_to_play = E'• Players move around the ship bouncing (soloing) their ball.\n• The coach calls out a part of the ship: bow, stern, port or starboard.\n• Everyone runs and bounces the ball to that part of the ship as fast as they can.\n• Players come back to the middle of the ship and keep moving and bouncing while they wait for the next call.\n• Keep the calls quick so nobody stands still.'
where game_id = 454;

update public.games set
  game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/455-fill-the-volcano.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=455',
  game_setup = 'Two teams of 4. An outer circle of discs, and a basket or bin in the middle with a circle of cones around it about 5m away. Lots of footballs scattered between the two circles.',
  game_how_to_play = E'• On "Go" players grab any loose ball.\n• Hand pass it into the basket (the volcano) from outside the inner circle of cones.\n• Straight off for the next ball; nobody goes inside the inner circle.\n• Teams work together and call for loose balls.\n• When all the balls are gone, the team with the most in the basket wins.'
where game_id = 455;

select public.game_image_to_storage_wake(454);
select public.game_image_to_storage_wake(455);
