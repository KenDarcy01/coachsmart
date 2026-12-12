-- 671 1 v 1 Defending Channel (soccer starter set, no club): redrawn set-up picture (no arrows), hand-made animation, tidied text.
update public.games
   set game_image = 'https://coachsmart.app/drills/pictures/671-1-v-1-defending-channel.png',
       game_images = '[]'::jsonb,
       game_video = 'https://coachsmart.app/drills/play.html?game=671',
       game_setup = $t$• Players: pairs, one attacker and one defender
• Area: a channel 10m wide and 20m long, a cone at each corner; the defender starts at the top end, the attacker at the bottom
• Equipment: balls, 4 cones per channel$t$,
       game_how_to_play = $t$• The defender passes to the attacker and closes them down
• Close down fast, then slow down as you arrive: side on, low and on your toes
• The attacker tries to dribble over the defender's end line
• The defender wins by tackling or forcing the ball out of the channel
• Swap roles each go$t$
 where game_id = 671;
select public.game_image_to_storage_wake(671);
