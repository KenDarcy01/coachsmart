// v3 Coach stats: the numbers behind the coach-only view of a match
// (Ken 2026-12-23). Everything here is worked out on the phone from the
// score keeper's rows (get_match_stats_session), as pure functions so the
// tests run with no network. No AI is used for any of it.
//
// Side rule for stats that are not scores (the score keeper's own rule):
// side is whose ball it is, so a Free on side 'us' is a free we won, and one
// of our players named on side 'opp' is the player who gave it away.
// Kickouts: the side is whose kickout it was; "KO won" (or the old plain
// "Kickout") kept it, "KO lost" lost it.
import 'dart:math' as math;

import '/v3/sport/v3_sport.dart';
import '../v3_match_stats_models.dart';

/// What kind of stat a row is, from its name.
enum CsKind {
  score,
  miss,
  free,
  fortyFive,
  kickoutWon,
  kickoutLost,
  turnover,
  other
}

CsKind csKind(MsEvent e) {
  if ((e.value ?? 0) > 0) return CsKind.score;
  final n = e.name.toLowerCase().trim();
  if (n == 'wide' ||
      n == 'shot off target' ||
      n == 'shot on target' ||
      n == 'missed kick') {
    return CsKind.miss;
  }
  if (n == 'free' || n == 'free kick') return CsKind.free;
  if (n == '45' || n == '65') return CsKind.fortyFive;
  if (n == 'ko lost' || n == 'kickout lost' || n == 'puckout lost') {
    return CsKind.kickoutLost;
  }
  if (n == 'ko won' || n.startsWith('kickout') || n.startsWith('puckout')) {
    return CsKind.kickoutWon;
  }
  if (n == 'turnover') return CsKind.turnover;
  return CsKind.other;
}

/// The words that change with the game being played.
class CsWords {
  const CsWords(
      {required this.miss, required this.misses, required this.kickout});
  final String miss; // wide
  final String misses; // wides
  final String kickout; // kickout / puckout

  static CsWords of(V3Sport sport, String title) {
    final t = title.toLowerCase();
    final hurl = t.contains('hurl') || t.contains('camogie');
    return CsWords(
      miss: sport.isGaa ? 'wide' : 'miss',
      misses: sport.isGaa ? 'wides' : 'misses',
      kickout: !sport.isGaa
          ? 'restart'
          : hurl
              ? 'puckout'
              : 'kickout',
    );
  }
}

/// "James O'Brien" -> "James O"; one word stays as it is.
String csShortName(String full) {
  final p =
      full.trim().split(RegExp(r'\s+')).where((x) => x.isNotEmpty).toList();
  if (p.isEmpty) return '';
  if (p.length == 1) return p.first;
  return '${p.first} ${p.last[0].toUpperCase()}';
}

/// One shot: a score or a miss, in the order they were taken.
class CsShot {
  CsShot(this.e, this.abs);
  final MsEvent e;
  final double abs;
  bool get scored => (e.value ?? 0) > 0;
}

/// One team's numbers over a set of rows.
class CsSide {
  CsSide(this.sport);
  final V3Sport sport;
  int goals = 0;
  int points = 0;
  int scores = 0; // how many shots scored
  int misses = 0;
  int freesWon = 0;
  int fortyFives = 0;
  int koWon = 0; // own kickouts kept
  int koLost = 0; // own kickouts lost
  int turnovers = 0;
  final List<CsShot> shots = [];

  int get total => goals * 3 + points;
  String get text => sport.score(goals, points);
  int get shotCount => scores + misses;
  int get rate => shotCount == 0 ? 0 : (scores * 100 / shotCount).round();
  int get kickouts => koWon + koLost;
}

class CsTotals {
  CsTotals(this.us, this.opp);
  final CsSide us;
  final CsSide opp;
}

