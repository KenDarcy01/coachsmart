-- Home card sizes and Home layout (Ken approved 2026-11-29, thread "Make
-- Home partner and fundraiser images bigger").
--   * Each fundraiser, notice and club partner has its own size on v3 club
--     Home: small / medium / large, picked on the ClubSmart Messages and
--     Partners pages. NULL = the app's default (fundraisers and partners
--     large, notices as before).
--   * Each club can set the order of the sections on its v3 Home and switch
--     sections off (ClubSmart "Home layout" page, officers who manage
--     Messages, and super users). No row = the default order.
-- v2 reads none of this.

ALTER TABLE public.app_messages  ADD COLUMN IF NOT EXISTS card_size text
  CHECK (card_size IN ('small', 'medium', 'large'));
ALTER TABLE public.club_sponsors ADD COLUMN IF NOT EXISTS home_size text
  CHECK (home_size IN ('small', 'medium', 'large'));

-- Same as before plus card_size.
CREATE OR REPLACE FUNCTION public.app_message_json(m app_messages)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  WITH c AS (
    SELECT c.primary_colour, c.secondary_colour FROM clubs c
     WHERE c.club_id = coalesce(m.club_id, (SELECT t.club_id FROM teams t WHERE t.team_id = m.team_ids[1]))
  )
  SELECT jsonb_build_object(
    'id', m.id, 'kind', m.kind, 'title', m.title, 'body', m.body,
    'link_url', m.link_url, 'link_label', m.link_label, 'image_url', m.image_url,
    'price_label', m.price_label, 'card_size', m.card_size,
    'starts_at', m.starts_at, 'ends_at', m.ends_at,
    'scope', CASE WHEN cardinality(m.team_ids) > 0 THEN 'team'
                  WHEN m.club_id IS NOT NULL THEN 'club' ELSE 'all' END,
    'audience', m.audience, 'club_id', m.club_id, 'team_ids', to_jsonb(m.team_ids),
    'from_name', CASE
       WHEN cardinality(m.team_ids) = 1 THEN
         (SELECT c.club_name || ' · ' || t.team_name FROM teams t JOIN clubs c ON c.club_id = t.club_id
           WHERE t.team_id = m.team_ids[1])
       WHEN cardinality(m.team_ids) > 1 THEN
         COALESCE((SELECT c.club_name FROM clubs c WHERE c.club_id = m.club_id), 'Your teams')
       WHEN m.club_id IS NOT NULL THEN (SELECT c.club_name FROM clubs c WHERE c.club_id = m.club_id)
       ELSE 'CoachSmart' END,
    'crest', CASE
       WHEN cardinality(m.team_ids) > 0 THEN
         (SELECT c.crest FROM teams t JOIN clubs c ON c.club_id = t.club_id WHERE t.team_id = m.team_ids[1])
       WHEN m.club_id IS NOT NULL THEN (SELECT c.crest FROM clubs c WHERE c.club_id = m.club_id)
       ELSE NULL END,
    'primary_colour', (SELECT primary_colour FROM c),
    'secondary_colour', (SELECT secondary_colour FROM c));
$function$;

