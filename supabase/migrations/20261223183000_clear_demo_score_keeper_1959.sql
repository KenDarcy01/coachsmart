-- Clear Ken's demo score keeper game from 23 Dec 2026, scored by mistake under
-- event 1959 (Finbarrs 2015 Boys v Douglas, Sat 26 Dec). Only these two rows,
-- by id and owner; Tomás's game on event 1960 (timer 117) is not touched.
-- Same effect as the score keeper's Reset, without starting a new record.
UPDATE public.match_stats
   SET status = 'reset'
 WHERE id = 214 AND event_id = 1959
   AND user_id = 'a56c5bce-7a5f-49f4-b3c9-7e8d2488c299' AND status = 'active';

DELETE FROM public.match_timer
 WHERE id = 116 AND event_id = 1959
   AND user_id = 'a56c5bce-7a5f-49f4-b3c9-7e8d2488c299';
