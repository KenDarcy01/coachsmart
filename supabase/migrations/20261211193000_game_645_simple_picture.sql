-- Shooting Circle (645): set-up picture only, no arrows (Ken 2026-12-11: "update the image to simplify. the animation is perfect").
-- Undo: old picture was coachsmartimages/games/a56c5bce-7a5f-49f4-b3c9-7e8d2488c299-1793632617208.png (signed URL).
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/shooting-circle.png' where game_id = 645;
select public.game_image_to_storage_wake(645);
