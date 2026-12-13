-- Upload safeguards (Ken 2026-12-13 "Yes" to all four, plus the nightly numbers):
-- 1. Every refused upload emails Ken (plan-import notify), with why.
-- 2. Refusals count towards the weekly limits, and 3 refusals in 7 days pause a coach's uploads.
-- 3. An upload refused as inappropriate has its files deleted straight away (plan-import notify).
-- 4. New games from an upload are private to that coach (games.private_to) until they edit one,
--    put it in a plan, or tap "Add to club library" (game_release). Other users can't see them:
--    restrictive select policy; the service role (edge functions, threads) is unaffected.

alter table public.plan_imports add column if not exists fail_kind text;
alter table public.games add column if not exists private_to uuid;
create index if not exists games_private_to_idx on public.games (private_to) where private_to is not null;

drop policy if exists games_private_visible on public.games;
create policy games_private_visible on public.games as restrictive for select to authenticated
  using (private_to is null or private_to = (select auth.uid()));

-- The coach makes one of their private games a normal club game.
create or replace function public.game_release(p_game_id bigint)
returns boolean language plpgsql security definer set search_path = 'public' as $$
begin
  update games set private_to = null where game_id = p_game_id and private_to = auth.uid();
  return found;
end $$;
revoke all on function public.game_release(bigint) from public, anon;
grant execute on function public.game_release(bigint) to authenticated;

-- Refused: p_kind 'unreadable' (default: can't read it, not a plan, makes no sense) or
-- 'inappropriate' (offensive, explicit, nothing to do with coaching; files deleted at once).
drop function if exists public.plan_worker_fail(bigint, text);
create or replace function public.plan_worker_fail(p_id bigint, p_reason text, p_kind text default 'unreadable')
returns void language plpgsql security definer set search_path = 'public' as $$
begin
  update plan_imports set status = 'failed', error = p_reason,
         fail_kind = case when p_kind = 'inappropriate' then 'inappropriate' else 'unreadable' end,
         updated_at = now() where id = p_id;
  perform public.plan_import_wake(p_id);
end $$;
revoke all on function public.plan_worker_fail(bigint, text, text) from public, anon, authenticated;

-- Finishing makes the upload's new games private to the coach who sent it.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.plan_worker_finish(bigint,jsonb,jsonb)'::regprocedure);
  if position('private_to' in d) = 0 then
    d := replace(d, 'update games set is_active = true where game_id = any(r.new_game_ids);',
                    'update games set is_active = true, private_to = r.user_id where game_id = any(r.new_game_ids);');
    if position('private_to' in d) = 0 then raise exception 'plan_worker_finish: pattern not found'; end if;
    execute d;
  end if;
  d := pg_get_functiondef('public.plan_worker_finish_games(bigint,text,jsonb)'::regprocedure);
  if position('private_to' in d) = 0 then
    d := replace(d, 'update games set is_active = true where game_id = any(r.new_game_ids);',
                    'update games set is_active = true, private_to = r.user_id where game_id = any(r.new_game_ids);');
    if position('private_to' in d) = 0 then raise exception 'plan_worker_finish_games: pattern not found'; end if;
    execute d;
  end if;
  -- Limits: refusals count too (only cancelled uploads are free), and 3 refusals in a week pause uploads.
  d := pg_get_functiondef('public.plan_import_create(bigint,jsonb,bigint,text,text)'::regprocedure);
  if position('fail_kind' in d) = 0 and position('3 refusals' in d) = 0 then
    d := replace(d, $r$and status not in ('failed', 'cancelled') and kind = p_kind;$r$,
                    $r$and status <> 'cancelled' and kind = p_kind;$r$);
    d := replace(d, $r$  v_me := case when p_kind = 'game' then 10 else 3 end;$r$,
      $r$  -- 3 refusals in 7 days pause this coach's uploads (Ken 2026-12-13).
  select count(*) into v_n from plan_imports
   where user_id = v_uid and created_at > now() - interval '7 days' and status = 'failed';
  if v_n >= 3 then
    return jsonb_build_object('error', 'We couldn''t use your last 3 uploads, so uploads are paused for a few days.');
  end if;
  v_me := case when p_kind = 'game' then 10 else 3 end;$r$);
    if position($r$status <> 'cancelled'$r$ in d) = 0 or position('uploads are paused' in d) = 0 then
      raise exception 'plan_import_create: pattern not found';
    end if;
    execute d;
  end if;
end $$;

-- Nightly numbers for the 4am health email (health-check reads it with the service role).
create or replace function public.health_plan_uploads(p_since timestamptz default now() - interval '24 hours')
returns jsonb language sql stable security definer set search_path = 'public' as $$
  select jsonb_build_object(
    'uploads', (select count(*) from plan_imports where created_at >= p_since),
    'plans_built', (select count(*) from plan_imports where kind = 'plan' and status = 'saved' and saved_at >= p_since),
    'docs_built', (select count(*) from plan_imports where kind in ('games', 'game') and status = 'saved' and saved_at >= p_since),
    'games_created', (select coalesce(sum(coalesce(array_length(new_game_ids, 1), 0)), 0) from plan_imports
                       where status = 'saved' and saved_at >= p_since),
    'refused', (select count(*) from plan_imports where status = 'failed' and updated_at >= p_since),
    'inappropriate', (select count(*) from plan_imports where status = 'failed' and fail_kind = 'inappropriate' and updated_at >= p_since),
    'queued', (select count(*) from plan_imports where status in ('queued', 'redo')),
    'building', (select count(*) from plan_imports where status in ('reading', 'building')),
    'oldest_queued_hours', (select round(extract(epoch from now() - min(created_at)) / 3600.0, 1) from plan_imports where status in ('queued', 'redo')),
    'refusals', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'why', p.error, 'fail_kind', p.fail_kind,
                           'team', t.team_name, 'coach', trim(coalesce(u.first_name, '') || ' ' || coalesce(u.last_name, ''))) order by p.id)
                         from plan_imports p left join teams t on t.team_id = p.team_id left join users u on u.user_id = p.user_id
                         where p.status = 'failed' and p.updated_at >= p_since), '[]'::jsonb));
$$;
revoke all on function public.health_plan_uploads(timestamptz) from public, anon, authenticated;