/// Totals for the rows that pass [where] (all rows when null).
CsTotals csTotals(MatchModel m, {bool Function(MsEvent e)? where}) {
  final us = CsSide(m.sport), opp = CsSide(m.sport);
  final evs = [...m.events]..sort((a, b) => a.half != b.half
      ? a.half - b.half
      : a.second != b.second
          ? a.second - b.second
          : a.order - b.order);
  for (final e in evs) {
    if (where != null && !where(e)) continue;
    final s = e.isUs ? us : opp;
    switch (csKind(e)) {
      case CsKind.score:
        if (m.sport.isGoal(e.value)) {
          s.goals += e.n;
        } else {
          s.points += e.n * e.value!;
        }
        s.scores += e.n;
        if (!e.isCorrection)
          s.shots.add(CsShot(e, absSec(m, e.half, e.second)));
      case CsKind.miss:
        s.misses += e.n;
        if (!e.isCorrection)
          s.shots.add(CsShot(e, absSec(m, e.half, e.second)));
      case CsKind.free:
        s.freesWon += e.n;
      case CsKind.fortyFive:
        s.fortyFives += e.n;
      case CsKind.kickoutWon:
        s.koWon += e.n;
      case CsKind.kickoutLost:
        s.koLost += e.n;
      case CsKind.turnover:
        s.turnovers += e.n;
      case CsKind.other:
        break;
    }
  }
  for (final s in [us, opp]) {
    s.scores = math.max(s.scores, 0);
    s.misses = math.max(s.misses, 0);
  }
  return CsTotals(us, opp);
}

/// The match second "now": the live clock, or the last row when finished.
double csNow(MatchModel m) {
  if (m.nowAbs != null) return m.nowAbs!;
  var last = 0.0;
  for (final e in m.events) {
    last = math.max(last, absSec(m, e.half, e.second));
  }
  return math.max(last, (m.hasH2 ? 2 : 1) * m.duration.toDouble());
}

int _min(double sec) => (sec / 60).floor();

// ------------------------------------------------------------------ spells

/// A run of scores by one team with none from the other.
class CsRun {
  CsRun(this.us, this.goals, this.points, this.from, this.to);
  final bool us;
  final int goals;
  final int points;
  final double from;
  final double to;
  int get total => goals * 3 + points;
}

/// The best unanswered run for each team (null when under two scores).
(CsRun?, CsRun?) csBestRuns(MatchModel m) {
  CsRun? bestUs, bestOpp;
  bool? side;
  var g = 0, p = 0, n = 0;
  double from = 0, to = 0;
  void close() {
    if (side == null || n < 2) return;
    final r = CsRun(side, g, p, from, to);
    if (side) {
      if (bestUs == null || r.total > bestUs!.total) bestUs = r;
    } else {
      if (bestOpp == null || r.total > bestOpp!.total) bestOpp = r;
    }
  }

  for (final r in walk(m).rows) {
    if (!r.scoring || r.e.isCorrection) continue;
    if (side != r.e.isUs) {
      close();
      side = r.e.isUs;
      g = 0;
      p = 0;
      n = 0;
      from = r.abs;
    }
    if (m.sport.isGoal(r.e.value)) {
      g++;
    } else {
      p += r.e.value!;
    }
    n++;
    to = r.abs;
  }
  close();
  return (bestUs, bestOpp);
}

/// Our longest time without a score: (from, to, still going).
(double, double, bool) csDrySpell(MatchModel m) {
  final now = csNow(m);
  var prev = 0.0, bestFrom = 0.0, bestTo = 0.0;
  for (final r in walk(m).rows) {
    if (!r.scoring || !r.e.isUs || r.e.isCorrection) continue;
    if (r.abs - prev > bestTo - bestFrom) {
      bestFrom = prev;
      bestTo = r.abs;
    }
    prev = r.abs;
  }
  final open = !m.finished && now - prev > bestTo - bestFrom;
  if (now - prev > bestTo - bestFrom) {
    bestFrom = prev;
    bestTo = now;
  }
  return (bestFrom, bestTo, open);
}

// ------------------------------------------------------------ focus cards

/// One "Keep doing" or "Fix" card on the team-talk screen.
class CsFocus {
  CsFocus(this.topic, this.good, this.big, this.unit, this.title, this.line,
      this.impact);
  final String topic;
  final bool good;
  final String big;
  final String unit; // small text after the big number: %, min, ''
  final String title;
  final String line;
  final double impact;
}

/// "6 v 1" style big number.
String _v(int a, int b) => '$a v $b';

