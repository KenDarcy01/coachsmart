-- 474 King Cone (kids, CoachSmart library): set-up picture from the old card (no arrows), hand-made animation, tidied text.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/474-king-cone.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=474',
       game_setup = $t$• Area: a 25m x 25m grid with a line of cones down the middle (about 8)
• Players: 2 teams, one team behind each end line
• Equipment: a ball each$t$,
       game_how_to_play = $t$• The game begins on the coach's call
• Players kick or strike their ball from behind their own line and try to hit one of the cones in the middle
• Hit a cone? Run in, collect that cone and your ball, and bring the cone back to your team
• Missed? Get your ball and go again from your line
• When all the cones are gone from the middle, the team with the most cones is the winner$t$
 where game_id = 474;
select public.game_image_to_storage_wake(474);
