-- 735 Weave and Shoot: version the animation link so phones drop the cached first draft (Ken 2027-01-01 saw the old one).
update public.games set game_video = 'https://coachsmart.app/drills/play.html?game=735&v=4' where game_id = 735;
