-- Animated drills: game_video opens the in-app animation player (website/drills/play.html),
-- which the v3 app brands with the viewer's default club (CoachSmart when none).
-- The .mp4 clips stay in website/drills/ for sharing.
update public.games set game_video = 'https://coachsmart.app/drills/play.html?game=' || game_id
where game_id in (630, 665, 704);
