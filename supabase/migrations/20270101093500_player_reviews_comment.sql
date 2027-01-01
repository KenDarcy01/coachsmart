-- Player reviews: one overall comment per girl instead of three note boxes (Ken 2027-01-01).
-- Notes already typed are carried into the comment; the old columns are kept, no longer written.
alter table public.pr_reviews add column if not exists comment text;
alter table public.pr_review_history add column if not exists comment text;

update public.pr_reviews
set comment = nullif(concat_ws(E'\n\n', nullif(strengths_note, ''), nullif(workons_note, ''), nullif(private_note, '')), '')
where comment is null;

create or replace function public.pr_review_snapshot()
returns trigger language plpgsql security definer set search_path = 'public' as $$
begin
  insert into public.pr_review_history (team_id, member_id, code, day, strengths, strengths_note, workons, workons_note, private_note, comment, updated_by, saved_at)
  values (new.team_id, new.member_id, new.code, (now() at time zone 'Europe/Dublin')::date, new.strengths, new.strengths_note,
          new.workons, new.workons_note, new.private_note, new.comment, new.updated_by, now())
  on conflict (team_id, member_id, code, day) do update set
    strengths = excluded.strengths, strengths_note = excluded.strengths_note, workons = excluded.workons,
    workons_note = excluded.workons_note, private_note = excluded.private_note, comment = excluded.comment,
    updated_by = excluded.updated_by, saved_at = now();
  return new;
end $$;
revoke all on function public.pr_review_snapshot() from public, anon, authenticated;
