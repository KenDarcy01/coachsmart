// Upload a plan (Ken 2026-12-13): a coach sends photos or a document of a
// session plan; a scheduled Claude thread builds it as a branded CoachSmart
// plan (games drawn and animated) and a push says it's ready to check.
//
// Backend (main, migration 20261213110000_plan_imports.sql):
//   bucket plan-uploads       <user id>/<folder>/<n>.<ext>, own folder only
//   rpc plan_import_teams     teams I coach (+ club, crest, allowed)
//   rpc plan_import_create    queue an upload (limits: 3 a week per coach,
//                             10 per club, 6 files)
//   rpc plan_import_list      my uploads still in play
//   rpc plan_import_get       one upload, its plan and games (check screen)
//   rpc plan_import_cancel / plan_import_save / plan_import_redo
import 'package:flutter/foundation.dart';

import '/backend/supabase/supabase.dart';
import '../session_plan/v3_session_plan_api.dart';

/// Bumped when an upload is sent, cancelled, saved or sent back.
final planUploadsChanged = ValueNotifier<int>(0);

const kPlanUploadBucket = 'plan-uploads';

class PlanUploadTeam {
  const PlanUploadTeam(this.teamId, this.teamName, this.clubId, this.clubName,
      this.crest, this.allowed);
  final int teamId;
  final String teamName;
  final int? clubId;
  final String clubName;
  final String? crest;
  final bool allowed;

  factory PlanUploadTeam.fromJson(Map j) => PlanUploadTeam(
        (j['team_id'] as num).toInt(),
        '${j['team_name'] ?? ''}',
        (j['club_id'] as num?)?.toInt(),
        '${j['club_name'] ?? ''}',
        j['crest'] as String?,
        j['allowed'] == true,
      );
}

/// An event of the team for the optional "Event" row.
class PlanUploadEvent {
  const PlanUploadEvent(this.eventId, this.title, this.start);
  final int eventId;
  final String title;
  final DateTime? start;
}

/// events.event_date_time holds the Irish clock time labelled UTC: read the
/// clock fields as they are.
DateTime? puClock(dynamic v) {
  final d = DateTime.tryParse('${v ?? ''}');
  if (d == null) return null;
  return DateTime(d.year, d.month, d.day, d.hour, d.minute);
}

/// A real moment (timestamptz) in the phone's time.
DateTime? puMoment(dynamic v) => DateTime.tryParse('${v ?? ''}')?.toLocal();

class PlanImport {
  PlanImport.fromJson(Map j)
      : id = (j['id'] as num).toInt(),
        status = '${j['status'] ?? ''}',
        teamName = '${j['team_name'] ?? ''}',
        eventId = (j['event_id'] as num?)?.toInt(),
        eventTitle = '${j['event_title'] ?? ''}',
        eventStart = puClock(j['event_date_time']),
        fileCount = (j['file_count'] as num?)?.toInt() ?? 0,
        files = (j['files'] is List) ? List.of(j['files'] as List) : const [],
        progress = (j['progress'] is Map) ? Map.of(j['progress'] as Map) : {},
        eta = puMoment(j['eta']),
        createdAt = puMoment(j['created_at']),
        readyAt = puMoment(j['ready_at']),
        error = '${j['error'] ?? ''}',
        title = '${j['title'] ?? ''}',
        planId = (j['plan_id'] as num?)?.toInt(),
        redoCount = (j['redo_count'] as num?)?.toInt() ?? 0,
        kind = '${j['kind'] ?? 'plan'}',
        queuePos = (j['queue_pos'] as num?)?.toInt(),
        startAt = puMoment(j['start_at']);

  final int id;
  final String status; // queued reading building ready failed redo
  final String teamName, eventTitle, error, title;
  final int? eventId, planId;
  final DateTime? eventStart, eta, createdAt, readyAt;
  final int fileCount, redoCount;
  final List files;
  final Map progress;

  /// 'plan'; 'games' for a document of games, 'game' for one game (both
  /// sent from Add Game).
  final String kind;

  /// Place in the whole queue (1 = next) and when the run that takes it
  /// starts; only while it waits.
  final int? queuePos;
  final DateTime? startAt;
  bool get isGames => kind != 'plan';
  bool get isOneGame => kind == 'game';

