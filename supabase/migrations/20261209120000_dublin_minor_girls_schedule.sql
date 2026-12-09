-- Dublin Minor Girls (team 112, Dublin GAA club 12): 2027 schedule from
-- "Draft schedule -- Dub Minor 27 7.12.26.xlsx" (Ken, 2026-12-09).
-- From Fri 11 Dec 2026. Unknown times: 19:00 Mon-Fri, 15:00 Sat/Sun (Irish wall
-- clock, stored labelled UTC like the app does). Location + meet time TBC.
-- Knockouts listed Sat+Sun go on the Sunday. Audience Players (6) = whole team,
-- attendance requested. Weekly blocks share series_id = first event's id (v3 series).
-- No triggers on events, so nobody is notified by this insert.
-- Idempotent: does nothing if team 112 already has events from 11 Dec on.
DO $$
DECLARE
  v_by uuid := 'a56c5bce-7a5f-49f4-b3c9-7e8d2488c299';
BEGIN
  IF EXISTS (SELECT 1 FROM public.events
             WHERE team_id = 112 AND event_date_time >= '2026-12-11') THEN
    RAISE NOTICE 'Dublin Minor Girls schedule already loaded';
    RETURN;
  END IF;

  CREATE TEMP TABLE _dm (at timestamp, title text, type_id bigint, code_id bigint,
                         opp text, ha text, grp text) ON COMMIT DROP;
  INSERT INTO _dm VALUES
  ('2026-12-11 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2026-12-13 15:00', 'Squad - S&C runs & ball work', 1, 6, NULL, NULL, 'Squad - S&C runs & ball work|6'),
  ('2026-12-16 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2026-12-18 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2026-12-20 15:00', 'Squad - S&C runs & ball work', 1, 6, NULL, NULL, 'Squad - S&C runs & ball work|6'),
  ('2026-12-23 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2026-12-30 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-01-03 15:00', 'Squad - S&C runs & ball work', 1, 6, NULL, NULL, 'Squad - S&C runs & ball work|6'),
  ('2027-01-06 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-01-08 19:00', 'Squad Training', 1, 3, NULL, NULL, NULL),
  ('2027-01-10 15:00', 'Squad - S&C runs & ball work', 1, 6, NULL, NULL, 'Squad - S&C runs & ball work|6'),
  ('2027-01-12 19:00', 'Challenge Game - UCD (Fr. Meagher)', 2, 3, 'UCD', NULL, NULL),
  ('2027-01-13 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-01-15 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-01-17 15:00', 'Squad - S&C runs & ball work', 1, 6, NULL, NULL, 'Squad - S&C runs & ball work|6'),
  ('2027-01-20 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-01-22 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-01-24 15:00', 'Squad - training', 1, 3, NULL, NULL, 'Squad - training|6'),
  ('2027-01-27 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-01-29 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-01-30 15:00', 'Challenge Game - vs Tipp', 2, 3, 'Tipp', NULL, NULL),
  ('2027-01-31 15:00', 'Squad - training', 1, 3, NULL, NULL, 'Squad - training|6'),
  ('2027-02-03 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-02-05 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-02-06 15:00', 'Challenge Game - Waterford', 2, 3, 'Waterford', NULL, NULL),
  ('2027-02-07 15:00', 'Squad - training', 1, 3, NULL, NULL, 'Squad - training|6'),
  ('2027-02-10 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-02-12 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-02-14 15:00', 'Camogie Training', 1, 3, NULL, NULL, NULL),
  ('2027-02-17 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-02-19 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-02-21 15:00', 'Leinster Game 1', 2, 3, 'TBC', NULL, NULL),
  ('2027-02-24 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-02-26 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-02-28 15:00', 'Leinster Game 2', 2, 3, 'TBC', NULL, NULL),
  ('2027-03-03 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-03-05 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-03-07 15:00', 'Leinster Game 3', 2, 3, 'TBC', NULL, NULL),
  ('2027-03-10 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-03-12 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-03-14 15:00', 'All Ire - Game 1', 2, 3, 'Antrim', 'Home', NULL),
  ('2027-03-17 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-03-19 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-03-21 15:00', 'All Ire - Game 2', 2, 3, 'Offaly', 'Away', NULL),
  ('2027-03-24 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-03-26 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-03-31 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-04-02 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-04-04 15:00', 'All Ire - Game 3', 2, 3, 'Laois', 'Home', NULL),
  ('2027-04-07 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-04-09 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-04-11 15:00', 'All Ire - QTR Finals', 2, 3, 'TBC', NULL, NULL),
  ('2027-04-14 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-04-16 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-04-21 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-04-23 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-04-25 15:00', 'All Ire - Semi Finals', 2, 3, 'TBC', NULL, NULL),
  ('2027-04-28 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-04-30 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-05-05 19:00', 'S&C - Gym', 1, 6, NULL, NULL, 'S&C - Gym|2'),
  ('2027-05-07 19:00', 'Camogie Training', 1, 3, NULL, NULL, 'Camogie Training|4'),
  ('2027-05-09 15:00', 'All Ire - Final', 2, 3, 'TBC', NULL, NULL)
;

  INSERT INTO public.events (event_title, meet_time, opposition, event_details,
    location_pin, location_name, home_away, created_by, team_id, event_date_time,
    event_date_time_2, event_code_id, event_type_id, audience_id, request_attendance,
    squad_id, event_link, notify_admins_changes, notify_admins_all, payment_required,
    car_pooling, status)
  SELECT title, 'TBC', opp, 'Time TBC', '', 'TBC', ha, v_by, 112,
         (at AT TIME ZONE 'UTC'), at, code_id, type_id, 6, true,
         NULL, '', true, false, false, false, 'active'
  FROM _dm ORDER BY at;

  -- One event per date, so match rows back on team + date and group by block.
  UPDATE public.events e SET series_id = s.first_id
  FROM (SELECT e2.event_id, min(e2.event_id) OVER (PARTITION BY d.grp) AS first_id
        FROM public.events e2
        JOIN _dm d ON e2.team_id = 112 AND e2.event_date_time_2 = d.at
        WHERE d.grp IS NOT NULL) s
  WHERE e.event_id = s.event_id;
END $$;
