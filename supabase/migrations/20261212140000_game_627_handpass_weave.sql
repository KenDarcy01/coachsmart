-- Game 627 3 Player Handpass Weave (Clontarf): hand-made animation replaces the automatic one, set-up picture
-- redrawn from the original card (no arrows), how to play reworded to match.
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/3-player-handpass-weave.png?v=1',
       game_video = 'https://coachsmart.app/drills/play.html?game=627',
       game_setup = $t$• Area: open pitch or a marked grid 20m to 30m wide, 3 start cones and 3 end cones
• Players: groups of 3 abreast at the start line (1 left, 2 middle, 3 right), the rest queued behind the 3 start cones
• Equipment: 1 football per group$t$,
       game_how_to_play = $t$1. 2 in the middle starts with the ball. All three run forward together.
2. 2 hand passes to 3 on the right and loops round behind 3.
3. 3 takes it in stride, cuts in and hand passes to 1 on the left, then loops round behind 1.
4. 1 cuts in and hand passes to 2, who is coming in off the right.
5. 2 carries on and finishes over the end line (or takes a shot on goal).
6. The group runs back round the outside to the queue. The next 3 go when the group in front is halfway up.$t$
 where game_id = 627;
select public.game_image_to_storage_wake(627);
