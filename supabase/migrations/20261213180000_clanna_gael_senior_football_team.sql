-- New CoachSmart team "Clanna Gael Senior Football" in Clanna Gael Fontenoy (club 7),
-- with Ken (ken.darcy@gmail.com login) as Coach and Admin (Ken, 2026-12-13).
-- Club 7 had no codes yet, so it first gets the usual GAA club-wide codes
-- ("-", Football, Hurling, S&C) like Dublin GAA and Cobh GAA.
-- The team is built the way create_team_with_admin builds one: a new team code,
-- roles Admin/Coach/FLO/Player, a No Team squad, and a member record for Ken for
-- this team. Senior men's football: adult (not juvenile), not female; plays
-- Football and S&C, like the Clontarf Senior Footballers. Diary stays off.
DO $$
DECLARE
  v_chars  text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code   text;
  v_team   bigint;
  v_squad  bigint;
  v_member bigint;
  v_mtl    bigint;
  v_user   uuid := 'a56c5bce-7a5f-49f4-b3c9-7e8d2488c299';
  v_image  text := 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/sign/coachsmartimages/Grey%20Team.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV82OTA4NmRkYy01MWQ3LTQ1NzUtYWYwMC1mZjQxYmMyNDU2YWMiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJjb2FjaHNtYXJ0aW1hZ2VzL0dyZXkgVGVhbS5wbmciLCJpYXQiOjE3NTY0NDg1OTgsImV4cCI6MjYyMDQ0ODU5OH0.LRFMMpY8ifKkQDGxwMhKArQeyz-__9SIWn-1bQG0rA4';
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.clubs WHERE club_id = 7) THEN
    RAISE NOTICE 'Club 7 not found; nothing created';
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.teams WHERE club_id = 7 AND team_name = 'Clanna Gael Senior Football') THEN
    RAISE NOTICE 'Clanna Gael Senior Football already exists';
    RETURN;
  END IF;

  -- Club-wide codes, only those not already there
  INSERT INTO public.club_code_link (club_id, code_id)
  SELECT 7, c.code_id FROM (VALUES (1), (2), (3), (6)) c(code_id)
  WHERE NOT EXISTS (SELECT 1 FROM public.club_code_link ccl
                    WHERE ccl.club_id = 7 AND ccl.code_id = c.code_id AND ccl.team_id IS NULL);

  LOOP
    v_code := 'TM';
    FOR j IN 1..5 LOOP
      v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.teams WHERE team_unique_code = v_code);
  END LOOP;

  INSERT INTO public.teams (team_name, club_id, team_juvenile, team_female, car_pooling_allowed, allow_lineup, team_unique_code)
  VALUES ('Clanna Gael Senior Football', 7, false, false, false, false, v_code)
  RETURNING team_id INTO v_team;

  INSERT INTO public.team_code_link (team_id, code_id) VALUES (v_team, 2), (v_team, 6);
  INSERT INTO public.team_roles_link (team_id, role_id) VALUES (v_team, 7), (v_team, 8), (v_team, 9), (v_team, 6);

  INSERT INTO public.squads (team_id, squad_name, grade, squad_colour, squad_list_seq, squad_image)
  VALUES (v_team, 'No Team', '', '#ffffff', 100, v_image)
  RETURNING squad_id INTO v_squad;

  INSERT INTO public.members (first_name, last_name, user_id)
  VALUES ('Ken', 'Darcy', v_user)
  RETURNING member_id INTO v_member;
  INSERT INTO public.user_member_link (user_id, member_id) VALUES (v_user, v_member);

  -- In No Team once per code the team plays ("-", Football, S&C)
  INSERT INTO public.member_squad_link (member_id, squad_id, team_id, code_id)
  SELECT v_member, v_squad, v_team, ccl.code_id
    FROM public.club_code_link ccl
   WHERE ccl.club_id = 7 AND ccl.team_id IS NULL AND public.team_has_code(v_team, ccl.code_id)
   GROUP BY ccl.code_id;

  INSERT INTO public.member_team_link (member_id, team_id, squad_id, member_team_code, status)
  VALUES (v_member, v_team, v_squad, v_code, 'active')
  RETURNING member_team_id INTO v_mtl;

  INSERT INTO public.member_team_role_link (member_team_id, role_id) VALUES (v_mtl, 8), (v_mtl, 7);

  RAISE NOTICE 'Clanna Gael Senior Football is team % with code %', v_team, v_code;
END $$;
