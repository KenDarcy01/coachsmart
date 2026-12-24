// v3 Coach stats: "Ask about this game" (Ken 2026-12-23).
//
// The coach says or types a question ("How many wides in the last 10
// minutes?"). The match-ask edge function (Gemini Flash, thinking off, about
// €0.0007 a question) only works out WHAT is being asked and sends back a
// small query. The counting is done here from the score keeper's rows, so
// the numbers are always right. The quick questions under the ask bar are
// ready-made queries and use no AI at all.
import '/backend/supabase/supabase.dart';
import '/v3/tracking/v3_track.dart';
import '../v3_match_stats_models.dart';
import 'coach_stats_models.dart';

/// What a question is about.
enum AskStat {
  scores,
  goals,
  points,
  misses,
  shots,
  accuracy,
  frees,
  fortyFives,
  kickouts,
  turnovers
}

const _statKeys = {
  'scores': AskStat.scores,
  'goals': AskStat.goals,
  'points': AskStat.points,
  'wides': AskStat.misses,
  'misses': AskStat.misses,
  'shots': AskStat.shots,
  'accuracy': AskStat.accuracy,
  'frees': AskStat.frees,
  '45s': AskStat.fortyFives,
  'kickouts': AskStat.kickouts,
  'turnovers': AskStat.turnovers,
};

/// The query behind a question.
class AskQuery {
  const AskQuery({
    required this.stat,
    this.side = 'both',
    this.player,
    this.half,
    this.lastMinutes,
    this.fromMinute,
    this.toMinute,
    this.byPlayer = false,
    this.split,
    this.quarter,
    this.conceded = false,
    this.pick,
  });

  final AskStat stat;
  final String side; // us | opp | both
  final String? player;
  final int? half;
  final int? lastMinutes;
  final int? fromMinute;
  final int? toMinute;
  final bool byPlayer;

  /// 'half' or 'quarter': one answer for each part of the match ("more in the
  /// first half or the second?").
  final String? split;

  /// One quarter of the match, 1 to 4 (a quarter is half of a half).
  final int? quarter;

  /// The question is about what [side] gave away ("frees we conceded"), which
  /// the score keeper records on the other team's side.
  final bool conceded;

  /// 'first' or 'last': only that one ("when did we last score?").
  final String? pick;

  /// Sent back with the next question, so a follow-up ("and them?") knows
  /// what came before.
  Map<String, dynamic> toJson() => {
        'stat': _statKeys.entries.firstWhere((e) => e.value == stat).key,
        'side': side,
        'player': player,
        'half': half,
        'last_minutes': lastMinutes,
        'from_minute': fromMinute,
        'to_minute': toMinute,
        'by_player': byPlayer,
        'split': split,
        'quarter': quarter,
        'conceded': conceded,
        'pick': pick,
      };

  static final _bothHalves = () {
    const one = r'(first|1st)', two = r'(second|2nd)';
    const or =
        r'( half)?,? (or|and|v|vs|versus|than|to|against|compared (to|with))( in| for)?( the)? ';
    return RegExp(
        '\\b$one$or$two\\b|\\b$two$or$one\\b'
        '|\\b$one half\\b.*\\b$two half\\b|\\b$two half\\b.*\\b$one half\\b'
        r'|\b(which|each|either|both|per|by) (half|halves)\b|half by half',
        caseSensitive: false);
  }();
  static final _gaveAway = RegExp(
      r'\bconced|\b(give|gave|given|giving)\b.{0,30}\baway\b',
      caseSensitive: false);

  /// Catches the two mix-ups that give a confident wrong number: a question
  /// about both halves answered for the full game, and "we conceded"
  /// answered with our own.
  AskQuery checkedAgainst(String question) {
    final halves = split == null && _bothHalves.hasMatch(question);
    final gave = !conceded && side == 'us' && _gaveAway.hasMatch(question);
    if (!halves && !gave) return this;
    return AskQuery(
      stat: stat,
      side: side,
      player: player,
      half: halves ? null : half,
      lastMinutes: halves ? null : lastMinutes,
      fromMinute: halves ? null : fromMinute,
      toMinute: halves ? null : toMinute,
      byPlayer: byPlayer,
      split: halves ? 'half' : split,
      quarter: halves ? null : quarter,
      conceded: conceded || gave,
      pick: pick,
    );
  }

