-- Animated drills for any game (Ken 2026-12-11, "Build it now"): the choreography script the
-- drill-anim edge function makes with Fable, played by coachsmart.app/drills/anim.js.
-- Only the edge function (service role) reads or writes it: RLS on, no policies.
CREATE TABLE IF NOT EXISTS public.game_animations (
  game_id    bigint PRIMARY KEY REFERENCES public.games(game_id) ON DELETE CASCADE,
  status     text NOT NULL DEFAULT 'working',   -- working | ready | failed
  error      text,
  script     jsonb,
  made_by    uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.game_animations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_animations FROM anon, authenticated;
