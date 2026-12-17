-- Half pitches (Ken 2026-12-17, from Clontarf's club admin): DCC Astro and
-- Rugby Club AWP can be booked as left or right halves, like the Clubhouse
-- Astro. Existing bookings stay whole pitch. Admins can change it in Setup.
UPDATE public.pitches SET split = 2
 WHERE club_id = 1 AND pitch_id IN (2, 4) AND name IN ('DCC Astro', 'Rugby Club AWP') AND split = 1;
