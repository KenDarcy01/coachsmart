-- Games 603 Pass & Shoot and 597 Xs & Os (CoachSmart library): set-up pictures redrawn from the original cards
-- (no arrows, CoachSmart green v white), hand-made animations, text rewritten. Ken said go 2026-12-12.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/603-pass-and-shoot.png?v=1',
       game_video = 'https://coachsmart.app/drills/play.html?game=603',
       game_setup = $t$• Players: 8 and 2 coaches
• Lines: 3 at cone A (top left, by the goal), each with a ball; 3 at cone C (bottom middle)
• One player on cone B (left) and one on cone D (right)
• Equipment: 4 cones, a goal, spare balls with the coach behind the goal$t$,
       game_how_to_play = $t$1. 1 at cone A hand passes to 4 at cone B and keeps running.
2. 4 pops it straight back as 1 runs past.
3. 1 hand passes to 5, who comes off cone C onto the ball. 1 joins the back of the cone C line.
4. 5 hand passes to 8 at cone D, and 8 pops it back as 5 runs past.
5. 5 shoots on the run, then jogs back to the cone A line, taking a ball from the coach on the way.
6. The next player at cone A goes when the first ball reaches cone C, so two balls are in play.
7. Swap 4 and 8 off their cones regularly.$t$
 where game_id = 603;
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/597-xs-and-os.png?v=1',
       game_video = 'https://coachsmart.app/drills/play.html?game=597',
       game_setup = $t$• Players: 2 teams of 4, no goalkeepers
• Area: a grid with a cone goal at each end
• Sideline: a noughts and crosses board (tape or ropes), with 5 beanbags per team in a box each side of it
• Equipment: 4 cones, 1 ball, 10 beanbags$t$,
       game_how_to_play = $t$1. Hand pass only. One team attacks the top goal, the other the bottom.
2. To score, hand pass the ball through the goal.
3. The scorer races to the sideline, puts one of their team's beanbags on the board, then races back on.
4. Play goes on while they're off, so the other team has an extra player.
5. The first team to get 3 in a row on the board wins.$t$
 where game_id = 597;
select public.game_image_to_storage_wake(603);
select public.game_image_to_storage_wake(597);
