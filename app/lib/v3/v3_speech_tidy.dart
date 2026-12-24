// Shared AI tidy for every v3 voice panel (Ken 2026-12-12: "all speech
// points work the same"). Each spoken chunk goes to the tidy-speech edge
// function when the coach lets go of the mic; the raw words show at once
// and are swapped for the tidied ones (see showV3VoiceSheet). About €0.0003
// a call (Gemini Flash, thinking off).
import '/backend/supabase/supabase.dart';
import '/v3/tracking/v3_track.dart';

/// What the coach is saying, so the tidy fixes words in context.
enum V3SpeechContext {
  planChange('plan_change'),
  planFocus('plan_focus'),
  drillDescribe('drill_describe'),
  drillRevise('drill_revise'),
  drawingFix('drawing_fix'),
  matchReport('match_report'),
  matchQuestion('match_question'),
  notes('notes'),
  general('general');

  const V3SpeechContext(this.key);
  final String key;
}

/// The settings a voice panel tidies with. [code] is the game/event code
/// when known ("Hurling", "Camogie", "Football"): hurling and camogie never
/// get football words such as "kick". [names] helps spell players' names.
class V3SpeechTidy {
  const V3SpeechTidy(this.context,
      {this.code, this.teamId, this.sportId, this.names = const []});

  final V3SpeechContext context;
  final String? code;
  final int? teamId;

  /// 1 GAA, 2 soccer, 3 rugby; null lets the server use the team's club.
  final int? sportId;
  final List<String> names;

  /// Tests set this to answer without the network; null uses the edge
  /// function.
  static Future<String?> Function(String spoken, V3SpeechTidy tidy)? override;

  /// The tidied words, or null to keep them as heard (no network, signed
  /// out, error).
  Future<String?> call(String spoken) async {
    final words = spoken.trim();
    if (words.isEmpty) return null;
    final o = override;
    if (o != null) return o(words, this);
    try {
      V3Track.feature('tidy-speech', context.key);
      final res = await SupaFlow.client.functions.invoke('tidy-speech', body: {
        'transcript': words,
        'context': context.key,
        if (code != null && code!.trim().isNotEmpty) 'code': code!.trim(),
        if (teamId != null) 'team_id': teamId,
        if (sportId != null) 'sport': sportId,
        if (names.isNotEmpty) 'names': names,
      });
      final d = res.data;
      final t = d is Map ? d['interpreted'] : null;
      return t is String && t.trim().isNotEmpty ? t.trim() : null;
    } catch (_) {
      return null;
    }
  }
}
