import 'package:flutter_test/flutter_test.dart';
import 'package:coach_smart_v2/v3/v3_event_time.dart';

void main() {
  test('event clock time is never shifted into the phone zone', () {
    final a = v3EventClock('2026-12-20T11:00:00+00:00')!;
    final b = v3EventClock('2026-12-20T11:00:00')!;
    for (final t in [a, b]) {
      expect([t.year, t.month, t.day, t.hour, t.minute], [2026, 12, 20, 11, 0]);
      expect(t.isUtc, isFalse);
    }
    expect(v3EventClock(null), isNull);
    expect(v3EventClock(''), isNull);
  });
}
