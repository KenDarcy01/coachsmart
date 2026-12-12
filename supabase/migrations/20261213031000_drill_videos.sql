-- Downloadable drill videos (Ken 2026-12-12, thread "Add Download MP4 button to drill animations").
-- A GitHub job (.github/workflows/drill-videos.yml) records each animated game as an MP4 per
-- club colour (tools/drills-kit/video.js) and stores it in the private bucket drill-videos.
-- The drill-video edge function hands a signed link to a signed-in coach, or queues a request
-- when that club's video is not made yet (the job then pushes "Your drill video is ready").
-- Only the edge function and the job (service role) touch these tables: RLS on, no policies.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('drill-videos', 'drill-videos', false, 52428800, array['video/mp4'])
on conflict (id) do nothing;

create table if not exists public.drill_videos (
  game_id    bigint      not null,
  brand      text        not null,           -- 'cs' (CoachSmart green) or 'club-<club_id>'
  path       text        not null,           -- object path in the drill-videos bucket
  hash       text        not null,           -- engine + player + brand fingerprint it was made from
  bytes      integer,
  seconds    numeric(6,1),
  made_at    timestamptz not null default now(),
  primary key (game_id, brand)
);
alter table public.drill_videos enable row level security;

create table if not exists public.drill_video_requests (
  id          bigserial   primary key,
  game_id     bigint      not null,
  brand       text        not null,
  user_id     uuid        not null,
  created_at  timestamptz not null default now(),
  done_at     timestamptz,
  failed      text
);
create index if not exists drill_video_requests_open on public.drill_video_requests (created_at) where done_at is null;
alter table public.drill_video_requests enable row level security;
