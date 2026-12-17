-- App Review demo data for store release 3.0.1 (Ken 2026-12-17 "Yes. Please do").
-- Test Team (84) had no upcoming events after a reviewer deleted the 22 and
-- 29 Dec trainings on 2026-12-12. Restore those two and add one home match.
-- Payments and car pooling stay off.
update public.events set status = 'active'
 where event_id in (1869, 1870) and team_id = 84 and status = 'deleted';

insert into public.events (event_title, meet_time, opposition, event_details,
  location_pin, location_name, home_away, created_by, team_id, event_date_time,
  event_code_id, event_type_id, audience_id, request_attendance,
  event_date_time_2, event_link, notify_admins_changes, notify_admins_all,
  payment_required, car_pooling, status)
select '', '11:15', 'Ardcairn', '', '', 'Pitch 34, St Annes Park', 'Home',
  'a56c5bce-7a5f-49f4-b3c9-7e8d2488c299', 84, '2027-01-09 12:00:00+00',
  2, 2, 6, true, '2027-01-09 12:00:00', '', true, false, false, false, 'active'
where not exists (select 1 from public.events
  where team_id = 84 and event_type_id = 2 and event_date_time = '2027-01-09 12:00:00+00');
