-- Féile 2027 pages: anonymous open counts (Ken 2026-12-17 "Add the counters").
-- One row per day, page and how it was opened (home screen app or browser).
-- Nothing about the person is stored: no IP, no cookie, no device id. The page
-- keeps a "seen" flag in the phone's own storage and sends first = true the
-- first time that phone opens that page that way, so first_opens counts phones.
CREATE TABLE IF NOT EXISTS public.feile_page_counts (
  day         date    NOT NULL,
  page        text    NOT NULL,
  mode        text    NOT NULL CHECK (mode IN ('app', 'browser')),
  opens       integer NOT NULL DEFAULT 0,
  first_opens integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, page, mode)
);
ALTER TABLE public.feile_page_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feile_page_counts FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.feile_count(p_page text, p_mode text, p_first boolean DEFAULT false)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF p_page NOT IN ('diary', 'pack', 'girls', 'parents', 'fuel', 'dates', 'coaches', 'huddle', 'fundraising', 'sponsors')
     OR p_mode NOT IN ('app', 'browser') THEN
    RETURN;
  END IF;
  INSERT INTO public.feile_page_counts AS c (day, page, mode, opens, first_opens)
  VALUES ((now() AT TIME ZONE 'Europe/Dublin')::date, p_page, p_mode, 1, CASE WHEN p_first THEN 1 ELSE 0 END)
  ON CONFLICT (day, page, mode) DO UPDATE
    SET opens = c.opens + 1,
        first_opens = c.first_opens + CASE WHEN p_first THEN 1 ELSE 0 END;
END;
$$;
REVOKE ALL ON FUNCTION public.feile_count(text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feile_count(text, text, boolean) TO anon, authenticated;