-- Saved straight after save_app_message, as set_app_message_push is.
CREATE OR REPLACE FUNCTION public.set_app_message_size(p_id bigint, p_size text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_old app_messages%ROWTYPE;
BEGIN
  SELECT * INTO v_old FROM app_messages WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND OR NOT public.app_message_can(v_old.club_id, v_old.team_ids) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE app_messages
     SET card_size = CASE WHEN p_size IN ('small', 'medium', 'large') THEN p_size END
   WHERE id = p_id;
END $$;
REVOKE ALL ON FUNCTION public.set_app_message_size(bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_app_message_size(bigint, text) TO authenticated;

-- Same as before plus home_size.
CREATE OR REPLACE FUNCTION public.get_my_sponsors()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_today date := (now() AT TIME ZONE 'Europe/Dublin')::date;
  v_teams jsonb;
  v_sponsors jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('teams', '[]'::jsonb, 'sponsors', '[]'::jsonb);
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object('team_id', team_id, 'club_id', club_id)), '[]'::jsonb)
  INTO v_teams FROM sponsor_user_teams(v_uid);

  IF sponsor_is_child_login(v_uid) THEN
    RETURN jsonb_build_object('teams', v_teams, 'sponsors', '[]'::jsonb);
  END IF;

  SELECT coalesce(jsonb_agg(x ORDER BY x->>'club_id', x->>'team_id'), '[]'::jsonb) INTO v_sponsors
  FROM (
    SELECT DISTINCT ON (s.club_id, coalesce(s.team_id, 0)) jsonb_build_object(
      'sponsor_id', s.sponsor_id, 'club_id', s.club_id, 'team_id', s.team_id, 'name', s.name,
      'tagline', coalesce(s.tagline, ''), 'link_url', coalesce(s.link_url, ''),
      'logo_url', CASE WHEN s.logo_path IS NULL THEN ''
                       ELSE 'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/sponsors/' || s.logo_path END,
      'card_colour', coalesce(s.card_colour, ''), 'status', s.status, 'home_size', s.home_size,
      'on_home', s.on_home AND s.team_id IS NULL, 'on_events', s.on_events, 'on_live', s.on_live) AS x
    FROM club_sponsors s
    WHERE (s.club_id IN (SELECT club_id FROM sponsor_user_teams(v_uid))
           OR (s.team_id IS NULL AND s.club_id IN (SELECT club_id FROM user_followed_clubs(v_uid))))
      AND (s.starts_on IS NULL OR s.starts_on <= v_today)
      AND (s.ends_on IS NULL OR s.ends_on >= v_today)
      AND (s.status = 'live' OR (s.status = 'draft' AND sponsor_can_manage(v_uid, s.club_id)))
    ORDER BY s.club_id, coalesce(s.team_id, 0), (s.status = 'live') DESC, s.sponsor_id DESC
  ) q;

  RETURN jsonb_build_object('teams', v_teams, 'sponsors', v_sponsors);
END $function$;

-- ── Home layout ──────────────────────────────────────────────────────
-- sections: [{"key": "partner", "on": true}, ...] in Home order. Keys:
-- partner, fundraisers, newsletter, notices, socials, matches. Important
-- messages always stay at the top and are not in the list.
CREATE TABLE IF NOT EXISTS public.club_home_layout (
  club_id    bigint PRIMARY KEY REFERENCES public.clubs(club_id) ON DELETE CASCADE,
  sections   jsonb  NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.club_home_layout ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.get_club_home_layouts(p_club_ids bigint[])
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('club_id', l.club_id, 'sections', l.sections,
                                               'updated_at', l.updated_at) ORDER BY l.club_id), '[]'::jsonb)
    FROM club_home_layout l WHERE l.club_id = ANY (p_club_ids);
$$;
REVOKE ALL ON FUNCTION public.get_club_home_layouts(bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_club_home_layouts(bigint[]) TO authenticated;

-- p_sections NULL resets to the default order.
CREATE OR REPLACE FUNCTION public.set_club_home_layout(p_club bigint, p_sections jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_keys text[] := ARRAY['partner', 'fundraisers', 'newsletter', 'notices', 'socials', 'matches'];
  v_clean jsonb := '[]'::jsonb;
  v_seen text[] := '{}';
  v_e jsonb;
  v_k text;
BEGIN
  IF NOT (coalesce(public.is_app_super_user(), false)
          OR EXISTS (SELECT 1 FROM club_officers o WHERE o.club_id = p_club
                       AND o.user_id = auth.uid() AND o.is_active AND o.can_messages)) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF p_sections IS NULL THEN
    DELETE FROM club_home_layout WHERE club_id = p_club;
    RETURN NULL;
  END IF;
  -- Known keys once each, in the order given; any missing go on the end, on.
  FOR v_e IN SELECT * FROM jsonb_array_elements(coalesce(p_sections, '[]'::jsonb)) LOOP
    v_k := v_e->>'key';
    IF v_k = ANY (v_keys) AND NOT v_k = ANY (v_seen) THEN
      v_clean := v_clean || jsonb_build_array(jsonb_build_object('key', v_k, 'on', coalesce((v_e->>'on')::boolean, true)));
      v_seen := v_seen || v_k;
    END IF;
  END LOOP;
  FOREACH v_k IN ARRAY v_keys LOOP
    IF NOT v_k = ANY (v_seen) THEN
      v_clean := v_clean || jsonb_build_array(jsonb_build_object('key', v_k, 'on', true));
    END IF;
  END LOOP;
  INSERT INTO club_home_layout (club_id, sections, updated_at, updated_by)
  VALUES (p_club, v_clean, now(), auth.uid())
  ON CONFLICT (club_id) DO UPDATE SET sections = EXCLUDED.sections, updated_at = now(), updated_by = auth.uid();
  RETURN v_clean;
END $$;
REVOKE ALL ON FUNCTION public.set_club_home_layout(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_club_home_layout(bigint, jsonb) TO authenticated;
