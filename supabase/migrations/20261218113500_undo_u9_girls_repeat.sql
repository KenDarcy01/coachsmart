-- Ken 2026-12-18: undo his 11:28 change in the Clontarf pitch planner.
-- He set the U9 Girls booking (Mon 14 Dec 17:50, Clubhouse Astro, id 309) to
-- repeat every week to 8 Mar 2027. That added copies 773-781 (11 Jan - 8 Mar)
-- and marked 309 and 401 weekly to 8 Mar. Remove the copies and put the
-- repeat setting back to what it was (NULL = training rolls weekly as before).
DELETE FROM public.pitch_bookings
 WHERE club_id = 1 AND group_id = 15 AND booking_id BETWEEN 773 AND 781
   AND created_at >= '2026-12-18 11:28:00+00' AND created_at < '2026-12-18 11:29:00+00';

UPDATE public.pitch_bookings SET weekly = NULL, repeat_until = NULL
 WHERE club_id = 1 AND booking_id IN (309, 401) AND repeat_until = '2027-03-08';
