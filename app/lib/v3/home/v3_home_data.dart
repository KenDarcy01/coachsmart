// Helpers that turn get_user_home_events rows into what the v3 home shows:
// local times, the timeline (one day marker per day, one "next" event) and
// the reply state of each row. Spec: docs/design/home-v3/HOME-V3-DESIGN.md.
import '/backend/schema/structs/index.dart';

import 'package:intl/intl.dart';

/// The event's time as Irish wall-clock time.
///
/// events.event_date_time stores the wall-clock time labelled UTC, so the
/// clock components are taken as-is (never shifted into the phone's zone).
/// Prefers the raw `event_date_time` the RPC carries since 2026-11-11 and
/// falls back to the formatted text for an older RPC.
DateTime? eventLocalTime(EventsStruct e) {
  final raw = e.eventDateTime;
  if (raw.isNotEmpty) {
    final p = DateTime.tryParse(raw);
    if (p != null) {
      final u = p.isUtc ? p : p.toUtc();
      return DateTime(u.year, u.month, u.day, u.hour, u.minute);
    }
  }
  try {
    final t = DateFormat(
      "EEEE, dd MMMM, yyyy 'at' HH:mm",
      'en_US',
    ).parseUtc(e.eventDateTimeFormatted);
    return DateTime(t.year, t.month, t.day, t.hour, t.minute);
  } catch (_) {
    return null;
  }
}

String hhmm(DateTime t) => DateFormat('HH:mm').format(t);

/// 'in 2h 30m' under 24 hours, 'in 2 days' otherwise, '' once started
/// (design §6.1).
String countdown(DateTime t, DateTime now) {
  final d = t.difference(now);
  if (d.inMinutes < 1) return '';
  if (d.inHours < 1) return 'in ${d.inMinutes}m';
  if (d.inHours < 24) {
    final m = d.inMinutes % 60;
    return m == 0 ? 'in ${d.inHours}h' : 'in ${d.inHours}h ${m}m';
  }
  final days = (d.inHours / 24).ceil();
  return days == 1 ? 'in 1 day' : 'in $days days';
}

bool isCancelled(EventsStruct e) => e.eventStatus == 'cancelled';

/// The user's member on this event can answer at all. The home RPC picks the
/// user's lowest-level member on the team and includes admins (level 100+)
/// even though they are not asked to attend; the event page only lists
/// player-grade members (level below 100), so match it here
/// (Ken, 2026-11-09: admin on 2018 Boys saw buttons on home but not details).
bool canReply(EventsStruct e) => e.memberRoleLevel < 100;

/// The user still owes an answer on this event.
bool needsReply(EventsStruct e) =>
    e.requestAttendance && canReply(e) && e.responseId == 0 && !isCancelled(e);

/// Three equal-weight numbers for coaches, "14 attending" + muted rest for
/// everyone else; the words are always in this order (Attending, No reply,
/// Declined).
String attendanceLabel(EventsStruct e) =>
    '${e.acceptedCount} attending, ${e.noResponseCount} no reply, '
    '${e.declinedCount} declined';

/// One row of the timeline: an event, or today's quiet-day marker.
class TimelineItem {
  TimelineItem.event(
    this.event,
    this.time, {
    required this.showDay,
    required this.isNext,
  }) : quiet = false;

  TimelineItem.quietDay(this.time)
      : event = null,
        showDay = true,
        isNext = false,
        quiet = true;

  final EventsStruct? event;
  final DateTime time;
  final bool showDay; // first row of a calendar day: draw the numeral
  final bool isNext; // the one pulsing dot
  final bool quiet; // "Nothing on today"

  DateTime get day => DateTime(time.year, time.month, time.day);
}

