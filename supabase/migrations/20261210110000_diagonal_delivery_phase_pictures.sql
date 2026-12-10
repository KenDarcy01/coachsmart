-- Ken (2026-12-10): Diagonal Delivery (Dublin GAA, club 12) gets its three phase pictures in
-- games.game_images. The combined picture stays as game_image, the cover in lists and session
-- plans. The phase pictures are served by the website only until game-image-to-storage copies
-- them into coachsmartimages (games/<id>-p1..p3.png). Re-runnable.
do $$
declare
  v_id bigint;
begin
  select game_id into v_id from public.games where game_name = 'Diagonal Delivery' and club_id = 12 limit 1;
  if v_id is null then
    raise warning 'Diagonal Delivery not found';
    return;
  end if;
  update public.games
     set game_images = jsonb_build_array(
           jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-diagonal-delivery-p1.png', 'label', 'Phase 1: The pattern', 'w', 1418, 'h', 1760),
           jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-diagonal-delivery-p2.png', 'label', 'Phase 2: Add defenders', 'w', 1418, 'h', 1760),
           jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/dublin-diagonal-delivery-p3.png', 'label', 'Phase 3: Game: 2 v 1 x 2', 'w', 1418, 'h', 1760))
   where game_id = v_id
     and game_images = '[]'::jsonb;
  perform public.game_image_to_storage_wake(v_id);
end $$;
