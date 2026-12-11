-- Clontarf's Shooting Circle (645): animated drill (Ken 2026-12-11).
update public.games
set game_video = 'https://coachsmart.app/drills/play.html?game=645'
where game_id = 645 and (game_video is null or game_video = '');
