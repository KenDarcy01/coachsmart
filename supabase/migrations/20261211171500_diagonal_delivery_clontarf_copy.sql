-- Clontarf copy of game 704 Diagonal Delivery (Ken 2026-12-11 picked "Clontarf copy": a game belongs to one club).
-- Same text and animation (play.html?game=704 brands with the viewer's club); pictures redrawn in Clontarf red, no arrows.
-- Dublin's 704 is unchanged. Undo: update games set is_active = false where club_id = 1 and game_name = 'Diagonal Delivery'.
insert into public.games (game_name, game_image, game_age, game_code, game_skill, game_type, game_setup, game_how_to_play,
  game_variations, game_teaching_points, game_video, club_id, created_by, is_active, game_images)
select g.game_name, 'https://coachsmart.app/clontarf-gaa/games/diagonal-delivery-clontarf.png', g.game_age, g.game_code, g.game_skill, g.game_type, g.game_setup,
  g.game_how_to_play, g.game_variations, g.game_teaching_points, 'https://coachsmart.app/drills/play.html?game=704', 1, g.created_by, true,
  jsonb_build_array(
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/diagonal-delivery-clontarf-p1.png', 'label', 'Phase 1: The pattern', 'w', 1418, 'h', 1760),
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/diagonal-delivery-clontarf-p2.png', 'label', 'Phase 2: Add defenders', 'w', 1418, 'h', 1760),
    jsonb_build_object('url', 'https://coachsmart.app/clontarf-gaa/games/diagonal-delivery-clontarf-p3.png', 'label', 'Phase 3: Game: 2 v 1 x 2', 'w', 1418, 'h', 1760))
from public.games g
where g.game_id = 704
  and not exists (select 1 from public.games c where c.club_id = 1 and c.game_name = g.game_name);

select public.game_image_to_storage_wake(game_id) from public.games where club_id = 1 and game_name = 'Diagonal Delivery';
