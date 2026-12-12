-- Security step 2, parts 1 and 2 (2026-12-12).
-- 1. send-email is no longer an open relay: unless the caller is the service role, every
--    recipient must be a CoachSmart user (checked through this helper, service role only).
-- 2. Event photo uploads (bucket event_images) need a signed-in user; both apps only
--    upload while signed in.
-- Undo: supabase/rollbacks/undo_20261212101000_security_step2_email_and_uploads.sql

CREATE OR REPLACE FUNCTION public.send_email_known_recipients(p_emails text[])
RETURNS TABLE (email text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT lower(e.x)
    FROM unnest(p_emails) AS e(x)
   WHERE EXISTS (SELECT 1 FROM users u WHERE lower(u.email_address) = lower(e.x))
      OR EXISTS (SELECT 1 FROM auth.users a WHERE lower(a.email) = lower(e.x));
$$;
REVOKE EXECUTE ON FUNCTION public.send_email_known_recipients(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_email_known_recipients(text[]) TO service_role;

DROP POLICY IF EXISTS "photo_upload cojoot_0" ON storage.objects;
CREATE POLICY "event_images_insert_signed_in" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'event_images');
