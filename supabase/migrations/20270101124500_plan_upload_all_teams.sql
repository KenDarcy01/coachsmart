-- Ken 2027-01-01: uploads (Send for building, game documents and session plans) on for every team,
-- and on by default for new teams. Limits still apply (20 games, 3 documents, 3 plans a coach a week).
alter table public.teams alter column plan_upload set default true;
update public.teams set plan_upload = true where plan_upload = false;
