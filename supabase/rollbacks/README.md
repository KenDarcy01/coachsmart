# Rollbacks

Ready-made undo scripts for the pre-Christmas lock-down and cleanup (Ken 2026-12-08: "make sure these can all be undone").
Files here are NOT applied automatically. To undo one: copy it into `supabase/migrations/` named with a
timestamp later than every existing migration, commit, and merge to main (the Supabase deploy workflow applies it).

Removed objects (functions, views, tables, edge functions, webviews) are backed up before deletion:
- DB functions/views: full definitions in `undo_*_cleanup.sql` here (CREATE statements + original grants)
- Tables: structure here, data as CSV in /mnt/project-files/coachsmart/cleanup/backup/
- Edge functions and webviews: still in git history; restore with `git checkout <commit>^ -- <path>` and push to main
