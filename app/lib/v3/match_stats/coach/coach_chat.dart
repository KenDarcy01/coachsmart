// v3 Coach stats: the "Ask about this game" chat (Ken 2026-12-24). It slides
// up over the stats, so the screen underneath never moves, and it remembers
// the conversation: "And them?" or "What about the 2nd half?" carries on
// from the question before. The chat is saved per match on the device, for
// the signed-in coach, so it is still there when the app is reopened.
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '/auth/supabase_auth/auth_util.dart';
import '/v3/match_report/v3_voice_bar.dart';
import '/v3/match_report/v3_voice_sheet.dart' show V3Dictation;
import '/v3/tracking/v3_track.dart';
import '/v3/v3_speech_tidy.dart';
import '../../v3_theme.dart';
import '../v3_match_stats_models.dart';
import 'coach_ask.dart';
import 'coach_stats_models.dart';

/// One question and its answer (null while it is being worked out).
class CoachTurn {
  CoachTurn(this.question, this.at);
  final String question;

  /// When it was asked, as match time ("24'"); empty after full time.
  final String at;
  AskAnswer? answer;
  AskQuery? query;

  Map<String, dynamic> toJson() => {
        'q': question,
        'at': at,
        'a': answer?.toJson(),
        'query': query?.toJson(),
      };

  static CoachTurn? fromJson(dynamic j) {
    if (j is! Map || j['a'] is! Map) return null;
    final q = '${j['q'] ?? ''}';
    return CoachTurn(q, '${j['at'] ?? ''}')
      ..answer = AskAnswer.fromJson(q, j['a'] as Map)
      ..query = AskQuery.fromJson(j['query']);
  }
}

/// The conversation about one match.
class CoachChat extends ChangeNotifier {
  CoachChat._(this._matchId, this._uid) {
    _loaded = _load();
  }

  final int _matchId;
  final String _uid;

  static final Map<String, CoachChat> _byMatch = {};

  /// Matches kept on the device, and questions kept for each.
  static const _keepMatches = 10;
  static const _keepTurns = 40;

  static String get _user {
    try {
      return currentUserUid;
    } catch (_) {
      return ''; // no Supabase (tests)
    }
  }

  /// The signed-in coach's chat for a match.
  static CoachChat of(int matchStatsId) {
    final uid = _user;
    return _byMatch.putIfAbsent(
        '$uid/$matchStatsId', () => CoachChat._(matchStatsId, uid));
  }

  String get _key => 'coach_chat_$_uid';

  /// {'<match>': {'t': last used, 'turns': [...]}}
  static Map<String, dynamic> _read(SharedPreferences p, String key) {
    try {
      final j = jsonDecode(p.getString(key) ?? '{}');
      if (j is Map) return Map<String, dynamic>.from(j);
    } catch (_) {}
    return {};
  }

  bool _cleared = false;

  Future<void> _load() async {
    try {
      final all = _read(await SharedPreferences.getInstance(), _key);
      final saved = all['$_matchId'];
      if (_cleared || saved is! Map || saved['turns'] is! List) return;
      final old = [
        for (final j in saved['turns'] as List) CoachTurn.fromJson(j)
      ].whereType<CoachTurn>().toList();
      if (old.isEmpty) return;
      // Anything asked before the load finished goes after the old ones.
      turns.insertAll(0, old);
      notifyListeners();
    } catch (_) {
      // Nothing saved is fine: the chat just starts empty.
    }
  }

  late final Future<void> _loaded;

  /// Saving never gets in the way of an answer: a failure is ignored.
  Future<void> _save() async {
    try {
      await _loaded; // never save over questions not read back yet
      final p = await SharedPreferences.getInstance();
      final all = _read(p, _key);
      final done = turns.where((t) => t.answer != null).toList();
      if (done.isEmpty) {
        all.remove('$_matchId');
      } else {
        all['$_matchId'] = {
          't': DateTime.now().millisecondsSinceEpoch,
          'turns': [
            for (final t in done.length > _keepTurns
                ? done.sublist(done.length - _keepTurns)
                : done)
              t.toJson()
          ],
        };
      }
      int used(String k) =>
          all[k] is Map && all[k]['t'] is int ? all[k]['t'] : 0;
      final oldest = all.keys.toList()
        ..sort((a, b) => used(b).compareTo(used(a)));
      oldest.skip(_keepMatches).toList().forEach(all.remove);
      await p.setString(_key, jsonEncode(all));
    } catch (_) {}
  }

  @visibleForTesting
  static void resetAll() => _byMatch.clear();