/// The things that matter most right now, biggest effect first. At most
/// [max], never two on the same topic.
List<CsFocus> csFocus(MatchModel m, CsWords w, {int max = 3}) {
  final t = csTotals(m);
  final us = t.us, opp = t.opp;
  final out = <CsFocus>[];
  final now = csNow(m);
  final oppName = m.oppName;

  // Goals.
  if (m.sport.isGaa && (us.goals - opp.goals).abs() >= 2) {
    final good = us.goals > opp.goals;
    final ptsUs = us.points, ptsOpp = opp.points;
    out.add(CsFocus(
        'goals',
        good,
        _v(us.goals, opp.goals),
        '',
        good ? 'Goals are winning it' : 'Goals are hurting you',
        good
            ? 'Points are $ptsUs to $ptsOpp. Keep going for goal.'
            : 'Points are $ptsUs to $ptsOpp. Protect your goal.',
        (us.goals - opp.goals).abs() * 3.0));
  }

  // Shots given up / created.
  if (opp.shotCount >= 6 && opp.shotCount > us.shotCount) {
    out.add(CsFocus(
        'shots',
        false,
        '${opp.shotCount}',
        '',
        'Shots given up',
        'More than your ${us.shotCount}. $oppName missed ${opp.misses}. Get tighter on the shooter.',
        (opp.shotCount - us.shotCount) * 1.2 + 2));
  } else if (us.shotCount >= 6 && us.shotCount >= opp.shotCount + 3) {
    out.add(CsFocus(
        'shots',
        true,
        _v(us.shotCount, opp.shotCount),
        '',
        'More shots than them',
        'You are creating more chances. Keep the ball moving.',
        (us.shotCount - opp.shotCount) * 1.0));
  }

  // Shooting, with the half-on-half change when the 2nd half has enough.
  if (us.shotCount >= 6) {
    final h1 = csTotals(m, where: (e) => e.half == 1).us;
    final h2 = csTotals(m, where: (e) => e.half == 2).us;
    if (h1.shotCount >= 5 && h2.shotCount >= 5 && h1.rate - h2.rate >= 20) {
      out.add(CsFocus(
          'shooting',
          false,
          '${h2.rate}',
          '%',
          '2nd half shooting',
          '${h2.scores} from ${h2.shotCount}, down from ${h1.rate}% in the 1st half. ${h2.misses} ${w.misses}.',
          (h1.rate - h2.rate) / 4 + h2.misses * .5));
    } else if (us.rate >= 60) {
      out.add(CsFocus(
          'shooting',
          true,
          '${us.rate}',
          '%',
          'Shooting: ${us.scores} from ${us.shotCount}',
          opp.shotCount >= 4
              ? 'Only ${us.misses} ${us.misses == 1 ? w.miss : w.misses}. $oppName are at ${opp.rate}%.'
              : 'Only ${us.misses} ${us.misses == 1 ? w.miss : w.misses}. Keep taking the right shot.',
          (us.rate - 52) / 5 + 2));
    } else if (us.rate <= 45) {
      out.add(CsFocus(
          'shooting',
          false,
          '${us.misses}',
          '',
          '${w.misses[0].toUpperCase()}${w.misses.substring(1)}',
          '${us.scores} scores from ${us.shotCount} shots. Work it closer before shooting.',
          (52 - us.rate) / 5 + us.misses * .5));
    }
  }

  // Best spells.
  final (runUs, runOpp) = csBestRuns(m);
  if (runUs != null && runUs.total >= 5) {
    out.add(CsFocus(
        'run-us',
        true,
        m.sport.score(runUs.goals, runUs.points),
        '',
        'Without reply',
        '${_min(runUs.from)} to ${_min(runUs.to) + 1} min. Your best spell.',
        runUs.total * .8));
  }
  if (runOpp != null && runOpp.total >= 5) {
    out.add(CsFocus(
        'run-opp',
        false,
        m.sport.score(runOpp.goals, runOpp.points),
        '',
        '$oppName without reply',
        '${_min(runOpp.from)} to ${_min(runOpp.to) + 1} min. Win the next ball.',
        runOpp.total * .9));
  }

  // Time without a score.
  final (dryFrom, dryTo, dryOpen) = csDrySpell(m);
  final dryMin = _min(dryTo - dryFrom);
  if (dryMin >= 10) {
    final their = csTotals(m, where: (e) {
      final a = absSec(m, e.half, e.second);
      return a > dryFrom && a <= dryTo;
    });
    out.add(CsFocus(
        'dry',
        false,
        '$dryMin',
        'min',
        dryOpen ? 'Since your last score' : 'Without a score',
        '${dryOpen ? '' : '${_min(dryFrom)} to ${_min(dryTo)} min. '}$oppName scored ${their.opp.text} in that time${their.us.misses > 0 ? ', you had ${their.us.misses} ${their.us.misses == 1 ? w.miss : w.misses}' : ''}.',
        dryMin / 2 + their.opp.total * .5 + (dryOpen ? 3 : 0)));
  }

  // Frees: opp.freesWon are the ones we gave away.
  if (us.freesWon + opp.freesWon >= 5) {
    final d = opp.freesWon - us.freesWon;
    if (d >= 3) {
      out.add(CsFocus(
          'frees',
          false,
          '${opp.freesWon}',
          '',
          'Frees given away',
          'You have won ${us.freesWon}. Stay on your feet in the tackle.',
          d * 1.2));
    } else if (d <= -3) {
      out.add(CsFocus('frees', true, _v(us.freesWon, opp.freesWon), '',
          'Frees won', 'Discipline is good. Keep it up.', -d * .6));
    }
  }

  // Own kickouts.
  if (us.kickouts >= 4) {
    final pct = (us.koWon * 100 / us.kickouts).round();
    if (pct < 50) {
      out.add(CsFocus(
          'kickouts',
          false,
          '${us.koLost} of ${us.kickouts}',
          '',
          'Own ${w.kickout}s lost',
          'Go short or change the target.',
          (55 - pct) / 6 + 3));
    } else if (pct >= 70) {
      out.add(CsFocus(
          'kickouts',
          true,
          '${us.koWon} of ${us.kickouts}',
          '',
          'Own ${w.kickout}s won',
          'The ${w.kickout} is working. Same again.',
          (pct - 55) / 8 + 1));
    }
  }
  // Their kickouts: opp.koLost are the ones we won.
  if (opp.kickouts >= 4 && opp.koLost * 100 / opp.kickouts >= 40) {
    out.add(CsFocus(
        'their-kickouts',
        true,
        '${opp.koLost} of ${opp.kickouts}',
        '',
        'Their ${w.kickout}s won',
        'The press is working. Keep pushing up.',
        opp.koLost * .8));
  }

  // The last 10 minutes, while the game is on.
  if (!m.finished && now >= 12 * 60) {
    final last =
        csTotals(m, where: (e) => absSec(m, e.half, e.second) > now - 600);
    final d = last.opp.total - last.us.total;
    if (d >= 3) {
      out.add(CsFocus(
          'last10',
          false,
          last.opp.text,
          '',
          '$oppName in the last 10 min',
          'You scored ${last.us.text}. They are on top right now.',
          d * 1.5));
    }
  }

  out.sort((a, b) => b.impact.compareTo(a.impact));
  final seen = <String>{};
  final picked = <CsFocus>[];
  for (final f in out) {
    if (picked.length >= max) break;
    if (seen.add(f.topic)) picked.add(f);
  }
  return picked;
}

