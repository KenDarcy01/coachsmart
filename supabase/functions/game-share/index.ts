// Supabase Edge Function: what a shared game link may show (Ken 2026-12-11).
//
//   GET /functions/v1/game-share?id=647   one game, for coachsmart.app/g/<id>
//   GET /functions/v1/game-share?list=1   link-preview data for every active game
//                                         (the website build writes the
//                                          WhatsApp preview tags from it)
//
// Public (no JWT). A public game (club_id null) returns its drill content.
// A club's game returns only the club's name and crest: club drills open in
// the app, and only for that club's coaches and admins, so nothing of the
// drill (name, picture, text) ever leaves through a shared link.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.43.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": status === 200 ? "public, max-age=300" : "no-store" },
  });

const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const crest = (clubId: number) =>
  `https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/crests/club-${clubId}-e.png`;
const firstLine = (s: unknown) =>
  tidy(String(s ?? "").split(/\n/).map((l) => l.replace(/^[\s•\-–*\d.)]+/, "").trim()).find((l) => l) ?? "");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = new URL(req.url);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (url.searchParams.get("list")) {
      const { data, error } = await db.from("games")
        .select("game_id, game_name, game_setup, game_image, club_id, clubs!games_club_id_fkey(club_name)")
        .eq("is_active", true);
      if (error) throw error;
      return json((data ?? []).map((g: any) => g.club_id == null
        ? { id: g.game_id, kind: "public", title: tidy(g.game_name), description: firstLine(g.game_setup), image: tidy(g.game_image) }
        : { id: g.game_id, kind: "club", title: `A ${tidy(g.clubs?.club_name) || "club"} drill`, description: "Open it in CoachSmart", image: crest(g.club_id) }));
    }

    const id = Number(url.searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) return json({ error: "No game" }, 400);
    const { data: g, error } = await db.from("games")
      .select("game_id, game_name, game_setup, game_how_to_play, game_variations, game_teaching_points, game_image, game_images, game_video, game_code, game_type, game_skill, club_id, is_active, clubs!games_club_id_fkey(club_name)")
      .eq("game_id", id).maybeSingle();
    if (error) throw error;
    if (!g || !g.is_active) return json({ error: "This drill is not available" }, 404);
    if (g.club_id != null) {
      return json({ kind: "club", id, club_id: g.club_id, club_name: tidy((g as any).clubs?.club_name), crest: crest(g.club_id) });
    }
    return json({
      kind: "public", id,
      name: tidy(g.game_name), setup: g.game_setup ?? "", how_to_play: g.game_how_to_play ?? "",
      variations: g.game_variations ?? "", teaching_points: g.game_teaching_points ?? "",
      image: tidy(g.game_image), images: Array.isArray(g.game_images) ? g.game_images : [],
      video: tidy(g.game_video), codes: g.game_code ?? [], types: g.game_type ?? [], skills: g.game_skill ?? [],
    });
  } catch (e) {
    console.error("game-share", e);
    return json({ error: "Something went wrong" }, 500);
  }
});
