// v3 Pitch planner: the state the board, the phone view and the sheets
// share (club, the loaded week, the picked day) and the changes they make.
import 'package:flutter/foundation.dart';

import 'v3_pitch_api.dart';
import 'v3_pitch_models.dart';

class PitchController extends ChangeNotifier {
  PitchController(this.club, {this.api = const PitchApi(), DateTime? today})
      : day = dayOf(today ?? DateTime.now()),
        _today = dayOf(today ?? DateTime.now());

  final PitchClub club;
  final PitchApi api;
  final DateTime _today;

  DateTime day;
  PitchBoard? board;
  DateTime? _loadedMonday;
  String? error;
  bool loading = false;

  /// Day board shows one pitch's week (true) or every pitch for one day.
  /// Kept here so the header arrows step a week or a day to match (Ken
  /// 2026-12-18).
  bool boardWeek = true;
  bool busy = false;

  /// Shown once after the week was filled from the week before.
  String? rolledNote;

  /// group id -> default home pitch and time.
  Map<int, GroupHome> homes = const {};

  /// Sets of pitches that close together.
  List<ClosureGroup> closureGroups = const [];

  /// The loaded week's auto-filled bookings (not yet changed or kept).
  Set<int> autoIds = const {};

  /// League fixture changes this officer has not looked at yet.
  int unreadChanges = 0;

  Future<void> loadChanges() async {
    try {
      final r = await api.fixtureChanges(club.clubId);
      unreadChanges = int.tryParse('${r['unread']}') ?? 0;
      notifyListeners();
    } catch (_) {
      // Not set up yet for this club: no badge.
    }
  }

  DateTime get monday => mondayOf(day);
  DateTime get today => _today;
  int get season => day.year;

  String group(String teamName) =>
      groupName(teamName, season: season, clubName: club.name);

  Future<void> load({bool force = false}) async {
    final m = monday;
    if (!force && _loadedMonday == m && board != null) {
      notifyListeners();
      return;
    }
    loading = true;
    notifyListeners();
    try {
      // This week and later weeks start as a copy of the week before.
      if (!m.isBefore(mondayOf(_today))) {
        final n = await api.rollWeek(club.clubId, m);
        rolledNote = n > 0
            ? '$n training slot${n == 1 ? '' : 's'} carried over from the week before.'
            : null;
      }
      final b = await api.board(club.clubId, m, m.add(const Duration(days: 6)));
      board = b;
      try {
        homes = await api.groupHomes(club.clubId);
        autoIds = await api.autoIds(club.clubId, m);
      } catch (_) {
        // Defaults not set up yet: nothing to fill.
      }
      try {
        closureGroups = await api.closureGroups(club.clubId);
      } catch (_) {
        // Not set up yet: single pitches only.
      }
      if (_loadedMonday == null) loadChanges();
      _loadedMonday = m;
      error = null;
    } catch (e) {
      error = pitchErrorText(e);
    }
    loading = false;
    notifyListeners();
  }

  void pickDay(DateTime d) {
    day = dayOf(d);
    load();
  }

  void shiftDays(int n) => pickDay(day.add(Duration(days: n)));

  /// The board's ‹ › arrows: a week in Week view, a day in Day view.
  void step(int dir) => shiftDays(boardWeek ? 7 * dir : dir);

  void setBoardWeek(bool on) {
    if (boardWeek == on) return;
    boardWeek = on;
    notifyListeners();
  }

  /// Runs a change, then reloads the week. Returns the error text, if any.
  Future<String?> run(Future<void> Function() call) async {
    busy = true;
    notifyListeners();
    try {
      await call();
      busy = false;
      await load(force: true);
      return null;
    } catch (e) {
      busy = false;
      // Puts back anything shown early (a move or a new group session).
      await load(force: true);
      return pitchErrorText(e);
    }
  }

  int minutesFor(PlaceItem item) => (board?.durations ?? const PitchDurations())
      .minutesFor(item.kind, item.age);

