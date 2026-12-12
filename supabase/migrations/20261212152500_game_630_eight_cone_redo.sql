-- 630 8-Cone Kicking Drill (Clontarf): redone to the drill rules. Set-up picture without arrows (original layout),
-- continuous animation (receivers step onto the kick, runners take the pop on the run and kick without stopping), new text.
update public.games set
  game_image = 'https://coachsmart.app/clontarf-gaa/games/8-cone-kicking-drill.png?v=1',
  game_video = 'https://coachsmart.app/drills/play.html?game=630',
  game_setup = $t$• Area: a square about 30m x 30m with a cone at each of the 8 spots shown (two near each corner)
• Players: 16, a line of 2 at each cone (front player in front of the cone, the next behind it)
• Number the lines 1 to 8 round the square as shown
• Equipment: 1 football with the front player at line 1, extra footballs nearby$t$,
  game_how_to_play = $t$1. The front player at 1 runs in off the cone and kick passes long down the side to 2.
2. 2 steps onto the kick, catches it and pops a hand pass into the space in front of 3, who is running across.
3. 3 catches on the run and kicks long across to 4 without breaking stride.
4. Same again round the square: 4 pops to 5, who kicks long up to 6; 6 pops to 7, who kicks across to 8; 8 pops to 1, who kicks down to 2.
5. Follow your pass: after you kick or hand pass, jog round the outside to the back of the line you passed to.
6. The next player steps up to the cone and is ready to go. Call loudly for the ball and never stop to take it.$t$
where game_id = 630;
select public.game_image_to_storage_wake(630);
