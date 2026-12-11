-- New CoachSmart team "Clontarf Junior Football" in Clontarf GAA (club 1),
-- with Ken (ken.darcy@gmail.com login) and Dave Hare as Coach and Admin
-- (Ken, 2026-12-11). Built the way create_team_with_admin builds a team:
-- a new team code, roles Admin/Coach/FLO/Player, a No Team squad, and a
-- member record per person for this team. Plays Football and S&C, like the
-- Clontarf Senior Footballers. The diary stays off (teams.diary default).
DO $$
DECLARE
  v_chars  text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code   text;
  v_team   bigint;
  v_squad  bigint;
  v_member bigint;
  v_mtl    bigint;
  p        record;
  v_image  text := 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/sign/coachsmartimages/Grey%20Team.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV82OTA4NmRkYy01MWQ3LTQ1NzUtYWYwMC1mZjQxYmMyNDU2YWMiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJjb2FjaHNtYXJ0aW1hZ2VzL0dyZXkgVGVhbS5wbmciLCJpYXQiOjE3NTY0NDg1OTgsImV4cCI6MjYyMDQ0ODU5OH0.LRFMMpY8ifKkQDGxwMhKArQeyz-__9SIWn-1bQG0rA4';
BEGIN
  IF EXISTS (SELECT 1 FROM public.teams WHERE club_id = 1 AND team_name = 'Clontarf Junior Football') THEN
    RAISE NOTICE 'Clontarf Junior Football already exists';
    RETURN;
  END IF;

  LOOP
    v_code := 'TM';
    FOR j IN 1..5 LOOP
      v_code := v_code || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.teams WHERE team_unique_code = v_code);
  END LOOP;

  INSERT INTO public.teams (team_name, club_id, team_juvenile, team_female, car_pooling_allowed, allow_lineup, team_unique_code)
  VALUES ('Clontarf Junior Football', 1, false, false, false, false, v_code)
  RETURNING team_id INTO v_team;

  INSERT INTO public.team_code_link (team_id, code_id) VALUES (v_team, 2), (v_team, 6);
  INSERT INTO public.team_roles_link (team_id, role_id) VALUES (v_team, 7), (v_team, 8), (v_team, 9), (v_team, 6);

  INSERT INTO public.squads (team_id, squad_name, grade, squad_colour, squad_list_seq, squad_image)
  VALUES (v_team, 'No Team', '', '#ffffff', 100, v_image)
  RETURNING squad_id INTO v_squad;

  FOR p IN SELECT * FROM (VALUES
      ('a56c5bce-7a5f-49f4-b3c9-7e8d2488c299'::uuid, 'Ken', 'Darcy'),
      ('cb5c4078-60f0-48ed-861c-1e32af23f0ba'::uuid, 'David', 'Hare')) x(user_id, first_name, last_name)
  LOOP
    INSERT INTO public.members (first_name, last_name, user_id)
    VALUES (p.first_name, p.last_name, p.user_id)
    RETURNING member_id INTO v_member;
    INSERT INTO public.user_member_link (user_id, member_id) VALUES (p.user_id, v_member);

    -- In No Team once per code the team plays ("-", Football, S&C)
    INSERT INTO public.member_squad_link (member_id, squad_id, team_id, code_id)
    SELECT v_member, v_squad, v_team, ccl.code_id
      FROM public.club_code_link ccl
     WHERE ccl.club_id = 1 AND ccl.team_id IS NULL AND public.team_has_code(v_team, ccl.code_id)
     GROUP BY ccl.code_id;

    INSERT INTO public.member_team_link (member_id, team_id, squad_id, member_team_code, status)
    VALUES (v_member, v_team, v_squad, v_code, 'active')
    RETURNING member_team_id INTO v_mtl;

    INSERT INTO public.member_team_role_link (member_team_id, role_id) VALUES (v_mtl, 8), (v_mtl, 7);
  END LOOP;

  RAISE NOTICE 'Clontarf Junior Football is team % with code %', v_team, v_code;
END $$;
