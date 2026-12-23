-- Coach stats (Ken, 2026-12-23).
-- 1. get_match_stats_session: player names now go only to the team's coaches
--    and admins, club officers, super users and the person keeping the score.
--    Other team members (parents, players) get names only on adult teams
--    (teams.team_juvenile = false), the same rule as live scores. The answer
--    also says whether the caller may open the coach stats ("coach") and what
--    a score came from ("from_name": Free, 45 ...).
-- 2. Kickouts record won or lost in one tap: type 4 becomes "Kickout won" and
--    a new "Kickout lost" button sits beside it. The column says whose
--    kickout it was. Old kickout rows count as won.

UPDATE public.match_stat_types SET score_type = 'Kickout won' WHERE id = 4 AND score_type = 'Kickout';

INSERT INTO public.match_stat_types
  (score_type, abbreviated_name, score_category, score_value, status, default_button, score_source, sport_id)
SELECT 'Kickout lost', 'KL', t.score_category, NULL, true, true, false, 1
  FROM public.match_stat_types t
 WHERE t.id = 4
   AND NOT EXISTS (SELECT 1 FROM public.match_stat_types x WHERE x.score_type = 'Kickout lost' AND x.sport_id = 1);

-- Teams with their own button list that has Kickout get Kickout lost too.
INSERT INTO public.match_stat_type_team_link (match_score_type_id, team_id, status)
SELECT kl.id, l.team_id, l.status
  FROM public.match_stat_type_team_link l
  JOIN public.match_stat_types kl ON kl.score_type = 'Kickout lost' AND kl.sport_id = 1
 WHERE l.match_score_type_id = 4
   AND NOT EXISTS (SELECT 1 FROM public.match_stat_type_team_link x
                    WHERE x.team_id = l.team_id AND x.match_score_type_id = kl.id);

CREATE OR REPLACE FUNCTION public.get_match_stats_session(p_match_stats_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_event_id    bigint;
    v_owner_id    uuid;
    v_opposition  text;
    v_title       text;
    v_finalised   timestamptz;
    v_timer       jsonb;
    v_team_name   text;
    v_member      boolean;
    v_sport       bigint;
    v_team_id     bigint;
    v_club_id     bigint;
    v_adult       boolean;
    v_coach       boolean;
    v_names       boolean;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN '{}'::jsonb;
    END IF;

    SELECT ms.event_id, ms.user_id, ms.opposition, e.event_title, ms.finalised_at, t.team_name,
           public.sk_is_team_member(e.team_id), public.team_sport_id(e.team_id),
           e.team_id, t.club_id, COALESCE(t.team_juvenile = false, false)
      INTO v_event_id, v_owner_id, v_opposition, v_title, v_finalised, v_team_name, v_member, v_sport,
           v_team_id, v_club_id, v_adult
      FROM public.match_stats ms
      JOIN public.events      e ON e.event_id = ms.event_id
      LEFT JOIN public.teams  t ON t.team_id  = e.team_id
     WHERE ms.id = p_match_stats_id;

    IF v_event_id IS NULL THEN
        RETURN '{}'::jsonb;
    END IF;

    v_coach := COALESCE(public.is_team_admin(v_team_id), false)
            OR COALESCE(public.is_club_officer(v_club_id), false)
            OR COALESCE(public.is_app_super_user(), false);
    v_names := v_coach OR v_owner_id = auth.uid() OR (COALESCE(v_member, false) AND v_adult);

    SELECT jsonb_build_object(
               'elapsed_seconds',  COALESCE(mt.elapsed_seconds, 0),
               'started_at',       mt.started_at,
               'status',           COALESCE(mt.status, 'paused'),
               'duration_seconds', COALESCE(mt.duration_seconds, 1800),
               'current_half',     COALESCE(mt.current_half, 1)
           )
      INTO v_timer
      FROM public.match_timer mt
     WHERE mt.event_id = v_event_id
       AND mt.user_id  = v_owner_id;

    RETURN jsonb_build_object(
        'match_stats_id', p_match_stats_id,
        'event_id',       v_event_id,
        'team_id',        v_team_id,
        'team_name',      v_team_name,
        'sport_id',       v_sport,
        'coach',          v_coach,
        'opposition',     COALESCE(v_opposition, 'Opposition'),
        'event_title',    COALESCE(v_title, 'Match'),
        'finalised_at',   v_finalised,
        'timer',          COALESCE(v_timer,
                              '{"elapsed_seconds":0,"status":"paused","duration_seconds":1800,"current_half":1}'::jsonb),
        'events', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id',               msd.id,
                    'half',             msd.half,
                    'second',           msd.event_second,
                    'side',             msd.side,
                    'score_value',      mst.score_value,
                    'abbreviated_name', mst.abbreviated_name,
                    'score_type_name',  mst.score_type,
                    'from_name',        frm.score_type,
                    'kind',             msd.kind,
                    'count',            COALESCE(msd.count, 1),
                    'member_id',        msd.member_id,
                    'member_name',      CASE WHEN v_names THEN TRIM(CONCAT(m.first_name, ' ', m.last_name)) END,
                    'created_at',       msd.created_at
                )
                ORDER BY msd.half, msd.event_second, msd.created_at
            )
            FROM public.match_stats_details msd
            JOIN public.match_stat_types    mst ON mst.id = msd.score_type
            LEFT JOIN public.match_stat_types frm ON frm.id = msd.from_type
            LEFT JOIN public.members        m   ON m.member_id = msd.member_id
            WHERE msd.match_stats_id = p_match_stats_id
        ), '[]'::jsonb),
        'subs', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'half',     s.half,
                    'second',   s.event_second,
                    'off_name', CASE WHEN v_names THEN TRIM(CONCAT(moff.first_name, ' ', moff.last_name)) END,
                    'on_name',  CASE WHEN v_names THEN TRIM(CONCAT(mon.first_name, ' ', mon.last_name)) END
                )
                ORDER BY s.half, s.event_second, s.created_at
            )
            FROM public.match_subs s
            LEFT JOIN public.members moff ON moff.member_id = s.member_off
            LEFT JOIN public.members mon  ON mon.member_id  = s.member_on
            WHERE s.match_stats_id = p_match_stats_id
        ), '[]'::jsonb)
    );
END;
$function$;
