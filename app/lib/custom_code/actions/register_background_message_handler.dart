// Automatic FlutterFlow imports
import '/backend/backend.dart';
import '/backend/schema/structs/index.dart';
import '/flutter_flow/ff_builtin_enums.dart';
import '/backend/supabase/supabase.dart';
import '/flutter_flow/flutter_flow_theme.dart';
import '/flutter_flow/flutter_flow_util.dart';
import 'index.dart'; // Imports other custom actions
import '/flutter_flow/custom_functions.dart'; // Imports custom functions
import 'package:flutter/material.dart' hide RepeatMode;
// Begin custom action code
// DO NOT REMOVE OR MODIFY THE CODE ABOVE!

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:flutter_app_badger/flutter_app_badger.dart';
import 'package:permission_handler/permission_handler.dart';
import 'dart:async';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

// ---------------------------------------------------------------------------
// DEBUG LOGGER
// ---------------------------------------------------------------------------
const String _tag = '[NotifHandler]';
int _bannerInstanceCount = 0;
void _log(String msg) => print('$_tag ✅ $msg');
void _logWarn(String msg) => print('$_tag ⚠️  $msg');
void _logError(String msg, [Object? e]) =>
    print('$_tag 🔴 $msg${e != null ? ' | error: $e' : ''}');
void _logStep(String step, String detail) => print('$_tag ▶ [$step] $detail');
void _logBannerState(
  String location,
  int instanceId, {
  required bool mounted,
  required bool ctrlNull,
  required bool slideNull,
  required bool fadeNull,
  required bool dismissing,
  required double dragOffset,
}) {
  print(
    '$_tag 🔍 [BannerState @ $location] '
    'instance=#$instanceId | '
    'mounted=$mounted | '
    'ctrl=${ctrlNull ? "NULL" : "ok"} | '
    'slide=${slideNull ? "NULL" : "ok"} | '
    'fade=${fadeNull ? "NULL" : "ok"} | '
    'dismissing=$dismissing | '
    'dragOffset=$dragOffset',
  );
}

// ---------------------------------------------------------------------------
// MODULE-LEVEL STATE
// ---------------------------------------------------------------------------
SupabaseClient? _activeSupabase;
String? _activeUserId;
bool _lifecycleRegistered = false;
// Follows login / logout so the banner and badge always belong to the
// signed-in user (before: only started if logged in when the app opened).
StreamSubscription<AuthState>? _authSubscription;
bool _pushTapListenerRegistered = false;
bool _initialMessageHandled = false;

// ---------------------------------------------------------------------------
// 1. LIFECYCLE
// ---------------------------------------------------------------------------
class _CooldownManager {
  static bool isActive = true;

  static void activate() {
    isActive = true;

    _logStep('Cooldown', 'Activated — popups suppressed for 2s');

    Future.delayed(const Duration(seconds: 2), () {
      isActive = false;

      _logStep('Cooldown', 'Expired — popups now enabled');
    });
  }
}

class _LifecycleWatcher extends WidgetsBindingObserver {
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _logStep('Lifecycle', 'App state → ${state.name}');

