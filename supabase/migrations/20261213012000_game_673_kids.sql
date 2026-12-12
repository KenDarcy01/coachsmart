-- 673 Traffic Lights (soccer starter set, no club): redrawn set-up picture (no arrows), hand-made animation, tidied text.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/673-traffic-lights.png',
       game_images = '[]'::jsonb,
       game_video = 'https://coachsmart.app/drills/play.html?game=673',
       game_setup = $t$• Players: whole group, one ball each
• Area: 15m x 15m, a cone at each corner; the coach on the edge
• Equipment: balls, 4 cones$t$,
       game_how_to_play = $t$• Players dribble around the area
• "Green!": dribble fast. "Amber!": slow down, small touches. "Red!": stop the ball with the sole
• The last player to stop does 5 toe taps
• Add new colours as they learn them$t$
 where game_id = 673;
select public.game_image_to_storage_wake(673);
