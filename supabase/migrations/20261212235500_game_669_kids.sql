-- 669 First Touch Box (soccer starter set, no club): redrawn set-up picture (no arrows), hand-made animation, tidied text.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/669-first-touch-box.png',
       game_images = '[]'::jsonb,
       game_video = 'https://coachsmart.app/drills/play.html?game=669',
       game_setup = $t$• Players: pairs, one ball per pair
• Area: the receiver stands in a 3m box of 4 cones; the server is 10m away
• Equipment: balls, 4 cones per pair$t$,
       game_how_to_play = $t$• The server passes into the box and calls a side: "Left!" or "Right!"
• The receiver takes their first touch out of that side of the box, on the move
• Pass back to the server and get straight back into the box for the next one
• Swap roles after 10 goes$t$
 where game_id = 669;
select public.game_image_to_storage_wake(669);