  /// Null when the answer is not a query we can run ({"ok": false} or junk).
  static AskQuery? fromJson(dynamic j) {
    if (j is! Map || j['ok'] == false) return null;
    final stat = _statKeys['${j['stat']}'.toLowerCase().trim()];
    if (stat == null) return null;
    int? n(dynamic v) {
      if (v is num) return v.round();
      if (v is String) return int.tryParse(v.trim());
      return null;
    }

    final side = '${j['side'] ?? 'both'}'.toLowerCase();
    final half = n(j['half']);
    final quarter = n(j['quarter']);
    final p = j['player'] == null ? '' : '${j['player']}'.trim();
    return AskQuery(
      stat: stat,
      side: side == 'us' || side == 'opp' ? side : 'both',
      player: p.isEmpty || p.toLowerCase() == 'null' ? null : p,
      half: half == 1 || half == 2 ? half : null,
      lastMinutes:
          (n(j['last_minutes']) ?? 0) > 0 ? n(j['last_minutes']) : null,
      fromMinute: n(j['from_minute']),
      toMinute: n(j['to_minute']),
      byPlayer: j['by_player'] == true,
      split: j['split'] == 'half' || j['split'] == 'quarter'
          ? j['split'] as String
          : null,
      quarter: quarter != null && quarter >= 1 && quarter <= 4 ? quarter : null,
      conceded: j['conceded'] == true,
      pick: j['pick'] == 'first' || j['pick'] == 'last'
          ? j['pick'] as String
          : null,
    );
  }
}

/// What the coach sees: a big number, a line or two, or rows.
class AskAnswer {
  AskAnswer(this.question,
      {this.big = '',
      this.unit = '',
      this.lines = const [],
      this.rows = const [],
      this.failed = false});
  final String question;
  final String big;
  final String unit;
  final List<String> lines;
  final List<(String, String)> rows;
  final bool failed;

  Map<String, dynamic> toJson() => {
        'big': big,
        'unit': unit,
        'lines': lines,
        'rows': [
          for (final r in rows) [r.$1, r.$2]
        ],
        'failed': failed,
      };

  factory AskAnswer.fromJson(String question, Map j) => AskAnswer(question,
      big: '${j['big'] ?? ''}',
      unit: '${j['unit'] ?? ''}',
      lines: [
        for (final l in (j['lines'] is List ? j['lines'] : const [])) '$l'
      ],
      rows: [
        for (final r in (j['rows'] is List ? j['rows'] : const []))
          if (r is List && r.length == 2) ('${r[0]}', '${r[1]}')
      ],
      failed: j['failed'] == true);

  /// The answer in one line, for the next question to refer back to.
  String get summary => [
        if (big.isNotEmpty) '$big $unit'.trim(),
        ...lines,
        if (rows.isNotEmpty)
          rows.take(8).map((r) => '${r.$1} ${r.$2}').join(', '),
      ].join(' ');

  factory AskAnswer.sorry(String q, [String? why]) => AskAnswer(q,
      lines: [
        why ??
            'I can only answer from what the score keeper recorded: scores, shots, wides, frees, 45s and kickouts. Try asking it another way.'
      ],
      failed: true);
}

String _cap(String s) =>
    s.isEmpty ? s : '${s[0].toUpperCase()}${s.substring(1)}';

bool _nameHit(String member, String asked) {
  final m = member.toLowerCase().trim(), a = asked.toLowerCase().trim();
  if (m.isEmpty || a.isEmpty) return false;
  if (m == a || m.contains(a)) return true;
  final first = m.split(RegExp(r'\s+')).first;
  final aw = a.split(RegExp(r'\s+'));
  // "James O" finds "James O'Brien"; "James" finds every James.
  if (aw.first != first) return false;
  if (aw.length == 1) return true;
  final last = m.split(RegExp(r'\s+')).last;
  return last.startsWith(aw.last);
}

const _quarterNames = [
  '1st quarter',
  '2nd quarter',
  '3rd quarter',
  'last quarter'
];

/// 1 to 4. Time added on belongs to the quarter it follows.
int _quarterOf(MatchModel m, MsEvent e) =>
    (e.half == 2 ? 2 : 0) + (e.second < m.duration / 2 ? 1 : 2);

