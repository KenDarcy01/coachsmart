-- New teams start with car pooling off (Ken 2026-12-18).
-- Existing teams are not changed. create_team_with_admin and the create-team
-- pages already pass false; this covers any other insert that leaves it out.
ALTER TABLE public.teams ALTER COLUMN car_pooling_allowed SET DEFAULT false;