// ---------------------------------------------------------------- players

class CsPlayer {
  CsPlayer(this.name, this.sport);
  final String name;
  final V3Sport sport;
  final List<CsShot> shots = [];
  int goals = 0;
  int points = 0;
  int misses = 0;
  int freesWon = 0;
  int freesGiven = 0;
  int get total => goals * 3 + points;
  String get text => sport.score(goals, points);
  bool get scored => goals + points > 0;
}

/// Our named players: top scorers first, then most shots.
List<CsPlayer> csPlayers(MatchModel m) {
  final by = <String, CsPlayer>{};
  final evs = [...m.events]..sort((a, b) => a.half != b.half
      ? a.half - b.half
      : a.second != b.second
          ? a.second - b.second
          : a.order - b.order);
  for (final e in evs) {
    if (e.member.isEmpty || e.isCorrection) continue;
    final k = csKind(e);
    // One of ours on their side is only ever a free (or ball) given away.
    if (!e.isUs) {
      if (k == CsKind.free) {
        by
            .putIfAbsent(e.member, () => CsPlayer(e.member, m.sport))
            .freesGiven++;
      }
      continue;
    }
    final p = by.putIfAbsent(e.member, () => CsPlayer(e.member, m.sport));
    switch (k) {
      case CsKind.score:
        if (m.sport.isGoal(e.value)) {
          p.goals++;
        } else {
          p.points += e.value!;
        }
        p.shots.add(CsShot(e, absSec(m, e.half, e.second)));
      case CsKind.miss:
        p.misses++;
        p.shots.add(CsShot(e, absSec(m, e.half, e.second)));
      case CsKind.free:
        p.freesWon++;
      default:
        break;
    }
  }
  final list = by.values
      .where((p) => p.shots.isNotEmpty || p.freesWon + p.freesGiven > 0)
      .toList();
  list.sort((a, b) => b.total != a.total
      ? b.total - a.total
      : b.shots.length != a.shots.length
          ? b.shots.length - a.shots.length
          : a.name.compareTo(b.name));
  return list;
}

