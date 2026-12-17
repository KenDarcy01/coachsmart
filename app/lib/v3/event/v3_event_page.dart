// v3 Event details. Same data as the FlutterFlow page (get_user_event_details)
// in layout A of /mnt/project-files/coachsmart/app-v3/event-details-redesign/
// (Ken, 2026-11-12): replies, opposition card, Meet / Venue tiles, one banner
// per extra (cancelled, pay, payments summary, car pool), teams and tools by
// role (Parent, FLO, Coach, Admin), details, then teams and attendance. Admin actions sit
// behind the three-dot Manage sheet.
import 'dart:async';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '/auth/supabase_auth/auth_util.dart';
import '/backend/api_requests/api_calls.dart';
import '/backend/schema/structs/index.dart';
import '/backend/supabase/supabase.dart';
import '/custom_code/actions/index.dart' as actions;
import '/flutter_flow/flutter_flow_util.dart';
import '/index.dart';
import '../home/v3_home_data.dart';
import '../session_plan/v3_plan_view_page.dart';
import '../session_plan/v3_session_plan_api.dart' show spPlansChanged;
import '../lineup/v3_lineup_api.dart' show fetchPublishedSquads;
import '../lineup/v3_lineup_models.dart' show LineupSquad;
import '../matches/v3_matches_models.dart' show LiveMatchData, isLivePhase;
import '../v3_crest_image.dart';
import '../v3_open_location.dart';
import '../v3_theme.dart';
import '../sponsors/v3_sponsors.dart';
import 'v3_event_notify_sheet.dart';
import 'v3_event_teams.dart';
import 'v3_reminder_sheet.dart';
import 'v3_series_scope.dart';
import '/v3/sport/v3_sport.dart';
import '/v3/sport/v3_team_gender.dart';
import '/v3/tracking/v3_track.dart';
import '/v3/v3_event_time.dart';

/// Number of users a reminder went to. `populate_event_notifications`
/// returns one row `{"notifications_created": n}`, n being one notification
/// per user (a parent with two children counts once).
int reminderCount(dynamic body) {
  dynamic row = body;
  if (row is List) row = row.isEmpty ? null : row.first;
  if (row is Map) row = row['notifications_created'];
  if (row is int) return row;
  if (row is num) return row.toInt();
  return int.tryParse('$row') ?? 0;
}

String reminderMessage(int n) {
  if (n <= 0) return 'No reminder needed. Everyone has already replied.';
  if (n == 1) return 'Reminder sent to 1 person';
  return 'Reminder sent to $n people';
}

/// Live on the event page (Ken, 2026-11-14): only while a scorer is running
/// the match. A squad counts as live in play or at half time, and only
/// within 4 hours of throw-in, so a timer nobody stopped doesn't stay live.
bool matchIsLive(LiveMatchData d, DateTime now) {
  if (d.hasError) return false;
  bool fresh(DateTime? at) =>
      at == null || now.difference(at) < const Duration(hours: 4);
  if (d.squads.isNotEmpty) {
    return d.squads.any((s) => isLivePhase(s.phase) && fresh(s.kickedOffAt));
  }
  return isLivePhase(d.phase);
}

/// A club with its crest, for the opposition card.
typedef CrestClub = ({int id, String name, String crest});

/// The crest of the club named in [opposition] ("Raheny", "Raheny GAA B",
/// "Kilmacud Crokes 2"), matched on the club's name without GAA / CLG /
/// FC / Rugby. Skips our own club, so internal games fall back. Empty when
/// nothing matches.
String opponentCrest(String opposition, List<CrestClub> clubs, int ownClubId) {
  String norm(String v) {
    final t = v
        .toLowerCase()
        .replaceAll("'", '')
        .replaceAll(RegExp(r'[^a-z0-9]+'), ' ')
        .trim();
    return ' $t ';
  }

  final opp = norm(opposition);
  var best = '';
  var bestLen = 0;
  for (final c in clubs) {
    if (c.id == ownClubId || c.crest.isEmpty) continue;
    final key = norm(c.name)
        .replaceAll(
            RegExp(r' (gaa|clg|gfc|hc|fc|afc|rfc|rugby|camogie|lgfa) '), ' ')
        .trim();
    if (key.length < 4) continue; // "GAA", "Soccer" test clubs
    if (opp.startsWith(' $key ') && key.length > bestLen) {
      best = c.crest;
      bestLen = key.length;
    }
  }
  return best;
}

// Clubs and crests, loaded once per app run.
List<CrestClub>? _crestClubs;
Future<List<CrestClub>> _loadCrestClubs() async {
  final cached = _crestClubs;
  if (cached != null) return cached;
  final rows =
      await SupaFlow.client.from('clubs').select('club_id,club_name,crest');
  return _crestClubs = [
    for (final r in rows)
      (
        id: (r['club_id'] as num?)?.toInt() ?? 0,
        name: '${r['club_name'] ?? ''}',
        crest: '${r['crest'] ?? ''}'
      )
  ];
}

class V3EventPage extends StatefulWidget {
  const V3EventPage(
      {super.key, required this.eventID, this.fromSearch, this.testData});

  final int? eventID;
  final bool? fromSearch;

  /// Widget tests pass the RPC result here instead of calling Supabase.
  @visibleForTesting
  final Map<String, dynamic>? testData;

  // Same route as the FlutterFlow page so every existing pushNamed lands here.
  static String routeName = 'EventDetails';
  static String routePath = 'eventDetails';

  @override
  State<V3EventPage> createState() => _V3EventPageState();
}

class _V3EventPageState extends State<V3EventPage> {
  UserEventDetailsStruct? _ev;
  // Fields the RPC returns that the exported struct doesn't carry yet.
  Map<String, dynamic> _raw = {};
  DateTime? _clock2;
  bool _loading = true;
  String? _error;
  // member id -> the reply being saved, so only the tapped button spins.
  final Map<int, int> _busy = {};
  bool _paying = false;
  bool _teamAllowsLineup = false;
  // Opposition card crest: theirs when the name matches a club we know,
  // otherwise ours (Ken, 2026-11-13).
  String _oppCrest = '';
  // A scorer is running this match now: the red LIVE bar and the Watch
  // live pill show; otherwise there is no Live anywhere (Ken, 2026-11-14).
  bool _live = false;
  Timer? _liveTimer;
  // Bumped on every load so pull to refresh reloads the teams card too.
  int _teamsTick = 0;
  // Car pool summary for the green strip: open lifts and free seats.
  int? _lifts;
  int _seatsFree = 0;
  bool _reminding = false;

  int get _eventId => widget.eventID ?? 0;
  bool get _fromSearch => widget.fromSearch ?? false;

  @override
  void initState() {
    super.initState();
    _load();
    _loadSponsorHidden();
    // A plan saved, attached or removed anywhere updates View plan.
    spPlansChanged.addListener(_loadPlan);
  }

  @override
  void dispose() {
    spPlansChanged.removeListener(_loadPlan);
    _liveTimer?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    if (widget.testData != null) {
      setState(() {
        _ev = UserEventDetailsStruct.maybeFromMap(widget.testData);
        _raw = widget.testData!;
        _live = widget.testData!['live'] == true;
        _loading = false;
      });
      return;
    }
    try {
      final r = await GetUserEventDetailsCall.call(
        pEventId: _eventId,
        pUserId: currentUserUid,
        supabaseJWTtoken: currentJwtToken,
      );
      final ev = UserEventDetailsStruct.maybeFromMap(r.jsonBody);
      if (ev == null || ev.eventId == 0) {
        setState(() {
          _loading = false;
          _error = 'This event could not be loaded.';
        });
        return;
      }
      FFAppState().userEventDetails = ev;
      setState(() {
        _ev = ev;
        _teamsTick++;
        _raw = r.jsonBody is Map ? Map<String, dynamic>.from(r.jsonBody) : {};
        _loading = false;
        _error = null;
      });
      _loadClock2();
      _loadTeamFlags(ev.teamId);
      _sponsorsAndTrack(ev);
      _loadPlan();
      _loadLive();
      if (ev.carPoolingEnabled) _loadCarPools();
    } catch (e) {
      setState(() {
        _loading = false;
        _error = 'This event could not be loaded.';
      });
    }
  }

  Future<void> _loadClock2() async {
    try {
      final rows = await SupaFlow.client
          .from('events')
          .select('event_date_time_2')
          .eq('event_id', _eventId)
          .limit(1);
      final t =
          rows.isEmpty ? null : v3EventClock(rows.first['event_date_time_2']);
      if (t != null && mounted) setState(() => _clock2 = t);
    } catch (_) {}
  }

