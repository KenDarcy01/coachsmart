-- Pitch planner Groups tab (Ken, 2026-12-06): turned-off groups stay
-- listed (filter chip "Turned off"), and any group can be removed.
-- pitch_groups_get now returns every group with is_active; the planner
-- hides turned-off ones from the board, panel and pickers.

CREATE OR REPLACE FUNCTION public.pitch_groups_get(p_club bigint, p_monday date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE r jsonb;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'group_id', g.group_id,
           'name', public.pitch_group_display(g.name, g.birth_year, p_monday),
           'birth_year', g.birth_year,
           'code', g.code, 'team_id', g.team_id,
           'team_name', t.team_name, 'sessions', g.sessions, 'sort', g.sort,
           'is_active', g.is_active,
           'booked', (SELECT count(*) FROM pitch_bookings b
                       WHERE b.group_id = g.group_id AND b.kind = 'training' AND b.status = 'confirmed'
                         AND b.starts_at >= p_monday::timestamp
                         AND b.starts_at < p_monday::timestamp + interval '7 days'))
         ORDER BY g.sort, g.name), '[]'::jsonb)
    INTO r
    FROM pitch_groups g LEFT JOIN teams t ON t.team_id = g.team_id
   WHERE g.club_id = p_club;
  RETURN r;
END $$;

-- Removes a group for good. Its bookings stay (group_id set to null by
-- the foreign key), keeping the group's name as their title.
CREATE OR REPLACE FUNCTION public.pitch_group_delete(p_club bigint, p_group bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE v_name text;
BEGIN
  PERFORM public.pitch_require_admin(p_club);
  SELECT name INTO v_name FROM pitch_groups WHERE group_id = p_group AND club_id = p_club;
  IF NOT FOUND THEN RAISE EXCEPTION 'Group not found'; END IF;
  UPDATE pitch_bookings SET title = coalesce(nullif(title, ''), v_name)
   WHERE group_id = p_group AND event_id IS NULL;
  DELETE FROM pitch_groups WHERE group_id = p_group AND club_id = p_club;
END $$;

GRANT EXECUTE ON FUNCTION public.pitch_group_delete(bigint, bigint) TO authenticated;
