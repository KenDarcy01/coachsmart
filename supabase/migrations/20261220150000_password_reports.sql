-- Password-protected report pages (Ken 2026-12-20): coachsmart.app/r/<slug>.
-- The page asks for a password and the report-view edge function returns the
-- report only when it matches. Nothing about the report or its password is in
-- this public repository: the content and a PBKDF2 hash of the password are
-- uploaded straight to the database through report-view's "upload" action,
-- which needs the random secret generated below when this migration runs.
-- RLS on, no policies: only the edge function (service role) reads these.

create table if not exists public.report_secrets (
  name text primary key,
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  created_at timestamptz not null default now()
);
insert into public.report_secrets (name) values ('upload') on conflict do nothing;

create table if not exists public.reports (
  slug text primary key,
  title text not null default '',
  html text not null default '',
  pw_salt text,
  pw_hash text,
  pw_iter int not null default 100000,
  active boolean not null default true,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.report_views (
  id bigserial primary key,
  slug text not null,
  ok boolean not null,
  device text,
  viewed_at timestamptz not null default now()
);
create index if not exists report_views_slug_idx on public.report_views (slug, viewed_at desc);

alter table public.report_secrets enable row level security;
alter table public.reports enable row level security;
alter table public.report_views enable row level security;
revoke all on public.report_secrets, public.reports, public.report_views from anon, authenticated;
revoke all on sequence public.report_views_id_seq from anon, authenticated;
