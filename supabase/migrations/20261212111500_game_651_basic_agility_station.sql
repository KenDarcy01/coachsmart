-- Game 651 Basic Agility Station (Clontarf): set-up picture redrawn from the original card (no arrows),
-- hand-made animation, setup and how to play rewritten to match.
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/basic-agility-station.png?v=1',
       game_video = 'https://coachsmart.app/drills/play.html?game=651',
       game_setup = $t$• Area: a 20m x 20m grid with a cone at each corner
• Two channels side by side, each with 3 cones in a zig zag (2 to 3 metres apart) and a coach at the finish
• Players: 10, in two lines of 5 behind the start of each channel
• Coaches: 2, one at the finish of each channel$t$,
       game_how_to_play = $t$1. On the coach's call, the first player in each line goes.
2. Fast feet through the cones: low, short, quick steps (slalom, side-step or backpedal).
3. After the last cone, sprint hard the last 5 metres to the coach.
4. Jog back round the outside of the grid and join the end of your line.
5. The next player goes as the one in front finishes, so the lines keep moving.$t$
 where game_id = 651;
select public.game_image_to_storage_wake(651);