/// Run a query over the match. Pure: no network.
AskAnswer runAsk(MatchModel m, CsWords w, AskQuery q, String question) {
  final now = csNow(m);

  // The time window.
  double lo = -1, hi = double.infinity;
  var scope = m.finished ? 'full game' : 'so far';
  if (q.lastMinutes != null) {
    lo = now - q.lastMinutes! * 60;
    scope = 'last ${q.lastMinutes} min';
  } else if (q.fromMinute != null || q.toMinute != null) {
    if (q.fromMinute != null) lo = q.fromMinute! * 60.0;
    if (q.toMinute != null) hi = q.toMinute! * 60.0;
    scope = q.toMinute == null
        ? 'since ${q.fromMinute} min'
        : '${q.fromMinute ?? 0} to ${q.toMinute} min';
  }
  if (q.quarter != null) {
    scope = _quarterNames[q.quarter! - 1];
  } else if (q.half != null) {
    scope = q.lastMinutes == null && q.fromMinute == null && q.toMinute == null
        ? (q.half == 1 ? '1st half' : '2nd half')
        : scope;
  }

  bool kindOk(MsEvent e) {
    final k = csKind(e);
    return switch (q.stat) {
      AskStat.scores => k == CsKind.score,
      AskStat.goals => k == CsKind.score && m.sport.isBigScore(e.value),
      AskStat.points => k == CsKind.score && !m.sport.isBigScore(e.value),
      AskStat.misses => k == CsKind.miss,
      AskStat.shots ||
      AskStat.accuracy =>
        k == CsKind.score || k == CsKind.miss,
      AskStat.frees => k == CsKind.free,
      AskStat.fortyFives => k == CsKind.fortyFive,
      AskStat.kickouts => k == CsKind.kickoutWon || k == CsKind.kickoutLost,
      AskStat.turnovers => k == CsKind.turnover,
    };
  }

  bool inWindow(MsEvent e) {
    if (q.quarter != null) return _quarterOf(m, e) == q.quarter;
    if (q.half != null && e.half != q.half) return false;
    final a = absSec(m, e.half, e.second);
    return a > lo && a <= hi;
  }

  final player = q.player;
  bool where(MsEvent e) {
    if (!inWindow(e) || !kindOk(e)) return false;
    if (player != null) return _nameHit(e.member, player);
    return true;
  }

  final statWord = switch (q.stat) {
    AskStat.scores => 'scores',
    AskStat.goals => 'goals',
    AskStat.points => 'points',
    AskStat.misses => w.misses,
    AskStat.shots => 'shots',
    AskStat.accuracy => 'shots scored',
    AskStat.frees => 'frees',
    AskStat.fortyFives => '45s',
    AskStat.kickouts => '${w.kickout}s',
    AskStat.turnovers => 'turnovers',
  };
  final t = csTotals(m, where: where);
  final rows = [...m.events.where((e) => where(e) && !e.isCorrection)]..sort(
      (a, b) =>
          absSec(m, a.half, a.second).compareTo(absSec(m, b.half, b.second)));

  String value(CsSide s) => switch (q.stat) {
        AskStat.scores => s.text,
        AskStat.goals => '${s.goals}',
        AskStat.points => '${s.scores - s.goals}',
        AskStat.misses => '${s.misses}',
        AskStat.shots => '${s.shotCount}',
        AskStat.accuracy => '${s.scores} of ${s.shotCount}',
        AskStat.frees => '${s.freesWon}',
        AskStat.fortyFives => '${s.fortyFives}',
        AskStat.kickouts => '${s.koWon} of ${s.kickouts}',
        AskStat.turnovers => '${s.turnovers}',
      };
  final unitFor = q.stat == AskStat.kickouts ? 'won' : '';

  String when(MsEvent e) =>
      '${(absSec(m, e.half, e.second) / 60).floor() + 1} min';
  String listOf(Iterable<MsEvent> evs) => evs
      .map((e) =>
          e.member.isEmpty ? when(e) : '${csShortName(e.member)} at ${when(e)}')
      .join(', ');

  // Whose rows answer it: what a team gave away is on the other team's side.
  final asksUs = q.side == 'us' || player != null;
  final rowsUs = asksUs != q.conceded;

  // By half or quarter.
  if (q.split != null) {
    return _runSplit(m, q, question, kindOk, value, statWord);
  }

  // Only the first or the last one.
  if (q.pick != null) {
    final of = q.side == 'both' && player == null
        ? rows
        : rows.where((e) => e.isUs == rowsUs).toList();
    if (of.isEmpty) {
      return AskAnswer(question, lines: ['No $statWord recorded, $scope.']);
    }
    final e = q.pick == 'first' ? of.first : of.last;
    final ago = ((now - absSec(m, e.half, e.second)) / 60).round();
    return AskAnswer(question, big: when(e), lines: [
      '${q.pick == 'first' ? 'First' : 'Last'} of the $statWord, $scope.',
      '${e.name}, ${e.isUs ? m.usName : m.oppName}'
          '${e.member.isEmpty ? '' : ', ${csShortName(e.member)}'}.',
      if (!m.finished && q.pick == 'last') '$ago min ago.',
    ]);
  }

  // One player.
  if (player != null) {
    // Frees: the ones won, and the ones given away (named on their side).
    if (q.stat == AskStat.frees) {
      final won = rows.where((e) => e.isUs).toList();
      final gave = rows.where((e) => !e.isUs).toList();
      return AskAnswer(question, big: '${won.length}', unit: 'won', lines: [
        '${_cap(statWord)} for $player, $scope.',
        if (won.isNotEmpty) 'Won: ${won.map(when).join(', ')}.',
        if (gave.isNotEmpty)
          'Gave away ${gave.length}: ${gave.map(when).join(', ')}.',
      ]);
    }
    final mine = rows.where((e) => e.isUs).toList();
    if (mine.isEmpty) {
      return AskAnswer(question,
          big: '0', lines: ['No $statWord recorded for $player, $scope.']);
    }
    final s = csTotals(m, where: (e) => where(e) && e.isUs).us;
    final shots = csTotals(m,
        where: (e) => inWindow(e) && e.isUs && _nameHit(e.member, player)).us;
    return AskAnswer(question, big: value(s), unit: unitFor, lines: [
      '${_cap(statWord)} for ${csShortName(mine.first.member)}, $scope.',
      if (q.stat == AskStat.scores || q.stat == AskStat.shots)
        '${shots.scores} scored from ${shots.shotCount} shots.',
      if (mine.length <= 8) '${mine.map(when).join(', ')}.',
    ]);
  }

  // Their players are never recorded, so say so rather than list ours.
  if (q.byPlayer && q.side == 'opp' && !q.conceded) {
    return AskAnswer(question, big: value(t.opp), unit: unitFor, lines: [
      '${m.oppName} $statWord, $scope.',
      'The score keeper does not record who for ${m.oppName}.',
    ]);
  }

  // Player by player (ours).
  if (q.byPlayer) {
    // Frees our players gave away are named on the other team's side.
    final gave = q.conceded && q.stat == AskStat.frees;
    final what = gave ? '$statWord conceded' : statWord;
    final by = <String, CsSide>{};
    var unnamed = 0;
    for (final e in rows.where((e) => e.isUs != gave)) {
      if (e.member.isEmpty) {
        unnamed++;
        continue;
      }
      by.putIfAbsent(e.member, () {
        final t = csTotals(m,
            where: (x) => where(x) && x.isUs != gave && x.member == e.member);
        return gave ? t.opp : t.us;
      });
    }
    int rank(CsSide s) => switch (q.stat) {
          AskStat.scores => s.total * 100 + s.scores,
          AskStat.goals => s.goals,
          AskStat.points => s.scores - s.goals,
          AskStat.misses => s.misses,
          AskStat.shots => s.shotCount,
          AskStat.accuracy => s.rate * 100 + s.shotCount,
          AskStat.frees => s.freesWon,
          AskStat.fortyFives => s.fortyFives,
          AskStat.kickouts => s.kickouts,
          AskStat.turnovers => s.turnovers,
        };
    final list = by.entries.toList()
      ..sort((a, b) => rank(b.value).compareTo(rank(a.value)));
    if (list.isEmpty) {
      return AskAnswer(question, big: '0', lines: [
        unnamed > 0
            ? '$unnamed ${m.usName} $what $scope, but no player was named on them.'
            : 'No ${m.usName} $what recorded, $scope.'
      ]);
    }
    return AskAnswer(question, rows: [
      for (final x in list) (csShortName(x.key), value(x.value)),
    ], lines: [
      '${m.usName} $what by player, $scope.',
      if (unnamed > 0) '$unnamed more had no player named.',
    ]);
  }

  // Team numbers.
  final usRows = rows.where((e) => e.isUs),
      oppRows = rows.where((e) => !e.isUs);
  final detail = q.stat != AskStat.kickouts &&
      q.stat != AskStat.accuracy &&
      rows.length <= 8;
  String extra(CsSide s) =>
      q.stat == AskStat.accuracy && s.shotCount > 0 ? '${s.rate}%' : unitFor;
  if (q.side == 'us' || q.side == 'opp') {
    final name = asksUs ? m.usName : m.oppName;
    final r = rowsUs ? usRows : oppRows;
    final s = rowsUs ? t.us : t.opp;
    return AskAnswer(question, big: value(s), unit: extra(s), lines: [
      '$name $statWord${q.conceded ? ' conceded' : ''}, $scope.',
      if (detail && r.isNotEmpty) '${listOf(r)}.',
    ]);
  }
  // Both teams; "conceded" swaps the sides over.
  final us = value(q.conceded ? t.opp : t.us),
      opp = value(q.conceded ? t.us : t.opp);
  final usList = q.conceded ? oppRows : usRows,
      oppList = q.conceded ? usRows : oppRows;
  final same = us == opp &&
      q.stat != AskStat.scores &&
      q.stat != AskStat.accuracy &&
      q.stat != AskStat.kickouts;
  return AskAnswer(question,
      big: same ? us : '$us v $opp',
      unit: same ? 'each' : unitFor,
      lines: [
        '${_cap(statWord)}${q.conceded ? ' conceded' : ''}, $scope: ${m.usName} $us, ${m.oppName} $opp.',
        if (detail && usList.isNotEmpty) '${m.usName}: ${listOf(usList)}.',
        if (detail && oppList.isNotEmpty) '${m.oppName}: ${listOf(oppList)}.',
      ]);
}

