// v3 voice bar: the one-line version of the shared voice panel, for chats.
// Type and tap the arrow, or hold the mic and let go to send. The words are
// tidied while you speak (V3LiveTidy); what is sent is always the tidied version (Ken's
// rule 2026-12-24: everything spoken to the app goes through Gemini first).
import 'dart:async';

import 'package:flutter/material.dart';

import '../v3_live_tidy.dart';
import '../v3_speech_tidy.dart';
import '../v3_theme.dart';
import 'v3_voice_sheet.dart';

const _red = Color(0xFFDC3232);

enum _Bar { idle, preparing, recording, tidying }

class V3VoiceBar extends StatefulWidget {
  const V3VoiceBar(
      {super.key,
      required this.placeholder,
      required this.speechTidy,
      required this.onSend,
      this.busy = false,
      this.dictation});

  final String placeholder;
  final V3SpeechTidy speechTidy;
  final void Function(String text) onSend;

  /// An answer is on its way: nothing can be sent until it arrives.
  final bool busy;

  /// Tests pass a fake; the app uses the real recogniser.
  final V3Dictation? dictation;

  @override
  State<V3VoiceBar> createState() => _V3VoiceBarState();
}

class _V3VoiceBarState extends State<V3VoiceBar> {
  final _text = TextEditingController();
  late final V3Dictation _dict = widget.dictation ?? V3Dictation();
  _Bar _state = _Bar.idle;
  String _heard = '';
  String _error = '';
  bool _wantStop = false;
  V3LiveTidy? _tidy;

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
    _dict.onInterim = (t) {
      if (mounted && _state != _Bar.idle) _tidy?.heard(t);
    };
    _dict.onError = (m) {
      _tidy?.close();
      if (!mounted) return;
      setState(() {
        _state = _Bar.idle;
        _heard = '';
        _error = m;
      });
    };
  }

  @override
  void dispose() {
    _tidy?.close();
    _dict.dispose();
    _text.dispose();
    super.dispose();
  }

  void _send() {
    final t = _text.text.trim();
    if (t.isEmpty || widget.busy) return;
    _text.clear();
    widget.onSend(t);
  }

  Future<void> _press() async {
    if (widget.busy || _state != _Bar.idle) return;
    FocusScope.of(context).unfocus();
    _wantStop = false;
    setState(() {
      _state = _Bar.preparing;
      _heard = '';
      _error = '';
    });
    _tidy?.close();
    _tidy = V3LiveTidy(widget.speechTidy.call, onText: (t) {
      if (mounted && _state != _Bar.idle) setState(() => _heard = t);
    });
    final ok = await _dict.start();
    if (!mounted) return;
    if (!ok) {
      setState(() => _state = _Bar.idle);
      return;
    }
    setState(() => _state = _Bar.recording);
    if (_wantStop) await _release();
  }

  Future<void> _release() async {
    if (_state == _Bar.preparing) {
      // Still starting: stop as soon as the mic is live.
      _wantStop = true;
      return;
    }
    if (_state != _Bar.recording) return;
    setState(() => _state = _Bar.tidying);
    final words = (await _dict.stop()).trim();
    if (!mounted) return;
    if (words.isEmpty) {
      setState(() {
        _state = _Bar.idle;
        _heard = '';
        _error = 'I did not hear anything. Hold the mic while you speak.';
      });
      return;
    }
    String? clean = _tidy?.finish(words);
    try {
      clean ??= await widget
          .speechTidy(words)
          .timeout(const Duration(seconds: 8), onTimeout: () => null);
    } catch (_) {
      clean = null;
    }
    if (!mounted) return;
    setState(() {
      _state = _Bar.idle;
      _heard = '';
    });
    final said = clean?.trim() ?? '';
    widget.onSend(said.isEmpty ? words : said);
  }

  @override
  Widget build(BuildContext context) {
    final speaking = _state != _Bar.idle;
    final typed = _text.text.trim().isNotEmpty;
    final live = _state == _Bar.preparing || _state == _Bar.recording;
    final hint = switch (_state) {
      _Bar.preparing => 'Starting… keep holding',
      _Bar.recording => 'Listening… let go to ask',
      _Bar.tidying => 'Tidying your words…',
      _Bar.idle => _error.isNotEmpty ? _error : '',
    };
    return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (hint.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(left: 4, bottom: 6),
              child: Text(hint,
                  key: const ValueKey('voice-bar-hint'),
                  style: V3.inter(13,
                      weight: FontWeight.w600,
                      color:
                          live || _error.isNotEmpty ? V3.redText : V3.green)),
            ),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 6, 6, 6),
            decoration: BoxDecoration(
                color: V3.bg,
                borderRadius: BorderRadius.circular(28),
                border: Border.all(
                    color: live ? _red : const Color(0xFF3A404C), width: 1.5)),
            child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Expanded(
                child: speaking
                    ? Padding(
                        padding: const EdgeInsets.symmetric(vertical: 11),
                        child: Text(_heard.isEmpty ? '…' : _heard,
                            style: V3.inter(16,
                                height: 1.35,
                                color: _heard.isEmpty ? V3.muted : V3.text)),
                      )
                    : TextField(
                        key: const ValueKey('voice-bar-text'),
                        controller: _text,
                        minLines: 1,
                        maxLines: 4,
                        textInputAction: TextInputAction.send,
                        onSubmitted: (_) => _send(),
                        textCapitalization: TextCapitalization.sentences,
                        style: V3.inter(16, height: 1.35),
                        cursorColor: V3.green,
                        decoration: InputDecoration(
                          hintText: widget.placeholder,
                          hintMaxLines: 1,
                          hintStyle: V3.inter(16, color: V3.muted),
                          isDense: true,
                          filled: false,
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          contentPadding:
                              const EdgeInsets.symmetric(vertical: 11),
                        ),
                      ),
              ),
              const SizedBox(width: 6),
              typed && !speaking ? _sendButton() : _micButton(live),
            ]),
          ),
        ]);
  }

  Widget _round(Widget child, Color color) => Container(
      width: 44,
      height: 44,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: color, shape: BoxShape.circle),
      child: child);

  Color get _on => widget.busy ? V3.green.withValues(alpha: .35) : V3.green;

  Widget _sendButton() => Semantics(
        button: true,
        label: 'Send',
        child: GestureDetector(
          key: const ValueKey('voice-bar-send'),
          onTap: _send,
          child: _round(
              const Icon(Icons.arrow_upward, color: V3.bg, size: 24), _on),
        ),
      );

  Widget _micButton(bool live) => Semantics(
        button: true,
        label: 'Hold to speak',
        child: Listener(
          key: const ValueKey('voice-bar-mic'),
          onPointerDown: (_) => _press(),
          onPointerUp: (_) => _release(),
          onPointerCancel: (_) => _release(),
          // Holding the mic must not drag the drawer or scroll the page.
          child: GestureDetector(
            onVerticalDragStart: (_) {},
            onLongPress: () {},
            child: _state == _Bar.tidying
                ? _round(
                    const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                            strokeWidth: 2, color: V3.bg)),
                    V3.green)
                : _round(
                    Icon(Icons.mic_none,
                        color: live ? Colors.white : V3.bg, size: 24),
                    live ? _red : _on),
          ),
        ),
      );
}
