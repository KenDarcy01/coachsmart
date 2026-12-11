-- Game 634 4 Corner Diagonal Kicking Drill (Clontarf): redrawn picture (no arrows) + animation (Ken approved 2026-12-11).
-- Undo: restore game_image to the old signed URL below and set game_video to null.
-- Old game_image: https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/sign/coachsmartimages/games/a56c5bce-7a5f-49f4-b3c9-7e8d2488c299-1790861060776.png?token=eyJraWQiOiI2OTA4NmRkYy01MWQ3LTQ1NzUtYWYwMC1mZjQxYmMyNDU2YWMiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJjb2FjaHNtYXJ0aW1hZ2VzL2dhbWVzL2E1NmM1YmNlLTdhNWYtNDlmNC1iM2M5LTdlOGQyNDg4YzI5OS0xNzkwODYxMDYwNzc2LnBuZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTA4NjEwNjEsImV4cCI6MjEwNjIyMTA2MX0.mVLe6kJ003ochhrnD9x5kR_r8imxtl6Tj7AeRQs6A-8
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/4-corner-diagonal-kicking-drill.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=634'
 where game_id = 634;

select public.game_image_to_storage_wake(634);
