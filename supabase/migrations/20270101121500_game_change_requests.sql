-- Ask for changes to an uploaded game (Ken 2027-01-01, thread "Turn uploaded session docs into branded plans").
-- The coach who uploaded a game can ask for up to 3 rounds of changes. A change is a plan_imports row
-- with kind 'change' and game_id; the queue run fixes the text, pictures and animation of that game.
-- The version before each change is kept in game_versions so the coach can undo it.
-- Also: 20 games a week per coach (was 10); the club limit stays 30.

alter table public.plan_imports add column if not exists game_id bigint;
alter table public.plan_imports drop constraint if exists plan_imports_kind_ck;
alter table public.plan_imports add constraint plan_imports_kind_ck
  check (kind in ('plan', 'games', 'game', 'change'));
create index if not exists plan_imports_game_id_idx on public.plan_imports (game_id) where game_id is not null;

create table if not exists public.game_versions (
  id bigserial primary key,
  game_id bigint not null,
  plan_import_id bigint,
  data jsonb not null,
  created_at timestamptz not null default now(),
  undone_at timestamptz
);
alter table public.game_versions enable row level security;
create index if not exists game_versions_game_idx on public.game_versions (game_id, created_at desc);

-- The upload that made this game, if the signed-in coach sent it.
create or replace function public.game_change_owner_upload(p_game_id bigint)
returns bigint language sql stable security definer set search_path = 'public' as $$
  select p.id from plan_imports p
   where p.user_id = auth.uid() and p.kind in ('plan', 'games', 'game') and p.status = 'saved'
     and p_game_id = any(p.new_game_ids)
   order by p.id limit 1;
$$;
revoke all on function public.game_change_owner_upload(bigint) from public, anon, authenticated;

-- What the game page shows: can this coach ask for changes, how many rounds are left, is one
-- being made, can the last one be undone.
create or replace function public.game_change_status(p_game_id bigint)
returns jsonb language plpgsql stable security definer set search_path = 'public' as $$
declare
  v_up bigint := public.game_change_owner_upload(p_game_id);
  v_used int; v_open plan_imports; v_ver game_versions;
begin
  if auth.uid() is null or v_up is null then return jsonb_build_object('allowed', false); end if;
  select count(*) into v_used from plan_imports
   where game_id = p_game_id and kind = 'change' and status <> 'cancelled';
  select * into v_open from plan_imports
   where game_id = p_game_id and kind = 'change' and status in ('queued', 'redo', 'reading', 'building')
   order by id desc limit 1;
  select v.* into v_ver from game_versions v join plan_imports p on p.id = v.plan_import_id
   where v.game_id = p_game_id and v.undone_at is null and p.status = 'saved'
   order by v.id desc limit 1;
  return jsonb_build_object('allowed', true, 'rounds_left', greatest(0, 3 - v_used),
    'open_id', v_open.id, 'open_status', v_open.status,
    'start_at', case when v_open.status in ('queued', 'redo') then public.plan_import_next_run(now()) end,
    'can_undo', v_ver.id is not null);
end $$;
revoke all on function public.game_change_status(bigint) from public, anon;
grant execute on function public.game_change_status(bigint) to authenticated;

