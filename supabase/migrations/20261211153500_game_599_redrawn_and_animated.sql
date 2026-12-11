-- Backs and Forwards (599, no club): redrawn phase pictures, animation and text (Ken approved 2026-12-11).
-- Undo: game_image = 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/game-images/599.jpg',
--   game_video = null, game_images = '[]', and the old setup / how-to-play text:
--   setup: '• Players are split into 2 Teams of 4\n• Players on each team are assigned a number from 1 to 4\n• Team 1 are attackers & Team 2 are defenders'
--   how:   '• Coach calls a number (or multiple Numbers) and the kids with those numbers race out and around their cone\n• Attacking players must pass the ball between them before shooting\n• Defending players must attempt to stop the attackers'
-- The pictures are served by the website until game-image-to-storage copies them.
update public.games
set game_image = 'https://coachsmart.app/drills/pictures/599-backs-and-forwards.png',
    game_images = jsonb_build_array(
      jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/599-backs-and-forwards.png', 'label', 'Phase 1: Call numbers, attack and defend', 'w', 1800, 'h', 1800),
      jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/599-backs-and-forwards-p2.png', 'label', 'Phase 2: Swap roles', 'w', 1800, 'h', 1800)),
    game_video = 'https://coachsmart.app/drills/play.html?game=599',
    game_setup = E'• 6 cones in a rectangle in front of the goal, 3 down each side\n• 2 teams of 4, each player numbered 1 to 4\n• Teams wait outside the middle cones, one team each side\n• Coach stands in front of the goal with the balls',
    game_how_to_play = E'• Coach calls a number (or two) and those players from each team race out\n• Defenders run round the cone nearest the goal, attackers round the cone furthest from the goal\n• Coach plays the ball in to the attackers\n• Attackers must pass and work the ball round, using give and goes to beat the defenders, before they shoot\n• Phase 2: swap roles, the defenders become the attackers'
where game_id = 599;

select public.game_image_to_storage_wake(599);