    if (state == AppLifecycleState.resumed) {
      _CooldownManager.activate();

      _refreshNavigatorContext();

      if (_activeSupabase != null && _activeUserId != null) {
        _startNotificationStream(_activeSupabase!, _activeUserId!);

        _refreshHomeEvents(_activeSupabase!, _activeUserId!);

        _updateBadge(_activeSupabase!, _activeUserId!);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// NAVIGATOR CONTEXT + STATE
// ---------------------------------------------------------------------------
BuildContext? _navigatorContext;
NavigatorState? _navigatorState;
void _refreshNavigatorContext() {
  try {
    final Element? root = WidgetsBinding.instance.rootElement;

    if (root != null) {
      Element? found;

      void visitor(Element element) {
        if (found != null) return;

        if (element.widget is Navigator) {
          found = element;
        }

        element.visitChildren(visitor);
      }

      root.visitChildren(visitor);

      if (found != null) {
        final el = found!;

        _navigatorContext = el;

        if (el is StatefulElement && el.state is NavigatorState) {
          _navigatorState = el.state as NavigatorState;
        }

        _logStep(
            'NavContext',
            'Navigator refreshed ✓ | '
                'navigatorStateMounted=${_navigatorState?.mounted}');
      } else {
        _logWarn('NavContext — Navigator not found during refresh');
      }
    }
  } catch (e) {
    _logError('Navigator context refresh threw', e);
  }
}

void _initLifecycle() {
  if (_lifecycleRegistered) {
    _logStep('Lifecycle', 'Already registered — skipping duplicate observer');

    return;
  }

  _lifecycleRegistered = true;

  _logStep('Lifecycle', 'Registering watcher');

  _CooldownManager.activate();

  WidgetsBinding.instance.addObserver(_LifecycleWatcher());

  _log('Lifecycle watcher registered');
}

// ---------------------------------------------------------------------------
// 2. FIREBASE
// ---------------------------------------------------------------------------
Future<void> _initFirebase() async {
  if (kIsWeb) {
    _logWarn('Firebase skipped — running on web');

    return;
  }

  _logStep('Firebase', 'Initialising...');

  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp();

      _log('Firebase initialised ✓');
    } else {
      _log('Firebase already initialised — skipping');
    }

    FirebaseMessaging.instance.onTokenRefresh.listen((newToken) async {
      _logStep('FCM', 'Token refreshed → ${newToken.substring(0, 16)}...');

      FFAppState().fcmToken = newToken;

// Save straight away so pushes keep reaching this phone

      final String? uid = Supabase.instance.client.auth.currentUser?.id;

      if (uid != null && newToken.isNotEmpty) {
        try {
          await Supabase.instance.client
              .from('users')
              .update({'fcm_token': newToken}).eq('user_id', uid);

          _log('Refreshed FCM token saved to users ✓');
        } catch (e) {
          _logError('Saving refreshed FCM token failed', e);
        }
      }
    });

    _log('FCM token refresh listener attached ✓');
  } catch (e) {
    _logError('Firebase init failed', e);
  }
}

// ---------------------------------------------------------------------------
// 3. PERMISSIONS
// ---------------------------------------------------------------------------
Future<void> _requestPermissions() async {
  if (kIsWeb) {
    _logWarn('Permission requests skipped — running on web');

    return;
  }

  _logStep('Permissions', 'Requesting notifications, microphone, speech...');

  try {
    final results = await [
      Permission.notification,
      Permission.microphone,
      Permission.speech,
    ].request();

    results.forEach((permission, status) {
      _logStep('Permissions', '${permission.toString()} → ${status.name}');
    });

    _log('Permission requests complete ✓');
  } catch (e) {
    _logError('Permission request threw', e);
  }
}

// ---------------------------------------------------------------------------
// 4. MARK READ HELPER
// ---------------------------------------------------------------------------
Future<void> _markNotificationRead(
  SupabaseClient supabase,
  String notificationId,
) async {
  _logStep('MarkRead', 'Marking notification $notificationId as read...');

  try {
// Plain notifications and event reminders ('attend'): tapping the push

// opens the event, so the reminder is done with. Join/access requests

// stay unread so their Accept/Decline buttons on the Notifications page

// keep working.

    await supabase
        .from('notifications')
        .update({
          'is_read': true,
          'when_read': DateTime.now().toUtc().toIso8601String(),
        })
        .eq('id', notificationId)
        .or('action.is.null,action.eq.attend');

    _log('Notification $notificationId marked is_read=true ✓');
  } catch (e) {
    _logError('Failed to mark notification $notificationId as read', e);
  }

// Bring the bell and the app badge into line straight away.

  final String? userId = supabase.auth.currentUser?.id;

  if (userId != null) {
    unawaited(_refreshHomeEvents(supabase, userId));

    unawaited(_updateBadge(supabase, userId));
  }
}

// ---------------------------------------------------------------------------
// 5. NAVIGATION HELPERS
// ---------------------------------------------------------------------------
Future<void> _navigateFromPushLink(String linkPage) =>
    _navigateToTarget('Navigate', linkPage);
Future<void> _navigateFromBannerLink(String linkPage, {int? eventId}) =>
    _navigateToTarget('BannerNav', linkPage, eventId: eventId);

/// Opens the event when we know it (eventId, or eventID= in a deep link).
/// Otherwise, if linkPage is a page name such as 'Notifications', opens that.
Future<void> _navigateToTarget(
  String step,
  String linkPage, {
  int? eventId,
}) async {
  int? targetEventId = eventId;

  if (targetEventId == null && linkPage.contains('eventID=')) {
    try {
      final String? idStr = Uri.parse(linkPage).queryParameters['eventID'];

      targetEventId = idStr != null ? int.tryParse(idStr) : null;
    } catch (e) {
      _logError('[$step] Could not parse link: $linkPage', e);
    }
  }

  _logStep(step, 'linkPage=$linkPage | eventId=$targetEventId');

  if (kIsWeb) {
    final String webUrl = targetEventId != null
        ? 'https://my.coachsmart.app/eventDetails?eventID=$targetEventId&fromSearch=false'
        : linkPage.startsWith('coachsmartv2://coachsmartv2.com')
            ? linkPage.replaceFirst(
                'coachsmartv2://coachsmartv2.com',
                'https://my.coachsmart.app',
              )
            : '';

    if (webUrl.isEmpty) {
      _logWarn('[$step] Web — nothing to open');

      return;
    }

    _logStep(step, 'Web — launching: $webUrl');

    try {
      final Uri uri = Uri.parse(webUrl);

      if (await canLaunchUrl(uri)) {
        await launchUrl(uri);

        _log('[$step] Web navigation launched ✓');
      } else {
        _logError('[$step] canLaunchUrl returned false for: $webUrl');
      }
    } catch (e) {
      _logError('[$step] Web navigation threw', e);
    }

    return;
  }

  try {
    _refreshNavigatorContext();

    if (_navigatorContext == null || !_navigatorContext!.mounted) {
      _logError('[$step] Navigator context not available');

      return;
    }

    if (targetEventId != null) {
      _navigatorContext!.pushNamed(
        'EventDetails',
        queryParameters: {
          'eventID': targetEventId.toString(),
          'fromSearch': 'false',
        },
      );

      _log('[$step] Navigated to EventDetails eventId=$targetEventId ✓');
    } else if (linkPage.isNotEmpty && !linkPage.contains('://')) {
      _navigatorContext!.pushNamed(linkPage);

      _log('[$step] Navigated to page "$linkPage" ✓');
    } else {
      _logWarn('[$step] No event or page to open');
    }
  } catch (e) {
    _logError('[$step] Navigation threw', e);
  }
}

// ---------------------------------------------------------------------------
// 6. HOME EVENTS REFRESH
// ---------------------------------------------------------------------------
Future<void> _refreshHomeEvents(
  SupabaseClient supabase,
  String userId,
) async {
  _logStep('Resume', 'Refreshing home events for user=$userId');

  try {
    final result = await supabase
        .rpc('get_user_home_events', params: {'p_user_id': userId});

    if (result != null) {
      FFAppState().update(() {
        FFAppState().homePageEvents = UserEventsHomeStruct.fromMap(result);
      });

      _log('Home events refreshed on resume ✓');
    } else {
      _logWarn('Resume refresh — RPC returned null');
    }
  } catch (e) {
    _logError('Home events refresh on resume failed', e);
  }
}

// ---------------------------------------------------------------------------
// 7. SUPABASE STREAM
// ---------------------------------------------------------------------------
final Set<String> _processedNotificationIds = {};
StreamSubscription<List<Map<String, dynamic>>>? _notificationSubscription;
void cancelNotificationStream() {
  if (_notificationSubscription != null) {
    _notificationSubscription?.cancel();

    _notificationSubscription = null;

    _log('Notification stream cancelled ✓');
  } else {
    _logWarn('cancelNotificationStream called with no active subscription');
  }
}

Future<void> _startNotificationStream(
  SupabaseClient supabase,
  String userId,
) async {
  cancelNotificationStream();

  _logStep('Stream', 'Opening realtime stream for user: $userId');

  _notificationSubscription = supabase
      .from('notifications')
      .stream(primaryKey: ['id'])
      .eq('recipient_user_id', userId)
      .order('created_at', ascending: false)
      .limit(1)
      .listen(
        (List<Map<String, dynamic>> data) async {
          _logStep('Stream', 'Event received — rows: ${data.length}');

          if (data.isEmpty) {
            _logWarn('Stream emitted empty data — skipping');

            return;
          }

          final alert = data.first;

          final String alertId = alert['id']?.toString() ?? 'unknown';

          final bool isRead = alert['is_read'] ?? false;

          final String? createdAtStr = alert['created_at'];

          _logStep(
              'Stream',
              'id=$alertId | '
                  'is_read=$isRead | '
                  'is_delivered=${alert['is_delivered']} | '
                  'created_at=$createdAtStr | '
                  'app_title=${alert['app_title']} | '
                  'team_id=${alert['team_id']} | '
                  'link_page=${alert['link_page']}');

          if (_processedNotificationIds.contains(alertId)) {
            _logWarn('Skipping — notification $alertId already '
                'processed this session');

            return;
          }

          if (alert['is_delivered'] == true) {
            _logWarn(
                'Skipping — notification $alertId already delivered via another channel');

            return;
          }

          if (createdAtStr == null) {
            _logError('Skipping — notification $alertId has null created_at');

            return;
          }

          final createdAt = DateTime.parse('${createdAtStr}Z').toUtc();

          final DateTime nowUtc = DateTime.now().toUtc();

          final int ageSeconds = nowUtc.difference(createdAt).inSeconds.abs();

          _logStep(
              'Stream',
              'createdAt (UTC)=$createdAt | '
                  'nowUtc=$nowUtc | '
                  'ageSeconds=$ageSeconds (limit: 60s)');

          if (ageSeconds > 60) {
            _logWarn('Skipping — notification $alertId is ${ageSeconds}s '
                'old (limit: 60s)');

            return;
          }

          _processedNotificationIds.add(alertId);

          _log('Notification $alertId added to processed set ✓');

          _log('Notification $alertId passed all checks — handling');

          await _handleNewNotification(supabase, userId, alert);
        },
        onError: (error) {
          _logError('Realtime stream emitted error', error);
        },
      );

  _log('Notification stream active ✓');
}

// ---------------------------------------------------------------------------
// 8. HANDLER
// ---------------------------------------------------------------------------
Future<void> _handleNewNotification(
  SupabaseClient supabase,
  String userId,
  Map<String, dynamic> alert,
) async {
  final String alertId = alert['id'].toString();

  _logStep('Handler', 'Processing id=$alertId');

  _logStep(
      'Handler', 'Resolving team name from team_id=${alert['team_id']}...');

  String teamName = 'CoachSmart';

  final int? teamId = alert['team_id'] is int
      ? alert['team_id'] as int
      : int.tryParse(alert['team_id']?.toString() ?? '');

  if (teamId != null) {
    try {
      final teamResult = await supabase
          .from('teams')
          .select('team_name')
          .eq('team_id', teamId)
          .single();

      final String? resolved = teamResult['team_name']?.toString();

      if (resolved != null && resolved.isNotEmpty) {
        teamName = resolved;

        _log('Team name resolved: "$teamName" ✓');
      } else {
        _logWarn('team_name was null or empty for team_id=$teamId — '
            'using fallback "$teamName"');
      }
    } catch (e) {
      _logError(
          'Team name lookup failed for team_id=$teamId — '
          'using fallback "$teamName"',
          e);
    }
  } else {
    _logWarn('team_id is null on notification $alertId — '
        'using fallback "$teamName"');
  }

  _logStep('Handler', 'Calling get_user_home_events RPC for user=$userId...');

  try {
    final result = await supabase
        .rpc('get_user_home_events', params: {'p_user_id': userId});

    _logStep('Handler', 'RPC result — null=${result == null}');

    if (result != null) {
      _logStep('Handler', 'Updating FFAppState.homePageEvents...');

      FFAppState().update(() {
        FFAppState().homePageEvents = UserEventsHomeStruct.fromMap(result);
      });

      _log('FFAppState.homePageEvents updated ✓');
    } else {
      _logWarn('RPC returned null — home events not refreshed. '
          'Banner will still show.');
    }
  } catch (e) {
    _logError('get_user_home_events RPC threw an exception', e);
  }

  _logStep('Handler', 'Proceeding to badge update...');

  await _updateBadge(supabase, userId);

  try {
    await supabase
        .from('notifications')
        .update({'is_delivered': true}).eq('id', alertId);

    _log('Notification $alertId marked is_delivered=true ✓');
  } catch (e) {
    _logError('Failed to mark $alertId as is_delivered=true', e);
  }

  if (_CooldownManager.isActive) {
    _logWarn('Cooldown still active — popup suppressed for $alertId');
  } else {
    _log('Cooldown clear — triggering popup for $alertId');

    await _showPopup(alert, teamName, supabase);
  }

  _log('Handler fully complete for $alertId ✓');
}

// ---------------------------------------------------------------------------
// 9. BADGE
// ---------------------------------------------------------------------------
Future<void> refreshAppBadge() async {
  if (_activeSupabase != null && _activeUserId != null) {
    await _updateBadge(_activeSupabase!, _activeUserId!);
  }
}

Future<void> _updateBadge(SupabaseClient supabase, String userId) async {
  if (kIsWeb) {
    _logWarn('Badge update skipped — not supported on web');

    return;
  }

  _logStep('Badge', 'Querying unread count for user=$userId...');

  try {
    final unreadResponse = await supabase
        .from('notifications')
        .select('id')
        .eq('recipient_user_id', userId)
        .eq('is_read', false);

    final int unreadCount = (unreadResponse as List).length;

    _logStep('Badge', 'Unread count = $unreadCount');

    final bool supported = await FlutterAppBadger.isAppBadgeSupported();

    _logStep('Badge', 'Badge supported: $supported');

    if (supported) {
      if (unreadCount <= 0) {
        FlutterAppBadger.removeBadge();
      } else {
        FlutterAppBadger.updateBadgeCount(unreadCount);
      }

      _log('App badge set to $unreadCount ✓');
    }
  } catch (e) {
    _logError('Badge update failed', e);
  }
}

// ---------------------------------------------------------------------------
// 10. POPUP
// ---------------------------------------------------------------------------
Future<void> _showPopup(
  Map<String, dynamic> alert,
  String teamName,
  SupabaseClient supabase,
) async {
  _logStep('Popup', 'Resolving OverlayState...');

  _logStep('Popup', 'teamName="$teamName"');

  OverlayState? overlay;

  String overlaySource = 'none';

  try {
    if (_navigatorState != null && _navigatorState!.mounted) {
      final OverlayState? o = _navigatorState!.overlay;

      if (o != null) {
        overlay = o;

        overlaySource = 'navigatorState.overlay';

        _logStep('Popup', 'Overlay resolved via navigatorState.overlay ✓');
      } else {
        _logWarn('navigatorState.overlay is null');
      }
    } else {
      _logWarn('Stored navigatorState: '
          '${_navigatorState == null ? "null" : "not mounted"}');
    }
  } catch (e) {
    _logError('Strategy 1 (navigatorState.overlay) threw', e);
  }

  if (overlay == null) {
    try {
      final BuildContext? fc =
          WidgetsBinding.instance.focusManager.primaryFocus?.context;

      _logStep(
          'Popup',
          'focusManager context: ${fc != null ? "found" : "null"} | '
              'mounted: ${fc?.mounted}');

      if (fc != null && fc.mounted) {
        final NavigatorState? nav = Navigator.maybeOf(fc, rootNavigator: true);

        final OverlayState? o = nav?.overlay;

        if (o != null) {
          overlay = o;

          overlaySource = 'focusManager+rootNavigator';

          _logStep(
              'Popup', 'Overlay resolved via focusManager+rootNavigator ✓');
        }
      }
    } catch (e) {
      _logError('Strategy 2 (focusManager+rootNavigator) threw', e);
    }
  }

  if (overlay == null) {
    try {
      _logStep('Popup', 'Strategy 3 — refreshing NavigatorState from tree...');

      _refreshNavigatorContext();

      if (_navigatorState != null && _navigatorState!.mounted) {
        final OverlayState? o = _navigatorState!.overlay;

        if (o != null) {
          overlay = o;

          overlaySource = 'fresh navigatorState walk';

          _logStep('Popup', 'Overlay resolved via fresh tree walk ✓');
        }
      }
    } catch (e) {
      _logError('Strategy 3 (fresh tree walk) threw', e);
    }
  }

  if (overlay == null) {
    _logError('All overlay strategies failed — banner cannot show. '
        'navigatorState='
        '${_navigatorState == null ? "null" : "not mounted"}');

    return;
  }

  _log('OverlayState resolved via $overlaySource ✓');

  final String title = alert['app_title']?.toString() ?? 'New notification';

  final String body = alert['app_body']?.toString() ?? '';

  final String linkPage = alert['link_page']?.toString() ?? '';

  final String notificationId = alert['id'].toString();

  final int? eventId = alert['event_id'] is int
      ? alert['event_id'] as int
      : int.tryParse(alert['event_id']?.toString() ?? '');

  _logStep(
      'Popup',
      'app_title="$title" | '
          'app_body="$body" | '
          'link_page="$linkPage" | '
          'notification_id="$notificationId" | '
          'teamName="$teamName"');

  _insertBanner(overlay, title, body, teamName, linkPage, notificationId,
      supabase, eventId);
}

// ---------------------------------------------------------------------------
// 11. BANNER MANAGER
// ---------------------------------------------------------------------------
OverlayEntry? _activeBannerEntry;
Timer? _autoDismissTimer;
void _dismissBanner() {
  _logStep(
      'BannerManager',
      'dismissBanner | '
          'entry=${_activeBannerEntry != null ? "exists" : "null"} | '
          'timer=${_autoDismissTimer != null ? "exists" : "null"}');

  _autoDismissTimer?.cancel();

  _autoDismissTimer = null;

  try {
    _activeBannerEntry?.remove();
  } catch (e) {
    _logError('_dismissBanner: entry.remove() threw (already detached?)', e);
  }

  _activeBannerEntry = null;

  _log('Banner dismissed and removed from overlay ✓');
}

void _pauseTimer() {
  _logStep(
      'BannerManager',
      'pauseTimer | '
          'timer=${_autoDismissTimer != null ? "exists" : "null"}');

  _autoDismissTimer?.cancel();

  _logStep('BannerManager', 'Auto-dismiss timer paused');
}

void _insertBanner(
  OverlayState overlay,
  String title,
  String body,
  String teamName,
  String linkPage,
  String notificationId,
  SupabaseClient supabase,
  int? eventId,
) {
  _logStep(
      'BannerManager',
      'insertBanner | '
          'existingEntry=${_activeBannerEntry != null} | '
          'teamName="$teamName" | '
          'linkPage="$linkPage" | '
          'notificationId="$notificationId"');

  if (_activeBannerEntry != null) {
    _logStep(
        'BannerManager', 'Removing existing banner before inserting new one');

    _autoDismissTimer?.cancel();

    try {
      _activeBannerEntry?.remove();
    } catch (e) {
      _logError('insertBanner: existing entry.remove() threw', e);
    }

    _activeBannerEntry = null;
  }

  final int instanceId = ++_bannerInstanceCount;

  _activeBannerEntry = OverlayEntry(
    builder: (_) => _SlickBanner(
      title: title,
      body: body,
      teamName: teamName,
      linkPage: linkPage,
      notificationId: notificationId,
      supabase: supabase,
      eventId: eventId,
      instanceId: instanceId,
      onDismiss: _dismissBanner,
      onDragStart: _pauseTimer,
    ),
  );

  try {
    overlay.insert(_activeBannerEntry!);

    _log('Banner #$instanceId inserted into overlay ✓');
  } catch (e) {
    _logError('overlay.insert() threw — banner not shown', e);

    _activeBannerEntry = null;

    return;
  }

  _autoDismissTimer = Timer(const Duration(seconds: 4), () {
    _logStep(
        'BannerManager', 'Auto-dismiss timer fired for banner #$instanceId');

    _dismissBanner();
  });

  _log('Auto-dismiss timer started (4s) for banner #$instanceId');
}

// ---------------------------------------------------------------------------
// 12. BANNER WIDGET
// ---------------------------------------------------------------------------
class _SlickBanner extends StatefulWidget {
  const _SlickBanner({
    required this.title,
    required this.body,
    required this.teamName,
    required this.linkPage,
    required this.notificationId,
    required this.supabase,
    this.eventId,
    required this.instanceId,
    required this.onDismiss,
    required this.onDragStart,
  });

