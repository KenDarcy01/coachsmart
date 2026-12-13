-- Upload a document of games (Ken 2026-12-13, thread "Remove sketch option from Add Game"):
-- v3 Add Game / Drill gets "Upload a document". It rides the plan-upload queue: same bucket,
-- table, limits (counted per kind) and hourly thread (tools/plan-import/RUNBOOK.md, "Game
-- documents"). kind = 'games' rows have no event and no plan: the thread adds the games
-- (hidden) with plan_worker_add_game and finishes with plan_worker_finish_games; the coach
-- checks them and "Looks good, save" puts them in the club library.

alter table public.plan_imports add column if not exists kind text not null default 'plan';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'plan_imports_kind_ck') then
    alter table public.plan_imports add constraint plan_imports_kind_ck check (kind in ('plan', 'games'));
  end if;
end $$;

drop function if exists public.plan_import_create(bigint, jsonb, bigint, text);
create or replace function public.plan_import_create(p_team_id bigint, p_files jsonb,
  p_event_id bigint default null, p_note text default null, p_kind text default 'plan')
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_club bigint;
  v_n int;
  v_id bigint;
  f jsonb;
begin
  if v_uid is null then return jsonb_build_object('error', 'Please sign in'); end if;
  if coalesce(p_kind, 'plan') not in ('plan', 'games') then
    return jsonb_build_object('error', 'Upload failed, try again');
  end if;
  p_kind := coalesce(p_kind, 'plan');
  if p_kind = 'games' then p_event_id := null; end if;
  if not public.plan_import_is_coach(p_team_id) then
    return jsonb_build_object('error', 'Only coaches of this team can upload');
  end if;
  if not public.plan_import_allowed(p_team_id) then
    return jsonb_build_object('error', 'Upload a plan is not switched on for this team yet');
  end if;
  if jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) = 0 then
    return jsonb_build_object('error', 'Add a photo or a file');
  end if;
  if jsonb_array_length(p_files) > 6 then
    return jsonb_build_object('error', 'Up to 6 photos or one file');
  end if;
  for f in select * from jsonb_array_elements(p_files) loop
    if split_part(coalesce(f->>'path', ''), '/', 1) <> v_uid::text then
      return jsonb_build_object('error', 'Upload failed, try again');
    end if;
  end loop;
  if p_event_id is not null and not exists
     (select 1 from events where event_id = p_event_id and team_id = p_team_id) then
    p_event_id := null;
  end if;
  select club_id into v_club from teams where team_id = p_team_id;

  select count(*) into v_n from plan_imports
   where user_id = v_uid and created_at > now() - interval '7 days'
     and status not in ('failed', 'cancelled') and kind = p_kind;
  if v_n >= 3 then
    return jsonb_build_object('error', case when p_kind = 'games'
      then 'You can send 3 documents a week. Try again in a few days.'
      else 'You can send 3 plans a week. Try again in a few days.' end);
  end if;
  select count(*) into v_n from plan_imports
   where club_id = v_club and created_at > now() - interval '7 days'
     and status not in ('failed', 'cancelled') and kind = p_kind;
  if v_n >= 10 then
    return jsonb_build_object('error', case when p_kind = 'games'
      then 'Your club has sent 10 documents this week. Try again in a few days.'
      else 'Your club has sent 10 plans this week. Try again in a few days.' end);
  end if;

  insert into plan_imports (user_id, team_id, club_id, event_id, files, note, eta, kind)
  values (v_uid, p_team_id, v_club, p_event_id, p_files, nullif(trim(p_note), ''),
          public.plan_import_eta(now()), p_kind)
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

revoke all on function public.plan_import_create(bigint, jsonb, bigint, text, text) from public, anon;
grant execute on function public.plan_import_create(bigint, jsonb, bigint, text, text) to authenticated;

drop function if exists public.plan_import_list();
create or replace function public.plan_import_list()
returns table (id bigint, status text, team_id bigint, team_name text, event_id bigint,
  event_title text, event_date_time timestamp, file_count int, files jsonb, progress jsonb,
  eta timestamptz, created_at timestamptz, ready_at timestamptz, error text, title text,
  plan_id bigint, redo_count int, kind text)
language sql stable security definer set search_path = 'public' as $$
  select p.id, p.status, p.team_id, t.team_name, p.event_id, e.event_title,
         e.event_date_time::timestamp, jsonb_array_length(p.files), p.files, p.progress,
         p.eta, p.created_at, p.ready_at, p.error, p.title, p.plan_id, p.redo_count, p.kind
    from plan_imports p
    left join teams t on t.team_id = p.team_id
    left join events e on e.event_id = p.event_id
   where p.user_id = auth.uid()
     and (p.status in ('queued','reading','building','ready','redo')
          or (p.status = 'failed' and p.updated_at > now() - interval '3 days'))
   order by p.created_at desc;
