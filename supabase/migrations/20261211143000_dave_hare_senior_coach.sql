-- Dave Hare (David Hare, Director of Sport) onto CoachSmart team 110 "Clontarf
-- Senior Footballers" as a Coach and Admin (Ken, 2026-12-11). His login
-- (cb5c4078-…) was only linked to Tadhg Hare's member record, so he gets a
-- member record of his own, linked to his login, set up like the team's
-- other coaches (squad 86, team code TMAAN74, codes 1/2/3/6).
-- Also a diary admin for the seniors, so he can open the diary dashboard.
DO $$
DECLARE
  v_user uuid := 'cb5c4078-60f0-48ed-861c-1e32af23f0ba';
  v_member bigint;
  v_mtl bigint;
BEGIN
  SELECT m.member_id INTO v_member
    FROM public.members m JOIN public.user_member_link uml ON uml.member_id = m.member_id
   WHERE uml.user_id = v_user AND m.first_name ILIKE 'dav%' AND m.last_name ILIKE 'hare'
   LIMIT 1;

  IF v_member IS NULL THEN
    INSERT INTO public.members (user_id, first_name, last_name, status)
    VALUES (v_user, 'David', 'Hare', 'active')
    RETURNING member_id INTO v_member;
    INSERT INTO public.user_member_link (user_id, member_id, status) VALUES (v_user, v_member, 'active');
  END IF;

  SELECT member_team_id INTO v_mtl FROM public.member_team_link WHERE member_id = v_member AND team_id = 110;
  IF v_mtl IS NULL THEN
    INSERT INTO public.member_team_link (member_id, team_id, squad_id, member_team_code, status)
    VALUES (v_member, 110, 86, 'TMAAN74', 'active')
    RETURNING member_team_id INTO v_mtl;
  ELSE
    UPDATE public.member_team_link SET status = 'active' WHERE member_team_id = v_mtl;
  END IF;

  -- 8 Coach, 7 Admin
  INSERT INTO public.member_team_role_link (member_team_id, role_id)
  SELECT v_mtl, r FROM (VALUES (8::bigint), (7::bigint)) v(r)
   WHERE NOT EXISTS (SELECT 1 FROM public.member_team_role_link
                      WHERE member_team_id = v_mtl AND role_id = v.r);

  INSERT INTO public.member_squad_link (member_id, team_id, code_id, squad_id)
  SELECT v_member, 110, c, 86 FROM (VALUES (1::bigint), (2::bigint), (3::bigint), (6::bigint)) v(c)
   WHERE NOT EXISTS (SELECT 1 FROM public.member_squad_link
                      WHERE member_id = v_member AND team_id = 110 AND code_id = v.c);
END $$;

INSERT INTO public.diary_admins (email, team_id, added_by)
SELECT lower(u.email), 110, 'ken (migration)'
  FROM auth.users u
 WHERE u.id = 'cb5c4078-60f0-48ed-861c-1e32af23f0ba'
   AND NOT EXISTS (SELECT 1 FROM public.diary_admins a WHERE a.email = lower(u.email) AND a.team_id = 110);
