-- Game 665 "Endzone Possession" (public soccer game): animated video hosted on coachsmart.app set as its video.
update public.games
set game_video = 'https://coachsmart.app/drills/endzone-possession.mp4'
where game_id = 665;
