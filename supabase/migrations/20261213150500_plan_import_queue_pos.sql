-- Upload queue progress (Ken 2026-12-13): coaches see their place in the queue and when the
-- build that takes it starts. Each hourly run (07:05-23:05 Dublin) takes up to 2 uploads.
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

drop function if exists public.plan_import_list();
create or replace function public.plan_import_list()
returns table (id bigint, status text, team_id bigint, team_name text, event_id bigint,
  event_title text, event_date_time timestamp, file_count int, files jsonb, progress jsonb,
  eta timestamptz, created_at timestamptz, ready_at timestamptz, error text, title text,
  plan_id bigint, redo_count int, kind text, queue_pos int, start_at timestamptz)
language sql stable security definer set search_path = 'public' as $$
  with q as (
    select x.id, (row_number() over (order by x.created_at, x.id))::int as pos
      from plan_imports x where x.status in ('queued', 'redo')
  ), s as (
    select q.id, q.pos,
           -- the run that takes it: 2 per run, skipping the night
           (select public.plan_import_next_run(public.plan_import_next_run(now())
                     + make_interval(hours => (q.pos - 1) / 2) - interval '1 minute')) as start_at
      from q
  )
  select p.id, p.status, p.team_id, t.team_name, p.event_id, e.event_title,
         e.event_date_time::timestamp, jsonb_array_length(p.files), p.files, p.progress,
         case when s.start_at is not null then s.start_at + interval '1 hour' else p.eta end,
         p.created_at, p.ready_at, p.error, p.title, p.plan_id, p.redo_count, p.kind,
         s.pos, s.start_at
    from plan_imports p
    left join s on s.id = p.id
    left join teams t on t.team_id = p.team_id
    left join events e on e.event_id = p.event_id
   where p.user_id = auth.uid()
     and (p.status in ('queued','reading','building','ready','redo')
          or (p.status = 'failed' and p.updated_at > now() - interval '3 days'))
   order by p.created_at desc;
$$;
revoke all on function public.plan_import_list() from public, anon;
grant execute on function public.plan_import_list() to authenticated;