-- Send a change request. Words (10+ characters) and/or up to 6 photos in the plan-uploads bucket.
create or replace function public.game_change_request(p_game_id bigint, p_note text, p_files jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_up plan_imports; v_n int; v_id bigint; f jsonb; v_name text;
begin
  if v_uid is null then return jsonb_build_object('error', 'Please sign in'); end if;
  select * into v_up from plan_imports where id = public.game_change_owner_upload(p_game_id);
  if v_up.id is null then
    return jsonb_build_object('error', 'Only the coach who sent this game can ask for changes');
  end if;
  if jsonb_typeof(p_files) <> 'array' then p_files := '[]'::jsonb; end if;
  if length(coalesce(trim(p_note), '')) < 10 and jsonb_array_length(p_files) = 0 then
    return jsonb_build_object('error', 'Say what you would like changed');
  end if;
  if jsonb_array_length(p_files) > 6 then return jsonb_build_object('error', 'Up to 6 photos'); end if;
  for f in select * from jsonb_array_elements(p_files) loop
    if split_part(coalesce(f->>'path', ''), '/', 1) <> v_uid::text then
      return jsonb_build_object('error', 'Upload failed, try again');
    end if;
  end loop;
  if exists (select 1 from plan_imports where game_id = p_game_id and kind = 'change'
              and status in ('queued', 'redo', 'reading', 'building')) then
    return jsonb_build_object('error', 'Your last changes to this game are still being made');
  end if;
  select count(*) into v_n from plan_imports
   where game_id = p_game_id and kind = 'change' and status <> 'cancelled';
  if v_n >= 3 then
    return jsonb_build_object('error', 'This game has had 3 rounds of changes. You can still edit it yourself.');
  end if;
  select count(*) into v_n from plan_imports
   where user_id = v_uid and created_at > now() - interval '7 days' and status = 'failed';
  if v_n >= 3 then
    return jsonb_build_object('error', 'We couldn''t use your last 3 uploads, so uploads are paused for a few days.');
  end if;
  select game_name into v_name from games where game_id = p_game_id;
  insert into plan_imports (user_id, team_id, club_id, files, note, eta, kind, game_id, new_game_ids, title)
  values (v_uid, v_up.team_id, v_up.club_id, p_files, nullif(trim(p_note), ''),
          public.plan_import_eta(now()), 'change', p_game_id, array[p_game_id], v_name)
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;
revoke all on function public.game_change_request(bigint, text, jsonb) from public, anon;
grant execute on function public.game_change_request(bigint, text, jsonb) to authenticated;

-- Undo the last change: puts back the version saved before it.
create or replace function public.game_change_undo(p_game_id bigint)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare v game_versions;
begin
  if auth.uid() is null or public.game_change_owner_upload(p_game_id) is null then
    return jsonb_build_object('error', 'Only the coach who sent this game can undo changes');
  end if;
  select gv.* into v from game_versions gv join plan_imports p on p.id = gv.plan_import_id
   where gv.game_id = p_game_id and gv.undone_at is null and p.status = 'saved'
   order by gv.id desc limit 1 for update of gv;
  if v.id is null then return jsonb_build_object('error', 'There is nothing to undo'); end if;
  update games g set
    game_name = v.data->>'game_name', game_image = v.data->>'game_image',
    game_images = coalesce(v.data->'game_images', '[]'::jsonb), game_video = v.data->>'game_video',
    game_setup = v.data->>'game_setup', game_how_to_play = v.data->>'game_how_to_play',
    game_variations = v.data->>'game_variations', game_teaching_points = v.data->>'game_teaching_points'
   where g.game_id = p_game_id;
  update game_versions set undone_at = now() where id = v.id;
  perform public.game_image_to_storage_wake(p_game_id);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.game_change_undo(bigint) from public, anon;
grant execute on function public.game_change_undo(bigint) to authenticated;

-- Worker: before the first update of a change, keep the current version.
create or replace function public.plan_worker_update_game(p_id bigint, p_game_id bigint, p_set jsonb)
returns void language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports;
begin
  select * into r from plan_imports where id = p_id;
  if r.id is null or not (p_game_id = any(r.new_game_ids)) then
    raise exception 'game % is not a new game of upload %', p_game_id, p_id;
  end if;
  if r.kind = 'change' and not exists (select 1 from game_versions where plan_import_id = p_id) then
    insert into game_versions (game_id, plan_import_id, data)
    select g.game_id, p_id, jsonb_build_object('game_name', g.game_name, 'game_image', g.game_image,
             'game_images', g.game_images, 'game_video', g.game_video, 'game_setup', g.game_setup,
             'game_how_to_play', g.game_how_to_play, 'game_variations', g.game_variations,
             'game_teaching_points', g.game_teaching_points)
      from games g where g.game_id = p_game_id;
  end if;
  update games g set
    game_name = coalesce(p_set->>'game_name', g.game_name),
    game_image = coalesce(p_set->>'game_image', g.game_image),
    game_images = coalesce(p_set->'game_images', g.game_images),
    game_video = coalesce(p_set->>'game_video', g.game_video),
    game_setup = coalesce(p_set->>'game_setup', g.game_setup),
    game_how_to_play = coalesce(p_set->>'game_how_to_play', g.game_how_to_play),
    game_variations = coalesce(p_set->>'game_variations', g.game_variations),
    game_teaching_points = coalesce(p_set->>'game_teaching_points', g.game_teaching_points)
   where g.game_id = p_game_id;
  if p_set ? 'game_image' or p_set ? 'game_images' then
    perform public.game_image_to_storage_wake(p_game_id);
  end if;
end $$;

-- Worker: finish a change (no change to who can see the game).
create or replace function public.plan_worker_finish_games(p_id bigint, p_title text, p_flags jsonb default '[]'::jsonb)
returns void language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports;
begin
  select * into r from plan_imports where id = p_id for update;
  if r.id is null or r.kind not in ('games', 'game', 'change') or r.status not in ('reading', 'building') then
    raise exception 'games upload % is not being built', p_id;
  end if;
  if coalesce(array_length(r.new_game_ids, 1), 0) = 0 then
    raise exception 'upload % has no games yet', p_id;
  end if;
  if r.kind <> 'change' then
    update games set is_active = true, private_to = r.user_id where game_id = any(r.new_game_ids);
  end if;
  update plan_imports set status = 'saved', flags = coalesce(p_flags, '[]'::jsonb),
         title = coalesce(nullif(trim(p_title), ''), title), ready_at = now(), saved_at = now(), updated_at = now(),
         progress = progress || jsonb_build_object('step', 'ready'), error = null
   where id = p_id;
  perform public.plan_import_wake(p_id);
end $$;

-- 20 games a week per coach (Ken 2027-01-01); was 10.
do $$
declare d text;
begin
  select pg_get_functiondef('public.plan_import_create(bigint, jsonb, bigint, text, text)'::regprocedure) into d;
  d := replace(d, 'case when p_kind = ''game'' then 10 else 3 end', 'case when p_kind = ''game'' then 20 else 3 end');
  d := replace(d, 'You can send 10 games a week.', 'You can send 20 games a week.');
  execute d;
end $$;
