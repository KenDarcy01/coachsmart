-- App Review (iOS 3.0.0): hide event payments from the review login (tester@coachsmart.app),
-- which is an admin on Test Team (84). Ken chose this 2026-12-08.
-- Undo after approval: update public.teams set payments = true where team_id = 84;
update public.teams set payments = false where team_id = 84;
