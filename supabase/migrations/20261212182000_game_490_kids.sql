-- 490 Fort Knox (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/490-fort-knox.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=490',
       game_setup = $t$• Area: a 30m x 30m grid with a smaller grid (Fort Knox, 10m x 10m) in the middle and a flag pole in its centre
• Gates: a small gate made with 2 cones in the middle of each side of the fort
• Players: 3 defenders inside the fort; everyone else split into teams outside the fort with a ball each$t$,
       game_how_to_play = $t$• The game begins on the coach's call
• Outside players carry the ball (bounce, solo or dribble) in through one of the gates and try to touch the flag pole: 1 point
• The defenders inside the fort tag anyone who comes in
• If you are tagged, leave the fort through a gate and try again
• Every team gets a turn defending Fort Knox
• The team that lets in the fewest points is the winner$t$
 where game_id = 490;
select public.game_image_to_storage_wake(490);
