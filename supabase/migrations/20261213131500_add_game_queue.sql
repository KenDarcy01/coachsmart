-- Add Game through the queue (Ken 2026-12-13, picked "Queue only, keep voice tidy"): v3 Add Game
-- no longer drafts with Gemini/Fable. A photo and/or description is sent as kind = 'game' (one
-- game) to the plan-upload queue; the hourly thread builds it by hand (RUNBOOK "Single games").
-- Words alone are allowed (20+ characters in the note). Limits: 10 a week per coach, 30 per club.

alter table public.plan_imports drop constraint if exists plan_imports_kind_ck;
alter table public.plan_imports add constraint plan_imports_kind_ck check (kind in ('plan', 'games', 'game'));

create or replace function public.plan_import_create(p_team_id bigint, p_files jsonb,
  p_event_id bigint default null, p_note text default null, p_kind text default 'plan')
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_club bigint;
  v_n int;
  v_id bigint;
  f jsonb;
  v_me int;
  v_club_max int;
begin
  if v_uid is null then return jsonb_build_object('error', 'Please sign in'); end if;
  if coalesce(p_kind, 'plan') not in ('plan', 'games', 'game') then
    return jsonb_build_object('error', 'Upload failed, try again');
  end if;
  p_kind := coalesce(p_kind, 'plan');
  if p_kind <> 'plan' then p_event_id := null; end if;
  if not public.plan_import_is_coach(p_team_id) then
    return jsonb_build_object('error', 'Only coaches of this team can upload');
  end if;
  if not public.plan_import_allowed(p_team_id) then
    return jsonb_build_object('error', 'Upload a plan is not switched on for this team yet');
  end if;
  if jsonb_typeof(p_files) <> 'array' then p_files := '[]'::jsonb; end if;
  -- One game from Add Game may be words only (a typed or spoken description).
  if jsonb_array_length(p_files) = 0
     and not (p_kind = 'game' and length(coalesce(trim(p_note), '')) >= 20) then
    return jsonb_build_object('error', case when p_kind = 'game'
      then 'Add a photo or describe the game' else 'Add a photo or a file' end);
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

  v_me := case when p_kind = 'game' then 10 else 3 end;
  v_club_max := case when p_kind = 'game' then 30 else 10 end;
  select count(*) into v_n from plan_imports
   where user_id = v_uid and created_at > now() - interval '7 days'
     and status not in ('failed', 'cancelled') and kind = p_kind;
  if v_n >= v_me then
    return jsonb_build_object('error', case when p_kind = 'game'
      then 'You can send 10 games a week. Try again in a few days.'
      when p_kind = 'games'
      then 'You can send 3 documents a week. Try again in a few days.'
      else 'You can send 3 plans a week. Try again in a few days.' end);
  end if;
  select count(*) into v_n from plan_imports
   where club_id = v_club and created_at > now() - interval '7 days'
     and status not in ('failed', 'cancelled') and kind = p_kind;
  if v_n >= v_club_max then
    return jsonb_build_object('error', case when p_kind = 'game'
      then 'Your club has sent 30 games this week. Try again in a few days.'
      when p_kind = 'games'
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

create or replace function public.plan_import_save(p_id bigint)
returns jsonb language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports;
begin
  select * into r from plan_imports where id = p_id and user_id = auth.uid() for update;
  if r.id is not null and r.kind in ('games', 'game') then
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

create or replace function public.plan_worker_finish_games(p_id bigint, p_title text,
  p_flags jsonb default '[]'::jsonb)
returns void language plpgsql security definer set search_path = 'public' as $$
declare r plan_imports;
begin
  select * into r from plan_imports where id = p_id for update;
  if r.id is null or r.kind not in ('games', 'game') or r.status not in ('reading', 'building') then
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
