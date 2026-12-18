-- St Finbarrs (Cork): primary colour changed to royal navy #00338D
-- (Ken picked it 2026-12-18; #121070 looked purple). Gold secondary unchanged.
UPDATE public.clubs SET primary_colour = '#00338D'
WHERE club_name = 'St Finbarrs' AND county = 'Cork';
