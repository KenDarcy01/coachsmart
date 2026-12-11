-- Animated drills cost test (Ken 2026-12-11 picked "Test cheaper settings"): the same two drills
-- again on low thinking effort; results kept apart from the live animations.
CREATE TABLE IF NOT EXISTS public.game_animation_tests (
  id bigserial PRIMARY KEY,
  game_id bigint NOT NULL,
  effort text,
  script jsonb,
  issues jsonb,
  at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.game_animation_tests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_animation_tests FROM anon, authenticated;

DO $$
DECLARE v_secret text; v_jwt text; g bigint;
BEGIN
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'jwt_signing_secret' LIMIT 1;
  IF v_secret IS NULL THEN RAISE WARNING 'no jwt_signing_secret'; RETURN; END IF;
  SELECT extensions.sign(json_build_object('role', 'service_role', 'iss', 'supabase', 'ref', 'gyfporsbdftvtakdvukt',
    'iat', extract(epoch from now())::integer, 'exp', (extract(epoch from now()) + 900)::integer)::json, v_secret) INTO v_jwt;
  FOREACH g IN ARRAY ARRAY[627, 646]::bigint[] LOOP
    PERFORM net.http_post(
      url := 'https://gyfporsbdftvtakdvukt.supabase.co/functions/v1/drill-anim',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_jwt),
      body := jsonb_build_object('id', g, 'effort', 'low', 'test', true), timeout_milliseconds := 30000);
  END LOOP;
END $$;
