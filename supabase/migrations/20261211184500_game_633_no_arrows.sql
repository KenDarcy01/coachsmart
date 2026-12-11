-- Game 633 360 Point Scoring (Clontarf): picture redrawn without arrows (Ken 2026-12-11: set-up only, animation shows the movement).
-- The earlier picture with arrows is in project files animations/g633/.
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/360-point-scoring-game.png?v=3' where game_id = 633;
select public.game_image_to_storage_wake(633);
