-- Score keeper: games no longer run forever, and the wrong match is easy to spot.
-- (Ken, 2026-12-23, after a demo was scored under Saturday's match and the
-- clock was left running with no phone open.)
--
-- 1. get_score_keeper_state returns other_live: the caller's live game for
--    another match of the same team, so v3 setup can show "Go to it".
-- 2. sk_end_forgotten_matches(), every 5 minutes, ends what the score keeper
--    would have ended if a phone had been open:
--      * a running half past half length + injury time (2 min grace for a
--        phone still uploading) stops at that point: 1st half -> half time,
--        2nd half -> full time;
--      * half time with nothing for 90 minutes -> full time;
--      * anything else idle for 3 hours, or kicked off over 6 hours ago
--        (including old forgotten games from before this) -> full time, quietly.
--    The match record (match_stats) stays open, so the coach can still check
--    the score and save it. Followers only get the half/full time alert when
--    the half was due in the last 15 minutes; later endings are quiet.

CREATE OR REPLACE FUNCTION public.get_score_keeper_state(p_event_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid       uuid := auth.uid();
  v_team_id   bigint;
  v_member    boolean;
  v_session   public.match_stats%ROWTYPE;
  v_squad_id  bigint;
  v_sport     bigint;
  v_result    jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('error', 'not_signed_in');
  END IF;

  SELECT e.team_id INTO v_team_id FROM public.events e WHERE e.event_id = p_event_id;
  IF v_team_id IS NULL THEN
    RETURN jsonb_build_object('error', 'event_not_found');
  END IF;

  v_member := public.sk_is_team_member(v_team_id);
  v_sport  := public.team_sport_id(v_team_id);

  -- The caller's active session, else their most recent finalised one
  SELECT * INTO v_session
    FROM public.match_stats ms
   WHERE ms.event_id = p_event_id AND ms.user_id = v_uid AND ms.status IN ('active', 'finalised')
   ORDER BY (ms.status = 'active') DESC, ms.id DESC
   LIMIT 1;

  SELECT mt.squad_id INTO v_squad_id
    FROM public.match_timer mt
   WHERE mt.event_id = p_event_id AND mt.user_id = v_uid;
  v_squad_id := COALESCE(v_session.squad_id, v_squad_id);

  SELECT jsonb_build_object(
    'event', (
      SELECT jsonb_build_object(
        'event_id',        e.event_id,
        'event_date_time', e.event_date_time,
        'event_title',     e.event_title,
        'opposition',      e.opposition,
        'team_id',         e.team_id,
        'team_name',       t.team_name,
        'club_name',       c.club_name,
        'primary_colour',  c.primary_colour,
        'secondary_colour',c.secondary_colour,
        'event_code',      ec.event_code,
        'event_type',      et.event_type,
        'sport_id',        v_sport
      )
      FROM public.events e
      LEFT JOIN public.teams t        ON t.team_id = e.team_id
      LEFT JOIN public.clubs c        ON c.club_id = t.club_id
      LEFT JOIN public.event_codes ec ON ec.code_id = e.event_code_id
      LEFT JOIN public.event_types et ON et.event_type_id = e.event_type_id
      WHERE e.event_id = p_event_id
    ),
    'is_member', v_member,
    'timer', (
      SELECT to_jsonb(mt) - 'user_id'
        FROM public.match_timer mt
       WHERE mt.event_id = p_event_id AND mt.user_id = v_uid
    ),
    'session', CASE WHEN v_session.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id',           v_session.id,
      'status',       v_session.status,
      'opposition',   v_session.opposition,
      'squad_id',     v_session.squad_id,
      'finalised_at', v_session.finalised_at
    ) END,
    'squads', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('squad_id', s.squad_id, 'squad_name', s.squad_name)
                       ORDER BY s.squad_list_seq NULLS LAST, s.squad_name)
        FROM public.squads s WHERE s.team_id = v_team_id
    ), '[]'::jsonb),
    -- Every active stat type of the team's sport, so voice can record any of
    -- them. button = shown as a Tap button: the team's own list if it has one,
    -- else the types marked default_button.
    'score_types', COALESCE((
      WITH linked AS (
        SELECT l.match_score_type_id AS id
          FROM public.match_stat_type_team_link l
          JOIN public.match_stat_types mst ON mst.id = l.match_score_type_id
         WHERE l.team_id = v_team_id AND l.status IS TRUE AND mst.status IS TRUE
           AND mst.sport_id = v_sport
      )
      SELECT jsonb_agg(jsonb_build_object(
               'id',               mst.id,
               'score_type',       mst.score_type,
               'abbreviated_name', mst.abbreviated_name,
               'score_value',      mst.score_value,
               'category',         COALESCE(cat.score_category, 'other'),
               'source',           mst.score_source,
               'button',           CASE WHEN EXISTS (SELECT 1 FROM linked)
                                        THEN mst.id IN (SELECT id FROM linked)
                                        ELSE mst.default_button END
             ) ORDER BY mst.score_category NULLS LAST, mst.score_value DESC NULLS LAST, mst.id)
        FROM public.match_stat_types mst
        LEFT JOIN public.match_stat_categories cat ON cat.id = mst.score_category
       WHERE mst.status IS TRUE AND mst.sport_id = v_sport
    ), '[]'::jsonb),
    'actions', CASE WHEN v_session.id IS NULL THEN '[]'::jsonb ELSE COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id',          COALESCE(d.client_id::text, 'srv-' || d.id),
               'kind',        d.kind,
               'score_type',  d.score_type,
               'side',        d.side,
               'count',       COALESCE(d.count, 1),
               'second',      d.event_second,
               'half',        d.half,
               'member_id',   d.member_id,
               'from_type',   d.from_type,
               'created_at',  d.created_at
             ) ORDER BY d.half, d.event_second, d.created_at)
        FROM public.match_stats_details d
       WHERE d.match_stats_id = v_session.id
    ), '[]'::jsonb) END,
    'subs', CASE WHEN v_session.id IS NULL THEN '[]'::jsonb ELSE COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id',         COALESCE(s.client_id::text, 'srv-' || s.id),
               'half',       s.half,
               'second',     s.event_second,
               'member_off', s.member_off,
               'member_on',  s.member_on
             ) ORDER BY s.half, s.event_second, s.created_at)
        FROM public.match_subs s
       WHERE s.match_stats_id = v_session.id
    ), '[]'::jsonb) END,
    -- Latest saved line-up from the team selector (for this squad if one is set)
    'lineup', CASE WHEN NOT v_member THEN NULL ELSE (
      SELECT jsonb_build_object(
        'lineup_id', l.lineup_id,
        'format',    l.format,
        'squad_id',  l.squad_id,
        'players', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
                   'member_id', ld.member_id,
                   'number',    CASE WHEN ld.is_sub THEN l.format + ld.position_num ELSE ld.position_num END,
                   'position',  ld.position_label,
                   'is_sub',    ld.is_sub,
                   'first_name',m.first_name,
                   'last_name', m.last_name
                 ) ORDER BY ld.is_sub, ld.position_num)
            FROM public.lineup_details ld
            JOIN public.members m ON m.member_id = ld.member_id
           WHERE ld.lineup_id = l.lineup_id
        ), '[]'::jsonb)
      )
        FROM public.lineup l
       WHERE l.event_id = p_event_id AND l.team_id = v_team_id
         AND (v_squad_id IS NULL OR l.squad_id = v_squad_id OR l.squad_id IS NULL)
       ORDER BY (l.squad_id IS NOT DISTINCT FROM v_squad_id) DESC, l.lineup_id DESC
       LIMIT 1
    ) END,
    -- Everyone on the team's player list (role grade 10 = player), for naming scorers without a line-up
    'players', CASE WHEN NOT v_member THEN '[]'::jsonb ELSE COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'member_id',  pl.member_id,
               'first_name', pl.first_name,
               'last_name',  pl.last_name,
               'squads',     COALESCE((
                 SELECT jsonb_agg(DISTINCT msl.squad_id)
                   FROM public.member_squad_link msl
                  WHERE msl.member_id = pl.member_id AND msl.team_id = v_team_id AND msl.squad_id IS NOT NULL
               ), '[]'::jsonb)
             ))
        FROM (
          SELECT DISTINCT m.member_id, m.first_name, m.last_name
            FROM public.member_team_link mtl
            JOIN public.members m ON m.member_id = mtl.member_id
            JOIN public.member_team_role_link mtrl ON mtrl.member_team_id = mtl.member_team_id
            JOIN public.roles r ON r.role_id = mtrl.role_id
           WHERE mtl.team_id = v_team_id AND mtl.status = 'active' AND (r.role_grade = 10 OR r.role_level = 10)
        ) pl
    ), '[]'::jsonb) END
  ) INTO v_result;

  -- Another match of this team that the caller is scoring live right now
  -- (kicked off in the last 12 hours, not at full time), so setup can offer
  -- "Go to it" when the wrong match was opened.
  v_result := v_result || jsonb_build_object('other_live', (
    SELECT jsonb_build_object(
             'event_id',        e.event_id,
             'opposition',      COALESCE(NULLIF(ms.opposition, ''), NULLIF(mt.opposition, ''), e.opposition),
             'event_date_time', e.event_date_time,
             'phase',           mt.phase,
             'current_half',    mt.current_half)
      FROM public.match_timer mt
      JOIN public.events e ON e.event_id = mt.event_id
      JOIN public.match_stats ms ON ms.event_id = mt.event_id AND ms.user_id = v_uid AND ms.status = 'active'
     WHERE mt.user_id = v_uid
       AND mt.event_id <> p_event_id
       AND e.team_id = v_team_id
       AND mt.kicked_off_at > now() - interval '12 hours'
       AND mt.phase IS DISTINCT FROM 'ft'
     ORDER BY mt.kicked_off_at DESC
     LIMIT 1
  ));

  RETURN v_result;
