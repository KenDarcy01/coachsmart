-- Game 475 Foxes Tails with the ball: new set-up picture (from the original card), hand-made animation, tidied text (Ken OK 2026-12-12).
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/475-foxes-tails.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=475',
       game_setup = $t$• Area: a 25m x 25m grid with a cone at each corner
• Players: 2 or 3 taggers, everyone else is a fox
• Equipment: a ball each, a bib for each fox$t$,
       game_how_to_play = $t$• Give the 2 or 3 taggers a ball each
• Every other player is a fox: a ball each and a bib tucked into the back of the shorts as a tail
• On the coach's call everyone moves in the grid, soloing and bouncing the ball
• The taggers chase the foxes and try to grab their tails
• Lose your tail and you are out: practise your skills outside the grid
• The last fox with a tail is the winner
• Keep heads up and keep the skills going on the move$t$,
       game_teaching_points = $t$• Quick feet and evasion
• Performing skills under pressure
• Awareness and heads up$t$
 where game_id = 475;
select public.game_image_to_storage_wake(475);