/// The same question for each half or quarter, and where there were more.
AskAnswer _runSplit(MatchModel m, AskQuery q, String question,
    bool Function(MsEvent) kindOk, String Function(CsSide) value, String word) {
  final halves = q.split == 'half';
  final names = halves ? const ['1st half', '2nd half'] : _quarterNames;
  final now = csNow(m);
  final player = q.player;
  final asksUs = q.side == 'us' || player != null || q.byPlayer;
  final both = q.side == 'both' && player == null && !q.byPlayer;
  final rowsUs = asksUs != q.conceded;
  CsTotals part(int i, [String? member]) => csTotals(m,
      where: (e) =>
          kindOk(e) &&
          (halves ? e.half : _quarterOf(m, e)) == i + 1 &&
          (member == null || e.member == member) &&
          (player == null || _nameHit(e.member, player)));
  // Parts not reached yet are shown as such, never as 0.
  bool started(int i) =>
      m.finished ||
      (i < (halves ? 1 : 2)
          ? now >= (halves ? 0 : i * m.duration / 2)
          : m.hasH2 && now >= m.duration * (halves ? 1 : i / 2));

  if (q.byPlayer) {
    final members = <String>{
      for (final e in m.events)
        if (e.member.isNotEmpty && e.isUs == rowsUs && kindOk(e)) e.member
    };
    if (q.side == 'opp' || members.isEmpty) {
      return AskAnswer.sorry(question, 'No player was named on those.');
    }
    final on = [
      for (var i = 0; i < names.length; i++)
        if (started(i)) i
    ];
    return AskAnswer(question, rows: [
      for (final n in members)
        (
          csShortName(n),
          on
              .map((i) => value(rowsUs ? part(i, n).us : part(i, n).opp))
              .join(' | ')
        ),
    ], lines: [
      '${m.usName} $word${q.conceded ? ' conceded' : ''} by player.',
      '${on.map((i) => names[i]).join(' | ')}.',
    ]);
  }

  num size(CsSide s) => switch (q.stat) {
        AskStat.scores => s.total,
        AskStat.goals => s.goals,
        AskStat.points => s.scores - s.goals,
        AskStat.misses => s.misses,
        AskStat.shots => s.shotCount,
        AskStat.accuracy => s.rate,
        AskStat.frees => s.freesWon,
        AskStat.fortyFives => s.fortyFives,
        AskStat.kickouts => s.koWon,
        AskStat.turnovers => s.turnovers,
      };
  final rows = <(String, String)>[];
  final sizes = <int, num>{};
  // Two scores or percentages can't be added up into one number.
  final sums = !const [AskStat.scores, AskStat.accuracy, AskStat.kickouts]
      .contains(q.stat);
  for (var i = 0; i < names.length; i++) {
    if (!started(i)) {
      rows.add((names[i], 'not played yet'));
      continue;
    }
    final t = part(i);
    if (both) {
      final a = q.conceded ? t.opp : t.us, b = q.conceded ? t.us : t.opp;
      if (sums) sizes[i] = size(a) + size(b);
      rows.add((
        names[i],
        sums
            ? '${sizes[i]}  (${value(a)} v ${value(b)})'
            : '${value(a)} v ${value(b)}'
      ));
    } else {
      final s = rowsUs ? t.us : t.opp;
      sizes[i] = size(s);
      rows.add((names[i], value(s)));
    }
  }
  String? most;
  if (sizes.length > 1) {
    final top = sizes.values.reduce((a, b) => a > b ? a : b);
    final where = sizes.keys.where((i) => sizes[i] == top).toList();
    final soFar = m.finished ? '' : ' so far';
    if (where.length == sizes.length) {
      most = halves
          ? 'The same in both halves$soFar.'
          : 'The same in every quarter$soFar.';
    } else if (where.length == 1) {
      final better = q.stat == AskStat.accuracy ||
          q.stat == AskStat.scores ||
          q.stat == AskStat.kickouts;
      most =
          '${better ? (halves ? 'Better' : 'Best') : (halves ? 'More' : 'Most')} in the ${names[where.first]}$soFar.';
    }
  }
  final who = player ?? (asksUs ? m.usName : m.oppName);
  return AskAnswer(question,
      lines: [
        both
            ? '${_cap(word)}${q.conceded ? ' conceded' : ''}: ${m.usName} v ${m.oppName}.'
            : '$who $word${q.conceded ? ' conceded' : ''}.',
        if (most != null) most,
      ],
      rows: rows);
}

