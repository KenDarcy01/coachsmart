-- Player reviews and practice groups (Clontarf Girls 2012, Ken 2026-12-31).
--
-- Ken goes through each girl, per code (football, camogie) and squad, and
-- notes her strengths and work-ons (tags plus a note). He puts her in one or
-- more practice groups. Each group has its own page: aim, week-by-week plan,
-- activities from the games library, videos and documents.
--
-- Ken only for now. Only the player-reviews edge function (service role)
-- touches these tables: RLS on, no policies, nothing granted to anon or
-- authenticated. Files live in the private bucket player-review-files and are
-- reached only through signed links the function hands out.
-- Separate from the Player check-ins tables (pc_*); nothing here reaches families.

create table if not exists public.pr_reviews (
  id             bigint generated always as identity primary key,
  team_id        bigint not null references public.teams(team_id) on delete cascade,
  member_id      bigint not null references public.members(member_id) on delete cascade,
  code           text   not null check (code in ('football', 'camogie')),
  strengths      text[] not null default '{}',
  strengths_note text,
  workons        text[] not null default '{}',
  workons_note   text,
  private_note   text,          -- Ken only, never on a future report card
  updated_by     text,
  updated_at     timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  unique (team_id, member_id, code)
);

create table if not exists public.pr_groups (
  id          bigint generated always as identity primary key,
  team_id     bigint not null references public.teams(team_id) on delete cascade,
  code        text   not null check (code in ('football', 'camogie')),
  name        text   not null,
  aim         text,
  colour      text   not null default '#1B3A6B',
  tags        text[] not null default '{}',   -- work-ons this group helps with (for suggestions)
  plan        jsonb  not null default '[]',    -- [{ when, text }]
  activities  jsonb  not null default '[]',    -- [{ game_id, name, mins }]
  media       jsonb  not null default '[]',    -- [{ kind: video|doc|link, title, url?, path? }]
  sort        int    not null default 0,
  active      boolean not null default true,
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
create index if not exists pr_groups_team_idx on public.pr_groups (team_id, code);

create table if not exists public.pr_group_members (
  group_id   bigint not null references public.pr_groups(id) on delete cascade,
  member_id  bigint not null references public.members(member_id) on delete cascade,
  added_at   timestamptz not null default now(),
  primary key (group_id, member_id)
);
create index if not exists pr_group_members_member_idx on public.pr_group_members (member_id);

alter table public.pr_reviews       enable row level security;
alter table public.pr_groups        enable row level security;
alter table public.pr_group_members enable row level security;
revoke all on public.pr_reviews, public.pr_groups, public.pr_group_members from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('player-review-files', 'player-review-files', false, 52428800)
on conflict (id) do nothing;

-- The tap-to-add tag lists on the review screen, per code. Ken adds and removes them on the page.
create table if not exists public.pr_tags (
  id       bigint generated always as identity primary key,
  team_id  bigint not null references public.teams(team_id) on delete cascade,
  code     text   not null check (code in ('football', 'camogie')),
  kind     text   not null check (kind in ('strength', 'workon')),
  tag      text   not null,
  sort     int    not null default 0,
  unique (team_id, code, kind, tag)
);
alter table public.pr_tags enable row level security;
revoke all on public.pr_tags from anon, authenticated;

-- Starter tags for Girls 2012 (team code TMA47A5). Same skills on both sides.
with t as (select team_id from public.teams where team_unique_code = 'TMA47A5'),
s(code, tag, sort) as (values
  ('football','Kick pass',1),('football','Hand pass',2),('football','Fielding',3),('football','Solo',4),
  ('football','Left foot',5),('football','Right foot',6),('football','Shooting',7),('football','Tackling',8),
  ('football','Speed',9),('football','Reading the play',10),('football','Talking',11),('football','Work rate',12),
  ('camogie','First touch',1),('camogie','Striking',2),('camogie','Left side',3),('camogie','Right side',4),
  ('camogie','Catching',5),('camogie','Ground hurling',6),('camogie','Hooking',7),('camogie','Blocking',8),
  ('camogie','Shooting',9),('camogie','Speed',10),('camogie','Reading the play',11),('camogie','Talking',12))
insert into public.pr_tags (team_id, code, kind, tag, sort)
select t.team_id, s.code, k.kind, s.tag, s.sort from t, s, (values ('strength'),('workon')) k(kind)
on conflict do nothing;

-- Dated history, so a report card per girl can come from it later (Ken 2026-12-31:
-- "eventually this will become a report card"). One row per girl, code and day:
-- the last save of the day wins.
create table if not exists public.pr_review_history (
  id             bigint generated always as identity primary key,
  team_id        bigint not null,
  member_id      bigint not null,
  code           text   not null,
  day            date   not null,
  strengths      text[] not null default '{}',
  strengths_note text,
  workons        text[] not null default '{}',
  workons_note   text,
  private_note   text,
  updated_by     text,
  saved_at       timestamptz not null default now(),
  unique (team_id, member_id, code, day)
);
alter table public.pr_review_history enable row level security;
revoke all on public.pr_review_history from anon, authenticated;

create or replace function public.pr_review_snapshot()
returns trigger language plpgsql security definer set search_path = 'public' as $$
begin
  insert into public.pr_review_history (team_id, member_id, code, day, strengths, strengths_note, workons, workons_note, private_note, updated_by, saved_at)
  values (new.team_id, new.member_id, new.code, (now() at time zone 'Europe/Dublin')::date, new.strengths, new.strengths_note,
          new.workons, new.workons_note, new.private_note, new.updated_by, now())
  on conflict (team_id, member_id, code, day) do update set
    strengths = excluded.strengths, strengths_note = excluded.strengths_note, workons = excluded.workons,
    workons_note = excluded.workons_note, private_note = excluded.private_note, updated_by = excluded.updated_by, saved_at = now();
  return new;
end $$;
revoke all on function public.pr_review_snapshot() from public, anon, authenticated;

drop trigger if exists pr_reviews_snapshot on public.pr_reviews;
create trigger pr_reviews_snapshot after insert or update on public.pr_reviews
  for each row execute function public.pr_review_snapshot();
