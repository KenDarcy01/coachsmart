-- ClubSmart dashboard speed (Ken OK 2026-12-22, thread "Speed up slow club dashboards").
-- Clontarf's full 2026 season took 3.2 s (signed-in cut-off is 8 s). Postgres
-- guesses the invited list has 1 row (it has ~62,000), so each
-- NOT EXISTS (... FROM low ...) check became a row-by-row loop, ~1 s each.
-- NOT IN (SELECT event_id FROM low) uses a hash lookup instead: 0.86 s,
-- identical output (low.event_id is never NULL). Nothing else changes; the
-- work_mem setting from 20261126110000 is kept.
-- Undo: re-run the function from 20261125170000_club_dashboard_speed.sql, then
-- ALTER FUNCTION public.get_club_dashboard(bigint, timestamptz, timestamptz) SET work_mem = '32MB';

CREATE OR REPLACE FUNCTION public.get_club_dashboard(
    p_club_id bigint,
    p_from    timestamptz DEFAULT date_trunc('year', now()),
    p_to      timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public'
SET work_mem = '32MB'
AS $$
DECLARE
    v_club   record;
    v_to     timestamptz := LEAST(p_to, now());
    v_hfrom  timestamptz := date_trunc('year', now());
    v_result jsonb;
BEGIN
    IF NOT public.is_club_officer(p_club_id) THEN
        RETURN jsonb_build_object('error', 'not_allowed');
    END IF;

    SELECT c.club_id, c.club_name, c.crest, c.primary_colour, c.secondary_colour, c.gaa_club_id
      INTO v_club FROM clubs c WHERE c.club_id = p_club_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'not_found');
    END IF;

    WITH club_teams AS (
        SELECT t.team_id, t.team_name, t.team_female
        FROM teams t WHERE t.club_id = p_club_id
    ),
    ev AS MATERIALIZED (
        SELECT e.event_id, e.team_id, e.event_date_time, e.squad_id, e.event_code_id AS code_id,
               (e.event_type_id = 2) AS is_match,
               COALESCE(ar.role_level, 10) AS aud
        FROM events e
        JOIN club_teams ct ON ct.team_id = e.team_id
        LEFT JOIN roles ar ON ar.role_id = e.audience_id
        WHERE e.status = 'active'
          AND e.event_date_time >= LEAST(p_from, v_hfrom, now() - interval '42 days')
          AND e.event_date_time <  now()
    ),
    roster AS MATERIALIZED (
        SELECT mtl.team_id, mtl.member_id,
               min(mtl.created_at) AS joined,
               max(r.role_level)   AS lvl,
               min(r.role_level)   AS min_lvl,
               min(trim(m.first_name || ' ' || COALESCE(m.last_name, ''))) AS full_name
        FROM member_team_link mtl
        JOIN club_teams ct              ON ct.team_id = mtl.team_id
        JOIN members m                  ON m.member_id = mtl.member_id
        JOIN member_team_role_link mtrl ON mtrl.member_team_id = mtl.member_team_id
        JOIN roles r                    ON r.role_id = mtrl.role_id AND r.role_grade = 10
        WHERE COALESCE(mtl.status, 'active') = 'active'
          AND COALESCE(m.status, '') <> 'deleted'
        GROUP BY mtl.team_id, mtl.member_id
    ),
    replies AS (
        SELECT DISTINCT ON (ea.event_id, ea.member_id)
               ea.event_id, ea.member_id, ea.response_id
        FROM event_attendance ea
        JOIN ev ON ev.event_id = ea.event_id
        ORDER BY ea.event_id, ea.member_id, ea.attendance_id DESC
    ),
    invited AS MATERIALIZED (
        SELECT ev.event_id, ev.team_id, ev.event_date_time, ev.is_match, ev.code_id,
               ro.member_id, ro.min_lvl, rp.response_id
        FROM ev
        JOIN roster ro       ON ro.team_id = ev.team_id
        LEFT JOIN replies rp ON rp.event_id = ev.event_id AND rp.member_id = ro.member_id
        WHERE rp.member_id IS NOT NULL
           OR (ro.joined <= ev.event_date_time
               AND ro.lvl >= ev.aud
               AND (ev.squad_id IS NULL OR EXISTS (
                       SELECT 1 FROM member_squad_link sm
                       WHERE sm.team_id = ev.team_id AND sm.squad_id = ev.squad_id
                         AND sm.member_id = ro.member_id)))
    ),
    ev_yes AS MATERIALIZED (
        -- Players who said yes per session, for spotting low outliers.
        SELECT i.event_id, i.team_id, i.is_match, count(*) FILTER (WHERE i.response_id = 3) AS yes
        FROM invited i
        WHERE i.event_date_time >= p_from AND i.event_date_time < v_to AND i.min_lvl = 10
        GROUP BY 1, 2, 3
    ),
    low AS MATERIALIZED (
        -- Ken 2026-11-17: leave low outliers out of the attendance averages (e.g. a
        -- match for one squad only). A session counts as low when fewer than half the
        -- team's usual number (median for training or matches) said yes.
        SELECT e.event_id
        FROM ev_yes e
        JOIN (SELECT team_id, is_match, percentile_cont(0.5) WITHIN GROUP (ORDER BY yes) AS med
              FROM ev_yes GROUP BY 1, 2) m ON m.team_id = e.team_id AND m.is_match = e.is_match
        WHERE e.yes < 0.5 * m.med
    ),
    per_team AS MATERIALIZED (
        -- Sessions: events with at least one player invited (leaves out
        -- coach-only events).
        SELECT i.team_id,
               count(DISTINCT i.event_id) FILTER (WHERE NOT i.is_match) AS trn_events,
               count(DISTINCT i.event_id) FILTER (WHERE i.is_match)     AS m_events
        FROM invited i
        WHERE i.event_date_time >= p_from AND i.event_date_time < v_to AND i.min_lvl = 10
          AND i.event_id NOT IN (SELECT l.event_id FROM low l)
        GROUP BY i.team_id
    ),
    per_team_att AS MATERIALIZED (
        SELECT i.team_id,
               count(*) FILTER (WHERE NOT i.is_match)                       AS trn_inv,
               count(*) FILTER (WHERE NOT i.is_match AND i.response_id = 3) AS trn_yes,
               count(*) FILTER (WHERE i.is_match)                           AS m_inv,
               count(*) FILTER (WHERE i.is_match AND i.response_id = 3)     AS m_yes,
               count(*) FILTER (WHERE i.response_id IN (3, 4))              AS replied
        FROM invited i
        WHERE i.event_date_time >= p_from AND i.event_date_time < v_to AND i.min_lvl = 10
          AND i.event_id NOT IN (SELECT l.event_id FROM low l)
        GROUP BY i.team_id
    ),
    per_month AS MATERIALIZED (
        -- [players who said yes, players invited, sessions]
        SELECT i.team_id, to_char(i.event_date_time, 'YYYY-MM') AS ym,
               count(*) FILTER (WHERE i.min_lvl = 10) AS inv,
               count(*) FILTER (WHERE i.min_lvl = 10 AND i.response_id = 3) AS yes,
               count(DISTINCT i.event_id) FILTER (WHERE i.min_lvl = 10) AS n
        FROM invited i
        WHERE i.event_date_time >= p_from AND i.event_date_time < v_to
          AND i.event_id NOT IN (SELECT l.event_id FROM low l)
        GROUP BY 1, 2
    ),
    per_code_month AS MATERIALIZED (
        SELECT i.team_id, i.code_id, to_char(i.event_date_time, 'YYYY-MM') AS ym,
               count(*) FILTER (WHERE i.response_id = 3) AS yes, count(*) AS inv,
               count(DISTINCT i.event_id) AS n
        FROM invited i
        WHERE i.event_date_time >= p_from AND i.event_date_time < v_to AND i.min_lvl = 10
          AND i.code_id IS NOT NULL
          AND i.event_id NOT IN (SELECT l.event_id FROM low l)
        GROUP BY 1, 2, 3
    ),
    per_code AS MATERIALIZED (
        SELECT i.team_id, i.code_id,
               count(DISTINCT i.event_id) FILTER (WHERE NOT i.is_match)     AS trn_events,
               count(*) FILTER (WHERE NOT i.is_match AND i.response_id = 3) AS trn_yes,
               count(*) FILTER (WHERE NOT i.is_match)                       AS trn_inv,
               count(DISTINCT i.event_id) FILTER (WHERE i.is_match)         AS m_events,
               count(*) FILTER (WHERE i.is_match AND i.response_id = 3)     AS m_yes,
               count(*) FILTER (WHERE i.is_match)                           AS m_inv,
               count(*) FILTER (WHERE i.response_id IN (3, 4))              AS replied
        FROM invited i
        WHERE i.event_date_time >= p_from AND i.event_date_time < v_to AND i.min_lvl = 10
          AND i.code_id IS NOT NULL
          AND i.event_id NOT IN (SELECT l.event_id FROM low l)
        GROUP BY 1, 2
    ),
    per_code_member AS MATERIALIZED (
        SELECT i.team_id, i.code_id, i.member_id, count(*) FILTER (WHERE i.response_id = 3) AS went
        FROM invited i
        WHERE i.event_date_time >= p_from AND i.event_date_time < v_to AND i.min_lvl = 10
          AND i.code_id IS NOT NULL
        GROUP BY 1, 2, 3
    ),
    health AS MATERIALIZED (
        -- Current season and the last 6 weeks, players only, matches only.
        SELECT i.team_id,
               count(*) FILTER (WHERE i.event_date_time >= v_hfrom AND i.response_id = 3) AS s_yes,
               count(*) FILTER (WHERE i.event_date_time >= v_hfrom)                       AS s_inv,
               count(DISTINCT i.event_id) FILTER (WHERE i.event_date_time >= v_hfrom)     AS s_n,
               count(*) FILTER (WHERE i.event_date_time >= now() - interval '42 days' AND i.response_id = 3) AS r_yes,
               count(*) FILTER (WHERE i.event_date_time >= now() - interval '42 days')                       AS r_inv,
               count(DISTINCT i.event_id) FILTER (WHERE i.event_date_time >= now() - interval '42 days')     AS r_n,
               count(*) FILTER (WHERE i.event_date_time >= now() - interval '42 days' AND i.response_id IN (3, 4)) AS r_rep
        FROM invited i
        WHERE i.min_lvl = 10 AND i.is_match
        GROUP BY i.team_id
    ),
    regulars AS MATERIALIZED (
        -- Players who said yes to at least half of the season's matches they were
        -- invited to: the team's regular match players (Ken 2026-11-17: 1 in 5 was too low a bar).
        SELECT team_id, count(*) AS n FROM (
            SELECT i.team_id, i.member_id,
                   count(*) FILTER (WHERE i.response_id = 3) AS yes, count(*) AS inv
            FROM invited i
            WHERE i.min_lvl = 10 AND i.is_match AND i.event_date_time >= v_hfrom
            GROUP BY 1, 2) x
        WHERE yes >= 1 AND yes >= 0.5 * inv
        GROUP BY team_id
    ),
    last_ev AS MATERIALIZED (
        SELECT e.team_id, max(e.event_date_time) AS last_at
        FROM events e
        JOIN club_teams ct ON ct.team_id = e.team_id
        WHERE e.status = 'active' AND e.event_date_time < now()
        GROUP BY e.team_id
    ),
    recent AS MATERIALIZED (
        -- Players (role level 10) invited in the last 4 weeks.
        SELECT i.team_id, i.member_id,
               bool_or(i.response_id = 3)        AS went,
               bool_or(i.response_id IN (3, 4))  AS answered
        FROM invited i
        WHERE i.event_date_time >= now() - interval '28 days'
          AND i.min_lvl = 10
        GROUP BY 1, 2
    ),
    keeper AS MATERIALIZED (
        SELECT e.team_id, count(DISTINCT ms.event_id) AS n
        FROM match_stats ms
        JOIN events e      ON e.event_id = ms.event_id
        JOIN club_teams ct ON ct.team_id = e.team_id
        WHERE e.event_date_time >= p_from AND e.event_date_time < v_to
        GROUP BY 1
    )
    SELECT jsonb_build_object(
        'club', jsonb_build_object(
            'club_id', v_club.club_id, 'club_name', v_club.club_name, 'crest', v_club.crest,
            'primary_colour', v_club.primary_colour, 'secondary_colour', v_club.secondary_colour,
            'gaa_club_id', v_club.gaa_club_id),
        'from', p_from, 'to', v_to,
        'teams', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'team_id', ct.team_id, 'team_name', ct.team_name, 'female', ct.team_female,
                'players', (SELECT count(*) FROM roster ro WHERE ro.team_id = ct.team_id AND ro.min_lvl = 10),
                'trn_events', COALESCE(pt.trn_events, 0), 'trn_inv', COALESCE(pa.trn_inv, 0), 'trn_yes', COALESCE(pa.trn_yes, 0),
                'm_events', COALESCE(pt.m_events, 0), 'm_inv', COALESCE(pa.m_inv, 0), 'm_yes', COALESCE(pa.m_yes, 0),
                'replied', COALESCE(pa.replied, 0),
                'keeper', COALESCE(k.n, 0),
                'last_event', le.last_at,
                'codes', COALESCE((SELECT jsonb_object_agg(pc.code_id, jsonb_build_array(
                                        pc.trn_events, pc.trn_yes, pc.trn_inv, pc.m_events, pc.m_yes, pc.m_inv, pc.replied,
                                        COALESCE((SELECT jsonb_object_agg(pcm.ym, jsonb_build_array(pcm.yes, pcm.inv, pcm.n))
                                                  FROM per_code_month pcm
                                                  WHERE pcm.team_id = pc.team_id AND pcm.code_id = pc.code_id), '{}'::jsonb),
                                        (SELECT count(*) FROM per_code_member m
                                          WHERE m.team_id = pc.team_id AND m.code_id = pc.code_id
                                            AND m.went >= GREATEST(1, ceil(0.2 * (pc.trn_events + pc.m_events))))))
                                   FROM per_code pc WHERE pc.team_id = ct.team_id), '{}'::jsonb),
                -- [season yes, season invited, season sessions, 6wk yes, 6wk invited, 6wk sessions, 6wk replied, regular match players]
                'h', jsonb_build_array(COALESCE(hh.s_yes, 0), COALESCE(hh.s_inv, 0), COALESCE(hh.s_n, 0),
                                       COALESCE(hh.r_yes, 0), COALESCE(hh.r_inv, 0), COALESCE(hh.r_n, 0), COALESCE(hh.r_rep, 0),
                                       COALESCE((SELECT rg.n FROM regulars rg WHERE rg.team_id = ct.team_id), 0)),
                'months', COALESCE((SELECT jsonb_object_agg(pm.ym, jsonb_build_array(pm.yes, pm.inv, pm.n))
                                    FROM per_month pm WHERE pm.team_id = ct.team_id), '{}'::jsonb),
                'not_attended', COALESCE((SELECT jsonb_agg(ro.full_name ORDER BY ro.full_name)
                                    FROM recent rc JOIN roster ro ON ro.team_id = rc.team_id AND ro.member_id = rc.member_id
                                    WHERE rc.team_id = ct.team_id AND NOT COALESCE(rc.went, false)), '[]'::jsonb),
                'not_replied', COALESCE((SELECT jsonb_agg(ro.full_name ORDER BY ro.full_name)
                                    FROM recent rc JOIN roster ro ON ro.team_id = rc.team_id AND ro.member_id = rc.member_id
                                    WHERE rc.team_id = ct.team_id AND NOT COALESCE(rc.answered, false)), '[]'::jsonb)
            ) ORDER BY ct.team_name)
            FROM club_teams ct
            LEFT JOIN per_team pt ON pt.team_id = ct.team_id
            LEFT JOIN per_team_att pa ON pa.team_id = ct.team_id
            LEFT JOIN keeper k    ON k.team_id = ct.team_id
            LEFT JOIN health hh   ON hh.team_id = ct.team_id
            LEFT JOIN last_ev le  ON le.team_id = ct.team_id
        ), '[]'::jsonb),
        -- [start_at, code, level, age, comp name, opposition, us score, them score, us pts, them pts, home]
        'games', CASE WHEN v_club.gaa_club_id IS NULL THEN '[]'::jsonb ELSE COALESCE((
            SELECT jsonb_agg(jsonb_build_array(
                g.start_at, g.code, gc.level, gc.age, gc.name,
                CASE WHEN g.home_club_id = v_club.gaa_club_id THEN g.away_team ELSE g.home_team END,
                CASE WHEN g.home_club_id = v_club.gaa_club_id THEN g.home_score ELSE g.away_score END,
                CASE WHEN g.home_club_id = v_club.gaa_club_id THEN g.away_score ELSE g.home_score END,
                CASE WHEN g.home_club_id = v_club.gaa_club_id THEN g.home_pts ELSE g.away_pts END,
                CASE WHEN g.home_club_id = v_club.gaa_club_id THEN g.away_pts ELSE g.home_pts END,
                g.home_club_id = v_club.gaa_club_id, g.note) ORDER BY g.start_at DESC)
            FROM gaa_games g
            JOIN gaa_competitions gc ON gc.comp_id = g.comp_id
            WHERE (g.home_club_id = v_club.gaa_club_id OR g.away_club_id = v_club.gaa_club_id)
              AND g.home_club_id IS DISTINCT FROM g.away_club_id
              AND g.start_at >= LEAST(p_from, v_hfrom) AND g.start_at < now()
        ), '[]'::jsonb) END
    ) INTO v_result;

    RETURN v_result;
END;
$$;
