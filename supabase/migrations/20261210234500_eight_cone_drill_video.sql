-- Game 630 "8-Cone Kicking Drill" (Clontarf): how-to-play rewritten to match its diagram
-- (long kick passes along each side, short hand pass to a runner at each corner) and the
-- animated drill video (Clontarf branded, hosted on coachsmart.app) set as its video.
update public.games
set game_setup = $t$• Area: a square about 30m x 30m with a pair of cones at each corner (8 cones), set 2-3 metres apart
• Players: 8 or more, one at each cone (two per corner), extra players queue behind the cones
• Equipment: 1 football to start, extra footballs nearby$t$,
    game_how_to_play = $t$1. Player 1 kick passes long down the side to Player 2.
2. Player 2 catches and pops a short hand pass to Player 3, who runs across onto it.
3. Player 3 kick passes long across to Player 4.
4. Player 4 hand passes to Player 5 running across, and Player 5 kicks long up to Player 6.
5. Player 6 hand passes to Player 7, who kicks long across to Player 8. Player 8 hand passes to Player 1 and it goes round again.
6. Follow your pass: after you pass, jog to the cone you passed to and join that queue.$t$,
    game_video = 'https://coachsmart.app/drills/8-cone-kicking-drill.mp4'
where game_id = 630;