  final List<CoachTurn> turns = [];
  bool get busy => turns.isNotEmpty && turns.last.answer == null;

  /// The last few answered questions, for the next one to refer back to.
  List<Map<String, dynamic>> get history {
    final done = [
      for (final t in turns)
        if (t.query != null)
          {
            'question': t.question,
            'query': t.query!.toJson(),
            'answer': t.answer!.summary,
          }
    ];
    return done.length > 6 ? done.sublist(done.length - 6) : done;
  }

  void clear() {
    _cleared = true;
    turns.clear();
    notifyListeners();
    _save();
  }

  static String _at(MatchModel m) =>
      m.finished ? '' : "${(csNow(m) / 60).floor()}'";

  /// A quick question: a ready-made query, no AI.
  void quick(MatchModel m, CsWords w, String question, AskQuery q) {
    if (busy) return;
    V3Track.feature('coach-stats', 'quick-question');
    turns.add(CoachTurn(question, _at(m))
      ..query = q
      ..answer = runAsk(m, w, q, question));
    notifyListeners();
    _save();
  }

  Future<void> ask(
      MatchModel m, CsWords w, int? teamId, String question) async {
    if (busy || question.trim().isEmpty) return;
    final before = history;
    final t = CoachTurn(question.trim(), _at(m));
    turns.add(t);
    notifyListeners();
    final (a, q) = await CoachAsk.ask(question, m, w, teamId, history: before);
    t.query = q;
    t.answer = a;
    notifyListeners();
    await _save();
  }
}

/// Slides the chat up over the stats.
Future<void> showCoachChat(
    BuildContext context, ValueListenable<MsSession?> session,
    {V3Dictation? dictation}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: Colors.black.withValues(alpha: .55),
    builder: (_) => CoachChatDrawer(session: session, dictation: dictation),
  );
}

class CoachChatDrawer extends StatelessWidget {
  const CoachChatDrawer({super.key, required this.session, this.dictation});

  /// The live session, so every answer uses the latest stats.
  final ValueListenable<MsSession?> session;
  final V3Dictation? dictation;

  @override
  Widget build(BuildContext context) {
    final mq = MediaQuery.of(context);
    return Padding(
      padding: EdgeInsets.only(bottom: mq.viewInsets.bottom),
      child: Container(
        height: mq.size.height * .82,
        decoration: const BoxDecoration(
          color: V3.card,
          border: Border(top: BorderSide(color: V3.green, width: 2)),
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        child: ValueListenableBuilder<MsSession?>(
          valueListenable: session,
          builder: (context, s, _) {
            if (s == null) return const SizedBox.shrink();
            final chat = CoachChat.of(s.id);
            return ListenableBuilder(
                listenable: chat,
                builder: (context, _) => _content(context, s, chat));
          },
        ),
      ),
    );
  }

  Widget _content(BuildContext context, MsSession s, CoachChat chat) {
    final m = chartModel(s, DateTime.now());
    final w = CsWords.of(s.sport, s.title);
    return Column(children: [
      Container(
          width: 40,
          height: 4,
          margin: const EdgeInsets.only(top: 10, bottom: 4),
          decoration: BoxDecoration(
              color: Colors.white24, borderRadius: BorderRadius.circular(2))),
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 6, 0),
        child: Row(children: [
          Expanded(
              child: Text('Ask about this game',
                  style: V3.tight(18, weight: FontWeight.w700))),
          if (chat.turns.isNotEmpty)
            TextButton(
              onPressed: chat.busy ? null : chat.clear,
              style: TextButton.styleFrom(
                  minimumSize: const Size(44, 44), foregroundColor: V3.muted),
              child: Text('Clear',
                  style:
                      V3.inter(14, weight: FontWeight.w600, color: V3.muted)),
            ),
          IconButton(
              tooltip: 'Close',
              icon: const Icon(Icons.close, color: V3.muted, size: 24),
              onPressed: () => Navigator.of(context).pop()),
        ]),
      ),
      Expanded(child: chat.turns.isEmpty ? _empty(w) : _turns(chat)),
      SizedBox(
        height: 48,
        child: ListView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          children: [
            for (final p in askPresets(m, w))
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child:
                    _QuickChip(p.$1, onTap: () => chat.quick(m, w, p.$1, p.$2)),
              ),
          ],
        ),
      ),
      SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 6, 12, 12),
          child: V3VoiceBar(
            placeholder: chat.turns.isEmpty
                ? 'Type, or hold the mic'
                : 'Ask a follow-up',
            busy: chat.busy,
            dictation: dictation,
            speechTidy: V3SpeechTidy(V3SpeechContext.matchQuestion,
                code: s.title,
                teamId: s.teamId,
                sportId: m.sport.id,
                names: <String>{
                  m.usName,
                  m.oppName,
                  for (final e in m.events)
                    if (e.member.isNotEmpty) e.member
                }.toList()),
            // Read the stats again at send time: the game moves on while
            // the coach is talking.
            onSend: (text) => chat.ask(
                chartModel(session.value ?? s, DateTime.now()),
                w,
                s.teamId,
                text),
          ),
        ),
      ),
    ]);
  }

  Widget _empty(CsWords w) => Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 32),
          child: Text(
              'Ask anything about the stats, then keep going:\n\n'
              '"How many ${w.misses} have we had?"\n'
              '"And them?"\n'
              '"Just the last 10 minutes?"',
              textAlign: TextAlign.center,
              style: V3.inter(15, color: V3.muted, height: 1.5)),
        ),
      );

  /// Newest at the bottom, and the list stays there as it grows.
  Widget _turns(CoachChat chat) => ListView.builder(
        reverse: true,
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
        itemCount: chat.turns.length,
        itemBuilder: (_, i) {
          final t = chat.turns[chat.turns.length - 1 - i];
          return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (t.at.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(right: 4, bottom: 3),
                    child: Text(t.at,
                        textAlign: TextAlign.right,
                        style: V3.inter(11, color: V3.muted)),
                  ),
                _Question(t.question),
                if (t.answer == null)
                  Padding(
                    padding: const EdgeInsets.only(left: 4, bottom: 14),
                    child: Text('Working it out…',
                        style: V3.inter(14, color: V3.muted)),
                  )
                else
                  _AnswerCard(t.answer!),
              ]);
        },
      );
}

