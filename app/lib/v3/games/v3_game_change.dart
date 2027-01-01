// Ask for changes to a game I uploaded (Ken 2027-01-01). The coach who sent
// a game through the upload queue says (types, speaks or photographs) what
// should change; the same queue reworks the text, pictures and animation and
// a push says "Your changes are ready". Up to 3 rounds a game. The version
// before each change is kept, so "Undo changes" puts it back.
//
// Backend (main, migration 20270101121500_game_change_requests.sql):
//   rpc game_change_status(p_game_id)  {allowed, rounds_left, open_id,
//                                       open_status, start_at, can_undo}
//   rpc game_change_request(p_game_id, p_note, p_files)  {id} or {error}
//   rpc game_change_undo(p_game_id)    {ok} or {error}
//   photos go in the plan-uploads bucket under <my user id>/...
import 'package:flutter/material.dart';

import '/backend/supabase/supabase.dart';
import '../game_upload/v3_game_upload_models.dart' show GuPhoto;
import '../game_upload/v3_game_upload_services.dart';
import '../match_report/v3_voice_sheet.dart';
import '../plan_upload/v3_plan_upload_api.dart';
import '../tracking/v3_track.dart';
import '../v3_speech_tidy.dart';
import '../v3_theme.dart';

/// The server's answer for one game.
class GameChangeStatus {
  GameChangeStatus.fromJson(Map j)
      : allowed = j['allowed'] == true,
        roundsLeft = (j['rounds_left'] as num?)?.toInt() ?? 0,
        openId = (j['open_id'] as num?)?.toInt(),
        openStatus = '${j['open_status'] ?? ''}',
        startAt = puMoment(j['start_at']),
        canUndo = j['can_undo'] == true;
  final bool allowed;
  final int roundsLeft;
  final int? openId;
  final String openStatus;
  final DateTime? startAt;
  final bool canUndo;
  bool get open => openId != null;
}

/// The "Ask for changes" card on the game page. Shows nothing unless the
/// signed-in coach sent this game. [onUndone] reloads the game after undo.
class V3GameChangeCard extends StatefulWidget {
  const V3GameChangeCard(
      {super.key,
      required this.gameId,
      required this.gameName,
      this.code,
      required this.onUndone});
  final int gameId;
  final String gameName;
  final String? code;
  final Future<void> Function() onUndone;

  @override
  State<V3GameChangeCard> createState() => _V3GameChangeCardState();
}

