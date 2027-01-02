-- Queue times on the upload cards follow the 10-minute checks (Ken 2027-01-02: the Add Game page said a game
-- would take over an hour). plan_import_list still assumed one run an hour and added an hour on top.
-- Now: each run takes 2 uploads; the Nth run is the Nth 10-minute slot (07:05 to 23:55 Dublin); ready by is
-- the start plus a real build time (one game with its animation about 20 minutes, a plan or document 40).

create or replace function public.plan_import_nth_run(p_n int)
returns timestamptz language plpgsql stable set search_path = 'public' as $$
declare t timestamptz := public.plan_import_next_run(now()); i int := 0;
begin
  while i < greatest(p_n, 0) loop
    t := public.plan_import_next_run(t + interval '1 minute'); i := i + 1;
  end loop;
  return t;
end $$;

create or replace function public.plan_import_build_minutes(p_kind text)
returns interval language sql immutable as $$
  select case when p_kind in ('game', 'change') then interval '20 minutes' else interval '40 minutes' end
$$;

create or replace function public.plan_import_list()
 returns table(id bigint, status text, team_id bigint, team_name text, event_id bigint, event_title text, event_date_time timestamp without time zone, file_count integer, files jsonb, progress jsonb, eta timestamp with time zone, created_at timestamp with time zone, ready_at timestamp with time zone, error text, title text, plan_id bigint, redo_count integer, kind text, queue_pos integer, start_at timestamp with time zone)
 language sql stable security definer set search_path to 'public'
as $function$
  with q as (
    select x.id, (row_number() over (order by x.created_at, x.id))::int as pos
      from plan_imports x where x.status in ('queued', 'redo')
  ), s as (
    select q.id, q.pos, public.plan_import_nth_run((q.pos - 1) / 2) as start_at from q
  )
  select p.id, p.status, p.team_id, t.team_name, p.event_id, e.event_title,
         e.event_date_time::timestamp, jsonb_array_length(p.files), p.files, p.progress,
         case when s.start_at is not null then s.start_at + public.plan_import_build_minutes(p.kind) else p.eta end,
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
$function$;

-- The ready-by time saved when an upload is made matches too.
create or replace function public.plan_import_eta(p_from timestamp with time zone)
returns timestamptz language plpgsql stable set search_path to 'public' as $function$
begin
  return public.plan_import_next_run(p_from) + interval '20 minutes';
end $function$;
