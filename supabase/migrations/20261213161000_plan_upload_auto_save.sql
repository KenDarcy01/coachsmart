-- Uploaded plans and games go live as soon as they are built (Ken 2026-12-13: no check step, no
-- sending back; coaches change them afterwards like any other plan or game).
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
  -- Live at once: new games into the club library, the plan on its event (replacing the old one).
  update games set is_active = true where game_id = any(r.new_game_ids);
  if r.event_id is not null then
    update session_plans set is_active = false
     where event_id = r.event_id and is_active and plan_id <> v_plan;
  end if;
  update session_plans set is_active = true, event_id = r.event_id where plan_id = v_plan;
  update plan_imports set status = 'saved', plan_id = v_plan, flags = coalesce(p_flags, '[]'::jsonb),
         title = coalesce(v_json->>'session_title', title), ready_at = now(), saved_at = now(), updated_at = now(),
         progress = progress || jsonb_build_object('step', 'ready'), error = null
   where id = p_id;
  perform public.plan_import_wake(p_id);
  return v_plan;
end $$;
revoke all on function public.plan_worker_finish(bigint, jsonb, jsonb) from public, anon, authenticated;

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
  update games set is_active = true where game_id = any(r.new_game_ids);
  update plan_imports set status = 'saved', flags = coalesce(p_flags, '[]'::jsonb),
         title = coalesce(nullif(trim(p_title), ''), title), ready_at = now(), saved_at = now(), updated_at = now(),
         progress = progress || jsonb_build_object('step', 'ready'), error = null
   where id = p_id;
  perform public.plan_import_wake(p_id);
end $$;
revoke all on function public.plan_worker_finish_games(bigint, text, jsonb) from public, anon, authenticated;
