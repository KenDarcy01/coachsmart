import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:coach_smart_v2/v3/match_report/v3_voice_sheet.dart';
import 'package:coach_smart_v2/v3/match_stats/coach/coach_ask.dart';
import 'package:coach_smart_v2/v3/match_stats/coach/coach_chat.dart';
import 'package:coach_smart_v2/v3/match_stats/coach/coach_stats_models.dart';
import 'package:coach_smart_v2/v3/match_stats/coach/v3_coach_stats_page.dart';
import 'package:coach_smart_v2/v3/match_stats/v3_match_stats_models.dart';
import 'package:coach_smart_v2/v3/match_stats/v3_match_stats_page.dart';
import 'package:coach_smart_v2/v3/score_keeper/sk_models.dart';
import 'package:coach_smart_v2/v3/sport/v3_sport.dart';
import 'package:coach_smart_v2/v3/v3_speech_tidy.dart';

// A real game's rows with made-up names: half second side type who.
const _rows = '''
1 11 us G Sam Oak|1 63 us F |1 71 opp P |1 140 us P Alan Sands|1 196 opp F |1 227 us W Pat Dunne|1 253 opp W |1 277 opp P |1 451 opp W |1 462 opp W |1 533 opp W |1 557 opp G |1 573 opp W |1 611 us G Alan Sands|1 633 us G Dan Orr|1 713 opp W |1 745 opp W |1 767 us P Jack Lee|1 916 us G Alan Sands|1 943 us P Finn Nash|1 1001 us P Finn Nash|1 1020 us W Jack Lee|1 1060 opp P |1 1101 opp W |1 1125 us F |1 1139 us G Sam Oak|1 1170 opp P |1 1274 us W Jack Lee|1 1419 us F Dan Orr|1 1429 opp P |1 1460 opp W |1 1535 us W Dan Orr|1 1556 us G Sam Oak|1 1607 us P Harry Tate|1 1632 opp P |2 44 us P Dan Orr|2 67 us P Jack Lee|2 156 us W |2 185 us F |2 200 us W |2 237 opp 45 |2 246 opp P |2 275 opp P |2 321 us 45 |2 336 us W |2 360 opp P |2 396 opp F |2 422 us F |2 450 opp P |2 483 us 45 |2 609 opp W |2 626 opp G |2 657 us W |2 733 us F Tom Egan|2 744 us F Sam Oak|2 815 us F Jack Lee|2 824 opp W |2 857 opp F |2 867 us P Harry Tate|2 881 opp F |2 898 us W |2 927 us F |2 952 us P Jack Lee|2 991 opp W |2 1015 us F Alan Sands|2 1045 opp F |2 1054 us G Jack Lee|2 1072 us W |2 1097 opp F |2 1120 us W |2 1156 opp W |2 1181 us W Jack Lee|2 1211 us F Sam Oak|2 1221 opp P |2 1252 opp W |2 1299 us P Finn Rice|2 1351 opp 45 |2 1390 opp F |2 1416 opp W |2 1462 us F Jack Lee''';

const _names = {
  'G': 'Goal',
  'P': 'Point',
  'W': 'Wide',
  'F': 'Free',
  '45': '45'
};
const _values = {'G': 3, 'P': 1};

List<Map<String, dynamic>> _events({int? onlyHalf}) => [
      for (final r in _rows.trim().split('|'))
        () {
          final p = r.trim().split(' ');
          return <String, dynamic>{
            'half': int.parse(p[0]),
            'second': int.parse(p[1]),
            'side': p[2],
            'score_value': _values[p[3]],
            'score_type_name': _names[p[3]],
            'kind': 'score',
            'count': 1,
            'member_name': p.skip(4).join(' '),
          };
        }()
    ].where((e) => onlyHalf == null || e['half'] == onlyHalf).toList();

Map<String, dynamic> _session(
        {bool halfTime = false,
        bool coach = true,
        List<Map<String, dynamic>> extra = const []}) =>
    {
      'match_stats_id': 205,
      'event_id': 1,
      'team_id': 9,
      'team_name': 'Clontarf',
      'opposition': 'Raheny',
      'event_title': 'Football League',
      'coach': coach,
      'finalised_at': halfTime ? null : '2026-11-12T20:00:00Z',
      'timer': {
        'elapsed_seconds': halfTime ? 1632 : 1500,
        'status': 'paused',
        'duration_seconds': 1500,
        'current_half': halfTime ? 1 : 2,
      },
      'events': [..._events(onlyHalf: halfTime ? 1 : null), ...extra],
      'subs': [],
    };

