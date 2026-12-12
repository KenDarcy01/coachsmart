-- One game shared with several clubs, branded per viewer (Ken 2026-12-12, thread "Share one game across clubs").
-- games.club_id stays the home club (the club that edits the game). game_clubs adds the other clubs
-- that see it, each with its own picture set in that club's colour (made from the game's animation
-- engine by scripts/club-pictures.cjs). The animation (drills/play.html) and the game card PDF already
-- brand by the viewer's default club. v2 lists filter on games.club_id, so v2 is unchanged.

create table if not exists public.game_clubs (
  game_id     bigint not null references public.games(game_id) on delete cascade,
  club_id     bigint not null references public.clubs(club_id) on delete cascade,
  game_image  text,   -- this club's cover picture (null = use the game's own)
  game_images jsonb,  -- this club's phase pictures [{url,label,w,h}] (null = use the game's own)
  created_at  timestamptz not null default now(),
  primary key (game_id, club_id)
);
create index if not exists game_clubs_club_idx on public.game_clubs (club_id);

alter table public.game_clubs enable row level security;

-- Members of a sharing club see that club's rows (same membership test as games_select).
drop policy if exists game_clubs_select on public.game_clubs;
create policy game_clubs_select on public.game_clubs for select to authenticated using (
  exists (
    select 1
    from public.user_member_link uml
    join public.member_team_link mtl on mtl.member_id = uml.member_id and mtl.status = 'active'
    join public.teams t on t.team_id = mtl.team_id
    where uml.user_id = (select auth.uid()) and uml.status = 'active' and t.club_id = game_clubs.club_id
  )
);
grant select on public.game_clubs to authenticated;
revoke insert, update, delete on public.game_clubs from anon, authenticated;

-- A club game is also visible to members of the clubs it is shared with.
drop policy if exists games_select on public.games;
create policy games_select on public.games for select to authenticated using (
  club_id is null
  or exists (
    select 1
    from public.user_member_link uml
    join public.member_team_link mtl on mtl.member_id = uml.member_id and mtl.status = 'active'
    join public.teams t on t.team_id = mtl.team_id
    where uml.user_id = auth.uid() and uml.status = 'active' and t.club_id = games.club_id
  )
  -- game_clubs' own policy only lets through rows of clubs I'm a member of.
  or exists (
    select 1 from public.game_clubs gc
    where gc.game_id = games.game_id
  )
);
