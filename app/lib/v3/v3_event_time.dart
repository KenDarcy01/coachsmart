// Event times are Irish wall-clock times. events.event_date_time_2
// (timestamp without time zone) holds that clock time with no zone, and
// events.event_date_time holds the same clock time labelled UTC. Either way
// the clock fields are shown exactly as stored and never shifted into the
// phone's time zone (a phone set to Central Europe showed every event an
// hour late, 2026-12-14).

/// The event's clock time from event_date_time_2 or event_date_time, or null.
DateTime? v3EventClock(dynamic v) {
  final d = DateTime.tryParse('${v ?? ''}');
  if (d == null) return null;
  return DateTime(d.year, d.month, d.day, d.hour, d.minute);
}