/// The ready-made questions under the ask bar: no AI, no network.
List<(String, AskQuery)> askPresets(MatchModel m, CsWords w) {
  final t = csTotals(m);
  return [
    if (!m.finished)
      (
        '${_cap(w.misses)} in the last 10 min?',
        const AskQuery(stat: AskStat.misses, lastMinutes: 10)
      ),
    (
      'Who has scored?',
      const AskQuery(stat: AskStat.scores, side: 'us', byPlayer: true)
    ),
    (
      'Who has taken most shots?',
      const AskQuery(stat: AskStat.shots, side: 'us', byPlayer: true)
    ),
    if (t.us.freesWon + t.opp.freesWon > 0)
      (
        'Who won our frees?',
        const AskQuery(stat: AskStat.frees, side: 'us', byPlayer: true)
      ),
    if (m.hasH2)
      (
        'Scores in the 2nd half?',
        const AskQuery(stat: AskStat.scores, half: 2)
      ),
  ];
}

/// Sends the question to the match-ask edge function and runs the query it
/// sends back.
class CoachAsk {
  /// Tests set this to answer without the network.
  static Future<dynamic> Function(String question, Map<String, dynamic> body)?
      override;

  /// [history] is the conversation so far, oldest first (question, query,
  /// answer); the last few go along so follow-ups make sense.
  static Future<(AskAnswer, AskQuery?)> ask(
      String question, MatchModel m, CsWords w, int? teamId,
      {List<Map<String, dynamic>> history = const []}) async {
    final q = question.trim();
    if (q.isEmpty) return (AskAnswer.sorry(q), null);
    final now = csNow(m);
    final names = <String>{
      for (final e in m.events)
        if (e.member.isNotEmpty) e.member
    }.toList();
    final body = <String, dynamic>{
      'question': q,
      'us': m.usName,
      'opp': m.oppName,
      'players': names,
      'half_minutes': (m.duration / 60).round(),
      'now_minute': (now / 60).floor(),
      'finished': m.finished,
      'miss_word': w.misses,
      'kickout_word': w.kickout,
      if (teamId != null) 'team_id': teamId,
      if (history.isNotEmpty) 'history': history,
    };
    try {
      dynamic data;
      final o = override;
      if (o != null) {
        data = await o(q, body);
      } else {
        V3Track.feature('match-ask', 'ask');
        data = (await SupaFlow.client.functions.invoke('match-ask', body: body))
            .data;
      }
      final raw = data is Map ? data['query'] : null;
      final query = AskQuery.fromJson(raw)?.checkedAgainst(q);
      if (query == null) {
        // Say what is missing rather than answer a different question.
        final why = raw is Map ? '${raw['missing'] ?? ''}'.trim() : '';
        return (
          AskAnswer.sorry(
              q,
              why.isEmpty
                  ? null
                  : "I can't work that one out: $why Try asking it another way."),
          null
        );
      }
      return (runAsk(m, w, query, q), query);
    } catch (_) {
      return (
        AskAnswer.sorry(q,
            'That did not go through. Check your signal and ask again, or tap one of the quick questions.'),
        null
      );
    }
  }
}
