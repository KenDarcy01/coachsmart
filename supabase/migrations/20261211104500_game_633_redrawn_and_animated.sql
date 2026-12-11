-- Clontarf's football 360 Point Scoring Game (633): redrawn picture and animated drill (Ken 2026-12-11).
-- Undo: set game_image back to the old picture
--   https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/sign/coachsmartimages/games/a56c5bce-7a5f-49f4-b3c9-7e8d2488c299-1790714238948.png?token=eyJraWQiOiI2OTA4NmRkYy01MWQ3LTQ1NzUtYWYwMC1mZjQxYmMyNDU2YWMiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJjb2FjaHNtYXJ0aW1hZ2VzL2dhbWVzL2E1NmM1YmNlLTdhNWYtNDlmNC1iM2M5LTdlOGQyNDg4YzI5OS0xNzkwNzE0MjM4OTQ4LnBuZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTA3MTQyMzksImV4cCI6MjEwNjA3NDIzOX0.-Ktk55sRvi95M67WsyO28Wf2S_4XnKZ6cPVfWor96n8
-- and game_video to null. The new picture is served by the website until game-image-to-storage copies it.
update public.games
set game_image = 'https://coachsmart.app/clontarf-gaa/games/360-point-scoring-game.png',
    game_video = 'https://coachsmart.app/drills/play.html?game=633'
where game_id = 633;

select public.game_image_to_storage_wake(633);
