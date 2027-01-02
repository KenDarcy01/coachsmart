-- Game 736 change 9 (Ken 2027-01-02): phase 3 kicker follows the pass to the far group. The game now plays engine-736-c9.
update public.drill_voice_lines set line = $v$Then follow your pass. Run across and join the back of that group.$v$, updated_at = now()
where game = '736' and phase = 3 and step = 2;
