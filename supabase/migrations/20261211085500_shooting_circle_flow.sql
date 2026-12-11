-- Shooting Circle (645), Ken 2026-12-11: continuous flow (next runner goes just after the one in
-- front takes the first pop pass) and a line of three defenders for Phases 3 and 4.
update public.games set
  game_setup = replace(game_setup, 'plus one defender beside the posts.', 'plus a line of three defenders beside the posts who take a turn each.'),
  game_how_to_play = replace(game_how_to_play, '5. Rotation: Player 3 retrieves the ball and joins the back of the starting queue.',
    '5. Rotation: Player 3 retrieves the ball and joins the back of the starting queue. Keep it flowing: the next runner sets off just after the player in front takes the pop pass off the first cone.')
where game_id = 645;
