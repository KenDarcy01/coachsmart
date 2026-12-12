-- 675 Square Passing Follow (soccer starter set, no club): redrawn set-up picture (no arrows), hand-made animation, tidied text.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/675-square-passing-follow.png',
       game_images = '[]'::jsonb,
       game_video = 'https://coachsmart.app/drills/play.html?game=675',
       game_setup = $t$• Players: groups of 5 to 6, one just outside each cone of a 12m square and 2 at the first cone
• Equipment: 1 or 2 balls per group, 4 cones$t$,
       game_how_to_play = $t$• The ball starts with the 2 players at the first cone
• Pass to the player at the next cone and follow your pass round the outside, joining the back at that cone
• Receive across your body, on the move, so your first touch faces the next cone
• Pass on and follow; keep the ball going round the square
• Change direction after 90 seconds$t$
 where game_id = 675;
select public.game_image_to_storage_wake(675);