/// How many of our shots and frees have no player on them.
(int, int) csUntagged(MatchModel m) {
  var misses = 0, frees = 0;
  for (final e in m.events) {
    if (!e.isUs || e.member.isNotEmpty || e.isCorrection) continue;
    final k = csKind(e);
    if (k == CsKind.miss) misses++;
    if (k == CsKind.free) frees++;
  }
  return (misses, frees);
}

/// The chips under the cards: our top three scorers, then anyone with two
/// or more misses. (name, text, good)
List<(String, String, bool)> csForm(MatchModel m, CsWords w) {
  final ps = csPlayers(m);
  final out = <(String, String, bool)>[
    for (final p in ps.where((p) => p.scored).take(3))
      (csShortName(p.name), p.text, true),
  ];
  final wide = ps.where((p) => p.misses >= 2).toList()
    ..sort((a, b) => b.misses - a.misses);
  if (wide.isNotEmpty) {
    out.add((
      csShortName(wide.first.name),
      '${wide.first.misses} ${w.misses}',
      false
    ));
  }
  return out;
}

/// The four small numbers: (label, us, them).
List<(String, String, String)> csStrip(MatchModel m, CsWords w) {
  final t = csTotals(m);
  final now = csNow(m);
  final last =
      csTotals(m, where: (e) => absSec(m, e.half, e.second) > now - 600);
  final cap = '${w.misses[0].toUpperCase()}${w.misses.substring(1)}';
  final ko = '${w.kickout[0].toUpperCase()}${w.kickout.substring(1)}s';
  return [
    ('Shots', '${t.us.shotCount}', '${t.opp.shotCount}'),
    (cap, '${t.us.misses}', '${t.opp.misses}'),
    ('Frees won', '${t.us.freesWon}', '${t.opp.freesWon}'),
    if (t.us.kickouts >= 2)
      (
        '$ko won',
        '${t.us.koWon}/${t.us.kickouts}',
        '${t.opp.koWon}/${t.opp.kickouts}'
      )
    else if (!m.finished)
      ('Last 10 min', last.us.text, last.opp.text)
    else
      ('Goals', '${t.us.goals}', '${t.opp.goals}'),
  ];
}

/// The shaded spells on the "How the game went" chart:
/// (from, to, label, good).
List<(double, double, String, bool)> csBands(MatchModel m) {
  final out = <(double, double, String, bool)>[];
  final (runUs, _) = csBestRuns(m);
  if (runUs != null && runUs.total >= 5) {
    out.add((
      runUs.from,
      runUs.to,
      '${m.sport.score(runUs.goals, runUs.points)} without reply',
      true
    ));
  }
  final (from, to, _) = csDrySpell(m);
  if (_min(to - from) >= 10) {
    out.add((from, to, '${_min(to - from)} min, no score', false));
  }
  return out;
}
