-- Start the upload build straight away (Ken 2027-01-01): when a coach sends a plan, games document or game
-- (or asks for a redo), POST to the scheduled task's API trigger so the build thread wakes within a minute.
-- The hourly check at 5 past stays as the backup. The token lives in Vault as 'plan_worker_fire_token'
-- (never in git). Runs draw on Ken's Claude plan only when something is sent; no API credit is used.

create table if not exists public.plan_import_fires (
  id bigserial primary key,
  plan_import_id bigint,
  request_id bigint,
  fired_at timestamptz not null default now()
);
alter table public.plan_import_fires enable row level security;

create or replace function public.plan_import_fire(p_id bigint)
returns void language plpgsql security definer set search_path = 'public' as $$
declare v_token text; v_req bigint;
begin
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'plan_worker_fire_token' limit 1;
  if v_token is null then return; end if;
  select net.http_post(
    url := 'https://api.anthropic.com/v1/claude_code/routines/trig_01FGGYE3uHB8ivuSamX6tAj6/fire',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_token,
                                  'anthropic-version', '2026-10-21',
                                  'anthropic-beta', 'experimental-cc-routine-2026-04-01',
                                  'Content-Type', 'application/json'),
    body := jsonb_build_object('text', 'Upload ' || p_id || ' was just sent in the app. Run the queue now, as the hourly run does.')
  ) into v_req;
  insert into plan_import_fires (plan_import_id, request_id) values (p_id, v_req);
exception when others then
  raise warning 'plan_import_fire(%): %', p_id, sqlerrm;
end $$;
revoke all on function public.plan_import_fire(bigint) from public, anon, authenticated;

create or replace function public.plan_imports_fire_trg()
returns trigger language plpgsql security definer set search_path = 'public' as $$
begin
  if new.status in ('queued', 'redo')
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform public.plan_import_fire(new.id);
  end if;
  return new;
end $$;
revoke all on function public.plan_imports_fire_trg() from public, anon, authenticated;

drop trigger if exists plan_imports_fire on public.plan_imports;
create trigger plan_imports_fire after insert or update of status on public.plan_imports
  for each row execute function public.plan_imports_fire_trg();

-- The app's wait: the build starts within a few minutes now, not at the next hourly check.
create or replace function public.plan_import_next_run(p_from timestamptz)
returns timestamptz language plpgsql stable set search_path = 'public' as $$
begin
  return p_from + interval '2 minutes';
end $$;
revoke all on function public.plan_import_next_run(timestamptz) from public, anon;

create or replace function public.plan_import_eta(p_from timestamptz)
returns timestamptz language plpgsql stable set search_path = 'public' as $$
begin
  return p_from + interval '30 minutes';
end $$;