  Future<void> _loadLive() async {
    if (!_isMatch || _cancelled || widget.testData != null) return;
    try {
      final r = await SupaFlow.client
          .rpc('get_live_match_v2', params: {'p_event_id': _eventId});
      final live = matchIsLive(
          LiveMatchData.fromJson(r is Map ? r : const {}), DateTime.now());
      if (mounted && live != _live) setState(() => _live = live);
    } catch (_) {}
    // Check again while the page is open, so the bar comes and goes.
    _liveTimer ??= Timer.periodic(const Duration(seconds: 60), (_) {
      if (mounted) _loadLive();
    });
  }

  void _openLive() => Navigator.of(context).push(MaterialPageRoute(
      settings: const RouteSettings(name: 'V3MatchLivePage'),
      builder: (_) => V3MatchLivePage(eventId: _eventId)));

  // The session's plan, for View plan (coaches and admins) and the
  // Create / Edit plan label (admins). Matches have no plan tools.
  String? _planId;

  Future<void> _loadPlan() async {
    if (_ev == null || _isMatch || _role < 30 || widget.testData != null) {
      return;
    }
    final id = await spEventPlanId(_eventId);
    if (mounted) setState(() => _planId = id);
  }

  Future<void> _editPlan() async {
    await openCoachingEventPlan(context, _eventId);
    _loadPlan();
  }

  Future<void> _loadCarPools() async {
    try {
      final r = await GetEventCarPoolsCall.call(
          pEventId: _eventId,
          pUserId: currentUserUid,
          supabaseJWTtoken: currentJwtToken);
      final body = r.jsonBody;
      final pools = body is Map && body['car_pools'] is List
          ? body['car_pools'] as List
          : const [];
      var free = 0;
      for (final p in pools) {
        if (p is Map && p['free_seats'] is num) {
          free += (p['free_seats'] as num).toInt();
        }
      }
      if (mounted) {
        setState(() {
          _lifts = pools.length;
          _seatsFree = free;
        });
      }
    } catch (_) {}
  }

  // Team feature switches that gate the Lineup and Session plan tools.
  Future<void> _loadTeamFlags(int teamId) async {
    try {
      final row = await SupaFlow.client
          .from('teams')
          .select('allow_lineup,club_id,team_female')
          .eq('team_id', teamId)
          .maybeSingle();
      if (!mounted || row == null) return;
      V3TeamGender.remember(teamId, row['team_female']);
      setState(() {
        _teamAllowsLineup = row['allow_lineup'] == true;
      });
      final opp = _ev?.opposition.trim() ?? '';
      if (!_isMatch || opp.isEmpty) return;
      final own = (row['club_id'] as num?)?.toInt() ?? 0;
      final clubs = await _loadCrestClubs();
      var crest = opponentCrest(opp, clubs, own);
      if (crest.isEmpty) {
        for (final c in clubs) {
          if (c.id == own) crest = c.crest;
        }
      }
      if (mounted) setState(() => _oppCrest = crest);
    } catch (_) {}
  }

  // ---------------------------------------------------------------- derived

  DateTime? get _when {
    final e = _ev;
    if (e == null) return null;
    // event_date_time_2 holds the Irish clock time with no zone (Ken,
    // 2026-12-14); the formatted text is the same clock time.
    if (_clock2 != null) return _clock2;
    try {
      return v3EventClock(DateFormat("EEEE, dd MMMM, yyyy 'at' HH:mm", 'en_US')
          .parseUtc(e.eventDateTimeFormatted));
    } catch (_) {
      return null;
    }
  }

  String get _status => (_raw['event_status'] ?? '').toString();
  String get _squadName => (_raw['squad_name'] ?? '').toString();
  bool get _cancelled => _status == 'cancelled';
  bool get _isMatch => (_ev?.eventType ?? '').toLowerCase() == 'match';
  int get _role => _ev?.userHighestRoleLevel ?? 0;
  bool get _admin => _role >= 100;
  List<TeamMembersStruct> get _members => _ev?.teamMembers ?? const [];
  List<TeamMembersStruct> get _owing => _members
      .where((m) =>
          m.roleLevel == 10 &&
          m.responseId == 3 &&
          m.memberPaymentStatus != 'confirmed')
      .toList();
  // Nothing to pay on a cancelled event. Past events keep the button: the
  // payment reminder is often sent after the session.
  bool get _showPay =>
      (_ev?.paymentRequired ?? false) && !_cancelled && _owing.isNotEmpty;
  bool get _showReplyBlock =>
      (_ev?.requestAttendance ?? false) &&
      !_fromSearch &&
      !_cancelled &&
      _members.isNotEmpty;

  // "€10" for whole euros, "€7.50" otherwise.
  String _euro(int cents) => cents % 100 == 0
      ? '€${cents ~/ 100}'
      : '€${(cents / 100).toStringAsFixed(2)}';

  // ---------------------------------------------------------------- actions

  Future<void> _reply(TeamMembersStruct m, int responseId) async {
    if (m.responseId == responseId) return;
    setState(() => _busy[m.memberId] = responseId);
    try {
      final row = await EventAttendanceTable().insert({
        'event_id': _eventId,
        'member_id': m.memberId,
        'response_id': responseId,
      });
      V3Track.attendance(_eventId, responseId, 'event');
      await NotifyAdminsAttendanceChangeCall.call(
        supabaseJWTtoken: currentJwtToken,
        pMemberIdParam: m.memberId,
        pEventIdParam: _eventId,
        pResponseId: responseId,
        pAttendanceId: row.attendanceId,
      );
      await _load();
    } catch (_) {
      _snack('Could not save the reply. Please try again.', warn: true);
    } finally {
      if (mounted) setState(() => _busy.remove(m.memberId));
    }
  }

  // Same flow as the FlutterFlow page: create the Stripe checkout session for
  // every attending player who hasn't paid, then open the checkout page.
  String get _returnBase =>
      kIsWeb ? Uri.base.origin : 'https://my.coachsmart.app';

