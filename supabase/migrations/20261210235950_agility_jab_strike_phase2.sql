-- Game 697 "Agility Jab and Strike": Phase 2 (Ken 2026-12-10) added to the steps and set-up.
update public.games
set game_how_to_play = game_how_to_play || $t$
7. Phase 2: a defender stands in front of each lane, past the sliotar. After the jab lift, beat the defender off either side and strike to score.
8. Swap after each go: the attacker becomes the next defender and the defender joins the back of the line. 3 attackers, 3 defenders.$t$,
    game_setup = game_setup || $t$
Phase 2: one defender per lane (3 defenders for 3 lanes), standing in front of the sliotar spot.$t$
where game_id = 697 and game_how_to_play not like '%Phase 2:%';
