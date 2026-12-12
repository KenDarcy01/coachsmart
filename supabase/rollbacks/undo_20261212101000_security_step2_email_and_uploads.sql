-- Undo security step 2 parts 1 and 2 (migration 20261212101000).
-- Also revert supabase/functions/send-email/index.ts to the version before this change
-- and redeploy it (the guard calls send_email_known_recipients).
DROP POLICY IF EXISTS "event_images_insert_signed_in" ON storage.objects;
CREATE POLICY "photo_upload cojoot_0" ON storage.objects
  FOR INSERT TO public
  WITH CHECK (bucket_id = 'event_images');
DROP FUNCTION IF EXISTS public.send_email_known_recipients(text[]);