  bool get waiting => const ['queued', 'redo'].contains(status);
  bool get working => const ['reading', 'building'].contains(status);
  bool get ready => status == 'ready';
  bool get failed => status == 'failed';

  /// "2 photos", "1 file".
  String get filesLabel {
    if (fileCount == 0) return 'From your description';
    final photos = files
        .where((f) => '${(f as Map)['mime'] ?? ''}'.startsWith('image/'))
        .length;
    if (photos == fileCount && fileCount > 0) {
      return fileCount == 1 ? '1 photo' : '$fileCount photos';
    }
    return fileCount == 1 ? '1 file' : '$fileCount files';
  }
}

class V3PlanUploadApi {
  const V3PlanUploadApi();

  SupabaseClient get _db => SupaFlow.client;

  String get userId => spUserId();

  Future<List<PlanUploadTeam>> teams() async {
    final r = await _db.rpc('plan_import_teams');
    return [
      for (final j in (r as List? ?? const []))
        PlanUploadTeam.fromJson(j as Map)
    ];
  }

  /// The team's events from today on (and the last two days), soonest first.
  Future<List<PlanUploadEvent>> events(int teamId) async {
    final from = DateTime.now().subtract(const Duration(days: 2));
    final r = await _db
        .from('events')
        .select('event_id, event_title, event_date_time')
        .eq('team_id', teamId)
        .gte('event_date_time',
            '${from.year}-${from.month.toString().padLeft(2, '0')}-${from.day.toString().padLeft(2, '0')}')
        .order('event_date_time')
        .limit(30);
    return [
      for (final j in r)
        PlanUploadEvent((j['event_id'] as num).toInt(),
            '${j['event_title'] ?? ''}', puClock(j['event_date_time']))
    ];
  }

  /// The team an event belongs to.
  Future<int?> eventTeam(int eventId) async {
    final r = await _db
        .from('events')
        .select('team_id')
        .eq('event_id', eventId)
        .maybeSingle();
    return (r?['team_id'] as num?)?.toInt();
  }

  Future<String> upload(String path, Uint8List bytes, String mime) async {
    await _db.storage.from(kPlanUploadBucket).uploadBinary(path, bytes,
        fileOptions: FileOptions(contentType: mime, upsert: true));
    return path;
  }

  /// Returns {id} or {error}.
  Future<Map> create(
      {required int teamId,
      required List<Map<String, String>> files,
      int? eventId,
      String? note,
      String kind = 'plan'}) async {
    final r = await _db.rpc('plan_import_create', params: {
      'p_team_id': teamId,
      'p_files': files,
      'p_event_id': eventId,
      'p_note': note,
      if (kind != 'plan') 'p_kind': kind,
    });
    return r is Map ? r : {'error': 'Something went wrong. Try again.'};
  }

  Future<List<PlanImport>> list() async {
    final r = await _db.rpc('plan_import_list');
    return [
      for (final j in (r as List? ?? const [])) PlanImport.fromJson(j as Map)
    ];
  }

  Future<Map?> get(int id) async {
    final r = await _db.rpc('plan_import_get', params: {'p_id': id});
    return r is Map ? r : null;
  }

  Future<Map> _act(String fn, Map<String, dynamic> params) async {
    final r = await _db.rpc(fn, params: params);
    return r is Map ? r : {'error': 'Something went wrong. Try again.'};
  }

  Future<Map> cancel(int id) => _act('plan_import_cancel', {'p_id': id});
  Future<Map> save(int id) => _act('plan_import_save', {'p_id': id});
  Future<Map> redo(int id, String note) =>
      _act('plan_import_redo', {'p_id': id, 'p_note': note});
}

bool? _allowedCache;

/// Whether "Upload a plan" shows: a team I coach has it switched on (or I
/// have AI features). Cached for the session once it is yes.
Future<bool> planUploadAllowed(
    {V3PlanUploadApi api = const V3PlanUploadApi()}) async {
  if (_allowedCache == true) return true;
  try {
    final t = await api.teams();
    _allowedCache = t.any((x) => x.allowed);
  } catch (_) {
    return false;
  }
  return _allowedCache!;
}
