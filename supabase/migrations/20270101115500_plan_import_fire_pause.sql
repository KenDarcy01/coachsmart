-- Instant start paused (2027-01-01): an API-fired run starts a fresh session that cannot
-- reach the building thread, so uploads wait for the hourly run again.
-- The trigger stays in place but disabled; the app shows the hourly start times again.
alter table public.plan_imports disable trigger plan_imports_fire;

create or replace function public.plan_import_next_run(p_from timestamptz)
returns timestamptz language plpgsql stable set search_path = 'public' as $$
declare
  l   timestamp := p_from at time zone 'Europe/Dublin';
  run timestamp := date_trunc('hour', p_from at time zone 'Europe/Dublin') + interval '5 minutes';
begin
  if run <= l then run := run + interval '1 hour'; end if;
  if extract(hour from run) < 7 then run := date_trunc('day', run) + interval '7 hours 5 minutes'; end if;
  return run at time zone 'Europe/Dublin';
end $$;
revoke all on function public.plan_import_next_run(timestamptz) from public, anon;

create or replace function public.plan_import_eta(p_from timestamptz)
returns timestamptz language plpgsql stable set search_path = 'public' as $$
declare
  l   timestamp := p_from at time zone 'Europe/Dublin';
  run timestamp := date_trunc('hour', p_from at time zone 'Europe/Dublin') + interval '5 minutes';
begin
  if run <= l then run := run + interval '1 hour'; end if;
  if extract(hour from run) < 7 then run := date_trunc('day', run) + interval '7 hours 5 minutes'; end if;
  return (run + interval '1 hour') at time zone 'Europe/Dublin';
end $$;
