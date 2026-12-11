-- Clontarf's football Endzone Possession Game (647): animated drill (Ken 2026-12-11).
update public.games
set game_video = 'https://coachsmart.app/drills/play.html?game=647'
where game_id = 647 and (game_video is null or game_video = '');
