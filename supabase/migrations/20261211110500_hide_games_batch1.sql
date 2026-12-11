-- Games library clean-up, batch 1 (Ken 2026-12-11): hide 15 old no-club games.
-- Never delete games; set is_active = true to bring one back.
-- 549-557: hurling drills with video only, no picture (several near-duplicates)
-- 588: no picture, video from another channel
-- 587, 590: broken picture files
-- 600, 601: repeat Clontarf games 639 / 649
-- 628: rough sketch, repeats Clontarf 631
update public.games
set is_active = false
where game_id in (549,550,551,552,553,554,555,556,557,588,587,590,600,601,628)
  and club_id is null;
