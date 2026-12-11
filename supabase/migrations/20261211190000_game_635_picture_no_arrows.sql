-- Backs & Forwards (635): set-up picture without arrows (Ken 2026-12-11: "Simplify the diagram to just show the starting positions"; animation unchanged).
-- Undo: re-run game_image = 'https://coachsmart.app/clontarf-gaa/games/backs-and-forwards.png' (old arrowed version is in git history) + wake.
update public.games
set game_image = 'https://coachsmart.app/clontarf-gaa/games/backs-and-forwards.png?v=2'
where game_id = 635;
select public.game_image_to_storage_wake(635);
