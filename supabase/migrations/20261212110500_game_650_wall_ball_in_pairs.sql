-- Game 650 Wall Ball in Pairs (Clontarf): set-up picture redrawn from the original card (no arrows), hand-made animation,
-- how to play rewritten so receivers step up and catch on the move.
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/wall-ball-in-pairs.png?v=1',
       game_video = 'https://coachsmart.app/drills/play.html?game=650',
       game_setup = $t$• Players: 10, in 5 pairs (A and B)
• Area: a 20m x 20m grid with a flat wall along one end, a cone at each corner
• Equipment: 5 Gaelic footballs, one per pair$t$,
       game_how_to_play = $t$1. Spread the 5 pairs evenly across the grid, facing the wall.
2. Player A stands about 10m from the wall with the ball. Player B stands a few metres behind and to the side.
3. Player A kick passes against the wall, then drops back.
4. Player B steps up onto the rebound and catches it on the move.
5. Player B kick passes straight back off the wall for Player A, who is already stepping up.
6. Keep it going without stopping for 2-minute sets. Hand passes off the wall work too.$t$
 where game_id = 650;
select public.game_image_to_storage_wake(650);