class _Question extends StatelessWidget {
  const _Question(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.centerRight,
        child: Container(
          constraints: const BoxConstraints(maxWidth: 290),
          margin: const EdgeInsets.only(bottom: 8),
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
          decoration: const BoxDecoration(
              color: V3.green,
              borderRadius: BorderRadius.only(
                  topLeft: Radius.circular(16),
                  topRight: Radius.circular(16),
                  bottomLeft: Radius.circular(16),
                  bottomRight: Radius.circular(4))),
          child: Text(text,
              style: V3.inter(14, weight: FontWeight.w600, color: V3.bg)),
        ),
      );
}

class _QuickChip extends StatelessWidget {
  const _QuickChip(this.text, {required this.onTap});
  final String text;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Material(
        color: Colors.transparent,
        shape: const StadiumBorder(side: BorderSide(color: Color(0xFF3A404C))),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            child: Text(text, style: V3.inter(13)),
          ),
        ),
      );
}

class _AnswerCard extends StatelessWidget {
  const _AnswerCard(this.a);
  final AskAnswer a;
  @override
  Widget build(BuildContext context) =>
      Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Container(
          margin: const EdgeInsets.only(right: 30, bottom: 12),
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          decoration: const BoxDecoration(
              color: V3.card2,
              borderRadius: BorderRadius.only(
                  topLeft: Radius.circular(4),
                  topRight: Radius.circular(16),
                  bottomLeft: Radius.circular(16),
                  bottomRight: Radius.circular(16))),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (a.big.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Text.rich(TextSpan(children: [
                  TextSpan(
                      text: a.big,
                      style: V3.tight(30, weight: FontWeight.w800, height: 1)),
                  if (a.unit.isNotEmpty)
                    TextSpan(
                        text: '  ${a.unit}',
                        style: V3.inter(14,
                            weight: FontWeight.w600, color: V3.muted)),
                ])),
              ),
            for (var i = 0; i < a.lines.length; i++)
              Padding(
                padding: const EdgeInsets.only(bottom: 3),
                child: Text(a.lines[i],
                    style: V3.inter(13.5,
                        height: 1.4,
                        color: i == 0 && !a.failed ? V3.muted : V3.text)),
              ),
            for (var i = 0; i < a.rows.length; i++)
              Container(
                padding: const EdgeInsets.symmetric(vertical: 6),
                decoration: const BoxDecoration(
                    border: Border(top: BorderSide(color: Color(0xFF343A46)))),
                child: Row(children: [
                  Expanded(child: Text(a.rows[i].$1, style: V3.inter(14))),
                  Text(a.rows[i].$2,
                      style: V3.inter(14, weight: FontWeight.w800)),
                ]),
              ),
          ]),
        ),
      ]);
}
