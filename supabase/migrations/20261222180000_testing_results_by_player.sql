-- Players can type their own fitness test results in the club diary (diary-tests "mine"),
-- from the test day until a coach approves the day. Coaches see which results a player typed.
ALTER TABLE public.testing_results ADD COLUMN IF NOT EXISTS by_player boolean NOT NULL DEFAULT false;
