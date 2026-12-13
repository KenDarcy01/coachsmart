-- Upload a session plan (Ken 2026-12-13, thread "Turn uploaded session docs into branded plans").
-- A coach uploads photos or a document of their session plan in v3. A scheduled Claude thread
-- (runbook tools/plan-import/RUNBOOK.md, hourly 07:05-23:05 Dublin, on Ken's Max plan, no paid
-- API) builds it the way Ken's Dublin Minor plans were built: library games reused, new games
-- drawn and animated, the plan in the team's club colours. The coach checks it, then saves.
--
-- Files: private bucket plan-uploads, <user id>/<folder>/<n>.<ext>, uploaded by the coach.
-- Queue: public.plan_imports. RLS on, no policies: the app goes through the plan_import_*
-- functions below (signed-in, own rows only); the thread goes through the plan_worker_*
-- functions (no grants: postgres / service role only) and the plan-import edge function.
-- New games are saved hidden (is_active false) and go live when the coach saves.
-- v3 only; v2 never reads any of this.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plan-uploads', 'plan-uploads', false, 20971520, array[
  'image/jpeg','image/png','image/heic','image/heif','image/webp','application/pdf',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/octet-stream'])
on conflict (id) do nothing;

drop policy if exists plan_uploads_insert_own on storage.objects;
create policy plan_uploads_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'plan-uploads' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists plan_uploads_select_own on storage.objects;
create policy plan_uploads_select_own on storage.objects for select to authenticated
  using (bucket_id = 'plan-uploads' and (storage.foldername(name))[1] = auth.uid()::text);

create table if not exists public.plan_imports (
  id            bigserial   primary key,
  user_id       uuid        not null,
  team_id       bigint      not null,
  club_id       bigint,
  event_id      bigint,
  files         jsonb       not null default '[]'::jsonb,  -- [{path, name, mime}]
  note          text,
  status        text        not null default 'queued',
    -- queued, reading, building, ready, saved, failed, cancelled, redo
  progress      jsonb       not null default '{}'::jsonb,  -- {blocks, games, reused, new, step}
  eta           timestamptz,
  claimed_at    timestamptz,
  worker_token  text,
  plan_id       bigint,
  new_game_ids  bigint[]    not null default '{}',
  flags         jsonb       not null default '[]'::jsonb,  -- [{game_id|block, text}]
  fix_note      text,
  redo_count    int         not null default 0,
  error         text,
  title         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  ready_at      timestamptz,
  saved_at      timestamptz,
  constraint plan_imports_status_ck check (status in
    ('queued','reading','building','ready','saved','failed','cancelled','redo'))
);
create index if not exists plan_imports_user on public.plan_imports (user_id, created_at desc);
create index if not exists plan_imports_open on public.plan_imports (created_at)
  where status in ('queued','redo','reading','building');
alter table public.plan_imports enable row level security;

-- ── Who may use it: users.ai_features for now (Ken and AI users), then teams.plan_upload ──
alter table public.teams add column if not exists plan_upload boolean not null default false;

create or replace function public.plan_import_allowed(p_team_id bigint default null)
returns boolean language sql stable security definer set search_path = 'public' as $$
  select coalesce((select ai_features from users where user_id = auth.uid()), false)
      or (p_team_id is not null and coalesce((select plan_upload from teams where team_id = p_team_id), false));
$$;
revoke all on function public.plan_import_allowed(bigint) from public, anon;
grant execute on function public.plan_import_allowed(bigint) to authenticated;

-- Teams the signed-in user coaches (role level 30+), with club, for the upload screen.
create or replace function public.plan_import_teams()
returns table (team_id bigint, team_name text, club_id bigint, club_name text, crest text, allowed boolean)
language sql stable security definer set search_path = 'public' as $$
  select distinct t.team_id, t.team_name, t.club_id, c.club_name, c.crest,
         public.plan_import_allowed(t.team_id)
    from user_member_link uml
    join member_team_link mtl on mtl.member_id = uml.member_id and mtl.status = 'active'
    join member_team_role_link mtrl on mtrl.member_team_id = mtl.member_team_id
    join roles r on r.role_id = mtrl.role_id and r.role_level >= 30
    join teams t on t.team_id = mtl.team_id
    left join clubs c on c.club_id = t.club_id
   where uml.user_id = auth.uid() and uml.status = 'active'
   order by t.team_name;
