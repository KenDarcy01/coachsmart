-- Shooting Circle (645), Ken 2026-12-11: Phase 4 has a goalkeeper; the attacker dummies right,
-- goes left past the defender and shoots for goal.
update public.games set
  game_setup = replace(game_setup, 'Phases 3 and 4: back to the Phase 1 set-up, plus one defender beside the posts.',
    'Phases 3 and 4: back to the Phase 1 set-up, plus one defender beside the posts. Phase 4 also has a goalkeeper in the goals.'),
  game_how_to_play = replace(game_how_to_play, 'Player 3 commits him, steps inside and goes for goal.',
    'With a goalkeeper in the goals, Player 3 dummies to the right, goes left past the defender and shoots for goal.')
where game_id = 645;
