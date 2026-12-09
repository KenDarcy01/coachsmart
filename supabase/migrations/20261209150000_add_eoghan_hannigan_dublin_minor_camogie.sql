-- Ken 2026-12-09: add Eoghan Hannigan (existing member 390) to team 112
-- "Dublin Minor Camogie" (club 12) as Coach and Admin, mirroring how Ken's own
-- staff row on team 112 is set up (No Team squad 92, team code, codes 1/3/6).
DO $$
DECLARE
  v_mtl bigint;
BEGIN
  SELECT member_team_id INTO v_mtl
    FROM public.member_team_link WHERE member_id = 390 AND team_id = 112;

  IF v_mtl IS NULL THEN
    INSERT INTO public.member_team_link (member_id, team_id, squad_id, member_team_code, status)
    VALUES (390, 112, 92, 'TMU6R2A', 'active')
    RETURNING member_team_id INTO v_mtl;
  ELSE
    UPDATE public.member_team_link SET status = 'active' WHERE member_team_id = v_mtl;
  END IF;

  INSERT INTO public.member_team_role_link (member_team_id, role_id)
  SELECT v_mtl, r FROM (VALUES (7::bigint), (8::bigint)) v(r)
   WHERE NOT EXISTS (SELECT 1 FROM public.member_team_role_link
                      WHERE member_team_id = v_mtl AND role_id = v.r);

  INSERT INTO public.member_squad_link (member_id, team_id, code_id, squad_id)
  SELECT 390, 112, c, 92 FROM (VALUES (1::bigint), (3::bigint), (6::bigint)) v(c)
   WHERE NOT EXISTS (SELECT 1 FROM public.member_squad_link
                      WHERE member_id = 390 AND team_id = 112 AND code_id = v.c);
END $$;
