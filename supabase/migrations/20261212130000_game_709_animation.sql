-- Game 709 Backs v Forwards (Dublin camogie): hand-made animation and CoachSmart wording (picture unchanged, already club colour v white).
update public.games
   set game_video = 'https://coachsmart.app/drills/play.html?game=709',
       game_setup = $t$Half pitch (or the space you have), goal and goalkeeper at one end
Two gates of cones on the 65, one on each side
Backs v Forwards, even numbers, each Back marking goal-side of a Forward
Coach behind the 65 with the sliotars$t$,
       game_how_to_play = $t$1. The coach plays the ball in to the Forwards around the 45
2. The Forwards take it on the run and work it for a point or a goal
3. The Backs defend. When they win it, they work it out and score by running or passing through either gate
4. After every score or wide, the next ball comes straight in from the coach
5. Keep the score: Forwards for points and goals, Backs for every gate$t$
 where game_id = 709;