  /// Puts an inbox item (or a matched event) on a pitch.
  Future<String?> place(
      PlaceItem item, Pitch pitch, DateTime start, DateTime end, int part,
      {String referee = '', String rooms = ''}) {
    final p = <String, dynamic>{
      'pitch_id': pitch.pitchId,
      'part': part,
      'starts_at': isoLocal(start),
      'ends_at': isoLocal(end),
      'kind': item.kind,
      'status': 'confirmed',
      if (referee.isNotEmpty) 'referee': referee,
      if (rooms.isNotEmpty) 'dressing_rooms': rooms,
    };
    if (item.request != null) {
      p['booking_id'] = item.request!.bookingId;
    } else if (item.event != null) {
      p['event_id'] = item.event!.eventId;
    } else if (item.fixture != null) {
      p['gaa_game_id'] = item.fixture!.gameId;
      p['title'] = item.title;
    }
    return run(() => api.saveBooking(club.clubId, p));
  }

  /// Marks an item as not on our pitches (away, or another venue). A
  /// declined request is removed (Ken, 2026-12-03).
  Future<String?> offsite(PlaceItem item) {
    if (item.request != null) {
      return run(() => api.deleteBooking(club.clubId, item.request!.bookingId,
          following: false));
    }
    final p = <String, dynamic>{
      'status': 'offsite',
      'starts_at': isoLocal(item.start),
      'ends_at': isoLocal(item.start.add(Duration(minutes: minutesFor(item)))),
      'kind': item.kind,
      'title': item.title,
      if (item.event != null) 'event_id': item.event!.eventId,
      if (item.fixture != null) 'gaa_game_id': item.fixture!.gameId,
      if (item.request != null) 'booking_id': item.request!.bookingId,
    };
    return run(() => api.saveBooking(club.clubId, p));
  }

  /// Adds or changes a hand-entered friendly or request.
  Future<String?> saveRequest(Map<String, dynamic> p) =>
      run(() => api.saveRequest(club.clubId, p));

  Future<String?> saveBooking(Map<String, dynamic> p) =>
      run(() => api.saveBooking(club.clubId, p));

  /// Saves a booking, then how it repeats when that is given.
  Future<String?> saveBookingRepeat(Map<String, dynamic> p,
          {bool? weekly, DateTime? until, int every = 1}) =>
      run(() async {
        final id =
            await api.saveBooking(club.clubId, p) ?? (p['booking_id'] as int?);
        if (weekly != null && id != null) {
          await api.setRepeat(club.clubId, id,
              weekly: weekly, until: until, every: every);
        }
      });

  /// Moves a booking on the board straight away, then saves it. The week is
  /// reloaded afterwards, which also puts it back if the save fails.
  Future<String?> moveBooking(
      Booking b, int pitchId, int part, DateTime start, DateTime end) {
    final list = board?.bookings;
    final i = list?.indexWhere((x) => x.bookingId == b.bookingId) ?? -1;
    if (list != null && i >= 0) {
      list[i] = b.moved(pitchId, part, start, end);
      notifyListeners();
    }
    return run(() => api.saveBooking(club.clubId, {
          'booking_id': b.bookingId,
          'pitch_id': pitchId,
          'part': part,
          'starts_at': isoLocal(start),
          'ends_at': isoLocal(end),
          'following': true,
        }));
  }

  Future<String?> deleteBooking(Booking b, {bool following = true}) => run(
      () => api.deleteBooking(club.clubId, b.bookingId, following: following));

  Future<String?> closePitch(
          int pitchId, DateTime from, DateTime to, String reason) =>
      run(() => api.saveClosure(club.clubId, pitchId, from, to, reason));

  Future<String?> reopen(Closure c) =>
      run(() => api.deleteClosure(club.clubId, c.closureId));

  Future<String?> closeGroup(
          ClosureGroup g, DateTime from, DateTime to, String reason) =>
      run(() => api.closeGroup(club.clubId, g.groupId, from, to, reason));

  /// The group a pitch belongs to, if any.
  ClosureGroup? closureGroupOf(int pitchId) {
    for (final g in closureGroups) {
      if (g.pitchIds.contains(pitchId)) return g;
    }
    return null;
  }

  /// Closures of the group's other pitches with the same dates as [c].
  List<Closure> groupClosuresLike(Closure c, ClosureGroup g) => [
        for (final x in board?.closures ?? const <Closure>[])
          if (g.pitchIds.contains(x.pitchId) &&
              x.from == c.from &&
              x.to == c.to)
            x
      ];

  Future<String?> reopenAll(List<Closure> list) => run(() async {
        for (final x in list) {
          await api.deleteClosure(club.clubId, x.closureId);
        }
      });