$$;
revoke all on function public.plan_import_teams() from public, anon;
grant execute on function public.plan_import_teams() to authenticated;

create or replace function public.plan_import_is_coach(p_team_id bigint)
returns boolean language sql stable security definer set search_path = 'public' as $$
  select exists (select 1 from public.plan_import_teams() x where x.team_id = p_team_id);
$$;
revoke all on function public.plan_import_is_coach(bigint) from public, anon;

-- ── Coach side ──
-- Limits (Ken approved 2026-12-13): 3 plans per coach per week, 10 per club per week, 6 files.
create or replace function public.plan_import_create(p_team_id bigint, p_files jsonb,
  p_event_id bigint default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_club bigint;
  v_n int;
  v_id bigint;
  f jsonb;
begin
  if v_uid is null then return jsonb_build_object('error', 'Please sign in'); end if;
  if not public.plan_import_is_coach(p_team_id) then
    return jsonb_build_object('error', 'Only coaches of this team can upload a plan');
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
     and status not in ('failed', 'cancelled');
  if v_n >= 3 then
    return jsonb_build_object('error', 'You can send 3 plans a week. Try again in a few days.');
  end if;
  select count(*) into v_n from plan_imports
   where club_id = v_club and created_at > now() - interval '7 days'
     and status not in ('failed', 'cancelled');
  if v_n >= 10 then
    return jsonb_build_object('error', 'Your club has sent 10 plans this week. Try again in a few days.');
  end if;

  insert into plan_imports (user_id, team_id, club_id, event_id, files, note, eta)
  values (v_uid, p_team_id, v_club, p_event_id, p_files, nullif(trim(p_note), ''),
          public.plan_import_eta(now()))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

-- Rough ready time: the next hourly run (07:05-23:05 Dublin) plus about an hour of work.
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

revoke all on function public.plan_import_create(bigint, jsonb, bigint, text) from public, anon;
grant execute on function public.plan_import_create(bigint, jsonb, bigint, text) to authenticated;

-- My uploads still in play (not saved or cancelled), plus failed ones from the last 3 days.
create or replace function public.plan_import_list()
returns table (id bigint, status text, team_id bigint, team_name text, event_id bigint,
  event_title text, event_date_time timestamp, file_count int, files jsonb, progress jsonb,
  eta timestamptz, created_at timestamptz, ready_at timestamptz, error text, title text,
  plan_id bigint, redo_count int)
language sql stable security definer set search_path = 'public' as $$
  select p.id, p.status, p.team_id, t.team_name, p.event_id, e.event_title,
         e.event_date_time::timestamp, jsonb_array_length(p.files), p.files, p.progress,
         p.eta, p.created_at, p.ready_at, p.error, p.title, p.plan_id, p.redo_count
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

-- One upload for the check screen: the row, the plan and the games it uses.
create or replace function public.plan_import_get(p_id bigint)
returns jsonb language sql stable security definer set search_path = 'public' as $$
  select jsonb_build_object(
    'id', p.id, 'status', p.status, 'team_id', p.team_id, 'team_name', t.team_name,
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

create or replace function public.plan_import_cancel(p_id bigint)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
begin
  update plan_imports set status = 'cancelled', updated_at = now()
   where id = p_id and user_id = auth.uid() and status in ('queued', 'redo');
  if not found then
    return jsonb_build_object('error', 'It is already being built and cannot be cancelled now');
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.plan_import_cancel(bigint) from public, anon;
grant execute on function public.plan_import_cancel(bigint) to authenticated;

-- "Looks good, save": new games go live in the club library, the plan goes on the event
-- (replacing its active plan) or into the coach's saved plans.
create or replace function public.plan_import_save(p_id bigint)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports;
begin
  select * into r from plan_imports where id = p_id and user_id = auth.uid() for update;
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

-- "Something's wrong? Tell us": back in the queue once, with the coach's fix.
create or replace function public.plan_import_redo(p_id bigint, p_note text)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
begin
  if coalesce(trim(p_note), '') = '' then return jsonb_build_object('error', 'Tell us what to fix'); end if;
  update plan_imports
     set status = 'redo', fix_note = trim(p_note), redo_count = redo_count + 1,
         eta = public.plan_import_eta(now()), updated_at = now()
   where id = p_id and user_id = auth.uid() and status = 'ready' and redo_count < 1;
  if not found then
    return jsonb_build_object('error', 'This plan has already been sent back once');
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.plan_import_redo(bigint, text) from public, anon;
grant execute on function public.plan_import_redo(bigint, text) to authenticated;

-- ── Thread (worker) side: no grants, called as postgres through the Supabase connector ──

-- Wake the plan-import edge function (push to the coach) with a short-lived service token.
create or replace function public.plan_import_wake(p_id bigint)
returns void language plpgsql security definer set search_path = 'public' as $$
declare v_secret text; v_jwt text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'jwt_signing_secret' limit 1;
  if v_secret is null then raise warning 'plan_import_wake: no jwt_signing_secret'; return; end if;
  select extensions.sign(json_build_object('role', 'service_role', 'iss', 'supabase',
           'ref', 'gyfporsbdftvtakdvukt', 'iat', extract(epoch from now())::integer,
           'exp', (extract(epoch from now()) + 900)::integer)::json, v_secret) into v_jwt;
  perform net.http_post(
    url := 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/plan-import',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_jwt),
    body := jsonb_build_object('action', 'notify', 'id', p_id),
    timeout_milliseconds := 30000);
end $$;
revoke all on function public.plan_import_wake(bigint) from public, anon, authenticated;

-- Claim up to p_max uploads (oldest first). Rows another run claimed over 3 hours ago are
-- taken again. Each claimed row gets a new worker_token for the plan-import edge function.
create or replace function public.plan_worker_claim(p_max int default 2)
returns setof public.plan_imports language plpgsql security definer set search_path = 'public' as $$
begin
  return query
  update plan_imports p
     set status = 'reading', claimed_at = now(), updated_at = now(),
         worker_token = encode(extensions.gen_random_bytes(24), 'hex'),
         progress = p.progress || jsonb_build_object('step', 'reading')
   where p.id in (select id from plan_imports
                   where status in ('queued', 'redo')
                      or (status in ('reading', 'building') and claimed_at < now() - interval '3 hours')
                   order by created_at limit greatest(1, least(p_max, 5))
                   for update skip locked)
  returning p.*;
end $$;
revoke all on function public.plan_worker_claim(int) from public, anon, authenticated;

-- What the coach sees on the waiting card: step 'reading' | 'building', counts, a new eta.
create or replace function public.plan_worker_progress(p_id bigint, p_status text, p_progress jsonb,
  p_eta timestamptz default null, p_title text default null)
returns void language sql security definer set search_path = 'public' as $$
  update plan_imports set status = p_status, progress = progress || coalesce(p_progress, '{}'::jsonb),
         eta = coalesce(p_eta, eta), title = coalesce(p_title, title), updated_at = now()
   where id = p_id and status in ('reading', 'building') and p_status in ('reading', 'building');
$$;
revoke all on function public.plan_worker_progress(bigint, text, jsonb, timestamptz, text) from public, anon, authenticated;

-- A new game for this upload: saved hidden under the team's club, created by the coach.
-- p_game holds games columns (game_name, game_age, game_code, game_skill, game_type,
-- game_setup, game_how_to_play, game_variations, game_teaching_points, sport_id ...).
-- Returns the new game_id; a redo with the same name reuses the game it made before.
create or replace function public.plan_worker_add_game(p_id bigint, p_game jsonb)
returns bigint language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports; v_id bigint; g games;
begin
  select * into r from plan_imports where id = p_id;
  if r.id is null then raise exception 'no upload %', p_id; end if;
  select game_id into v_id from games
   where game_id = any(r.new_game_ids) and lower(game_name) = lower(p_game->>'game_name') limit 1;
  if v_id is not null then return v_id; end if;
  g := jsonb_populate_record(null::games, p_game - 'game_id' - 'club_id' - 'created_by' - 'is_active');
  insert into games (game_name, game_age, game_code, game_skill, game_type, game_setup,
    game_how_to_play, game_variations, game_teaching_points, club_id, created_by, is_active)
  values (g.game_name, g.game_age, g.game_code, g.game_skill, g.game_type, g.game_setup,
    g.game_how_to_play, g.game_variations, g.game_teaching_points, r.club_id, r.user_id, false)
  returning game_id into v_id;
  update plan_imports set new_game_ids = array_append(new_game_ids, v_id), updated_at = now()
   where id = p_id;
  return v_id;
end $$;
revoke all on function public.plan_worker_add_game(bigint, jsonb) from public, anon, authenticated;

-- Update one of this upload's new games (pictures, animation link, text) once its files are live.
create or replace function public.plan_worker_update_game(p_id bigint, p_game_id bigint, p_set jsonb)
returns void language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports;
begin
  select * into r from plan_imports where id = p_id;
  if r.id is null or not (p_game_id = any(r.new_game_ids)) then
    raise exception 'game % is not a new game of upload %', p_game_id, p_id;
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
revoke all on function public.plan_worker_update_game(bigint, bigint, jsonb) from public, anon, authenticated;

-- Done: the plan is saved hidden (shown on the check screen only) and the coach gets a push.
-- p_plan is generate-session-plan's plan_json shape; brand_club_id makes the PDF use the
-- team's club colours. p_flags: [{game_id or block, text}] shown in amber on the check screen.
create or replace function public.plan_worker_finish(p_id bigint, p_plan jsonb, p_flags jsonb default '[]'::jsonb)
returns bigint language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports; v_plan bigint; v_json jsonb;
begin
  select * into r from plan_imports where id = p_id for update;
  if r.id is null or r.status not in ('reading', 'building') then
    raise exception 'upload % is not being built', p_id;
  end if;
  v_json := p_plan || jsonb_build_object('brand_club_id', r.club_id, 'plan_import_id', r.id);
  if r.plan_id is not null then
    update session_plans set plan_json = v_json, session_title = coalesce(v_json->>'session_title', session_title)
     where plan_id = r.plan_id;
    v_plan := r.plan_id;
  else
    insert into session_plans (event_id, created_by, plan_json, session_title, is_active)
    values (null, r.user_id, v_json, coalesce(v_json->>'session_title', 'Training session'), false)
    returning plan_id into v_plan;
  end if;
  update plan_imports set status = 'ready', plan_id = v_plan, flags = coalesce(p_flags, '[]'::jsonb),
         title = coalesce(v_json->>'session_title', title), ready_at = now(), updated_at = now(),
         progress = progress || jsonb_build_object('step', 'ready'), error = null
   where id = p_id;
  perform public.plan_import_wake(p_id);
  return v_plan;
end $$;
revoke all on function public.plan_worker_finish(bigint, jsonb, jsonb) from public, anon, authenticated;

-- Could not build it (unreadable, not a session plan): tell the coach why; it does not count.
create or replace function public.plan_worker_fail(p_id bigint, p_reason text)
returns void language plpgsql security definer set search_path = 'public' as $$
begin
  update plan_imports set status = 'failed', error = p_reason, updated_at = now() where id = p_id;
  perform public.plan_import_wake(p_id);
end $$;
revoke all on function public.plan_worker_fail(bigint, text) from public, anon, authenticated;

-- Uploaded files are deleted 30 days after the upload is finished (saved, failed, cancelled):
-- the daily tidy calls the edge function, which removes them from the bucket.
do $$ begin
  if exists (select 1 from cron.job where jobname = 'plan-uploads-tidy') then
    perform cron.unschedule('plan-uploads-tidy');
  end if;
end $$;
create or replace function public.plan_import_tidy_wake()
returns void language plpgsql security definer set search_path = 'public' as $$
declare v_secret text; v_jwt text;
begin
  if not exists (select 1 from plan_imports where status in ('saved','failed','cancelled')
                   and updated_at < now() - interval '30 days' and files <> '[]'::jsonb) then return; end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'jwt_signing_secret' limit 1;
  if v_secret is null then return; end if;
  select extensions.sign(json_build_object('role', 'service_role', 'iss', 'supabase',
           'ref', 'gyfporsbdftvtakdvukt', 'iat', extract(epoch from now())::integer,
           'exp', (extract(epoch from now()) + 900)::integer)::json, v_secret) into v_jwt;
  perform net.http_post(
    url := 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/plan-import',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_jwt),
    body := jsonb_build_object('action', 'tidy'), timeout_milliseconds := 60000);
end $$;
revoke all on function public.plan_import_tidy_wake() from public, anon, authenticated;
select cron.schedule('plan-uploads-tidy', '20 3 * * *', 'select public.plan_import_tidy_wake()');
