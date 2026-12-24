import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coach_smart_v2/v3/v3_live_tidy.dart';

void main() {
  Future<String?> tidy(String s, List<String> calls,
      {Duration after = const Duration(milliseconds: 600)}) {
    calls.add(s);
    return Future.delayed(after, () => '${s.replaceAll('whites', 'wides')}.');
  }

  test('shows tidied words while speaking, one call at a time', () {
    fakeAsync((a) {
      final calls = <String>[], shown = <String>[];
      final live = V3LiveTidy((s) => tidy(s, calls), onText: shown.add);
      live.heard('how many');
      a.elapse(const Duration(milliseconds: 200));
      live.heard('how many whites');
      a.elapse(const Duration(milliseconds: 200));
      live.heard('how many whites have we had');
      expect(calls, ['how many']);
      a.elapse(const Duration(seconds: 3));
      expect(calls, ['how many', 'how many whites have we had']);
      expect(shown, ['how many.', 'how many wides have we had.']);
      // Nothing new was said, so letting go needs no further call.
      expect(live.finish('how many whites have we had'),
          'how many wides have we had.');
      a.elapse(const Duration(seconds: 10));
      expect(calls.length, 2);
    });
  });

  test('new last words need one more tidy; no signal shows the raw words', () {
    fakeAsync((a) {
      final shown = <String>[];
      final live = V3LiveTidy((s) => tidy(s, []), onText: shown.add);
      live.heard('how many');
      a.elapse(const Duration(seconds: 1));
      expect(live.finish('how many whites'), isNull);

      shown.clear();
      final dead = V3LiveTidy((s) async => null, onText: shown.add);
      dead.heard('how many whites');
      a.elapse(const Duration(seconds: 2));
      expect(shown, isEmpty);
      a.elapse(const Duration(seconds: 2));
      expect(shown, ['how many whites']);
      dead.close();
    });
  });

  test('a long talk sends small pieces and keeps every word', () {
    fakeAsync((a) {
      final calls = <String>[];
      var shown = '';
      final live = V3LiveTidy((s) async {
        calls.add(s);
        return s;
      }, onText: (t) => shown = t);
      final said = <String>[];
      for (var i = 0; i < 300; i++) {
        said.add('w$i');
        live.heard(said.join(' '));
        a.elapse(const Duration(milliseconds: 400));
      }
      a.elapse(const Duration(seconds: 3));
      expect(shown, said.join(' '));
      expect(calls.every((c) => c.split(' ').length < 60), true);
      expect(calls.length, lessThan(110)); // 2 minutes of talk
      expect(live.finish(said.join(' ')), isNull); // one last full read
    });
  });
}
