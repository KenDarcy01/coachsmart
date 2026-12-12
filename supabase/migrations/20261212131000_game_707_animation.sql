-- Game 707 4 v 2 Rondo (Dublin camogie): hand-made animation and CoachSmart wording (picture unchanged, already club colour v white).
update public.games
   set game_video = 'https://coachsmart.app/drills/play.html?game=707',
       game_setup = $t$A 20m square with a cone at each corner
Groups of 6: 4 on the outside, 2 in the middle
One sliotar per group, spares at a cone$t$,
       game_how_to_play = $t$1. The 4 on the outside keep the ball from the 2 in the middle
2. If the ball is intercepted, the player who passed it goes into the middle straight away and the defender who won it takes their place
3. If the ball goes out, the player who lost it swaps into the middle
4. Keep moving along your side so you take every pass on the run, and keep talking
5. Keep width and use all of the square$t$
 where game_id = 707;
