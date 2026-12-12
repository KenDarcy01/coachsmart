-- Game 706 Circle In, Circle Out (Dublin camogie): hand-made animation and CoachSmart wording (picture unchanged, already club colour v white).
update public.games
   set game_video = 'https://coachsmart.app/drills/play.html?game=706',
       game_setup = $t$A 20m circle of cones with a small box of 4 cones in the middle
Half the group on the outside, one at each cone, each with a sliotar
The other half inside the middle box$t$,
       game_how_to_play = $t$1. The coach calls a skill. Inside players run out to any outside player, do the skill on the run and give the ball straight back
2. Go back through the middle box and out to a different outside player
3. Lifting: the outside player rolls the sliotar along the ground, the inside player lifts it on the run and hand passes it back
4. Touch: the outside player hand passes, the inside player controls it on the hurl and gives it back
5. Hand pass: the inside player catches it on the run and hand passes it back
6. Catch: the outside player lobs it high, the inside player catches it and gives it back
7. Stick pass: the outside player stick passes, the inside player controls it and stick passes it back
8. Swap inside and outside every 60 to 90 seconds$t$
 where game_id = 706;
