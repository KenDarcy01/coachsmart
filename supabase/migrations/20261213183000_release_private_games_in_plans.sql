-- A coach's private uploaded game (games.private_to) joins the club library once they use it in a
-- plan of their own (Ken 2026-12-13). The upload's own plan (plan_json.plan_import_id) doesn't count.
-- Plans made in the builder name their games (drills may not carry game_id), so match id or name.
create or replace function public.session_plans_release_games()
returns trigger language plpgsql security definer set search_path = 'public' as $$
declare v_ids bigint[]; v_names text[];
begin
  if new.created_by is null or new.plan_json is null or (new.plan_json ? 'plan_import_id') then
    return new;
  end if;
  if not exists (select 1 from games where private_to = new.created_by) then return new; end if;
  select array_agg(distinct (b->>'game_id')::bigint) filter (where (b->>'game_id') ~ '^[0-9]+$'),
         array_agg(distinct lower(trim(b->>'game_name'))) filter (where coalesce(trim(b->>'game_name'), '') <> '')
    into v_ids, v_names
    from (select jsonb_array_elements(case when jsonb_typeof(new.plan_json->'drills') = 'array'
                                           then new.plan_json->'drills' else '[]'::jsonb end) b
          union all select new.plan_json->'warm_up' where jsonb_typeof(new.plan_json->'warm_up') = 'object'
          union all select new.plan_json->'cool_down' where jsonb_typeof(new.plan_json->'cool_down') = 'object') x;
  update games set private_to = null
   where private_to = new.created_by
     and (game_id = any(coalesce(v_ids, '{}')) or lower(trim(game_name)) = any(coalesce(v_names, '{}')));
  return new;
end $$;
revoke all on function public.session_plans_release_games() from public, anon, authenticated;

drop trigger if exists session_plans_release_games on public.session_plans;
create trigger session_plans_release_games
  after insert or update of plan_json on public.session_plans
  for each row execute function public.session_plans_release_games();