  final String title;

  final String body;

  final String teamName;

  final String linkPage;

  final String notificationId;

  final SupabaseClient supabase;

  final int? eventId;

  final int instanceId;

  final VoidCallback onDismiss;

  final VoidCallback onDragStart;

  @override
  State<_SlickBanner> createState() => _SlickBannerState();
}

class _SlickBannerState extends State<_SlickBanner>
    with SingleTickerProviderStateMixin {
  AnimationController? _ctrl;

  Animation<Offset>? _slide;

  Animation<double>? _fade;

  double _dragOffset = 0.0;

  bool _dismissing = false;

  void _i(String step, String detail) =>
      _logStep('Banner#${widget.instanceId}.$step', detail);

  void _iWarn(String msg) => _logWarn('Banner#${widget.instanceId} — $msg');

  void _iError(String msg, [Object? e]) =>
      _logError('Banner#${widget.instanceId} — $msg', e);

  void _dumpState(String location) {
    _logBannerState(
      location,
      widget.instanceId,
      mounted: mounted,
      ctrlNull: _ctrl == null,
      slideNull: _slide == null,
      fadeNull: _fade == null,
      dismissing: _dismissing,
      dragOffset: _dragOffset,
    );
  }

  void _safeSetState(String caller, VoidCallback fn) {
    _i(
        'safeSetState',
        'called from $caller | '
            'mounted=$mounted | '
            'ctrlNull=${_ctrl == null}');

    if (!mounted) {
      _iWarn('safeSetState[$caller] aborted — not mounted');

      _dumpState('safeSetState[$caller]:notMounted');

      return;
    }

    if (_ctrl == null) {
      _iWarn('safeSetState[$caller] aborted — controller is null');

      _dumpState('safeSetState[$caller]:ctrlNull');

      return;
    }

    try {
      setState(fn);

      _i('safeSetState', '$caller — setState completed ✓');
    } catch (e) {
      _iError('safeSetState[$caller] setState threw', e);

      _dumpState('safeSetState[$caller]:threw');
    }
  }

  @override
  void initState() {
    super.initState();

    _i(
        'initState',
        'begin — instance #${widget.instanceId} | '
            'title="${widget.title}" | '
            'teamName="${widget.teamName}" | '
            'notificationId="${widget.notificationId}" | '
            'linkPage="${widget.linkPage}"');

    _ctrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 440),
    );

