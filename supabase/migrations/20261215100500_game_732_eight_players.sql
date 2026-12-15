-- 732 Win It, Keep It, Deliver to the Corner (Dublin): Ken 2026-12-15, only 8 players (+GK optional): 4 v 2 in the box,
-- 1 v 1 inside; once the ball goes in to the full forward, 2 forwards and 1 defender leave the box and the forwards drive
-- into the space the full forward left for the return pass and a shot at goal. Redrawn pictures + engine already live.
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/732-win-it-keep-it-deliver.png?v=2',
  game_images = jsonb_build_array(
    jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/732-win-it-keep-it-deliver.png?v=2', 'label', 'Phase 1: Win it, keep it, deliver, 3 v 2', 'w', 1800, 'h', 1800),
    jsonb_build_object('url', 'https://coachsmart.app/drills/pictures/732-win-it-keep-it-deliver-p2.png?v=2', 'label', 'Phase 2: Keep it rolling, clear into the 2 v 1', 'w', 1800, 'h', 1800)),
  game_setup = $t$• Half pitch with posts
• 8 players (plus a keeper if you have one)
• Box A about 30 m out: 4 attackers v 2 defenders
• Inside, near the corner cone (B): the full forward v her marker, 1 v 1
• Phase 2: the same 8, a scoring zone near goal (3 v 2) and box A (2 v 1)$t$,
  game_how_to_play = $t$Phase 1: win it, keep it, deliver
• A: play the ball into the 4 v 2; win it and keep it for 3 passes
• B: deliver it long into the corner; the full forward runs hard into the space
• Once the ball goes in to the full forward, 2 forwards and 1 defender leave the box
• The 2 forwards drive hard into the space the full forward left, looking for the return pass
• 3 v 2: we should finish, go for goal
Phase 2: keep it rolling
• If the defenders win the delivery, they clear out into the 2 v 1 left in box A
• Our 2 win it back and deliver again: play never stops
• Attack the space, 3 v 2, go for goal$t$,
  game_variations = $t$• Let both defenders leave the box to make it 3 v 3
• Limit box A to 2 touches each
• Score: goal 3, point 1, 1 for each win back in the 2 v 1$t$
 where game_id = 732;
select public.game_image_to_storage_wake(732);