class _V3GameChangeCardState extends State<V3GameChangeCard> {
  GameChangeStatus? _s;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await SupaFlow.client
          .rpc('game_change_status', params: {'p_game_id': widget.gameId});
      if (mounted && r is Map) setState(() => _s = GameChangeStatus.fromJson(r));
    } catch (_) {/* no card */}
  }

  void _snack(String text, {bool warn = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(text,
            textAlign: TextAlign.center, style: V3.inter(14, color: V3.bg)),
        backgroundColor: warn ? V3.amber : V3.green));
  }

  Future<String?> _send(String note, List<Map<String, String>> files) async {
    try {
      final r = await SupaFlow.client.rpc('game_change_request', params: {
        'p_game_id': widget.gameId,
        'p_note': note,
        'p_files': files,
      });
      if (r is Map && r['id'] != null) return null;
      return r is Map && r['error'] != null
          ? '${r['error']}'
          : 'Could not send, try again';
    } catch (_) {
      return 'Could not send, try again';
    }
  }

  /// Words (typed or spoken), with [photos] if the coach picked some first.
  Future<void> _ask({List<GuPhoto> photos = const []}) async {
    var sent = false;
    await showV3VoiceSheet(
      context,
      title: 'What should change?',
      subtitle: photos.isEmpty
          ? 'Say what to fix in the text, pictures or animation.'
          : 'Say what the ${photos.length == 1 ? 'photo shows' : 'photos show'} '
              'and what to change.',
      placeholder: 'For example: the runner should go just before half way',
      submitLabel: 'Send changes',
      busyLabel: 'Sending…',
      speechTidy: V3SpeechTidy(V3SpeechContext.drillRevise, code: widget.code),
      onError: (m) => _snack(m, warn: true),
      onSubmit: (text) async {
        if (text.trim().length < 10 && photos.isEmpty) {
          _snack('Say a bit more about what to change', warn: true);
          return false;
        }
        final files = <Map<String, String>>[];
        try {
          const api = V3PlanUploadApi();
          final folder = 'change-${DateTime.now().millisecondsSinceEpoch}';
          for (final (i, ph) in photos.indexed) {
            final path = '${api.userId}/$folder/${i + 1}.jpg';
            await api.upload(path, ph.hires.bytes, ph.hires.mimeType);
            files.add({
              'path': path,
              'name': 'photo-${i + 1}.jpg',
              'mime': ph.hires.mimeType
            });
          }
        } catch (_) {
          _snack('Could not send the photo, try again', warn: true);
          return false;
        }
        final err = await _send(text.trim(), files);
        if (err != null) {
          _snack(err, warn: true);
          return false;
        }
        sent = true;
        return true;
      },
    );
    if (!sent || !mounted) return;
    V3Track.event('game_change_ask',
        {'game_id': widget.gameId, 'photos': photos.length});
    planUploadsChanged.value++;
    _snack("Sent. We'll send a push when your changes are ready.");
    await _load();
  }

  Future<void> _photo() async {
    final camera = await showModalBottomSheet<bool>(
      context: context,
      backgroundColor: V3.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const SizedBox(height: 8),
          ListTile(
              leading: const Icon(Icons.photo_camera_outlined, color: V3.green),
              title: Text('Take a photo', style: V3.inter(17)),
              onTap: () => Navigator.of(ctx).pop(true)),
          ListTile(
              leading: const Icon(Icons.photo_library_outlined, color: V3.green),
              title: Text('Choose photos', style: V3.inter(17)),
              onTap: () => Navigator.of(ctx).pop(false)),
        ]),
      ),
    );
    if (camera == null || !mounted) return;
    List<GuPhoto> photos;
    try {
      photos = await const V3GameUploadServices().pickPhotos(camera: camera, max: 6);
    } catch (_) {
      photos = const [];
    }
    if (photos.isEmpty || !mounted) return;
    await _ask(photos: photos);
  }

  Future<void> _undo() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: V3.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text('Undo the last changes?', style: V3.tight(20)),
        content: Text(
            'The game goes back to how it was before your last changes: '
            'text, pictures and animation.',
            style: V3.inter(16, color: V3.muted, height: 1.45)),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: Text('Cancel', style: V3.inter(16, color: V3.muted))),
          TextButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: Text('Undo',
                  style: V3.inter(16, weight: FontWeight.w700, color: V3.green))),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _busy = true);
    try {
      final r = await SupaFlow.client
          .rpc('game_change_undo', params: {'p_game_id': widget.gameId});
      if (r is Map && r['ok'] == true) {
        V3Track.event('game_change_undo', {'game_id': widget.gameId});
        await widget.onUndone();
        _snack('Changes undone');
      } else {
        _snack(r is Map && r['error'] != null ? '${r['error']}' : 'Could not undo, try again',
            warn: true);
      }
    } catch (_) {
      _snack('Could not undo, try again', warn: true);
    } finally {
      if (mounted) setState(() => _busy = false);
      await _load();
    }
  }

  String _when(DateTime? t) {
    if (t == null) return '';
    final h = t.hour.toString().padLeft(2, '0');
    final m = t.minute.toString().padLeft(2, '0');
    return ' Starts at $h:$m.';
  }

  @override
  Widget build(BuildContext context) {
    final s = _s;
    if (s == null || !s.allowed) return const SizedBox.shrink();
    final building = s.openStatus == 'reading' || s.openStatus == 'building';
    final String sub;
    if (s.open) {
      sub = building
          ? 'Your changes are being made now.'
          : 'Your changes are in the queue.${_when(s.startAt)}';
    } else if (s.roundsLeft > 0) {
      sub = 'We rework the text, pictures and animation. '
          '${s.roundsLeft} of 3 ${s.roundsLeft == 1 ? 'round' : 'rounds'} left.';
    } else {
      sub = 'This game has had 3 rounds of changes. You can still edit it yourself.';
    }
    final canAsk = !s.open && s.roundsLeft > 0;
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Container(
        key: const ValueKey('game-change'),
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
        decoration: BoxDecoration(
            color: V3.card,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: V3.line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Icon(s.open ? Icons.hourglass_top : Icons.auto_fix_high_outlined,
                color: V3.green, size: 20),
            const SizedBox(width: 8),
            Expanded(
                child: Text(s.open ? 'Changes on the way' : 'Ask for changes',
                    style: V3.inter(15, weight: FontWeight.w700))),
          ]),
          const SizedBox(height: 4),
          Text(sub, style: V3.inter(14, color: V3.muted, height: 1.35)),
          if (canAsk) ...[
            const SizedBox(height: 10),
            Row(children: [
              Expanded(
                child: FilledButton.icon(
                  key: const ValueKey('game-change-ask'),
                  onPressed: _busy ? null : () => _ask(),
                  icon: const Icon(Icons.mic_none, size: 18),
                  label: const Text('Say or type'),
                  style: FilledButton.styleFrom(
                      backgroundColor: V3.green,
                      foregroundColor: V3.bg,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      textStyle: V3.inter(15, weight: FontWeight.w700),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12))),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  key: const ValueKey('game-change-photo'),
                  onPressed: _busy ? null : _photo,
                  icon: const Icon(Icons.photo_camera_outlined, size: 18),
                  label: const Text('Photo'),
                  style: OutlinedButton.styleFrom(
                      foregroundColor: V3.green,
                      side: const BorderSide(color: V3.green),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      textStyle: V3.inter(15, weight: FontWeight.w700),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12))),
                ),
              ),
            ]),
          ],
          if (s.canUndo && !s.open)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                key: const ValueKey('game-change-undo'),
                onPressed: _busy ? null : _undo,
                icon: const Icon(Icons.undo, size: 18, color: V3.muted),
                label: Text('Undo last changes',
                    style: V3.inter(14, weight: FontWeight.w600, color: V3.muted)),
                style: TextButton.styleFrom(
                    padding: const EdgeInsets.only(top: 8)),
              ),
            ),
        ]),
      ),
    );
  }
}
