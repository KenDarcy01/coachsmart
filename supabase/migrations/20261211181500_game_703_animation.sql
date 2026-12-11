-- Game 703 Astro 7v7 Roll On/Off (Clontarf): add the hand-made animation. Picture unchanged (Ken: "Image is perfect").
-- Undo: update public.games set game_video = null where game_id = 703;
update public.games
set game_video = 'https://coachsmart.app/drills/play.html?game=703'
where game_id = 703;
