-- Clontarf senior diary: restart Block 1 as a clean block (Ken, 2026-12-09).
-- Publishes a copy of the 6 Nov sheet plan (diary_plan id 2) moved forward
-- exactly 8 weeks: Block 1 now runs Mon 7 Dec 2026 to Sun 3 Jan 2027, every
-- session on its usual weekday. Events and activities keep their dates; the
-- "Block 1 is done" note moves to the new last day. Then clears all ticks
-- (only Ken's own test ticks existed). The Google Sheet must get the same
-- dates before its next publish, or the old ones come back.

insert into public.diary_plan (published_at, published_by, plan)
select now(), 'ken@coachsmart.app',
  jsonb_set(jsonb_set(jsonb_set(p.plan,
    '{blocks}', jsonb_build_array(jsonb_build_object(
      'n', 1, 'name', 'Block 1', 'from', '2026-12-07', 'to', '2027-01-03',
      'aim', p.plan->'blocks'->0->>'aim'))),
    '{days}', (select jsonb_object_agg(to_char(k::date + 56, 'YYYY-MM-DD'), v)
               from jsonb_each(p.plan->'days') e(k, v)
               where k between '2026-10-12' and '2026-11-08')
              || '{"2026-12-24": []}'::jsonb),  -- Christmas Day activity still replaces that day's plan
    '{notes}', coalesce(jsonb_build_object('2027-01-03', p.plan->'notes'->'2026-11-08'), '{}'::jsonb))
from public.diary_plan p
where p.id = 2;

delete from public.diary_ticks;