$$;
revoke all on function public.plan_import_list() from public, anon;
grant execute on function public.plan_import_list() to authenticated;

create or replace function public.plan_import_get(p_id bigint)
returns jsonb language sql stable security definer set search_path = 'public' as $$
  select jsonb_build_object(
    'id', p.id, 'kind', p.kind, 'status', p.status, 'team_id', p.team_id, 'team_name', t.team_name,
    'club_id', p.club_id, 'club_name', c.club_name, 'crest', c.crest,
    'primary_colour', c.primary_colour, 'secondary_colour', c.secondary_colour,
    'third_colour', c.third_colour,
    'event_id', p.event_id, 'event_title', e.event_title, 'event_date_time', e.event_date_time,
    'plan_id', p.plan_id, 'plan_json', sp.plan_json, 'flags', p.flags, 'progress', p.progress,
    'new_game_ids', to_jsonb(p.new_game_ids), 'redo_count', p.redo_count, 'error', p.error,
    'title', p.title, 'eta', p.eta, 'created_at', p.created_at,
    'games', coalesce((select jsonb_agg(jsonb_build_object('game_id', g.game_id,
        'game_name', g.game_name, 'game_image', g.game_image, 'game_video', g.game_video,
        'phases', coalesce(jsonb_array_length(nullif(g.game_images, 'null'::jsonb)), 0),
        'is_new', g.game_id = any(p.new_game_ids)))
      from games g
     where g.game_id in (select (d->>'game_id')::bigint
                           from jsonb_array_elements(coalesce(sp.plan_json->'drills', '[]'::jsonb)) d
                          where d->>'game_id' ~ '^[0-9]+$')
        or g.game_id = any(p.new_game_ids)), '[]'::jsonb))
    from plan_imports p
    left join teams t on t.team_id = p.team_id
    left join clubs c on c.club_id = p.club_id
    left join events e on e.event_id = p.event_id
    left join session_plans sp on sp.plan_id = p.plan_id
   where p.id = p_id and p.user_id = auth.uid();
$$;
revoke all on function public.plan_import_get(bigint) from public, anon;
grant execute on function public.plan_import_get(bigint) to authenticated;

-- "Looks good, save": a plan as before; a games document only puts its new games in the library.
create or replace function public.plan_import_save(p_id bigint)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports;
begin
  select * into r from plan_imports where id = p_id and user_id = auth.uid() for update;
  if r.id is not null and r.kind = 'games' then
    if r.status <> 'ready' or coalesce(array_length(r.new_game_ids, 1), 0) = 0 then
      return jsonb_build_object('error', 'These games are not ready to save');
    end if;
    update games set is_active = true where game_id = any(r.new_game_ids);
    update plan_imports set status = 'saved', saved_at = now(), updated_at = now() where id = p_id;
    return jsonb_build_object('ok', true, 'game_ids', to_jsonb(r.new_game_ids));
  end if;
  if r.id is null or r.status <> 'ready' or r.plan_id is null then
    return jsonb_build_object('error', 'This plan is not ready to save');
  end if;
  update games set is_active = true where game_id = any(r.new_game_ids);
  if r.event_id is not null then
    update session_plans set is_active = false
     where event_id = r.event_id and is_active and plan_id <> r.plan_id;
  end if;
  update session_plans set is_active = true, event_id = r.event_id where plan_id = r.plan_id;
  update plan_imports set status = 'saved', saved_at = now(), updated_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'plan_id', r.plan_id, 'event_id', r.event_id);
end $$;
revoke all on function public.plan_import_save(bigint) from public, anon;
grant execute on function public.plan_import_save(bigint) to authenticated;

-- Worker: a games document is done (its games added with plan_worker_add_game and pictured with
-- plan_worker_update_game). p_title is a short label for the coach's card, e.g. "4 passing games".
create or replace function public.plan_worker_finish_games(p_id bigint, p_title text,
  p_flags jsonb default '[]'::jsonb)
returns void language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports;
begin
  select * into r from plan_imports where id = p_id for update;
  if r.id is null or r.kind <> 'games' or r.status not in ('reading', 'building') then
    raise exception 'games upload % is not being built', p_id;
  end if;
  if coalesce(array_length(r.new_game_ids, 1), 0) = 0 then
    raise exception 'upload % has no games yet', p_id;
  end if;
  update plan_imports set status = 'ready', flags = coalesce(p_flags, '[]'::jsonb),
         title = coalesce(nullif(trim(p_title), ''), title), ready_at = now(), updated_at = now(),
         progress = progress || jsonb_build_object('step', 'ready'), error = null
   where id = p_id;
  perform public.plan_import_wake(p_id);
end $$;
revoke all on function public.plan_worker_finish_games(bigint, text, jsonb) from public, anon, authenticated;