MatchModel _model(
        {bool halfTime = false, List<Map<String, dynamic>> extra = const []}) =>
    chartModel(MsSession.fromJson(_session(halfTime: halfTime, extra: extra))!,
        DateTime(2026, 11, 12, 20));

const _w = CsWords(miss: 'wide', misses: 'wides', kickout: 'kickout');

class _FakeMic extends V3Dictation {
  @override
  Future<bool> start() async {
    onInterim?.call('how many whites');
    return true;
  }

  @override
  Future<String> stop() async => 'how many whites have we had';
  @override
  void dispose() {}
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    CoachChat.resetAll();
  });

  test('totals, shots and shooting rate', () {
    final t = csTotals(_model());
    expect(t.us.text, '7-10');
    expect(t.opp.text, '2-11');
    expect(t.us.shotCount, 29);
    expect(t.us.rate, 59);
    expect(t.opp.shotCount, 28);
    expect(t.opp.rate, 46);
    expect(t.us.freesWon, 12);
    expect(t.opp.freesWon, 7);
    expect(t.us.fortyFives, 2);
    final h1 = csTotals(_model(), where: (e) => e.half == 1);
    expect(h1.us.text, '6-05');
    expect('${h1.us.scores} from ${h1.us.shotCount}', '11 from 15');
    expect(h1.us.rate, 73);
    expect(h1.opp.misses, 9);
  });

  test('half time: three things, biggest effect first', () {
    final m = _model(halfTime: true);
    expect(m.finished, false);
    final f = csFocus(m, _w);
    expect(f.length, 3);
    expect(f.first.topic, 'goals');
    expect(f.first.good, true);
    expect(f.first.big, '6 v 1');
    expect(f.map((x) => x.topic), contains('shooting'));
    final shooting = f.firstWhere((x) => x.topic == 'shooting');
    expect(shooting.big, '73');
    expect(shooting.title, 'Shooting: 11 from 15');
    // No two cards on the same thing.
    expect(f.map((x) => x.topic).toSet().length, 3);
  });

  test('full time: the 2nd half shooting drop and the dry spell show', () {
    final all = csFocus(_model(), _w, max: 10);
    final shooting = all.firstWhere((x) => x.topic == 'shooting');
    expect(shooting.good, false);
    expect(shooting.big, '43');
    final dry = all.firstWhere((x) => x.topic == 'dry');
    expect(dry.big, '13');
    final bands = csBands(_model());
    expect(bands.first.$3, '3-03 without reply');
    expect(bands.last.$3, '13 min, no score');
  });

  test('players, form chips and untagged', () {
    final m = _model();
    final ps = csPlayers(m);
    expect(ps.first.name, 'Sam Oak');
    expect(ps.first.text, '3-00');
    expect(ps.first.freesWon, 2);
    final jack = ps.firstWhere((p) => p.name == 'Jack Lee');
    expect(jack.shots.length, 7);
    expect(jack.misses, 3);
    expect(csUntagged(m), (7, 5));
    final form = csForm(m, _w);
    expect(form.first, ('Sam O', '3-00', true));
    expect(form.last, ('Jack L', '3 wides', false));
    expect(csShortName("James O'Brien"), 'James O');
  });

  test('a free given away is counted against our player', () {
    final m = _model(extra: [
      {
        'half': 2,
        'second': 1400,
        'side': 'opp',
        'score_value': null,
        'score_type_name': 'Free',
        'kind': 'score',
        'count': 1,
        'member_name': 'Pat Dunne'
      }
    ]);
    final pat = csPlayers(m).firstWhere((p) => p.name == 'Pat Dunne');
    expect(pat.freesGiven, 1);
    expect(pat.freesWon, 0);
  });

  test('kickouts won and lost', () {
    Map<String, dynamic> ko(int s, String side, String name) => {
          'half': 1,
          'second': s,
          'side': side,
          'score_value': null,
          'score_type_name': name,
          'kind': 'score',
          'count': 1,
          'member_name': ''
        };
    final m = _model(halfTime: true, extra: [
      ko(100, 'us', 'KO lost'),
      ko(200, 'us', 'KO lost'),
      ko(300, 'us', 'Kickout lost'),
      ko(400, 'us', 'KO won'),
      ko(500, 'us', 'Kickout'), // the old button counts as won
      ko(600, 'opp', 'Kickout won'),
    ]);
    final t = csTotals(m);
    expect(t.us.koWon, 2);
    expect(t.us.koLost, 3);
    expect(t.opp.koWon, 1);
    final f = csFocus(m, _w, max: 10).firstWhere((x) => x.topic == 'kickouts');
    expect(f.good, false);
    expect(f.big, '3 of 5');
    expect(f.title, 'Own kickouts lost');
    expect(csStrip(m, _w).last, ('Kickouts won', '2/5', '1/1'));
    // Hurling and camogie say puckout.
    expect(CsWords.of(V3Sport.gaa, 'Camogie League').kickout, 'puckout');
    expect(skPadLabel('KO lost', 'Hurling'), 'Puckout lost');
    expect(skPadLabel('KO won', 'Football'), 'Kickout won');
    expect(skPadLabel('Wide', 'Hurling'), 'Wide');
  });

  test('ask: wides in the last 10 minutes', () {
    final m = _model(halfTime: true);
    final a = runAsk(
        m,
        _w,
        AskQuery.fromJson(
            {'ok': true, 'stat': 'wides', 'side': 'both', 'last_minutes': 10})!,
        'How many wides in the last 10 minutes?');
    expect(a.big, '2');
    expect(a.unit, 'each');
    expect(a.lines[1], 'Clontarf: Jack L at 22 min, Dan O at 26 min.');
    expect(a.lines[2], 'Raheny: 19 min, 25 min.');
  });

  test('ask: first half against second half', () {
    final m = _model();
    AskAnswer ask(String q, Map j) =>
        runAsk(m, _w, AskQuery.fromJson(j)!.checkedAgainst(q), q);
    // Ken's two questions, 2026-12-24.
    const more = 'Were there more frees in the first half or the second half?';
    const gave =
        'How many frees did we concede in the first half versus the second half?';
    final a = ask(more, {'stat': 'frees', 'side': 'both', 'split': 'half'});
    expect(a.rows, [
      ('1st half', '4  (3 v 1)'),
      ('2nd half', '15  (9 v 6)'),
    ]);
    expect(a.lines, ['Frees: Clontarf v Raheny.', 'More in the 2nd half.']);
    final b = ask(gave,
        {'stat': 'frees', 'side': 'us', 'conceded': true, 'split': 'half'});
    expect(b.rows, [('1st half', '1'), ('2nd half', '6')]);
    expect(b.lines.first, 'Clontarf frees conceded.');
    // The same answers when the AI forgets to say "both halves" or "conceded".
    expect(ask(more, {'stat': 'frees', 'side': 'both'}).rows, a.rows);
    expect(ask(gave, {'stat': 'frees', 'side': 'us'}).rows, b.rows);
    // Questions about one half are left alone.
    for (final q in [
      'Who scored first in the second half?',
      'Frees in the 2nd half?',
      'When was the first wide of the second half?'
    ]) {
      expect(
          const AskQuery(stat: AskStat.frees, half: 2).checkedAgainst(q).split,
          isNull,
          reason: q);
    }
    expect(
        const AskQuery(stat: AskStat.frees)
            .checkedAgainst('More frees in the second half than the first?')
            .split,
        'half');
    // At half time the 2nd half is not a zero.
    final ht = runAsk(_model(halfTime: true), _w,
        const AskQuery(stat: AskStat.frees, split: 'half'), more);
    expect(ht.rows.last, ('2nd half', 'not played yet'));
    expect(ht.lines.length, 1);
  });

  test('ask: quarters, conceded, shooting, last score, their scorers', () {
    final m = _model();
    AskAnswer run(AskQuery q) => runAsk(m, _w, q, '');
    // The four quarters add up to the full score.
    final qs = run(const AskQuery(stat: AskStat.scores, split: 'quarter'));
    expect(qs.rows.length, 4);
    final last = run(const AskQuery(stat: AskStat.scores, quarter: 4));
    expect(last.big, '1-03 v 0-01');
    expect(last.lines.first, startsWith('Scores, last quarter:'));
    expect(qs.rows.last.$2, last.big);
    final gave =
        run(const AskQuery(stat: AskStat.frees, side: 'us', conceded: true));
    expect(gave.big, '7');
    expect(gave.lines.first, 'Clontarf frees conceded, full game.');
    expect(
        run(const AskQuery(stat: AskStat.frees, conceded: true)).big, '7 v 12');
    final acc = run(const AskQuery(stat: AskStat.accuracy, side: 'us'));
    expect((acc.big, acc.unit), ('17 of 29', '59%'));
    final when =
        run(const AskQuery(stat: AskStat.scores, side: 'us', pick: 'last'));
    expect(when.big, '47 min');
    expect(when.lines[1], 'Point, Clontarf, Finn R.');
    // Never list our scorers as theirs.
    final them =
        run(const AskQuery(stat: AskStat.scores, side: 'opp', byPlayer: true));
    expect(them.rows, isEmpty);
    expect(them.big, '2-11');
  });

  testWidgets('ask: a question it cannot answer says so', (t) async {
    CoachAsk.override = (q, body) async => {
          'query': {'ok': false, 'missing': 'Passes are not recorded.'}
        };
    addTearDown(() => CoachAsk.override = null);
    final (a, q) = await CoachAsk.ask('How many passes?', _model(), _w, 9);
    expect(q, isNull);
    expect(a.failed, true);
    expect(a.lines.single, contains('Passes are not recorded.'));
  });

  test('ask: who scored, one player, and junk', () {
    final m = _model(halfTime: true);
    final who = runAsk(
        m,
        _w,
        const AskQuery(stat: AskStat.scores, side: 'us', byPlayer: true),
        'Who has scored for us?');
    expect(who.rows.first, ('Sam O', '3-00'));
    expect(who.rows[1], ('Alan S', '2-01'));
    expect(who.rows.length, 6);

    final jack = runAsk(
        _model(),
        _w,
        AskQuery.fromJson({'stat': 'wides', 'side': 'us', 'player': 'Jack'})!,
        'How many wides has Jack?');
    expect(jack.big, '3');

    final scores = runAsk(_model(), _w,
        const AskQuery(stat: AskStat.scores, half: 2), '2nd half score?');
    expect(scores.big, '1-05 v 1-05');

    expect(AskQuery.fromJson({'ok': false}), isNull);
    expect(AskQuery.fromJson({'ok': true, 'stat': 'tackles'}), isNull);
    expect(AskQuery.fromJson('nonsense'), isNull);
  });

  testWidgets('coach page shows the team talk and answers a quick question',
      (t) async {
    t.view.physicalSize = const Size(390, 2600);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.reset);
    final n =
        ValueNotifier<MsSession?>(MsSession.fromJson(_session(halfTime: true)));
    await t.pumpWidget(
        MaterialApp(home: Scaffold(body: V3CoachStatsView(session: n))));
    await t.pump();
    expect(find.text('HALF TIME'), findsOneWidget);
    expect(find.text('THREE THINGS FOR THE TEAM TALK'), findsOneWidget);
    expect(find.text('Goals are winning it'), findsOneWidget);
    expect(find.text('KEEP DOING'), findsWidgets);
    expect(find.text('Ask about this game'), findsOneWidget);
    expect(find.text('Players'), findsOneWidget);
    // The chat slides up over the stats; nothing underneath moves.
    final before = t.getTopLeft(find.text('HALF TIME'));
    await t.tap(find.byKey(const ValueKey('coach-ask')));
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('Who has scored?'));
    await t.pumpAndSettle();
    await t.tap(find.text('Who has scored?'));
    await t.pumpAndSettle();
    expect(find.text('Clontarf scores by player, so far.'), findsOneWidget);
    expect(t.getTopLeft(find.text('HALF TIME')), before);
    // Closed and opened again, the conversation is still there.
    await t.tap(find.byTooltip('Close'));
    await t.pumpAndSettle();
    expect(find.text('Carry on your questions (1)'), findsOneWidget);
    await t.tap(find.byKey(const ValueKey('coach-ask')));
    await t.pumpAndSettle();
    expect(find.text('Clontarf scores by player, so far.'), findsOneWidget);
  });

  testWidgets('chat: speech is tidied, and follow-ups carry the history',
      (t) async {
    CoachChat.resetAll();
    final bodies = <Map<String, dynamic>>[];
    final replies = [
      {'ok': true, 'stat': 'wides', 'side': 'us'},
      {'ok': true, 'stat': 'wides', 'side': 'opp'},
    ];
    CoachAsk.override = (q, body) async {
      bodies.add(body);
      return {'query': replies[bodies.length - 1]};
    };
    V3SpeechTidy.override = (words, tidy) async {
      expect(tidy.context, V3SpeechContext.matchQuestion);
      return 'How many wides have we had?';
    };
    addTearDown(() {
      CoachAsk.override = null;
      V3SpeechTidy.override = null;
    });
    final n =
        ValueNotifier<MsSession?>(MsSession.fromJson(_session(halfTime: true)));
    await t.pumpWidget(MaterialApp(
        home: Scaffold(
            body: CoachChatDrawer(session: n, dictation: _FakeMic()))));
    final mic = await t
        .startGesture(t.getCenter(find.byKey(const ValueKey('voice-bar-mic'))));
    await t.pump();
    // Tidied while still speaking: the raw words never show.
    expect(find.text('how many whites'), findsNothing);
    expect(find.text('How many wides have we had?'), findsOneWidget);
    await mic.up();
    await t.pumpAndSettle();
    expect(find.text('How many wides have we had?'), findsOneWidget);
    expect(find.text('Clontarf wides, so far.'), findsOneWidget);
    expect(bodies.first.containsKey('history'), false);

    await t.enterText(
        find.byKey(const ValueKey('voice-bar-text')), 'And them?');
    await t.pump();
    await t.tap(find.byKey(const ValueKey('voice-bar-send')));
    await t.pumpAndSettle();
    expect(find.text('Raheny wides, so far.'), findsOneWidget);
    final h = bodies.last['history'] as List;
    expect(h.length, 1);
    expect(h.first['question'], 'How many wides have we had?');
    expect(h.first['query']['stat'], 'wides');
    expect(h.first['query']['side'], 'us');
    expect(h.first['answer'], contains('4'));

    await t.tap(find.text('Clear'));
    await t.pump();
    expect(find.text('Raheny wides, so far.'), findsNothing);
  });

  test('the chat is still there after the app is closed and reopened',
      () async {
    final m = _model(halfTime: true);
    CoachChat.of(205)
      ..quick(m, _w, 'Who has scored?',
          const AskQuery(stat: AskStat.scores, side: 'us', byPlayer: true))
      ..quick(m, _w, 'Their wides?',
          const AskQuery(stat: AskStat.misses, side: 'opp'));
    await pumpEventQueue();
    CoachChat.resetAll(); // the app starts again
    final again = CoachChat.of(205);
    await pumpEventQueue();
    expect(again.turns.length, 2);
    expect(again.turns.first.answer!.rows.first, ('Sam O', '3-00'));
    expect(again.turns.last.answer!.big, '9');
    expect(again.busy, false);
    // Follow-ups still know what came before.
    expect(again.history.last['query']['side'], 'opp');
    // Another match has its own chat; Clear forgets this one for good.
    expect(CoachChat.of(206).turns, isEmpty);
    again.clear();
    await pumpEventQueue();
    CoachChat.resetAll();
    final gone = CoachChat.of(205);
    await pumpEventQueue();
    expect(gone.turns, isEmpty);
  });

  testWidgets('only coaches get the Coach stats button', (t) async {
    t.view.physicalSize = const Size(390, 3000);
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.reset);
    Future<void> open(bool coach) async {
      await t.pumpWidget(MaterialApp(
          key: ValueKey(coach),
          home: V3MatchStatsPage(eventId: 1, testData: {
            'list': [
              {'id': 205, 'status': 'finalised', 'score_count': 40}
            ],
            'sessions': {'205': _session(coach: coach)},
          })));
      await t.pump();
      await t.pump();
    }

    await open(false);
    // Scores only, and no sign that anything else exists.
    expect(find.byKey(const ValueKey('stats-tab-coach')), findsNothing);
    expect(find.text('Who was ahead'), findsOneWidget);
    expect(find.text('Ask about this game'), findsNothing);
    await open(true);
    // Straight to the coach stats; the scores and PDF are one tap away.
    expect(find.text('THREE THINGS FROM THIS GAME'), findsOneWidget);
    expect(find.text('Who was ahead'), findsNothing);
    expect(find.text('PDF'), findsNothing);
    await t.tap(find.byKey(const ValueKey('stats-tab-scores')));
    await t.pump();
    expect(find.text('Who was ahead'), findsOneWidget);
    expect(find.text('TIMELINE'), findsOneWidget);
    expect(find.text('PDF'), findsOneWidget);
  });

  // Rule (Ken 2026-12-24): everything spoken to the app is tidied before it
  // is read back. The shared voice panel always does it, so no other screen
  // may open the microphone itself. The score keeper is the one exception:
  // it turns speech into scores to confirm (score-voice).
  test(
      'only the shared voice panel, voice bar and the score keeper use the mic',
      () {
    final own = [
      for (final f in Directory('lib/v3').listSync(recursive: true))
        if (f is File &&
            f.path.endsWith('.dart') &&
            RegExp(r'V3Dictation\(|SpeechToText\(|AudioRecorder\(')
                .hasMatch(f.readAsStringSync()))
          f.path.replaceAll('\\', '/').split('lib/v3/').last
    ]..sort();
    expect(own, [
      'match_report/v3_voice_bar.dart',
      'match_report/v3_voice_sheet.dart',
      'score_keeper/sk_services.dart',
      'score_keeper/v3_score_keeper_page.dart',
    ]);
  });
}
