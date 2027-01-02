-- Voice lines for game 736 Basic Skills Square (Ken 2027-01-02: try the voiceover on a new game once)
insert into public.drill_voice_lines (game, phase, step, code, line) values
('736',1,0,'Football',$v$Basic Skills Square, phase one. The front player in every group solos out to the middle cone, using the left foot.$v$),
('736',1,1,'Football',$v$Round the cone and back, then hand pass to the next player, who takes it on the run.$v$),
('736',1,2,'Football',$v$Join the back of your group, and keep it going.$v$),
('736',1,3,'Football',$v$Then swap. Solo with the right foot, and hand pass with the right hand.$v$),
('736',2,0,'Football',$v$Phase two. Solo diagonally across the square to the group in the far corner.$v$),
('736',2,1,'Football',$v$Pass to their front player, who runs onto it and solos back across.$v$),
('736',2,2,'Football',$v$Then join the back of that group.$v$),
('736',2,3,'Football',$v$Vary the pass. A hand pass, a throw up to catch over the head, or a roll along the ground.$v$),
('736',3,0,'Football',$v$Phase three. Kick pass diagonally across to the far group.$v$),
('736',3,1,'Football',$v$The receiver runs onto it, catches, and kicks it back.$v$),
('736',3,2,'Football',$v$The kicker joins the back of that group.$v$),
('736',3,3,'Football',$v$Use the left foot first, then the right.$v$)
on conflict (game, phase, step) do update set line = excluded.line, code = excluded.code, updated_at = now();
