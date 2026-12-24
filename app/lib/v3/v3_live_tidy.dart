// Tidies speech while the coach is still talking (Ken 2026-12-24: "tidy up
// the words as I speak"). The words heard so far go to the tidy every second
// or so, one call at a time, and the screen shows the tidied words a beat
// behind the voice. The raw words only show if the tidy is not answering.
import 'dart:async';

import 'match_report/v3_match_report_models.dart' show cleanSpeech;

class V3LiveTidy {
  V3LiveTidy(this.tidy, {required this.onText});

  final Future<String?> Function(String spoken) tidy;

  /// The words to show now.
  final void Function(String text) onText;

  /// The least time between two calls: keeps the cost of a long talk down.
  static const gap = Duration(milliseconds: 1200);

  /// No tidied words after this long: show the raw ones instead.
  static const patience = Duration(seconds: 3);

  /// A long talk is tidied a piece at a time, so each call stays small.
  static const _pieceWords = 45;

  String _raw = '';
  String _done = ''; // tidied pieces that are finished with
  int _doneWords = 0; // raw words those pieces cover
  String _piece = ''; // the tidied piece being spoken
  String _sent = ''; // all the raw words the shown text covers
  bool _busy = false, _closed = false;
  bool _showRaw = false; // the tidy is not answering
  Timer? _next, _slow;

  static List<String> _words(String t) =>
      t.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
  static String _same(String t) =>
      _words(cleanSpeech(t).toLowerCase()).join(' ');

  String get _tidied => '$_done $_piece'.trim();

  /// Everything heard so far.
  void heard(String raw) {
    if (_closed || raw.trim().isEmpty) return;
    _raw = raw;
    if (_showRaw) {
      onText(raw);
    } else {
      _slow ??= Timer(patience, () {
        _showRaw = true;
        if (!_closed) onText(_raw);
      });
    }
    if (!_busy && _next == null) unawaited(_go());
  }

  Future<void> _go() async {
    final raw = _raw, all = _words(raw);
    if (_closed || raw == _sent || all.length <= _doneWords) return;
    _busy = true;
    String? clean;
    try {
      clean = await tidy(all.skip(_doneWords).join(' '))
          .then<String?>((v) => v)
          .timeout(const Duration(seconds: 6), onTimeout: () => null);
    } catch (_) {
      clean = null;
    }
    _busy = false;
    if (_closed) return;
    final t = clean?.trim() ?? '';
    if (t.isNotEmpty) {
      _slow?.cancel();
      _slow = null;
      _showRaw = false;
      _piece = t;
      _sent = raw;
      onText(_tidied);
      if (all.length - _doneWords >= _pieceWords) {
        _done = _tidied;
        _doneWords = all.length;
        _piece = '';
      }
    }
    _next = Timer(gap, () {
      _next = null;
      unawaited(_go());
    });
  }

  /// The coach let go: the tidied text if it already covers [words] (then
  /// there is nothing to wait for), otherwise null and the caller tidies the
  /// whole lot once more.
  String? finish(String words) {
    close();
    // A long talk tidied in pieces gets one last read as a whole.
    if (_doneWords > 0 || _piece.isEmpty) return null;
    return _same(words) == _same(_sent) ? _piece : null;
  }

  void close() {
    _closed = true;
    _next?.cancel();
    _slow?.cancel();
  }
}
