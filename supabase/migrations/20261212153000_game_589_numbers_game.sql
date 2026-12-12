-- Game 589 Numbers Game: new set-up picture (from the original card), hand-made animation, tidied text (Ken OK 2026-12-12).
-- The old YouTube video is kept in game_link.
update public.games
   set game_link = coalesce(game_link, game_video),
       game_image = 'https://coachsmart.app/drills/pictures/589-numbers-game.png',
       game_video = 'https://coachsmart.app/drills/play.html?game=589',
       game_setup = $t$• Two teams in lines either side of the coach, each player has a number (1 nearest the coach)
• A start cone at the front of each line, and two cones about 20m up the pitch
• The coach stands between the lines with the ball$t$,
       game_how_to_play = $t$• The coach calls a number
• The players with that number from both teams sprint out and round the outside of their far cone
• As they turn and come back down the middle, the coach throws the ball in between them
• Both compete for possession, winning it at the earliest point
• The winner gives it back to the coach on the run and both jog back to their lines
• Next call$t$,
       game_teaching_points = $t$• Get used to competing for possession: eyes on the ball at all times and time it to win it at the earliest point
• If the ball breaks to the ground, keep scrapping for possession
• Be strict on rough play: compete hard for the ball but no fouling. Make sure they know where that line is!$t$
 where game_id = 589;
select public.game_image_to_storage_wake(589);
