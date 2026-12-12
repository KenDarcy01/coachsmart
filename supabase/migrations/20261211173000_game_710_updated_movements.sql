-- Game 710 Diagonal Delivery (Clontarf copy): use the final Dublin video's movements (Ken 2026-12-11).
-- Animation engine-710.js (everything on the run, shadow tacklers, 2 v 1 rondos, points); text matched to it.
-- Undo: game_video back to 'https://coachsmart.app/drills/play.html?game=704' and copy the text back from game 704.
update public.games
   set game_video = 'https://coachsmart.app/drills/play.html?game=710',
       game_setup = replace(game_setup, 'Phase 2: two defenders in bibs.', 'Phase 2: two shadow tacklers in bibs.'),
       game_how_to_play = E'1. Phase 1, the pattern: goalkeeper stick passes out to A\n'
         || E'2. B runs past to take the ball off A''s shoulder\n'
         || E'3. A pops the hand pass to B\n'
         || E'4. B strikes the long diagonal delivery to C\n'
         || E'5. C catches on the run and passes to D, the forward\n'
         || E'6. D takes it at pace and strikes the point on the run\n'
         || E'7. Phase 2: add a shadow tackler in each area. They track and pressure but don''t tackle. The six actions stay the same, all on the run\n'
         || E'8. Phase 3, game: 2 v 1 in the right box for a few seconds (jink, dummy, pass and move), then strike the diagonal across. Same again in the left box, then the point. Everyone stays within their box',
       game_teaching_points = game_teaching_points || E'\nNobody stops to receive: every catch, pass and strike is on the run'
 where game_id = 710;
