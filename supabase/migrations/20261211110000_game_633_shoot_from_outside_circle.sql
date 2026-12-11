-- 360 Point Scoring Game (633), Ken 2026-12-11: you may pass and move inside the circle, and gather the ball
-- inside your half of it, but a shot only counts from outside the circle. Text and picture updated to match;
-- the new picture is copied into storage again by game-image-to-storage.
update public.games
set game_image = 'https://coachsmart.app/clontarf-gaa/games/360-point-scoring-game.png?v=2',
    game_how_to_play = $t$1. Divide each team so half their players are on Side A and half are on Side B of the goal.
2. Team A begins with possession on Side A. Pass and move inside the circle, but you must work the ball outside the circle, with at least 2 passes, before kicking it over the crossbar for a point.
3. As soon as a shot is taken, play immediately transitions to Side B.
4. Teammates on Side B gather it inside their half of the circle, then work it outside the circle with 2 passes before shooting back over the bar in the opposite direction.
5. Play continues back and forth continuously, with teams accumulating points for every successful score over the bar. Shots from inside the circle don't count.$t$
where game_id = 633;

select public.game_image_to_storage_wake(633);
