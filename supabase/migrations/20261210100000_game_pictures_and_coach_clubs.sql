-- Ken (2026-12-10): a drill with phases needs more than one picture, and a coach with
-- teams in two clubs should see both clubs' games in v3.
--
-- 1. games.game_images: the extra pictures of a game, in order, as
--    [{ "url": "...", "label": "Phase 2: Add defenders", "w": 1418, "h": 1760 }].
--    game_image stays the cover (lists, session plans, the old app), so nothing that
--    reads a game today changes. v3 and the game card PDF show the list when it has
--    two or more pictures. Empty for every existing game.
ALTER TABLE public.games ADD COLUMN IF NOT EXISTS game_images jsonb NOT NULL DEFAULT '[]'::jsonb;
COMMENT ON COLUMN public.games.game_images IS
  'Extra pictures in order (a drill''s phases): [{url, label, w, h}]. game_image stays the cover.';

-- 2. my_coach_clubs(): the clubs where the signed-in user is a coach or admin on a team
--    (role level 30 and up: Coach, Admin, SuperUser), with the club name for the tag on
--    club games. v3 only. The games_select policy already lets any active member of a
--    club's team read that club's games; this narrows the v3 list to coaching clubs.
CREATE OR REPLACE FUNCTION public.my_coach_clubs()
RETURNS TABLE (club_id bigint, club_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT DISTINCT c.club_id, c.club_name
    FROM user_member_link uml
    JOIN member_team_link mtl ON mtl.member_id = uml.member_id AND mtl.status = 'active'
    JOIN member_team_role_link mtrl ON mtrl.member_team_id = mtl.member_team_id
    JOIN roles r ON r.role_id = mtrl.role_id AND r.role_level >= 30
    JOIN teams t ON t.team_id = mtl.team_id
    JOIN clubs c ON c.club_id = t.club_id
   WHERE uml.user_id = auth.uid()
     AND uml.status = 'active';
$$;
REVOKE ALL ON FUNCTION public.my_coach_clubs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_coach_clubs() TO authenticated, service_role;
