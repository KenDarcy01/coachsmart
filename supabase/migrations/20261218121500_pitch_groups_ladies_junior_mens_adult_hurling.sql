-- Ken 2026-12-18 (Clontarf pitch planner): new groups for Ladies Junior
-- Football and Mens Adult Hurling, and bookings whose group was typed into
-- the Name box (now "One-off") linked to the right group:
--   "Ladies Junior Football"                  -> Ladies Junior Football (new)
--   "Mens Adult Hurling", typos "Adullt Hurling", "Adult Mens Hiurling"
--                                             -> Mens Adult Hurling (new)
--   "U1o Boys F'ball" (Fri 8 Jan 2027)        -> U10 Boys in 2027 = group 7
--                                                (born 2017)
-- The typed name is cleared so the booking shows the group's name.
DO $$
DECLARE
  v_ljf bigint;
  v_mah bigint;
BEGIN
  SELECT group_id INTO v_ljf FROM pitch_groups WHERE club_id = 1 AND name = 'Ladies Junior Football';
  IF v_ljf IS NULL THEN
    INSERT INTO pitch_groups(club_id, name, code, sessions, sort)
    VALUES (1, 'Ladies Junior Football', 'Ladies Football', 2, 1109)
    RETURNING group_id INTO v_ljf;
  END IF;
  SELECT group_id INTO v_mah FROM pitch_groups WHERE club_id = 1 AND name = 'Mens Adult Hurling';
  IF v_mah IS NULL THEN
    INSERT INTO pitch_groups(club_id, name, code, sessions, sort)
    VALUES (1, 'Mens Adult Hurling', 'Hurling', 2, 1110)
    RETURNING group_id INTO v_mah;
  END IF;

  UPDATE pitch_bookings SET group_id = v_ljf, title = NULL, updated_at = now()
   WHERE club_id = 1 AND group_id IS NULL AND title = 'Ladies Junior Football';

  UPDATE pitch_bookings SET group_id = v_mah, title = NULL, updated_at = now()
   WHERE club_id = 1 AND group_id IS NULL
     AND title IN ('Mens Adult Hurling', 'Adullt Hurling', 'Adult Mens Hiurling');

  UPDATE pitch_bookings SET group_id = 7, title = NULL, updated_at = now()
   WHERE club_id = 1 AND group_id IS NULL AND booking_id = 760 AND title = 'U1o Boys F''ball'
     AND EXISTS (SELECT 1 FROM pitch_groups WHERE group_id = 7 AND club_id = 1 AND birth_year = 2017);
END $$;
