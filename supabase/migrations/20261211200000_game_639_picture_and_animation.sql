-- Game 639 4 Goal Game (Clontarf): redrawn picture (set-up only) + animation (Ken 2026-12-11 "Ok perfect").
-- Undo: old picture is in project files animations/g639 (orig via storage history); set game_video to null.
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/4-goal-game.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=639'
 where game_id = 639;
select public.game_image_to_storage_wake(639);
