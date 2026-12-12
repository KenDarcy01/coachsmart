-- Ken 2026-12-11: every picture uses club colour v white (no blue), set-up only, no arrows.
-- Redrawn: 636, 647 (Clontarf red v white), 704 cover + 3 phases and 706-709 (Dublin navy v white).
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/gaa-15-dynamic-warmup.png?v=2' where game_id = 636;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/endzone-possession-game.png?v=2' where game_id = 647;
update public.games
   set game_image = 'https://coachsmart.app/clontarf-gaa/games/dublin-diagonal-delivery.png?v=2',
       game_images = jsonb_build_array(
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-diagonal-delivery-p1.png?v=2', 'label', 'Phase 1: The pattern', 'w', 2127, 'h', 2640),
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-diagonal-delivery-p2.png?v=2', 'label', 'Phase 2: Add defenders', 'w', 2127, 'h', 2640),
         jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-diagonal-delivery-p3.png?v=2', 'label', 'Phase 3: Game: 2 v 1 x 2', 'w', 2127, 'h', 2640))
 where game_id = 704;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/dublin-circle-in-circle-out.png?v=2' where game_id = 706;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/dublin-4-v-2-rondo.png?v=2' where game_id = 707;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/dublin-4-goal-game.png?v=2' where game_id = 708;
update public.games set game_image = 'https://coachsmart.app/clontarf-gaa/games/dublin-backs-v-forwards.png?v=2' where game_id = 709;
select public.game_image_to_storage_wake(636);
select public.game_image_to_storage_wake(647);
select public.game_image_to_storage_wake(704);
select public.game_image_to_storage_wake(706);
select public.game_image_to_storage_wake(707);
select public.game_image_to_storage_wake(708);
select public.game_image_to_storage_wake(709);