  /// Puts a group (a team placeholder) on a pitch for training.
  Future<String?> placeGroup(
      PitchGroup g, Pitch pitch, DateTime start, DateTime end, int part) {
    // Show it on the board straight away; the reload brings the real one.
    final list = board?.bookings;
    if (list != null) {
      try {
        list.add(Booking(
            bookingId: -DateTime.now().millisecondsSinceEpoch,
            pitchId: pitch.pitchId,
            part: part,
            start: start,
            end: end,
            teamId: g.teamId,
            groupId: g.groupId));
        notifyListeners();
      } on UnsupportedError {
        // A fixed list (an empty board): just wait for the reload.
      }
    }
    return saveBooking({
      'group_id': g.groupId,
      'pitch_id': pitch.pitchId,
      'part': part,
      'starts_at': isoLocal(start),
      'ends_at': isoLocal(end),
      'kind': 'training',
      'status': 'confirmed',
    });
  }

  Future<String?> publish() => run(() => api.publishWeek(club.clubId, monday));

  Future<String?> deleteGroup(int groupId) =>
      run(() => api.deleteGroup(club.clubId, groupId));

  Future<String?> setGroupActive(PitchGroup g, bool on) =>
      run(() => api.saveGroup(club.clubId,
          {'group_id': g.groupId, 'name': g.name, 'is_active': on}));

  Future<String?> syncGroups() => run(() => api.syncGroups(club.clubId));

  Future<String?> saveGroupHome(int groupId, GroupHome? h) =>
      run(() => api.saveGroupHome(club.clubId, groupId, h));

  /// Books [items] (from the defaults) and returns how many were added.
  Future<(int, String?)> autofill(List<Map<String, dynamic>> items) async {
    var added = 0;
    final err = await run(() async {
      final r = await api.autofill(club.clubId, items);
      added = int.tryParse('${r['added']}') ?? 0;
    });
    return (added, err);
  }

  Future<String?> autofillAccept() =>
      run(() => api.autofillAccept(club.clubId, monday));
  Future<String?> autofillUndo() =>
      run(() => api.autofillUndo(club.clubId, monday));

  Future<String?> saveGroup(Map<String, dynamic> g) =>
      run(() => api.saveGroup(club.clubId, g));

  /// The words for a booking on the board. Groups show their birth year
  /// beside the age (Ken, 2026-12-03): "U9 Boys · 2018 v Raheny".
  String titleOf(Booking b) {
    final grp = board?.group(b.groupId);
    if (b.eventId == null) {
      // A hand-entered friendly: "U9 Boys · 2018 v Raheny".
      if (grp != null && b.kind == 'match' && b.title.trim().isEmpty) {
        return b.opposition.isNotEmpty
            ? '${grp.label} v ${b.opposition}'
            : '${grp.label} friendly';
      }
      if (grp != null) {
        final t = b.title.trim();
        if (t.isEmpty || t.toLowerCase() == grp.name.toLowerCase()) {
          return grp.label;
        }
        // "U14 Boys v Raheny" saved as the title: keep one name.
        if (t.toLowerCase().startsWith('${grp.name.toLowerCase()} ')) {
          return '${grp.label}${t.substring(grp.name.length)}';
        }
        return '${grp.label} · $t';
      }
      if (b.title.isNotEmpty) return b.title;
    }
    final g = grp?.label ??
        board?.groupOfTeam(b.teamId)?.label ??
        (b.teamName.isEmpty ? b.title : group(b.teamName));
    if (b.kind == 'match' && b.opposition.isNotEmpty) {
      return '$g v ${b.opposition}';
    }
    return g.isEmpty ? (b.kind == 'match' ? 'Match' : 'Training') : g;
  }

  String titleOfEvent(BoardEvent e) {
    final g = board?.groupOfTeam(e.teamId)?.label ?? group(e.teamName);
    return e.isMatch && e.opposition.isNotEmpty ? '$g v ${e.opposition}' : g;
  }

  PlaceItem itemOfEvent(BoardEvent e) => PlaceItem(
      title: titleOfEvent(e),
      subtitle: e.location.isEmpty ? '' : 'Location: ${e.location}',
      start: e.start,
      kind: e.kind,
      codeKey: codeOf(e.code, female: e.female, name: e.teamName),
      event: e,
      age: ageOf(e.teamName, season: season),
      teamId: e.teamId,
      matchedPitchId: e.matchedPitchId);
}
