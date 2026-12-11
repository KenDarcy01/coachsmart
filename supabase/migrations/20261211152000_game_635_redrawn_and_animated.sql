-- Game 635 Backs & Forwards (Clontarf): redrawn picture + animation (Ken approved 2026-12-11).
-- Undo: restore game_image to the old signed URL below and set game_video to null.
-- Old game_image: https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/sign/coachsmartimages/games/a56c5bce-7a5f-49f4-b3c9-7e8d2488c299-1790945163301.png?token=eyJraWQiOiI2OTA4NmRkYy01MWQ3LTQ1NzUtYWYwMC1mZjQxYmMyNDU2YWMiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJjb2FjaHNtYXJ0aW1hZ2VzL2dhbWVzL2E1NmM1YmNlLTdhNWYtNDlmNC1iM2M5LTdlOGQyNDg4YzI5OS0xNzkwOTQ1MTYzMzAxLnBuZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTA5NDUxNjMsImV4cCI6MjEwNjMwNTE2M30.ceHiSICYT2Wi3vfV3l59tWJ0M5hpIxAcNmuzhx--_qs
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/backs-and-forwards.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=635'
 where game_id = 635;

select public.game_image_to_storage_wake(635);
