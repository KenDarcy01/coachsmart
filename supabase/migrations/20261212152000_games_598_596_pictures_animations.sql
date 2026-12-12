-- Games 598 Tackle Bags and 596 Relay Tunnel (CoachSmart library): set-up pictures redrawn from the original cards
-- (no arrows, CoachSmart green v white), hand-made animations, text rewritten. Ken said go 2026-12-12.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/598-tackle-bags.png?v=1',
       game_video = 'https://coachsmart.app/drills/play.html?game=598',
       game_setup = $t$• Players: a line of 8 behind the start cone, one ball each
• Two coaches hold tackle bags halfway down, with a gap between them
• An end cone at the bottom$t$,
       game_how_to_play = $t$1. The first player runs out and bounces the ball.
2. Burst through the gap between the tackle bags, ball held tight to the chest.
3. Solo round the end cone.
4. Race back up the side, soloing, to the back of the line.
5. The next player goes as soon as the one ahead is through the bags, so the line keeps moving.$t$
 where game_id = 598;
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/596-relay-tunnel.png?v=1',
       game_video = 'https://coachsmart.app/drills/play.html?game=596',
       game_setup = $t$• Players: 2 teams of 4, one ball per team
• Each team lines up behind its own cone, facing a wall
• A line of cones about 15m out from the wall$t$,
       game_how_to_play = $t$1. On the whistle, the front player solos or bounces out towards the wall.
2. Kick the ball against the wall before the line.
3. Chase in and catch the rebound as early as you can. Never wait for it.
4. Solo back up the outside to the back of your line.
5. Roll the ball between the legs of your teammates to the front player, who picks it up and goes.
6. The first team to get all 4 players round, with the ball rolled back to the first player, wins.$t$
 where game_id = 596;
select public.game_image_to_storage_wake(598);
select public.game_image_to_storage_wake(596);
