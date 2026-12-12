-- 711 React & Compete (Clontarf, added 2026-12-12): new set-up picture from the original card (no arrows),
-- hand-made animation, tidied text. Ken asked to run the games run now (thread "Auto-animate new games nightly").
update public.games set game_link = coalesce(game_link, game_video),
  game_image = 'https://coachsmart.app/drills/pictures/711-react-and-compete.png',
  game_video = 'https://coachsmart.app/drills/play.html?game=711',
  game_setup = $t$• Area: 3 cones in a triangle, 10 to 15 m apart
• Players: groups of 6: a feeder at each cone, 2 players (A and B) contesting in the middle, 1 retriever
• Equipment: a ball for each feeder, 3 cones$t$,
  game_how_to_play = $t$1. A feeder throws a high ball into the middle for A and B to contest
2. Catch it clean and drop it straight away; if it breaks to the ground, the contest is over (no fighting for ground balls)
3. Both sprint round an outside cone while the retriever clears the ball back to the feeder
4. Any feeder throws the next ball, not in a set order: react to whichever cone it comes from
5. Feeders talk to each other so the next ball comes in quickly and the drill keeps going
6. Rotate feeders, competitors and retriever after a set number of feeds$t$
 where game_id = 711;
select public.game_image_to_storage_wake(711);