  Future<void> _pay() async {
    final e = _ev!;
    final owing = _owing;
    if (owing.isEmpty) {
      _snack('All payments for this event are already made.');
      return;
    }
    setState(() => _paying = true);
    try {
      final token = await actions.fetchSupabaseAccessToken();
      final r = await CreateCheckoutSessionVersionTwoCall.call(
        supabaseAccessToken: token,
        appEventID: _eventId,
        appUserID: currentUserUid,
        productName: e.eventTitle,
        amount: e.paymentAmount * owing.length,
        // On the web the Stripe return lands back on this same site; the
        // apps keep the my.coachsmart.app links they are registered for.
        appSuccessUrl: '$_returnBase/checkoutSuccess',
        appCancelUrl: '$_returnBase/checkoutFailed',
        memberIdsList: owing.map((m) => m.memberId).toList(),
        unitPrice: e.paymentAmount,
      );
      final url = StripeCheckoutStruct.maybeFromMap(r.jsonBody)?.checkoutUrl;
      if (r.statusCode == 409) {
        // Someone else (the other parent) has paid since the page loaded.
        _snack('This has already been paid.');
        await _load();
        return;
      }
      if (url == null || url.isEmpty) {
        _snack('Could not start the payment. Please try again.', warn: true);
        return;
      }
      if (!mounted) return;
      // The server sets the price and leaves out anyone already paid for, so
      // the summary uses what it sent back when it says.
      final body = r.jsonBody is Map ? r.jsonBody as Map : const {};
      final ids = body['memberIds'] is List
          ? (body['memberIds'] as List).map((v) => '$v').toSet()
          : null;
      final paying = ids == null
          ? owing
          : owing.where((m) => ids.contains('${m.memberId}')).toList();
      final unit = body['unitPrice'] is num
          ? (body['unitPrice'] as num).toInt()
          : e.paymentAmount;
      await context.pushNamed(
        'Checkout',
        queryParameters: {
          'paramEventId': serializeParam(_eventId, ParamType.int),
          'paramNumPayments': serializeParam(paying.length, ParamType.int),
          'paramPaymentAmount': serializeParam(unit, ParamType.int),
          'paramCheckoutUrl': serializeParam(url, ParamType.String),
          'paramPayingMembers': serializeParam(
              paying.map((m) => m.toMap()).toList(), ParamType.JSON,
              isList: true),
        }.withoutNulls,
      );
      await _load();
    } catch (_) {
      _snack('Could not start the payment. Please try again.', warn: true);
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  Future<void> _open(String route, Map<String, String?> params) async {
    await context.pushNamed(route, queryParameters: params.withoutNulls);
    _load();
  }

  Map<String, String?> _matchParams() => {
        'eventId': serializeParam(_eventId, ParamType.int),
        'teamId': serializeParam(_ev?.teamId, ParamType.int),
        'currentAuthToken': serializeParam(currentJwtToken, ParamType.String),
      };

  void _openAttendees(int responseId) {
    _open('AttendeeList', {
      'eventID': serializeParam(_eventId, ParamType.int),
      'responseID': serializeParam(responseId, ParamType.int),
    });
  }

  /// Lineup (Ken, 2026-11-09): on the event page, not in the squad cards.
  /// The team selector works from the published match day squads, so ask
  /// for those first. Only squads with players published for this event
  /// are offered; with more than one ask which, and the lineup page shows
  /// a tab per squad to switch between (Ken, 2026-11-12).
  Future<void> _openLineup() async {
    final e = _ev!;
    try {
      final published = await MatchSquadsTable()
          .queryRows(queryFn: (q) => q.eq('event_id', _eventId).limit(1));
      if (!mounted) return;
      if (published.isEmpty) {
        _snack('Publish the match day squads first (Attending list).',
            warn: true);
        return;
      }
      var squadId = e.squadId;
      var squads = const <LineupSquad>[];
      if (squadId == 0) {
        squads = await fetchPublishedSquads(_eventId);
        if (!mounted) return;
        if (squads.length == 1) {
          squadId = squads.first.id;
        } else if (squads.length > 1) {
          final picked = await showModalBottomSheet<int>(
            context: context,
            backgroundColor: V3.card,
            shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
            builder: (ctx) => SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
                child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Center(
                          child: Container(
                              width: 40,
                              height: 5,
                              decoration: BoxDecoration(
                                  color: V3.barGrey,
                                  borderRadius: BorderRadius.circular(3)))),
                      const SizedBox(height: 14),
                      Text('Lineup for which squad?', style: V3.tight(20)),
                      const SizedBox(height: 2),
                      Text('Go back and pick again to see another squad.',
                          style: V3.inter(14, color: V3.muted)),
                      const SizedBox(height: 6),
                      for (final s in squads)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: ClipOval(
                              child: s.image.isNotEmpty
                                  ? Image.network(s.image,
                                      width: 30, height: 30, fit: BoxFit.cover)
                                  : Container(
                                      width: 30, height: 30, color: V3.green)),
                          title: Text(s.name,
                              style: V3.inter(17, weight: FontWeight.w500)),
                          onTap: () => Navigator.pop(ctx, s.id),
                        ),
                    ]),
              ),
            ),
          );
          if (picked == null || !mounted) return;
          squadId = picked;
        }
      }
      if (!mounted) return;
      await Navigator.of(context).push(MaterialPageRoute(
          settings: const RouteSettings(name: 'V3LineupPage'),
          builder: (_) => V3LineupPage(
              eventId: _eventId, teamId: e.teamId, squadId: squadId)));
    } catch (_) {
      _snack('Could not open the lineup. Please try again.', warn: true);
    }
  }

  Future<void> _setFlag(String column, bool value) async {
    try {
      await EventsTable().update(
        data: {column: value},
        matchingRows: (rows) => rows.eq('event_id', _eventId),
      );
      await _load();
    } catch (_) {
      _snack('Could not save that setting.', warn: true);
    }
  }

  Future<void> _sendReminder() async {
    try {
      final r = await PopulateEventNotificationsCall.call(
        supabaseJWTtoken: currentJwtToken,
        pEventIdParam: _eventId,
        pRoleLevel: 10,
        pRoleGrade: 10,
      );
      if (!r.succeeded) {
        _snack('Could not send the reminder.', warn: true);
        return;
      }
      final n = reminderCount(r.jsonBody);
      V3Track.event('reminder_sent', {'count': n});
      _snack(reminderMessage(n));
    } catch (_) {
      _snack('Could not send the reminder.', warn: true);
    }
  }

  // Cancel, reinstate or delete. For a repeating series the admin picks
  // "just this event" or "this and later events" (Ken, 2026-11-09); the
  // set_event_series_status RPC writes events.status and
  // event_attendance.status like the FlutterFlow edit page did.
  // Cancel or delete through the "Tell the team" sheet (Ken, 2026-11-12):
  // the series choice, who would be told and the action in one step.
  Future<void> _cancelOrDelete(EventAction a) async {
    final e = _ev;
    if (e == null) return;
    final later = await _seriesLater();
    if (!mounted) return;
    final t = _when;
    final pick = await showEventActionSheet(context,
        action: a,
        title: e.eventTitle,
        when: t == null ? '' : notifyWhen(t),
        venue: e.locationName,
        eventId: _eventId,
        later: later);
    if (pick == null) return;
    final n = await _setStatus(
        a == EventAction.cancel ? 'cancelled' : 'deleted',
        scope: pick.scope);
    if (n == 0) return;
    try {
      final told = await notifyEventChange(_eventId, a,
          note: pick.note, events: n, tell: pick.tell);
      V3Track.event('event_change_notify',
          {'kind': a.name, 'tell': pick.tell, 'told': told});
      if (pick.tell) {
        _snack(told == 1 ? '1 person told' : '$told people told');
      }
    } catch (_) {
      if (pick.tell) _snack('Could not tell the team.', warn: true);
    }
  }

  /// Returns how many events changed (0 when it failed or was dismissed).
  Future<int> _setStatus(String status, {String? scope}) async {
    try {
      if (scope != null) {
        return await _applyStatus(status, scope);
      }
      scope = 'one';
      final later = await _seriesLater();
      if (later > 1 && mounted) {
        final pick = await askSeriesScope(context,
            action: status == 'active'
                ? 'Reinstate'
                : status == 'cancelled'
                    ? 'Cancel'
                    : 'Delete',
            later: later);
        if (pick == null) return 0;
        scope = pick;
      }
      return await _applyStatus(status, scope);
    } catch (_) {
      _snack('Could not update the event.', warn: true);
      return 0;
    }
  }

  Future<int> _applyStatus(String status, String scope) async {
    try {
      V3Track.event('event_status_set', {'status': status, 'scope': scope});
      final res = await SupaFlow.client.rpc('set_event_series_status', params: {
        'p_event_id': _eventId,
        'p_scope': scope,
        'p_status': status,
      });
      final map = res is Map ? res : <String, dynamic>{};
      if (map['success'] != true) {
        _snack((map['message'] ?? 'Could not update the event.').toString(),
            warn: true);
        return 0;
      }
      final n = (map['events_updated'] as num?)?.toInt() ?? 1;
      if (status == 'deleted') {
        if (mounted) _back();
        return n;
      }
      await _load();
      return n;
    } catch (_) {
      _snack('Could not update the event.', warn: true);
      return 0;
    }
  }

  /// How many events of this one's series are on or after it (0 = none).
  Future<int> _seriesLater() async {
    try {
      final r = await GetUserEventEditDetailCall.call(
          pUserId: currentUserUid,
          pEventId: _eventId,
          supabaseJWTtoken: currentJwtToken);
      final cur =
          r.jsonBody is Map ? (r.jsonBody as Map)['current_event'] : null;
      if (cur is Map && cur['series_id'] != null) {
        return (cur['series_later'] as num?)?.toInt() ?? 0;
      }
    } catch (_) {}
    return 0;
  }

  // Messages are centred (Ken, 2026-11-09).
  void _snack(String text, {bool warn = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(text,
            textAlign: TextAlign.center, style: V3.inter(14, color: V3.bg)),
        backgroundColor: warn ? V3.amber : V3.green));
  }

  void _back() {
    if (Navigator.of(context).canPop()) {
      context.pop();
    } else {
      context.goNamed(V3HomePage.routeName);
    }
  }

  // ------------------------------------------------------------------ build

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: V3.bg,
      appBar: AppBar(
        backgroundColor: V3.bg,
        elevation: 0,
        automaticallyImplyLeading: false,
        leading: IconButton(
          icon: const Icon(Icons.chevron_left, color: V3.green, size: 40),
          onPressed: _back,
        ),
        centerTitle: true,
        title: Text(_ev?.eventTitle ?? _homeEvent?.eventTitle ?? '',
            maxLines: 1, overflow: TextOverflow.ellipsis, style: V3.tight(17)),
        actions: [
          if (_admin && _ev != null)
            IconButton(
              icon: const Icon(Icons.more_vert, color: V3.green, size: 26),
              onPressed: _showManage,
            ),
        ],
      ),
      body: _withFloatingSponsor(_loading
          ? _loadingBody()
          : _error != null
              ? Center(
                  child: Text(_error!, style: V3.inter(15, color: V3.muted)))
              : RefreshIndicator(
                  color: V3.green,
                  backgroundColor: V3.card,
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 40),
                    children: [
                      // No header block: the title is in the app bar and
                      // the date and team sit in Details (Ken, 2026-11-08).
                      // Replying is why most people open an event, so the
                      // reply rows come first (Ken, 2026-11-07).
                      const SizedBox(height: 4),
                      // No "Your reply" heading: the name buttons speak for
                      // themselves (Ken, 2026-11-09).
                      // Layout A (Ken, 2026-11-12): replies, the
                      // opposition, Meet and Venue, one banner per extra,
                      // tools, details, then teams and attendance.
                      if (_live && !_cancelled) _liveBar(),
                      if (_cancelled) _cancelBanner(),
                      // Sponsor first, above the reply row (Ken,
                      // 2026-11-25).
                      if (_showReplyBlock) ...[
                        _replyCard(),
                        const SizedBox(height: 10),
                      ],
                      if (_isMatch && _ev!.opposition.trim().isNotEmpty)
                        _oppositionCard(),
                      _tiles(),
                      if (_showPay) _payBanner(),
                      if (_admin && _ev!.paymentRequired && !_cancelled)
                        _paidSummaryBanner(),
                      if (_ev!.carPoolingEnabled && !_cancelled) _carPoolBar(),
                      if (_tools().isNotEmpty && !_cancelled) _toolsRow(),
                      // Details above teams and attendance (Ken,
                      // 2026-11-12).
                      _section('Details'),
                      _details(),
                      const SizedBox(height: 10),
                      // Published teams (Ken, 2026-11-12), by role.
                      if (widget.testData == null ||
                          widget.testData!['teams'] is Map)
                        V3EventTeamsCard(
                            key: ValueKey('teams-$_teamsTick'),
                            eventId: _eventId,
                            role: _role,
                            onEdit: () => _openAttendees(3),
                            onSnack: _snack,
                            testData: widget.testData?['teams']
                                as Map<String, dynamic>?),
                      if (_role >= 20 && _ev!.requestAttendance) ...[
                        _section('Attendance'),
                        _attendance(),
                      ],
                      // Room so the floating sponsor never covers the
                      // last card.
                      if (_floatingSponsors().isNotEmpty)
                        const SizedBox(height: 120),
                    ],
                  ),
                )),
    );
  }

  // The home list already knows this event, so show its title, team and
  // time at once and let the details fill in (Ken, 2026-11-07: opening an
  // event felt slow).
  EventsStruct? get _homeEvent {
    for (final e in FFAppState().homePageEvents.events) {
      if (e.eventId == _eventId) return e;
    }
    return null;
  }

  Widget _loadingBody() => const Padding(
        padding: EdgeInsets.only(top: 80),
        child: Center(
            child: SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(
                    strokeWidth: 2.5, color: V3.green))),
      );

  // Sponsors for the card, then one event_viewed per page open with the team
  // and club ids so reach can be read per team in GA4 (2026-11-25).
  bool _viewTracked = false;
  Future<void> _sponsorsAndTrack(UserEventDetailsStruct ev) async {
    await V3Sponsors.load();
    if (!mounted) return;
    setState(() {});
    if (_viewTracked) return;
    _viewTracked = true;
    V3Track.event('event_viewed', {
      'event_id': ev.eventId,
      'team_id': ev.teamId,
      'club_id': V3Sponsors.clubOfTeam(ev.teamId),
      'event_type': ev.eventType,
    });
  }

  // Team sponsors float over the bottom of the page at 55%, with an X that
  // hides them until tomorrow (Ken 2026-12-17: replaces the top card).
  static const _hideKey = 'v3_event_sponsor_hidden_day';
  bool _sponsorHidden = false;

  static String _today() {
    final d = DateTime.now();
    return '${d.year}-${d.month}-${d.day}';
  }

  Future<void> _loadSponsorHidden() async {
    try {
      final p = await SharedPreferences.getInstance();
      final hidden = p.getString(_hideKey) == _today();
      if (mounted && hidden != _sponsorHidden) {
        setState(() => _sponsorHidden = hidden);
      }
    } catch (_) {}
  }

  Future<void> _hideSponsor() async {
    setState(() => _sponsorHidden = true);
    V3Track.event('sponsor_float_closed', {'event_id': _eventId});
    try {
      final p = await SharedPreferences.getInstance();
      await p.setString(_hideKey, _today());
    } catch (_) {}
  }

  List<V3Sponsor> _floatingSponsors() {
    final e = _ev;
    // Shown whatever the event's status, cancelled too (Ken 2026-11-28).
    if (e == null || _sponsorHidden) return const [];
    // Team sponsor only; no club partner here (Ken 2026-11-28).
    return V3Sponsors.teamOnlyAll(e.teamId, V3SponsorPlace.event);
  }

  Widget _withFloatingSponsor(Widget body) {
    final xs = _floatingSponsors();
    if (xs.isEmpty || _loading || _error != null) return body;
    return Stack(children: [
      Positioned.fill(child: body),
      Positioned(
        left: 14,
        right: 14,
        bottom: 14 + MediaQuery.paddingOf(context).bottom,
        child: Stack(clipBehavior: Clip.none, children: [
          Opacity(
            opacity: 0.55,
            child: V3SponsorCarousel(
                key: ValueKey('sponsor-$_eventId'),
                sponsors: xs,
                place: V3SponsorPlace.event,
                eventId: _eventId,
                teamId: _ev!.teamId),
          ),
          Positioned(
            top: -6,
            right: -6,
            child: Semantics(
              button: true,
              label: 'Hide sponsor for today',
              child: GestureDetector(
                key: const ValueKey('sponsor-float-close'),
                onTap: _hideSponsor,
                child: Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.6),
                    shape: BoxShape.circle,
                    border:
                        Border.all(color: Colors.white.withValues(alpha: 0.25)),
                  ),
                  child: const Icon(Icons.close, size: 16, color: V3.text),
                ),
              ),
            ),
          ),
        ]),
      ),
    ]);
  }

  Widget _section(String text) => Padding(
        padding: const EdgeInsets.only(top: 16, bottom: 8),
        child: Text(text.toUpperCase(),
            style: V3.inter(13,
                weight: FontWeight.w700, color: V3.green, letterSpacing: .8)),
      );

  // Full-width red bar at the very top while the match is live.
  Widget _liveBar() => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: GestureDetector(
          onTap: _openLive,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
            decoration: BoxDecoration(
                color: V3.red,
                borderRadius: BorderRadius.circular(14),
                boxShadow: [
                  BoxShadow(
                      color: V3.red.withValues(alpha: .35),
                      blurRadius: 18,
                      offset: const Offset(0, 4))
                ]),
            child: Row(children: [
              Container(
                width: 18,
                height: 18,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: .3),
                    shape: BoxShape.circle),
                child: Container(
                    width: 9,
                    height: 9,
                    decoration: const BoxDecoration(
                        color: Colors.white, shape: BoxShape.circle)),
              ),
              const SizedBox(width: 10),
              Text('LIVE NOW',
                  style: V3.inter(14,
                      weight: FontWeight.w800,
                      color: Colors.white,
                      letterSpacing: 1.2)),
              const SizedBox(width: 10),
              Expanded(
                child: Text('Follow the match',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: V3.inter(15,
                        weight: FontWeight.w500, color: Colors.white)),
              ),
              const Icon(Icons.chevron_right, color: Colors.white, size: 24),
            ]),
          ),
        ),
      );

  // Opposition card on matches: crest slot, "v Opposition", what kind of
  // match, and a Home / Away pill (Ken, 2026-11-12, layout A).
  Widget _oppositionCard() {
    final e = _ev!;
    final ha = e.homeAway.trim();
    final home = ha.toLowerCase() == 'home';
    final sub = [
      'Match',
      if (e.eventCode.isNotEmpty) V3TeamGender.code(e.eventCode, e.teamId),
    ].join(' · ');
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
          color: V3.card, borderRadius: BorderRadius.circular(14)),
      child: Row(children: [
        V3CrestImage(_oppCrest.isEmpty ? null : _oppCrest,
            size: 38,
            fallback: Container(
                decoration: const BoxDecoration(
                    color: V3.card2, shape: BoxShape.circle),
                child: const Icon(Icons.shield_outlined,
                    color: V3.muted, size: 20))),
        const SizedBox(width: 12),
        Expanded(
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('v ${e.opposition.trim()}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: V3.tight(18, weight: FontWeight.w700)),
            const SizedBox(height: 2),
            Text(sub, style: V3.inter(13, color: V3.muted)),
            if (_live) ...[
              const SizedBox(height: 8),
              GestureDetector(
                onTap: _openLive,
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                      color: const Color(0xFF3A1D1F),
                      border: Border.all(color: const Color(0xFF6B2A2E)),
                      borderRadius: BorderRadius.circular(20)),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Container(
                        width: 8,
                        height: 8,
                        decoration: const BoxDecoration(
                            color: Color(0xFFFF8A8E), shape: BoxShape.circle)),
                    const SizedBox(width: 6),
                    Text('Watch live',
                        style: V3.inter(13,
                            weight: FontWeight.w600,
                            color: const Color(0xFFFF8A8E))),
                  ]),
                ),
              ),
            ],
          ]),
        ),
        if (ha.isNotEmpty) ...[
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
                color: home ? const Color(0xFF26351A) : V3.card2,
                borderRadius: BorderRadius.circular(20)),
            child: Text(ha[0].toUpperCase() + ha.substring(1).toLowerCase(),
                style: V3.inter(13,
                    weight: FontWeight.w600, color: home ? V3.green : V3.text)),
          ),
        ],
      ]),
    );
  }

  // Meet and Venue tiles. Meet shows the meet time as typed ("9:30 / 10:30",
  // "TBC") or the start, with the start underneath; Venue wraps to two
  // lines with Directions under it. A cancelled event shows WAS with the
  // time struck through (Ken, 2026-11-12, layout A).
  Widget _tiles() {
    final e = _ev!;
    final t = _when;
    final start = t == null ? '' : hhmm(t);
    final day = t == null ? '' : DateFormat('EEE d MMM').format(t);
    final meet = e.meetTime.trim();
    final meetValue = meet.isNotEmpty ? meet : start;
    final meetSub = _cancelled || meet.isEmpty || start.isEmpty
        ? day
        : '${_isMatch ? (V3Sport.fromCode(e.eventCode) ?? V3Sport.cachedTeam(e.teamId) ?? V3Sport.gaa).matchStart : 'Start'} $start';
    final venue = e.locationName.trim();
    final venueTbc = venue.isEmpty || venue.toUpperCase() == 'TBC';
    final canGo = !venueTbc && e.locationPin.isNotEmpty;

    Widget label(String text) => Text(text.toUpperCase(),
        style: V3.inter(12,
            weight: FontWeight.w500, color: V3.muted, letterSpacing: .5));

    // Option C (Ken, 2026-12-13): a tear-off calendar page beside the
    // meet time with a countdown chip, and a drawn map behind the venue with
    // a red pin when there are directions.
    final left = !_cancelled && t != null && t.isAfter(DateTime.now())
        ? countdown(t, DateTime.now()).replaceFirst('in ', '')
        : '';
    final calendar = t == null
        ? const SizedBox.shrink()
        : Opacity(
            opacity: _cancelled ? .45 : 1,
            child: Container(
              width: 58,
              margin: const EdgeInsets.only(right: 10),
              clipBehavior: Clip.antiAlias,
              decoration: BoxDecoration(
                  color: V3.text, borderRadius: BorderRadius.circular(10)),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Container(
                  width: double.infinity,
                  color: _cancelled ? V3.muted : V3.green,
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  alignment: Alignment.center,
                  child: Text(DateFormat('MMM').format(t).toUpperCase(),
                      style: V3.inter(11.5,
                          weight: FontWeight.w700,
                          color: V3.bg,
                          letterSpacing: 1)),
                ),
                const SizedBox(height: 3),
                Text('${t.day}',
                    style: V3.tight(28,
                        weight: FontWeight.w700, color: V3.bg, height: 1.05)),
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Text(DateFormat('EEE').format(t).toUpperCase(),
                      style: V3.inter(10.5,
                          weight: FontWeight.w700,
                          color: const Color(0xFF555A63),
                          letterSpacing: .8)),
                ),
              ]),
            ),
          );
    // The start time goes under the meet time when they differ; the day is
    // on the calendar page.
    final startLine =
        _cancelled || meet.isEmpty || start.isEmpty ? '' : meetSub;

    final meetTile = Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
          color: V3.card, borderRadius: BorderRadius.circular(14)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        calendar,
        Expanded(
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            label(_cancelled ? 'Was' : 'Meet'),
            const SizedBox(height: 4),
            Text(meetValue.isEmpty ? '—' : meetValue,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: _cancelled
                    ? V3
                        .tight(22, weight: FontWeight.w600, color: V3.muted)
                        .copyWith(decoration: TextDecoration.lineThrough)
                    : V3.tight(22,
                        weight: FontWeight.w600,
                        color:
                            meet.toUpperCase() == 'TBC' ? V3.amber : V3.text)),
            if (startLine.isNotEmpty) ...[
              const SizedBox(height: 2),
              Text(startLine,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: V3.inter(12.5, color: V3.muted)),
            ],
            if (left.isNotEmpty) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                    color: V3.amber.withValues(alpha: .18),
                    borderRadius: BorderRadius.circular(20)),
                child: Text(left,
                    maxLines: 1,
                    style: V3.inter(12.5,
                        weight: FontWeight.w600, color: V3.amberText)),
              ),
            ],
          ]),
        ),
      ]),
    );

    final venueTile = GestureDetector(
      onTap: canGo ? () => openLocationPin(e.locationPin, venue) : null,
      child: Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
            color: V3.card, borderRadius: BorderRadius.circular(14)),
        child: Stack(children: [
          Positioned.fill(
              child: CustomPaint(painter: _MapPainter(faded: venueTbc))),
          Padding(
            padding: EdgeInsets.fromLTRB(12, 12, 12, canGo ? 50 : 12),
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(
                  (e.homeAway.toLowerCase() == 'away' ? 'Away venue' : 'Venue')
                      .toUpperCase(),
                  style: V3.inter(12,
                      weight: FontWeight.w500,
                      color: const Color(0xFFD5DAD6),
                      letterSpacing: .5)),
              const SizedBox(height: 4),
              Text(venueTbc ? 'TBC' : venue,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: V3.tight(18,
                      weight: FontWeight.w600,
                      color: venueTbc ? V3.amber : V3.text)),
              if (venueTbc) ...[
                const SizedBox(height: 6),
                Text('To be confirmed',
                    style:
                        V3.inter(13, weight: FontWeight.w400, color: V3.muted)),
              ],
            ]),
          ),
          if (canGo)
            Positioned(
              left: 12,
              bottom: 18,
              child: Text('Directions ›',
                  style:
                      V3.inter(13, weight: FontWeight.w600, color: V3.green)),
            ),
          if (canGo)
            Positioned(
              right: 12,
              bottom: 10,
              child: Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                    color: V3.red,
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                          color: Colors.black.withValues(alpha: .4),
                          blurRadius: 10,
                          offset: const Offset(0, 3))
                    ]),
                child: const Icon(Icons.location_on,
                    color: Colors.white, size: 20),
              ),
            ),
        ]),
      ),
    );

    // IntrinsicHeight gives the stretched row a bounded height inside the
    // list; without it the tiles get infinite height and nothing below renders.
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(flex: 11, child: meetTile),
            const SizedBox(width: 8),
            Expanded(flex: 10, child: venueTile),
          ],
        ),
      ),
    );
  }

  // One coloured banner per extra: icon, title, a muted line, an optional
  // button on the right.
  Widget _banner({
    required IconData icon,
    required Color tint,
    required Color bg,
    required Color border,
    required String title,
    String sub = '',
    Widget? action,
    VoidCallback? onTap,
    double borderWidth = 1,
    Color? titleColor,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
              color: bg,
              border: Border.all(color: border, width: borderWidth),
              borderRadius: BorderRadius.circular(14)),
          child: Row(children: [
            Icon(icon, color: tint, size: 24),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: V3.inter(15,
                            weight: FontWeight.w600,
                            color: titleColor ?? tint)),
                    if (sub.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(sub,
                          style: V3.inter(13, color: V3.muted, height: 1.3)),
                    ],
                  ]),
            ),
            if (action != null) ...[const SizedBox(width: 10), action],
          ]),
        ),
      ),
    );
  }

  Widget _bannerButton(String text, Color bg, Color fg, VoidCallback? onTap,
          {bool busy = false, Color? outline}) =>
      SizedBox(
        height: 38,
        child: TextButton(
          onPressed: busy ? null : onTap,
          style: TextButton.styleFrom(
              backgroundColor: bg,
              foregroundColor: fg,
              disabledBackgroundColor: bg,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              shape: RoundedRectangleBorder(
                  side: outline == null
                      ? BorderSide.none
                      : BorderSide(color: outline, width: 1.5),
                  borderRadius: BorderRadius.circular(10))),
          child: busy
              ? SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: fg))
              : Text(text,
                  style: V3.inter(14, weight: FontWeight.w700, color: fg)),
        ),
      );

  static const _redText = Color(0xFFFF8A8E);
  static const _amberBg = Color(0xFF2B2512);
  static const _amberLine = Color(0xFF6B5520);

  // Red banner at the top of a cancelled event. The events table keeps no
  // reason, who or when, so the line is generic. Admins reinstate here.
  Widget _cancelBanner() => _banner(
        icon: Icons.block,
        tint: _redText,
        bg: const Color(0xFF3A1D1F),
        border: const Color(0xFF6B2A2E),
        title: 'Cancelled',
        sub: 'This event is not going ahead.',
        action: _admin
            ? _bannerButton('Reinstate', Colors.transparent, _redText,
                () => _setStatus('active'),
                outline: _redText)
            : null,
      );

  // Amber banner for a parent who owes: "€10 due for Aoife", who has paid
  // underneath, and the Pay button (replaces the green Pay button).
  Widget _payBanner() {
    final e = _ev!;
    final owing = _owing;
    final names = owing
        .map((m) => m.firstName.isNotEmpty ? m.firstName : m.lastName)
        .where((n) => n.isNotEmpty)
        .toList();
    final paid = _members
        .where((m) =>
            m.roleLevel == 10 &&
            m.responseId == 3 &&
            m.memberPaymentStatus == 'confirmed')
        .map((m) => m.firstName)
        .where((n) => n.isNotEmpty)
        .toList();
    final amount = _euro(e.paymentAmount * owing.length);
    return _banner(
      icon: Icons.euro,
      tint: V3.amber,
      bg: _amberBg,
      border: _amberLine,
      title: names.isEmpty ? '$amount due' : '$amount due for ${_and(names)}',
      sub: paid.isEmpty ? '' : '${_and(paid)} paid',
      action:
          _bannerButton('Pay $amount', V3.amber, V3.bg, _pay, busy: _paying),
    );
  }

  String _and(List<String> names) => names.length <= 1
      ? names.join()
      : '${names.sublist(0, names.length - 1).join(', ')} and ${names.last}';

  // Admins on a paid event: "12 of 18 paid · €120" and Remind. Coaches
  // never see payments. Tapping the banner opens the payments page.
  Widget _paidSummaryBanner() {
    final e = _ev!;
    final paid = e.newNumPayments;
    final of = e.acceptedPlayerCount;
    final unpaid = of - paid > 0 ? of - paid : 0;
    return _banner(
      icon: Icons.euro,
      tint: V3.amber,
      bg: _amberBg,
      border: _amberLine,
      title: '$paid of $of paid · ${_euro(e.newGrossAmount)}',
      sub: unpaid == 0
          ? 'Everyone attending has paid'
          : '$unpaid attending ${unpaid == 1 ? 'player has' : 'players have'} not paid yet',
      onTap: () => _open('PaymentTransactions', {
        'paramEventID': serializeParam(_eventId, ParamType.int),
        'eventTitle': serializeParam(e.eventTitle, ParamType.String),
      }),
      action: unpaid == 0
          ? const Icon(Icons.chevron_right, color: V3.muted, size: 22)
          : _bannerButton('Remind $unpaid', V3.amber, V3.bg, _remindUnpaid,
              busy: _reminding),
    );
  }

  Future<void> _remindUnpaid() async {
    setState(() => _reminding = true);
    try {
      V3Track.event('payment_reminder_sent', {'event_id': _eventId});
      final r = await SupaFlow.client.rpc('send_event_payment_reminders',
          params: {'p_event_id': _eventId});
      if (r is Map && r['success'] == false) throw Exception(r['message']);
      final sent = r is Map ? (r['sent'] ?? 0) : 0;
      _snack(sent == 0
          ? 'Nobody to remind: no app user is linked to those players.'
          : sent == 1
              ? 'Reminder sent to 1 person'
              : 'Reminders sent to $sent people');
    } catch (_) {
      _snack('Could not send the reminders. Please try again.', warn: true);
    } finally {
      if (mounted) setState(() => _reminding = false);
    }
  }

  // Match tools by role; Session plan on other event types.
  List<_Tool> _tools() {
    final out = <_Tool>[];
    if (_isMatch) {
      if (_role >= 20) {
        out.add(_Tool(
            'Score',
            Icons.timer_outlined,
            () => Navigator.of(context).push(MaterialPageRoute(
                settings: const RouteSettings(name: 'V3ScoreKeeperPage'),
                builder: (_) => V3ScoreKeeperPage(eventId: _eventId)))));
      }
      // No Live tool: Live shows as the red bar and the Watch live pill,
      // and only while the match is live (Ken, 2026-11-14). FLO: Score.
      // Coach: + Stats, Report. Admin: + Lineup (Ken, 2026-11-12).
      if (_role >= 30) {
        out.add(_Tool('Stats', Icons.bar_chart,
            () => _open('MatchStats', _matchParams())));
      }
      if (_role >= 30) {
        out.add(_Tool(
            'Report',
            Icons.description_outlined,
            () => Navigator.of(context).push(MaterialPageRoute(
                settings: const RouteSettings(name: 'V3MatchReportPage'),
                builder: (_) => V3MatchReportPage(eventId: _eventId)))));
      }
      if (_admin && _teamAllowsLineup) {
        out.add(_Tool('Lineup', Icons.grid_view_outlined, _openLineup));
      }
    } else if (_role >= 30) {
      // View plan: the branded phone PDF for coaches and admins once the
      // session has a plan. Create / Edit plan: coaches and admins too
      // (Ken 2026-12-13; was admins only).
      final planId = _planId;
      if (planId != null) {
        out.add(_Tool(
            'View plan',
            Icons.description_outlined,
            () => Navigator.of(context).push(MaterialPageRoute(
                settings: const RouteSettings(name: 'V3PlanViewPage'),
                builder: (_) => V3PlanViewPage(planId: planId)))));
      }
      out.add(_Tool(planId == null ? 'Create plan' : 'Edit plan',
          Icons.assignment_outlined, _editPlan));
    }
    return out;
  }

  void _openCarPool() => _open('CreateCarPool', {
        'paramEventID': serializeParam(_eventId, ParamType.int),
        'paramRoleLevel': serializeParam(_role, ParamType.int),
      });

  String _carPoolLine() {
    final n = _lifts;
    if (n == null || n == 0) return 'Offer a lift or find a seat';
    return '$n ${n == 1 ? 'lift' : 'lifts'} · '
        '$_seatsFree ${_seatsFree == 1 ? 'seat' : 'seats'} free';
  }

  // Full-width green-outlined strip: car icon, "Car pooling", one line of
  // what it does, chevron. Shown only when the event has car pooling on.
  Widget _carPoolBar() {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: GestureDetector(
        onTap: _openCarPool,
        child: Container(
          padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
          decoration: BoxDecoration(
              color: V3.card,
              border: Border.all(color: V3.green, width: 1.5),
              borderRadius: BorderRadius.circular(14)),
          child: Row(children: [
            const Icon(Icons.directions_car_outlined,
                color: V3.green, size: 26),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Car pooling',
                      style: V3.inter(16, weight: FontWeight.w700)),
                  const SizedBox(height: 2),
                  Text(_carPoolLine(), style: V3.inter(13.5, color: V3.muted)),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: V3.muted, size: 24),
          ]),
        ),
      ),
    );
  }

  // A lone tool is a full-width row with a line under it and a soft wash
  // of its colour (Ken, 2026-12-13, option C).
  Widget _wideTool(_Tool t) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: GestureDetector(
          onTap: t.onTap,
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
                gradient: LinearGradient(colors: [
                  Color.lerp(V3.card, t.colour, .22)!,
                  V3.card,
                ], stops: const [
                  0,
                  .7
                ]),
                borderRadius: BorderRadius.circular(14)),
            child: Row(children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                    color: t.colour, borderRadius: BorderRadius.circular(12)),
                child: Icon(t.icon, color: Colors.white, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(t.label,
                          style: V3.inter(15.5, weight: FontWeight.w600)),
                      if (t.line.isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Text(t.line, style: V3.inter(13, color: V3.muted)),
                      ],
                    ]),
              ),
              Icon(Icons.chevron_right, color: t.colour, size: 26),
            ]),
          ),
        ),
      );

  Widget _toolsRow() {
    final tools = _tools();
    if (tools.length == 1) return _wideTool(tools.first);
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        children: [
          for (var i = 0; i < tools.length; i++) ...[
            if (i > 0) const SizedBox(width: 8),
            Expanded(
              child: GestureDetector(
                onTap: tools[i].onTap,
                child: Container(
                  padding: const EdgeInsets.fromLTRB(4, 12, 4, 10),
                  decoration: BoxDecoration(
                      color: V3.card, borderRadius: BorderRadius.circular(14)),
                  // A solid colour square per tool with a white icon
                  // (Ken, 2026-11-13).
                  child: Column(children: [
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                          color: tools[i].colour,
                          borderRadius: BorderRadius.circular(12)),
                      child: Icon(tools[i].icon, color: Colors.white, size: 24),
                    ),
                    const SizedBox(height: 7),
                    Text(tools[i].label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: V3.inter(12.5, weight: FontWeight.w700)),
                  ]),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  // One row per linked member, each with its own Attending / Decline
  // buttons. No "All attending / None attending" shortcut and no divider
  // between rows (Ken, 2026-11-09).
  // No card around the rows either: the buttons sit straight on the page
  // (Ken, 2026-11-09).
  Widget _replyCard() {
    final e = _ev!;
    return Column(children: [
      for (final m in _members) _memberRow(m, e.paymentRequired),
    ]);
  }

  // One row per linked member: two equal buttons with the first name inside,
  // "✓ Aoife" | "✗ Aoife", as v2 did (Ken, 2026-11-08). Unanswered: both
  // grey. Chosen: solid green or red; the other goes dim.
  Widget _memberRow(TeamMembersStruct m, bool paidEvent) {
    final busy = _busy.containsKey(m.memberId);
    final saving = _busy[m.memberId];
    final going = m.responseId == 3;
    final declined = m.responseId == 4;
    final answered = going || declined;
    final name = m.firstName.isNotEmpty ? m.firstName : m.lastName;
    const dim = Color(0xFF7C8089);

    Widget button(bool isGo) {
      final on = isGo ? going : declined;
      final Color bg;
      final Color fg;
      if (on) {
        bg = isGo ? V3.green : V3.red;
        fg = isGo ? V3.bg : Colors.white;
      } else if (answered) {
        bg = V3.card2;
        fg = dim;
      } else {
        // Unanswered: both buttons white so neither looks chosen
        // (Ken, 2026-11-09).
        bg = V3.card2;
        fg = V3.text;
      }
      return Expanded(
        child: GestureDetector(
          onTap: busy ? null : () => _reply(m, isGo ? 3 : 4),
          child: Container(
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
                color: bg, borderRadius: BorderRadius.circular(12)),
            // The tapped button shows the spinner in place of its tick or
            // cross; the rest of the row stays put (Ken, 2026-11-11).
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              if (saving == (isGo ? 3 : 4))
                SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: fg))
              else
                Icon(isGo ? Icons.check : Icons.close, size: 18, color: fg),
              const SizedBox(width: 6),
              Flexible(
                child: Text(name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: V3.inter(15, weight: FontWeight.w700, color: fg)),
              ),
              if (isGo && paidEvent && m.memberPaid == 1) ...[
                const SizedBox(width: 6),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                  decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: .25),
                      borderRadius: BorderRadius.circular(8)),
                  child: Text('Paid',
                      style: V3.inter(11,
                          weight: FontWeight.w600,
                          color: on ? V3.bg : V3.green)),
                ),
              ],
            ]),
          ),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(children: [
        button(true),
        const SizedBox(width: 8),
        button(false),
      ]),
    );
  }

  // Attending · No reply · Declined tiles with per-role lines, then a bar.
  Widget _attendance() {
    final e = _ev!;
    final a = e.acceptedPlayerCount;
    final n = e.noResponsePlayerCount;
    final d = e.declinedPlayerCount;
    // Every role appears in every tile, zero included, in one order
    // (Ken, 2026-11-08). Players (level 10) are the big number itself.
    final roleOrder = <String>[];
    void collect(Iterable<({String name, int level})> rs) {
      for (final r in rs) {
        if (r.level > 10 && !roleOrder.contains(r.name)) roleOrder.add(r.name);
      }
    }

    collect(e.acceptedAttendanceSummary
        .map((r) => (name: r.roleNamePlural, level: r.roleLevel)));
    collect(e.noResponseAttendanceSummary
        .map((r) => (name: r.roleNamePlural, level: r.roleLevel)));
    collect(e.declinedAttendanceSummary
        .map((r) => (name: r.roleNamePlural, level: r.roleLevel)));
    String lines(Map<String, int> counts) =>
        roleOrder.map((r) => '$r: ${counts[r] ?? 0}').join('\n');
    final aLines = lines({
      for (final r in e.acceptedAttendanceSummary)
        r.roleNamePlural: r.memberCount
    });
    final nLines = lines({
      for (final r in e.noResponseAttendanceSummary)
        r.roleNamePlural: r.memberCount
    });
    final dLines = lines({
      for (final r in e.declinedAttendanceSummary)
        r.roleNamePlural: r.memberCount
    });

    Widget tile(String label, int count, Color dot, Color bg, String sub,
            int responseId) =>
        Expanded(
          child: GestureDetector(
            onTap: () => _openAttendees(responseId),
            child: Container(
              padding: const EdgeInsets.fromLTRB(8, 12, 8, 12),
              decoration: BoxDecoration(
                  color: bg, borderRadius: BorderRadius.circular(14)),
              child: Column(children: [
                Text(label, style: V3.inter(14)),
                const SizedBox(height: 6),
                Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Container(
                      width: 18,
                      height: 18,
                      margin: const EdgeInsets.only(right: 8),
                      decoration:
                          BoxDecoration(color: dot, shape: BoxShape.circle)),
                  Text('$count',
                      style: V3.tight(28, weight: FontWeight.w700, height: 1)),
                ]),
                if (sub.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(sub,
                      textAlign: TextAlign.center,
                      style: V3.inter(12, color: V3.muted, height: 1.35)),
                ],
              ]),
            ),
          ),
        );

    // Three tiles the same height, no bar underneath (Ken, 2026-11-08).
    return IntrinsicHeight(
      child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        tile('Attending', a, V3.green, const Color(0xFF1F2A19), aLines, 3),
        const SizedBox(width: 8),
        tile('No reply', n, const Color(0xFF9A9A9A), V3.card2, nLines, 0),
        const SizedBox(width: 8),
        tile('Declined', d, const Color(0xFFC3202A), const Color(0xFF3A1D1D),
            dLines, 4),
      ]),
    );
  }

  // Details card: Type, Opposition, Link, Notes, Created by.
  Widget _details() {
    final e = _ev!;
    final rows = <Widget>[];
    final t = _when;
    if (t != null) {
      rows.add(_row('When', '${DateFormat('EEE d MMM').format(t)} · ${hhmm(t)}',
          chip: !_cancelled && t.isAfter(DateTime.now())
              ? countdown(t, DateTime.now())
              : ''));
    }
    final team = [
      e.teamName,
      if (_squadName.isNotEmpty) _squadName,
    ].join(' · ');
    if (team.isNotEmpty) rows.add(_row('Team', team));
    // Opposition and Home / Away sit in the opposition card on matches.
    final oppCard = _isMatch && e.opposition.trim().isNotEmpty;
    if (e.homeAway.isNotEmpty && !oppCard) {
      rows.add(_row('Home / Away', e.homeAway));
    }
    final type = [
      if (e.eventType.isNotEmpty) e.eventType,
      if (e.eventCode.isNotEmpty) V3TeamGender.code(e.eventCode, e.teamId),
    ].join(' · ');
    if (type.isNotEmpty) rows.add(_row('Type', type));
    if (e.opposition.isNotEmpty && !oppCard) {
      rows.add(_row('Opposition', e.opposition));
    }
    if (e.paymentRequired) {
      rows.add(_row('Cost', '${_euro(e.paymentAmount)} per player'));
    }
    if (e.eventLink.isNotEmpty) {
      rows.add(_row('Link', _linkLabel(e.eventLink),
          onTap: () => launchURL(e.eventLink)));
    }
    if (e.eventDetails.trim().isNotEmpty) {
      rows.add(_row('Notes', e.eventDetails.trim()));
    }
    if (e.createdBy.isNotEmpty) rows.add(_row('Created by', e.createdBy));
    return _card(rows);
  }

  String _linkLabel(String url) {
    final u = Uri.tryParse(url);
    if (u == null || u.host.isEmpty) return url;
    return u.host.replaceFirst('www.', '');
  }

  // Details rows (Ken, 2026-12-13, option A): a coloured icon square, the
  // label small above the value, and the countdown as a green chip.
  static const _rowLook = <String, (IconData, Color)>{
    'When': (Icons.calendar_today_outlined, V3.green),
    'Team': (Icons.groups_outlined, Color(0xFF4C8DF6)),
    'Home / Away': (Icons.home_outlined, Color(0xFF2DD4BF)),
    'Type': (Icons.sports, V3.amber),
    'Opposition': (Icons.shield_outlined, V3.red),
    'Cost': (Icons.euro, V3.green),
    'Link': (Icons.link, Color(0xFF4C8DF6)),
    'Notes': (Icons.notes, Color(0xFF2DD4BF)),
    'Created by': (Icons.person_outline, Color(0xFFA78BFA)),
  };

  Widget _row(String k, String v, {VoidCallback? onTap, String chip = ''}) {
    final look = _rowLook[k] ?? (Icons.info_outline, V3.muted);
    final child = Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
                color: look.$2.withValues(alpha: .2),
                borderRadius: BorderRadius.circular(9)),
            child: Icon(look.$1, color: look.$2, size: 18),
          ),
          const SizedBox(width: 12),
          Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(k, style: V3.inter(12.5, color: V3.muted)),
              const SizedBox(height: 1),
              Text.rich(
                TextSpan(children: [
                  TextSpan(text: v),
                  if (chip.isNotEmpty)
                    WidgetSpan(
                      alignment: PlaceholderAlignment.middle,
                      child: Container(
                        margin: const EdgeInsets.only(left: 8),
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                            color: V3.green.withValues(alpha: .16),
                            borderRadius: BorderRadius.circular(20)),
                        child: Text(chip,
                            style: V3.inter(12.5,
                                weight: FontWeight.w600, color: V3.green)),
                      ),
                    ),
                ]),
                style: V3.inter(15,
                    color: onTap != null ? V3.green : V3.text, height: 1.35),
              ),
            ]),
          ),
          if (onTap != null)
            const Padding(
              padding: EdgeInsets.only(left: 8),
              child: Icon(Icons.chevron_right, color: V3.muted, size: 20),
            ),
        ],
      ),
    );
    return onTap == null ? child : InkWell(onTap: onTap, child: child);
  }

  Widget _card(List<Widget> rows) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(
            color: V3.card, borderRadius: BorderRadius.circular(14)),
        child: Column(children: [
          for (var i = 0; i < rows.length; i++)
            Container(
              decoration: BoxDecoration(
                  border: i == rows.length - 1
                      ? null
                      : const Border(bottom: BorderSide(color: V3.line))),
              child: rows[i],
            ),
        ]),
      );

  // ------------------------------------------------------------------ sheets

  Widget _grab() => Container(
        width: 40,
        height: 5,
        margin: const EdgeInsets.only(bottom: 14),
        decoration: BoxDecoration(
            color: const Color(0xFF444A56),
            borderRadius: BorderRadius.circular(3)),
      );

  // Manage sheet for admins (role 100+).
  void _showManage() {
    final e = _ev!;
    // Last-sent line under "Send reminder"; filled in when it loads.
    ReminderPreview? reminder;
    void Function(void Function())? refreshSheet;
    fetchReminderPreview(_eventId).then((p) {
      reminder = p;
      refreshSheet?.call(() {});
    }).catchError((_) {});
    showModalBottomSheet(
      context: context,
      backgroundColor: V3.card,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) {
          refreshSheet = (f) {
            if (ctx.mounted) setSheet(f);
          };
          Widget item(IconData icon, String title, String sub,
              {VoidCallback? onTap,
              Widget? trailing,
              bool red = false,
              Color? subColor}) {
            final color = red ? V3.redText : V3.text;
            return InkWell(
              onTap: onTap,
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 14),
                decoration: const BoxDecoration(
                    border: Border(bottom: BorderSide(color: V3.line))),
                child: Row(children: [
                  Icon(icon,
                      size: 22,
                      color: red
                          ? V3.redText
                          : (onTap != null ? V3.green : V3.muted)),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title,
                            style: V3.inter(17,
                                weight: FontWeight.w500, color: color)),
                        if (sub.isNotEmpty)
                          Text(sub,
                              style: V3.inter(13, color: subColor ?? V3.muted)),
                      ],
                    ),
                  ),
                  trailing ??
                      (onTap != null
                          ? const Icon(Icons.chevron_right,
                              color: V3.muted, size: 22)
                          : const SizedBox.shrink()),
                ]),
              ),
            );
          }

          Widget sw(bool on, Future<void> Function(bool) onChanged) => Switch(
                value: on,
                activeThumbColor: Colors.white,
                activeTrackColor: V3.green,
                inactiveTrackColor: const Color(0xFF3A3F4A),
                onChanged: (v) async {
                  await onChanged(v);
                  setSheet(() {});
                },
              );

          final cur = _ev ?? e;
          return SafeArea(
            child: SingleChildScrollView(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  _grab(),
                  Align(
                      alignment: Alignment.centerLeft,
                      child: Text('Manage event', style: V3.tight(20))),
                  const SizedBox(height: 6),
                  item(Icons.edit_outlined, 'Edit event',
                      'Title, time, venue, squad, details', onTap: () {
                    Navigator.pop(ctx);
                    _open(V3EventFormPage.editRouteName, {
                      'paramEventId': serializeParam(_eventId, ParamType.int),
                    });
                  }),
                  item(Icons.notifications_outlined, 'Send reminder',
                      reminderMenuLine(reminder, DateTime.now()),
                      subColor: reminder?.lastAt != null ? V3.amberText : null,
                      onTap: () async {
                    Navigator.pop(ctx);
                    V3Track.event('reminder_sheet_open');
                    final go = await showReminderSheet(context, _eventId,
                        preview: reminder);
                    if (go) _sendReminder();
                  }),
                  item(Icons.notifications_outlined, 'Alert admins on changes',
                      'Attending to declined and back only',
                      trailing: sw(cur.notifyAdminsChanges,
                          (v) => _setFlag('notify_admins_changes', v))),
                  item(Icons.notifications_outlined,
                      'Alert admins on every reply', '',
                      trailing: sw(cur.notifyAdminsAll,
                          (v) => _setFlag('notify_admins_all', v))),
                  item(Icons.directions_car_outlined, 'Car pooling', '',
                      trailing: sw(cur.carPoolingEnabled,
                          (v) => _setFlag('car_pooling', v))),
                  if (cur.paymentRequired)
                    item(Icons.shopping_cart_outlined, 'Payments',
                        '${_euro(cur.newGrossAmount)} collected · ${cur.newNumPayments} of ${cur.acceptedPlayerCount} paid',
                        onTap: () {
                      Navigator.pop(ctx);
                      _open('PaymentTransactions', {
                        'paramEventID': serializeParam(_eventId, ParamType.int),
                        'eventTitle':
                            serializeParam(cur.eventTitle, ParamType.String),
                      });
                    }),
                  if (_cancelled)
                    item(Icons.restore, 'Reinstate event',
                        'Put the event back on everyone\'s list', onTap: () {
                      Navigator.pop(ctx);
                      _setStatus('active');
                    })
                  else
                    item(Icons.cancel_outlined, 'Cancel event', '', red: true,
                        onTap: () {
                      Navigator.pop(ctx);
                      _cancelOrDelete(EventAction.cancel);
                    }),
                  item(Icons.delete_outline, 'Delete event', '', red: true,
                      onTap: () {
                    Navigator.pop(ctx);
                    _cancelOrDelete(EventAction.delete);
                  }),
                ]),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _Tool {
  _Tool(this.label, this.icon, this.onTap);
  final String label;
  final IconData icon;
  final VoidCallback onTap;

  /// The line under a lone tool.
  String get line => switch (label) {
        'Create plan' => 'Pick games for this session',
        'Edit plan' => 'Change the games for this session',
        'View plan' => 'Open the session plan',
        'Score' => 'Keep the score for this match',
        _ => '',
      };

  /// Each tool's own colour (Ken, 2026-11-13).
  Color get colour => switch (label) {
        'Score' => const Color(0xFFF5A524),
        'Live' => const Color(0xFFE5484D),
        'Stats' || 'View plan' => const Color(0xFF4C8DF6),
        'Report' => const Color(0xFFA78BFA),
        'Lineup' => const Color(0xFF2DD4BF),
        _ => const Color(0xFFF5A524), // Create / Edit plan
      };
}

