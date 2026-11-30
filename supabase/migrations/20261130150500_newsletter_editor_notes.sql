-- Newsletter "Ask the editor" (Ken 2026-11-30: "Build it"). Lasting feedback
-- given to the editor ("always include the adult hurling") is kept per club as
-- editor's notes and used each time stories are suggested and written.
-- Each note: {id, text, at}.
ALTER TABLE public.newsletter_settings ADD COLUMN IF NOT EXISTS notes jsonb NOT NULL DEFAULT '[]'::jsonb;
