-- 735 Weave and Shoot (Ken 2027-01-01): every pass is received in front of the passer; the coaches behind the goal are
-- left out of the picture and animation (confusing) but stay in the text; the animation shows the next three going.
update public.games set
  game_image = 'https://coachsmart.app/drills/pictures/735-weave-and-shoot.png?v=3',
  game_setup = $t$3 cones on the 45 m line, 10 m apart, with a line of players behind each cone.
3 coaches just outside the 21 m line, one opposite each cone.
A goalkeeper in goal.
2 coaches behind the goal to roll the balls back (important: it keeps enough footballs ready all the time).
The middle player starts with a football. The two outside coaches each hold a ball.$t$,
  game_how_to_play = $t$1. The first three players go together.
2. The middle player passes to the player on the right, who loops in front in a weaving pattern. Every pass is received in front of the passer.
3. That player passes to the player on the left, who is weaving across in front, and loops round behind.
4. On the run, as they cross in front of the middle coach, the left player passes the ball to the middle coach.
5. The middle player runs on, receives the return from the middle coach and goes for goal past the keeper.
6. The two outside players each receive a ball from their coach on the run and kick a point, off the left and off the right.
7. The coaches behind the goal roll every ball back to the passing coaches, so there are always footballs ready.
8. The next three go straight away. The first three join the back of a different line.$t$
 where game_id = 735;
select public.game_image_to_storage_wake(735);
