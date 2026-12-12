// "Download video" for animated drills (Ken 2026-12-12).
// The MP4s are made in advance (GitHub job, tools/drills-kit/videos-job.js on main) in the
// coach's default club colours, so this is instant: the drill-video edge function hands back a
// signed link, the app fetches the file and opens the share tray (desktop: downloads).
// When the club's video is not made yet, the function queues it and the coach gets a push
// "Your drill video is ready" (tap opens the game, see register_background_message_handler).
// Club games: only that club's coaches (checked by the function).
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import '/backend/supabase/supabase.dart';
import '../tracking/v3_track.dart';
import '../v3_share.dart';
import '../v3_theme.dart';
import 'v3_game_models.dart';

/// Gets the game's video and shares / downloads it. Returns when done.
Future<void> downloadDrillVideo(BuildContext context, V3Game g) async {
  V3Track.event('drill_video_download', {'game_id': g.gameId});
  try {
    final res = await SupaFlow.client.functions
        .invoke('drill-video', body: {'game': g.gameId});
    final data = res.data is Map ? res.data as Map : const {};
    if (data['queued'] == true) {
      V3Track.event('drill_video_queued', {'game_id': g.gameId});
      if (context.mounted) await _queuedSheet(context);
      return;
    }
    final url = '${data['url'] ?? ''}';
    if (url.isEmpty) throw '${data['error'] ?? 'No video'}';
    final file = await http.get(Uri.parse(url));
    if (file.statusCode != 200) throw 'HTTP ${file.statusCode}';
    if (!context.mounted) return;
    await V3Share.file(context, file.bodyBytes,
        name: '${data['name'] ?? 'drill.mp4'}',
        mimeType: 'video/mp4',
        title: g.name);
  } on FunctionException catch (e) {
    final d = e.details;
    final msg = d is Map && d['error'] != null
        ? '${d['error']}'
        : 'Could not get the video';
    if (context.mounted) _warn(context, msg);
  } catch (_) {
    if (context.mounted) _warn(context, 'Could not get the video. Try again.');
  }
}

void _warn(BuildContext context, String text) {
  final m = ScaffoldMessenger.maybeOf(context);
  if (m == null) return;
  m.hideCurrentSnackBar();
  m.showSnackBar(SnackBar(
      content: Text(text,
          textAlign: TextAlign.center, style: V3.inter(15, color: V3.bg)),
      backgroundColor: V3.amber));
}

Future<void> _queuedSheet(BuildContext context) => showModalBottomSheet<void>(
      context: context,
      backgroundColor: V3.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (sheet) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
          child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Icon(Icons.movie_creation_outlined,
                    color: V3.green, size: 36),
                const SizedBox(height: 10),
                Text('Making your video',
                    textAlign: TextAlign.center, style: V3.tight(20)),
                const SizedBox(height: 8),
                Text(
                    'This drill\'s video in your club colours isn\'t ready yet. '
                    'We\'re making it now and will send you a notification when '
                    'it\'s ready, usually within the hour. You can close the app.',
                    textAlign: TextAlign.center,
                    style: V3.inter(15, color: V3.muted)),
                const SizedBox(height: 18),
                SizedBox(
                  height: 50,
                  child: FilledButton(
                    style: FilledButton.styleFrom(
                        backgroundColor: V3.green,
                        foregroundColor: V3.bg,
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14))),
                    onPressed: () => Navigator.of(sheet).pop(),
                    child: Text('OK',
                        style: V3.inter(17,
                            weight: FontWeight.w700, color: V3.bg)),
                  ),
                ),
              ]),
        ),
      ),
    );
