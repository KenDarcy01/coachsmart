-- Uploads are checked every 10 minutes (Ken 2027-01-01): runs at :05, :15 ... :55, 7am to 11:55pm Dublin.
create or replace function public.plan_import_next_run(p_from timestamptz)
returns timestamptz language plpgsql stable set search_path = 'public' as $$
declare
  l   timestamp := p_from at time zone 'Europe/Dublin';
  run timestamp := date_trunc('hour', l) + make_interval(mins => (floor(extract(minute from l) / 10) * 10 + 5)::int);
begin
  if run <= l then run := run + interval '10 minutes'; end if;
  if extract(hour from run) < 7 then run := date_trunc('day', run) + interval '7 hours 5 minutes'; end if;
  return run at time zone 'Europe/Dublin';
end $$;
revoke all on function public.plan_import_next_run(timestamptz) from public, anon;

create or replace function public.plan_import_eta(p_from timestamptz)
returns timestamptz language plpgsql stable set search_path = 'public' as $$
begin
  return public.plan_import_next_run(p_from) + interval '30 minutes';
end $$;