// Full-screen webview for the tools that live on coachsmart.app.

/// A plain drawn street map behind the Venue tile (Ken, 2026-12-13,
/// option C). Decoration only, not the real place.
class _MapPainter extends CustomPainter {
  const _MapPainter({this.faded = false});
  final bool faded;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final a = faded ? .45 : 1.0;
    canvas.drawRect(Offset.zero & size,
        Paint()..color = const Color(0xFF1B2620).withValues(alpha: a));
    final block = Paint()..color = const Color(0xFF213826).withValues(alpha: a);
    canvas.drawRRect(
        RRect.fromRectAndRadius(
            Rect.fromLTWH(w * .45, h * .04, w * .17, h * .17),
            const Radius.circular(3)),
        block);
    canvas.drawRRect(
        RRect.fromRectAndRadius(Rect.fromLTWH(w * .78, h * .7, w * .3, h * .3),
            const Radius.circular(3)),
        block);
    final road = Paint()
      ..color = const Color(0xFF2B3A33).withValues(alpha: a)
      ..strokeWidth = 7
      ..strokeCap = StrokeCap.round;
    final lane = Paint()
      ..color = const Color(0xFF384A41).withValues(alpha: a)
      ..strokeWidth = 2;
    final lines = [
      (Offset(-10, h * .27), Offset(w + 10, h * .5)),
      (Offset(w * .2, -10), Offset(w * .35, h + 10)),
      (Offset(w * .6, -10), Offset(w * .75, h + 10)),
      (Offset(-10, h * .8), Offset(w + 10, h * .64)),
    ];
    for (final l in lines) {
      canvas.drawLine(l.$1, l.$2, road);
    }
    for (final l in lines.take(2)) {
      canvas.drawLine(l.$1, l.$2, lane);
    }
    // Soft shade on the left so the words stay easy to read.
    canvas.drawRect(
        Offset.zero & size,
        Paint()
          ..shader = LinearGradient(colors: [
            V3.card.withValues(alpha: .75),
            V3.card.withValues(alpha: 0),
          ]).createShader(Offset.zero & size));
  }

  @override
  bool shouldRepaint(_MapPainter old) => old.faded != faded;
}