    _i('initState', 'AnimationController created ✓');

    _slide = Tween<Offset>(
      begin: const Offset(0.0, -1.6),
      end: Offset.zero,
    ).animate(CurvedAnimation(
      parent: _ctrl!,
      curve: Curves.easeOutCubic,
      reverseCurve: Curves.easeInQuart,
    ));

    _i('initState', 'slide animation created ✓');

    _fade = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _ctrl!,
        curve: const Interval(0.0, 0.4, curve: Curves.easeIn),
        reverseCurve: const Interval(0.6, 1.0, curve: Curves.easeOut),
      ),
    );

    _i('initState', 'fade animation created ✓');

    WidgetsBinding.instance.addPostFrameCallback((_) {
      _i('postFrameCallback',
          'fired | mounted=$mounted | ctrlNull=${_ctrl == null}');

      if (mounted && _ctrl != null) {
        _ctrl!.forward();

        _i('postFrameCallback', 'forward() called — animation started ✓');
      } else {
        _iWarn('postFrameCallback — skipping forward() | '
            'mounted=$mounted | ctrlNull=${_ctrl == null}');

        _dumpState('postFrameCallback:skipped');
      }
    });

    _i('initState', 'complete');
  }

  @override
  void dispose() {
    _i(
        'dispose',
        'begin | ctrlNull=${_ctrl == null} | '
            'dismissing=$_dismissing');

    _ctrl?.dispose();

    _ctrl = null;

    _i('dispose', 'complete');

    super.dispose();
  }

  Future<void> _animateOut() async {
    if (_dismissing) {
      _iWarn('animateOut — already dismissing, skipping');

      return;
    }

    if (!mounted) {
      _iWarn('animateOut — not mounted');

      _dumpState('animateOut:notMounted');

      return;
    }

    if (_ctrl == null) {
      _iWarn('animateOut — controller null, calling onDismiss directly');

      _dumpState('animateOut:ctrlNull');

      widget.onDismiss();

      return;
    }

    _dismissing = true;

    _i('animateOut', 'starting reverse animation...');

    try {
      await _ctrl!.reverse();

      _i('animateOut', 'reverse animation complete ✓');
    } catch (e) {
      _iError('animateOut reverse animation threw', e);
    }

    if (mounted) {
      widget.onDismiss();
    } else {
      _dismissBanner();
    }
  }

  Future<void> _handleTap() async {
    _i(
        'tap',
        'received | notificationId="${widget.notificationId}" | '
            'linkPage="${widget.linkPage}"');

    HapticFeedback.selectionClick();

    await Future.wait([
      _markNotificationRead(widget.supabase, widget.notificationId),
      _animateOut(),
    ]);

    if (widget.eventId != null || widget.linkPage.isNotEmpty) {
      _i('tap', 'navigating after dismiss');

      await _navigateFromBannerLink(widget.linkPage, eventId: widget.eventId);
    } else {
      _iWarn('tap — nothing to open');
    }
  }

  @override
  Widget build(BuildContext context) {
    _i(
        'build',
        'called | ctrlNull=${_ctrl == null} | '
            'mounted=$mounted | dragOffset=$_dragOffset');

    if (_ctrl == null || _slide == null || _fade == null) {
      _iWarn('build — animations not ready, returning SizedBox.shrink()');

      return const SizedBox.shrink();
    }

    final double topPad = MediaQuery.of(context).padding.top;

    _i('build', 'topPad=$topPad');

    const Color cardBg = Color(0xFFE7EBEE);

    const Color titleColor = Color(0xFF1E222B);

    const Color subtitleColor = Color(0xFFA3A3A3);

    const Color pillColor = Color(0x1A1E222B);

    const Color borderColor = Color(0x9987C232);

    const Color iconBg = Color(0xFF87C232);

    const Color iconFg = Color(0xFF1E222B);

    const Color shadowColor = Color(0x591E222B);

    const Color accentBar = Color(0xFF87C232);

    return Stack(
      children: [
        Positioned(
          top: topPad + 10 + _dragOffset,
          left: 12,
          right: 12,
          child: GestureDetector(
            behavior: HitTestBehavior.translucent,
            onVerticalDragStart: (_) {
              _i('drag', 'start | dragOffset=$_dragOffset');

              widget.onDragStart();
            },
            onVerticalDragUpdate: (details) {
              final double next = _dragOffset + details.delta.dy;

              if (next > 8.0) return;

              _safeSetState(
                  'dragUpdate', () => _dragOffset = next.clamp(-300.0, 8.0));
            },
            onVerticalDragEnd: (details) {
              final double? velocity = details.primaryVelocity;

              final bool flung = (velocity ?? 0) < -500;

              _i(
                  'drag',
                  'end | velocity=$velocity | '
                      'flung=$flung | dragOffset=$_dragOffset');

              if (flung || _dragOffset < -72) {
                _i('drag', 'threshold met — dismissing via swipe');

                HapticFeedback.lightImpact();

                _animateOut();
              } else {
                _i('drag', 'threshold not met — snapping back');

                _safeSetState('dragEnd:snapBack', () => _dragOffset = 0.0);
              }
            },
            onTap: _handleTap,
            child: SlideTransition(
              position: _slide!,
              child: FadeTransition(
                opacity: _fade!,
                child: Material(
                  color: Colors.transparent,
                  child: Container(
                    decoration: BoxDecoration(
                      color: cardBg,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: borderColor, width: 1.0),
                      boxShadow: const [
                        BoxShadow(
                          color: shadowColor,
                          blurRadius: 24,
                          offset: Offset(0, 6),
                        ),
                      ],
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(16),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Padding(
                            padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
                                  width: 36,
                                  height: 4,
                                  margin: const EdgeInsets.only(bottom: 10),
                                  decoration: BoxDecoration(
                                    color: pillColor,
                                    borderRadius: BorderRadius.circular(2),
                                  ),
                                ),
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      width: 40,
                                      height: 40,
                                      decoration: BoxDecoration(
                                        color: iconBg,
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: const Icon(
                                        Icons.notifications_rounded,
                                        size: 22,
                                        color: iconFg,
                                      ),
                                    ),
                                    const SizedBox(width: 11),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Row(
                                            children: [
                                              Expanded(
                                                child: Text(
                                                  widget.teamName.toUpperCase(),
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w700,
                                                    letterSpacing: 0.8,
                                                    color: subtitleColor,
                                                  ),
                                                ),
                                              ),
                                              const Text(
                                                'now',
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  color: subtitleColor,
                                                ),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(height: 3),
                                          Text(
                                            widget.title,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 15,
                                              fontWeight: FontWeight.w600,
                                              color: titleColor,
                                              height: 1.3,
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            widget.body,
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w500,
                                              color: subtitleColor,
                                              height: 1.4,
                                            ),
                                          ),
                                          const SizedBox(height: 6),
                                          Row(
                                            children: [
                                              const Icon(
                                                Icons.touch_app_rounded,
                                                size: 11,
                                                color: Color(0xFF87C232),
                                              ),
                                              const SizedBox(width: 3),
                                              Text(
                                                widget.eventId != null
                                                    ? 'Tap to open event'
                                                    : 'Tap to view',
                                                style: const TextStyle(
                                                  fontSize: 11,
                                                  color: Color(0xFF87C232),
                                                  fontWeight: FontWeight.w500,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          Container(
                            height: 3,
                            color: accentBar,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// 13. SIGNED-IN USER
// ---------------------------------------------------------------------------
Future<void> _startForUser(SupabaseClient supabase, String userId) async {
  if (_activeUserId == userId && _notificationSubscription != null) {
    _logStep('Auth', 'Already running for user=$userId');

    return;
  }

  _log('Starting notifications for user=$userId');

  _activeSupabase = supabase;

  _activeUserId = userId;

  _processedNotificationIds.clear();

  _refreshNavigatorContext();

  await _startNotificationStream(supabase, userId);

  await _updateBadge(supabase, userId);
}

Future<void> _stopForUser() async {
  _log('Stopping notifications (signed out)');

  cancelNotificationStream();

  _activeSupabase = null;

  _activeUserId = null;

  _processedNotificationIds.clear();

  if (!kIsWeb) {
    try {
      if (await FlutterAppBadger.isAppBadgeSupported()) {
        FlutterAppBadger.removeBadge();
      }
    } catch (e) {
      _logError('Clearing badge on sign-out failed', e);
    }
  }
}

Future<void> _handlePushTap(RemoteMessage message,
    {bool coldStart = false}) async {
  final String? notificationId = message.data['notification_id'];

  final String linkPage = message.data['link_page'] ?? '';

  _logStep('PushTap',
      'coldStart=$coldStart | notificationId=$notificationId | linkPage=$linkPage');

  final supabase = Supabase.instance.client;

  if (supabase.auth.currentUser == null) {
    _logWarn('PushTap — nobody signed in, not navigating');

    return;
  }

  if (notificationId != null && notificationId.isNotEmpty) {
    await _markNotificationRead(supabase, notificationId);
  }

  if (coldStart) {
    await _waitForAppReady();
  }

  await _openPushTarget(message, linkPage);

// Cold start: check the page really opened, and open it once more if the

// app's start-up replaced it.

  if (coldStart && !kIsWeb) {
    await Future.delayed(const Duration(milliseconds: 1200));

    final String location = _currentLocation();

    final bool isLive =
        (message.data['live_event_id']?.toString() ?? '').isNotEmpty;

    final bool isVideo =
        (message.data['drill_video_game']?.toString() ?? '').isNotEmpty;

    final bool isPlan =
        (message.data['plan_import_id']?.toString() ?? '').isNotEmpty;

    final String expected = isPlan
        ? 'planCheck'
        : (isVideo ? '/g' : (isLive ? 'liveUpdate' : 'eventDetails'));

    _logStep('ColdStart', 'Check | location=$location | expected=$expected');

    if (location.isNotEmpty && !location.contains(expected)) {
      _logWarn('[ColdStart] Page was replaced during start-up, opening again');

      await _openPushTarget(message, linkPage);
    }
  }
}

Future<void> _openPushTarget(RemoteMessage message, String linkPage) async {
// Live match alerts (score, half time, full time) open the live screen:

// the FlutterFlow page whose route is /liveUpdate, with parameter eventID

  final String liveEventId = message.data['live_event_id']?.toString() ?? '';

  if (liveEventId.isNotEmpty && !kIsWeb) {
    try {
      _refreshNavigatorContext();

      if (_navigatorContext != null && _navigatorContext!.mounted) {
        _navigatorContext!.push('/liveUpdate?eventID=$liveEventId');

        _log('[PushTap] Navigated to /liveUpdate eventId=$liveEventId ✓');

        return;
      }
    } catch (e) {
      _logError('[PushTap] Live page navigation failed, opening the event', e);
    }
  }

  // "Your plan is ready to check" (plan-import edge function, Ken
  // 2026-12-13): open Check your plan.
  final String planImport = message.data['plan_import_id']?.toString() ?? '';

  if (planImport.isNotEmpty && !kIsWeb) {
    try {
      _refreshNavigatorContext();

      if (_navigatorContext != null && _navigatorContext!.mounted) {
        _navigatorContext!.push('/planCheck?id=$planImport');

        _log('[PushTap] Navigated to plan upload $planImport ✓');

        return;
      }
    } catch (e) {
      _logError('[PushTap] Plan check navigation failed', e);
    }
  }

  // "Your drill video is ready" (drill-video edge function): open the game,
  // where Download video is now instant.
  final String videoGame = message.data['drill_video_game']?.toString() ?? '';

  if (videoGame.isNotEmpty && !kIsWeb) {
    try {
      _refreshNavigatorContext();

      if (_navigatorContext != null && _navigatorContext!.mounted) {
        _navigatorContext!.push('/g?id=$videoGame');

        _log('[PushTap] Navigated to game $videoGame for its video ✓');

        return;
      }
    } catch (e) {
      _logError('[PushTap] Game page navigation failed', e);
    }
  }

  await _navigateFromPushLink(linkPage);
}

/// Cold start: FlutterFlow shows its loading screen for about a second and
/// loads the signed-in user before it builds Home. A page opened before then
/// is lost, so wait until the app says it is ready, then let Home build.
Future<void> _waitForAppReady() async {
  final AppStateNotifier notifier = AppStateNotifier.instance;

  final DateTime deadline = DateTime.now().add(const Duration(seconds: 15));

  while (notifier.loading && DateTime.now().isBefore(deadline)) {
    await Future.delayed(const Duration(milliseconds: 100));
  }

  _logStep('ColdStart', 'App ready=${!notifier.loading}');

  await Future.delayed(const Duration(milliseconds: 700));
}

/// The page currently showing, e.g. '/eventDetails?eventID=12'.
String _currentLocation() {
  try {
    final BuildContext? ctx = appNavigatorKey.currentContext;

    if (ctx == null) return '';

    return GoRouter.of(ctx).getCurrentLocation();
  } catch (e) {
    _logError('Could not read the current page', e);

    return '';
  }
}

void _registerPushTapListener() {
  if (kIsWeb || _pushTapListenerRegistered) return;

  _pushTapListenerRegistered = true;

  FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) async {
    _logStep('PushTap', 'onMessageOpenedApp fired | data=${message.data}');

    await _handlePushTap(message);
  });

  _log('onMessageOpenedApp listener registered ✓');
}

Future<void> _handleInitialMessageOnce() async {
  if (kIsWeb || _initialMessageHandled) return;

  _initialMessageHandled = true;

  final RemoteMessage? initialMessage =
      await FirebaseMessaging.instance.getInitialMessage();

  if (initialMessage != null) {
    _logStep('PushTap',
        'getInitialMessage — app launched from a push | data=${initialMessage.data}');

    await _handlePushTap(initialMessage, coldStart: true);
  } else {
    _logStep('Init', 'getInitialMessage — normal launch');
  }
}

// ---------------------------------------------------------------------------
// ENTRY POINT
// ---------------------------------------------------------------------------
Future<void> registerBackgroundMessageHandler() async {
  print('$_tag ════════════════════════════════════════');

  print('$_tag registerBackgroundMessageHandler START');

  print('$_tag ════════════════════════════════════════');

  _initLifecycle();

  await _initFirebase();

  await _requestPermissions();

  WidgetsBinding.instance.addPostFrameCallback((_) async {
    _logStep('Init', 'Post-frame callback firing...');

    final supabase = Supabase.instance.client;

    _registerPushTapListener();

// Start now if already signed in, then follow every login / logout.

    final currentUser = supabase.auth.currentUser;

    if (currentUser != null) {
      await _startForUser(supabase, currentUser.id);

      await _handleInitialMessageOnce();
    } else {
      _logWarn('No user yet — will start after login');
    }

    await _authSubscription?.cancel();

    _authSubscription = supabase.auth.onAuthStateChange.listen((data) async {
      final AuthChangeEvent event = data.event;

      final String? uid = data.session?.user.id;

      _logStep('Auth', 'event=${event.name} | user=$uid');

      if (event == AuthChangeEvent.signedOut || uid == null) {
        if (_activeUserId != null) await _stopForUser();

        return;
      }

      if (uid != _activeUserId) {
        await _startForUser(supabase, uid);

        await _handleInitialMessageOnce();
      }
    });

    _log('registerBackgroundMessageHandler COMPLETE ✓');
  });
}