END;
$function$;

-- Live alerts: stay quiet when a forgotten match is ended long after the fact.
CREATE OR REPLACE FUNCTION public.lm_on_timer()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ms bigint;
BEGIN
  BEGIN
    PERFORM public.lm_bump(NEW.event_id);
    IF (TG_OP = 'INSERT'
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.phase IS DISTINCT FROM OLD.phase
       OR NEW.current_half IS DISTINCT FROM OLD.current_half)
       AND COALESCE(current_setting('cs.sk_quiet', true), '') <> '1' THEN
      SELECT ms.id INTO v_ms FROM public.match_stats ms
       WHERE ms.event_id = NEW.event_id AND ms.user_id = NEW.user_id AND ms.status = 'active'
       ORDER BY ms.id DESC LIMIT 1;
      IF v_ms IS NOT NULL THEN PERFORM public.lm_alert_wake(v_ms); END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'lm_on_timer: %', SQLERRM;
  END;
  RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sk_end_forgotten_matches()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r      public.match_timer%ROWTYPE;
  v_n    int := 0;
  v_cap  int;
  v_sec  numeric;
  v_from timestamptz;
  v_due  timestamptz;
BEGIN
  FOR r IN
    SELECT * FROM public.match_timer
     WHERE kicked_off_at IS NOT NULL
       AND phase IS DISTINCT FROM 'ft'
       AND phase IS DISTINCT FROM 'setup'
  LOOP
    v_cap := COALESCE(r.duration_seconds, 0) + COALESCE(r.injury_seconds, 0);
    -- started_at is the phone's clock; clock_offset_ms puts it on server time
    v_from := r.started_at + COALESCE(r.clock_offset_ms, 0) * interval '1 millisecond';
    v_sec := COALESCE(r.elapsed_seconds, 0)
             + CASE WHEN r.status = 'running' AND r.started_at IS NOT NULL
                    THEN GREATEST(0, extract(epoch FROM now() - v_from)) ELSE 0 END;

    IF r.kicked_off_at > now() - interval '6 hours'
       AND r.status = 'running' AND r.started_at IS NOT NULL
       AND COALESCE(r.duration_seconds, 0) > 0 AND v_sec >= v_cap + 120 THEN
      v_due := v_from + (v_cap - COALESCE(r.elapsed_seconds, 0)) * interval '1 second';
      PERFORM set_config('cs.sk_quiet', CASE WHEN now() - v_due > interval '15 minutes' THEN '1' ELSE '0' END, true);
      UPDATE public.match_timer
         SET status = 'paused', started_at = NULL, elapsed_seconds = v_cap,
             phase = CASE WHEN COALESCE(r.current_half, 1) = 2 THEN 'ft' ELSE 'ht' END
       WHERE id = r.id;
      v_n := v_n + 1;
    ELSIF (r.phase = 'ht' AND r.status IS DISTINCT FROM 'running' AND r.updated_at < now() - interval '90 minutes')
       OR r.updated_at < now() - interval '3 hours'
       OR r.kicked_off_at < now() - interval '6 hours' THEN
      PERFORM set_config('cs.sk_quiet', '1', true);
      UPDATE public.match_timer
         SET status = 'paused', started_at = NULL, phase = 'ft',
             elapsed_seconds = CASE WHEN COALESCE(r.duration_seconds, 0) > 0
                                    THEN LEAST(floor(v_sec)::int, v_cap) ELSE floor(v_sec)::int END
       WHERE id = r.id;
      v_n := v_n + 1;
    END IF;
  END LOOP;
  PERFORM set_config('cs.sk_quiet', '0', true);
  RETURN v_n;
END;
$function$;

REVOKE ALL ON FUNCTION public.sk_end_forgotten_matches() FROM PUBLIC, anon, authenticated;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sk-end-forgotten-matches') THEN
    PERFORM cron.unschedule('sk-end-forgotten-matches');
  END IF;
END $$;
SELECT cron.schedule('sk-end-forgotten-matches', '*/5 * * * *', 'SELECT public.sk_end_forgotten_matches()');
