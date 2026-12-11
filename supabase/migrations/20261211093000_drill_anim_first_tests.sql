-- Animated drills (Ken 2026-12-11 "Build it now"): first test runs of the drill-anim function on
-- two Clontarf drills (627 3 Player Handpass Weave, 646 Star Drill Handpassing). Each run is one
-- or two Fable calls; the result lands in game_animations.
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
      body := jsonb_build_object('id', g), timeout_milliseconds := 30000);
  END LOOP;
END $$;