/// Events in date order with a day marker on the first row of each day, the
/// first non-cancelled upcoming event marked as next, and a quiet-day row for
/// today when today has nothing on (design §5.4, §6.1, §6.6, §6.7).
///
/// The Events calendar shows one week, month or day at a time, so it passes
/// [nextEventId] (the next event may be outside what is listed) and turns
/// the quiet-day row off when today is not in view.
List<TimelineItem> buildTimeline(
  List<EventsStruct> events,
  DateTime now, {
  bool quietToday = true,
  int? nextEventId,
}) {
  final today = DateTime(now.year, now.month, now.day);
  final timed = <(EventsStruct, DateTime)>[];
  for (final e in events) {
    final t = eventLocalTime(e);
    if (t != null) timed.add((e, t));
  }
  timed.sort((a, b) => a.$2.compareTo(b.$2));

  final items = <TimelineItem>[];
  final hasToday = timed.any(
    (x) => DateTime(x.$2.year, x.$2.month, x.$2.day).isAtSameMomentAs(today),
  );
  if (!hasToday && quietToday) items.add(TimelineItem.quietDay(today));

  DateTime? lastDay;
  var nextFound = false;
  for (final (e, t) in timed) {
    final day = DateTime(t.year, t.month, t.day);
    final showDay = lastDay == null || !day.isAtSameMomentAs(lastDay);
    final isNext = nextEventId != null
        ? e.eventId == nextEventId
        : !nextFound && !isCancelled(e);
    if (isNext) nextFound = true;
    items.add(TimelineItem.event(e, t, showDay: showDay, isNext: isNext));
    lastDay = day;
  }
  return items;
}

/// The day whose numeral is green: the day of the next event.
DateTime? nextDay(List<TimelineItem> items) {
  for (final i in items) {
    if (i.isNext) return i.day;
  }
  return null;
}

// ---- Events calendar (Ken, 2026-12-11) -------------------------------------
// A week of days over the events, which slides down into the whole month.
// Days are plain local dates (midnight); the arithmetic goes through the
// DateTime constructor so a clock change never shifts a day.

DateTime dayOf(DateTime t) => DateTime(t.year, t.month, t.day);

DateTime addDays(DateTime d, int n) => DateTime(d.year, d.month, d.day + n);

bool sameDay(DateTime a, DateTime b) =>
    a.year == b.year && a.month == b.month && a.day == b.day;

/// Whole days from [a] to [b] (negative when b is earlier).
int daysBetween(DateTime a, DateTime b) => DateTime.utc(b.year, b.month, b.day)
    .difference(DateTime.utc(a.year, a.month, a.day))
    .inDays;

/// The Monday of the week [d] is in (weeks run Monday to Sunday).
DateTime weekStart(DateTime d) => addDays(dayOf(d), 1 - d.weekday);

DateTime monthStart(DateTime d) => DateTime(d.year, d.month);

DateTime monthEnd(DateTime d) => DateTime(d.year, d.month + 1, 0);

/// The Monday the month's grid starts on (it may be in the month before).
DateTime monthGridStart(DateTime month) => weekStart(monthStart(month));

/// How many Monday-to-Sunday rows the month's grid needs (4 to 6).
int monthRows(DateTime month) =>
    daysBetween(monthGridStart(month), monthEnd(month)) ~/ 7 + 1;

bool isMatchEvent(EventsStruct e) =>
    e.eventType.trim().toLowerCase() == 'match';

/// The id of the next event: the first that is not cancelled, in date order.
int? nextEventIdOf(List<EventsStruct> events) {
  EventsStruct? best;
  DateTime? bestTime;
  for (final e in events) {
    if (isCancelled(e)) continue;
    final t = eventLocalTime(e);
    if (t == null) continue;
    if (bestTime == null || t.isBefore(bestTime)) {
      best = e;
      bestTime = t;
    }
  }
  return best?.eventId;
}

/// The calendar's dots: for each day, one entry per event that is still on,
/// true for a match, matches first (Ken, 2026-12-11: dots by event type).
Map<DateTime, List<bool>> eventDots(List<EventsStruct> events) {
  final out = <DateTime, List<bool>>{};
  for (final e in events) {
    if (isCancelled(e)) continue;
    final t = eventLocalTime(e);
    if (t == null) continue;
    (out[dayOf(t)] ??= []).add(isMatchEvent(e));
  }
  for (final l in out.values) {
    l.sort((a, b) => a == b ? 0 : (a ? -1 : 1));
  }
  return out;
}

/// The events on the days [from] to [to], both included.
List<EventsStruct> eventsBetween(
  List<EventsStruct> events,
  DateTime from,
  DateTime to,
) {
  final a = dayOf(from), b = dayOf(to);
  return [
    for (final e in events)
      if (eventLocalTime(e) case final t?)
        if (!dayOf(t).isBefore(a) && !dayOf(t).isAfter(b)) e,
  ];
}
