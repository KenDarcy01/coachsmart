// v3 Coach stats (Ken 2026-12-23): the coach-only view of a match. Parents
// and followers keep the scores-only Match Stats page; this one has every
// stat recorded, real names, and the things to say at half time.
//
// Top: one screen a manager can read in 30 seconds. Three cards, picked by
// what has the biggest effect on the score, each marked Keep doing or Fix;
// who is on form; four numbers. Then the story of the game: how far ahead
// we were with every shot marked, every shot as a dot, frees and kickouts,
// and each player's shots. "Ask about this game" answers any question from
// the recorded stats (see coach_ask.dart).
//
// The page is only opened when get_match_stats_session says coach = true,
// and the server only sends names to coaches. It stays live: it listens to
// the Match Stats page's session.
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '/v3/match_report/v3_voice_sheet.dart';
import '/v3/tracking/v3_track.dart';
import '/v3/v3_speech_tidy.dart';
import '../../v3_theme.dart';
import '../v3_match_stats_models.dart';
import 'coach_ask.dart';
import 'coach_stats_models.dart';

/// The other team: grey, so amber only ever means "work on this".
const kCsOpp = Color(0xFFAEB6C4);
const _hollow = Color(0xFF6A707C);

class V3CoachStatsPage extends StatefulWidget {
  const V3CoachStatsPage({super.key, required this.session, this.onRefresh});

  /// The Match Stats page's session; it keeps refreshing while we are open.
  final ValueListenable<MsSession?> session;
  final Future<void> Function()? onRefresh;

  @override
  State<V3CoachStatsPage> createState() => _V3CoachStatsPageState();
}

class _V3CoachStatsPageState extends State<V3CoachStatsPage> {
  final List<AskAnswer> _answers = [];
  bool _asking = false;
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    V3Track.feature('coach-stats', 'open');
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _show(AskAnswer a) {
    if (!mounted) return;
    setState(() {
      _answers.insert(0, a);
      if (_answers.length > 6) _answers.removeLast();
    });
    if (_scroll.hasClients) {
      _scroll.animateTo(0,
          duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
    }
  }

  Future<void> _ask(MatchModel m, CsWords w, int? teamId, String title) async {
    await showV3VoiceSheet(
      context,
      title: 'Ask about this game',
      subtitle:
          'Say it or type it. Answers come from what the score keeper has recorded.',
      placeholder: 'How many ${w.misses} in the last 10 minutes?',
      submitLabel: 'Ask',
      busyLabel: 'Working it out…',
      speechTidy: V3SpeechTidy(V3SpeechContext.matchQuestion,
          code: title,
          teamId: teamId,
          sportId: m.sport.id,
          names: <String>{
            m.usName,
            m.oppName,
            for (final e in m.events)
              if (e.member.isNotEmpty) e.member
          }.toList()),
      onSubmit: (text) async {
        if (text.trim().isEmpty) return false;
        setState(() => _asking = true);
        final a = await CoachAsk.ask(text, m, w, teamId);
        if (mounted) setState(() => _asking = false);
        _show(a);
        return true;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: V3.bg,
      appBar: AppBar(
        backgroundColor: V3.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleSpacing: 0,
        leading: IconButton(
            tooltip: 'Back',
            icon: const Icon(Icons.chevron_left, color: V3.green, size: 40),
            onPressed: () => Navigator.of(context).maybePop()),
        title:
            Text('Coach stats', style: V3.tight(19, weight: FontWeight.w700)),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 16),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
                color: V3.greenTint, borderRadius: BorderRadius.circular(99)),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              const Icon(Icons.lock, size: 13, color: V3.green),
              const SizedBox(width: 4),
              Text('Coaches only',
                  style:
                      V3.inter(12, weight: FontWeight.w600, color: V3.green)),
            ]),
          ),
        ],
      ),
      body: ValueListenableBuilder<MsSession?>(
        valueListenable: widget.session,
        builder: (context, s, _) {
          if (s == null) {
            return const Center(
                child: CircularProgressIndicator(color: V3.green));
          }
          final m = chartModel(s, DateTime.now());
          final w = CsWords.of(s.sport, s.title);
          return Column(children: [
            Expanded(child: _body(s, m, w)),
            _AskBar(busy: _asking, onTap: () => _ask(m, w, s.teamId, s.title)),
          ]);
        },
      ),
    );
  }

  Widget _body(MsSession s, MatchModel m, CsWords w) {
    final t = csTotals(m);
    final focus = csFocus(m, w);
    final form = csForm(m, w);
    final strip = csStrip(m, w);
    final presets = askPresets(m, w);
    final hasShots = t.us.shotCount + t.opp.shotCount > 0;

    final list = ListView(
      controller: _scroll,
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        _Scoreboard(s: s, m: m, t: t),
        const SizedBox(height: 14),
        for (final a in _answers) _AnswerCard(a),
        if (_answers.isNotEmpty) const SizedBox(height: 6),
        _Eyebrow(m.finished
            ? 'Three things from this game'
            : 'Three things for the team talk'),
        if (focus.isEmpty)
          _Card(children: [
            Text(
                'Not enough recorded yet. The key points show here once there are a few scores, ${w.misses} and frees.',
                style: V3.inter(14, color: V3.muted, height: 1.35)),
          ])
        else
          for (final f in focus) _FocusCard(f),
        if (form.isNotEmpty) ...[
          const SizedBox(height: 6),
          Wrap(spacing: 6, runSpacing: 6, children: [
            for (final c in form) _FormChip(c.$1, c.$2, c.$3),
          ]),
        ],
        const SizedBox(height: 14),
        _Strip(strip),
        const SizedBox(height: 14),
        Wrap(spacing: 6, runSpacing: 6, children: [
          for (final p in presets)
            _QuickChip(p.$1, onTap: () {
              V3Track.feature('coach-stats', 'quick-question');
              _show(runAsk(m, w, p.$2, p.$1));
            }),
        ]),
        if (hasShots) ...[
          const SizedBox(height: 20),
          _Card(children: [
            const _H2('How the game went'),
            _Sub(
                'The line shows how far ahead ${m.usName} were. Every shot is marked underneath.'),
            const SizedBox(height: 4),
            SizedBox(
                height: 232,
                child: CustomPaint(
                    size: Size.infinite, painter: _FlowPainter(m, t))),
            const SizedBox(height: 8),
            _Legend(m: m, w: w),
          ]),
          _Card(children: [
            const _H2('Every shot'),
            _Sub(
                'In the order they were taken. Filled is a score, empty is a ${w.miss}.'),
            _ShotBlock(m: m, us: true, name: m.usName),
            Container(
                height: 1,
                color: V3.line,
                margin: const EdgeInsets.symmetric(vertical: 14)),
            _ShotBlock(m: m, us: false, name: m.oppName),
          ]),
        ],
        _SetPlays(m: m, t: t, w: w),
        _Players(m: m, w: w),
      ],
    );
    final refresh = widget.onRefresh;
    if (refresh == null) return list;
    return RefreshIndicator(
        color: V3.green,
        backgroundColor: V3.card,
        onRefresh: refresh,
        child: list);
  }
}

// ------------------------------------------------------------------ pieces

class _Card extends StatelessWidget {
  const _Card({required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 18),
        decoration: BoxDecoration(
            color: V3.card, borderRadius: BorderRadius.circular(18)),
        child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
      );
}

class _H2 extends StatelessWidget {
  const _H2(this.text);
  final String text;
  @override
  Widget build(BuildContext context) =>
      Text(text, style: V3.tight(17, weight: FontWeight.w700));
}

class _Sub extends StatelessWidget {
  const _Sub(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 2, bottom: 10),
        child: Text(text, style: V3.inter(13, color: V3.muted, height: 1.35)),
      );
}

class _Eyebrow extends StatelessWidget {
  const _Eyebrow(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(left: 2, bottom: 8),
        child: Text(text.toUpperCase(),
            style: V3.inter(11,
                weight: FontWeight.w700, color: V3.muted, letterSpacing: 1.1)),
      );
}

class _Scoreboard extends StatelessWidget {
  const _Scoreboard({required this.s, required this.m, required this.t});
  final MsSession s;
  final MatchModel m;
  final CsTotals t;

  @override
  Widget build(BuildContext context) {
    final timer = s.timer;
    final elapsed = timer.elapsedAt(DateTime.now());
    final String state;
    var amber = false;
    if (s.finished) {
      state = 'FULL TIME';
    } else if (timer.currentHalf == 1 &&
        !timer.running &&
        elapsed >= timer.duration * .8) {
      state = 'HALF TIME';
      amber = true;
    } else if (timer.running) {
      state = minuteLabel(m, timer.currentHalf, elapsed.floor());
    } else {
      state = elapsed < 1 && timer.currentHalf == 1 ? 'NOT STARTED' : 'PAUSED';
    }
    final d = t.us.total - t.opp.total;
    Widget side(String name, CsSide x, bool right) => Expanded(
          child: Column(
              crossAxisAlignment:
                  right ? CrossAxisAlignment.end : CrossAxisAlignment.start,
              children: [
                Text(name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style:
                        V3.inter(13, weight: FontWeight.w500, color: V3.muted)),
                const SizedBox(height: 1),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text.rich(TextSpan(children: [
                    TextSpan(
                        text: x.text,
                        style: V3.tight(28, weight: FontWeight.w800)),
                    if (m.sport.isGaa)
                      TextSpan(
                          text: ' (${x.total})',
                          style: V3.inter(13,
                              weight: FontWeight.w600, color: V3.muted)),
                  ])),
                ),
              ]),
        );
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
          color: V3.card, borderRadius: BorderRadius.circular(18)),
      child: Row(children: [
        side(m.usName, t.us, false),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                  color: amber ? V3.amber : Colors.transparent,
                  border: amber ? null : Border.all(color: V3.line),
                  borderRadius: BorderRadius.circular(6)),
              child: Text(state,
                  style: V3.inter(10.5,
                      weight: FontWeight.w800,
                      color: amber ? V3.bg : V3.muted,
                      letterSpacing: 1.2)),
            ),
            const SizedBox(height: 5),
            Text(d == 0 ? 'Level' : (d > 0 ? '+$d' : '$d'),
                style: V3.inter(13,
                    weight: FontWeight.w800,
                    color: d > 0
                        ? V3.green
                        : d < 0
                            ? V3.amberText
                            : V3.muted)),
          ]),
        ),
        side(m.oppName, t.opp, true),
      ]),
    );
  }
}

class _FocusCard extends StatelessWidget {
  const _FocusCard(this.f);
  final CsFocus f;
  @override
  Widget build(BuildContext context) {
    final c = f.good ? V3.green : V3.amber;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
          color: V3.card, borderRadius: BorderRadius.circular(16)),
      child: Stack(children: [
        Positioned(
            left: 0, top: 0, bottom: 0, width: 6, child: ColoredBox(color: c)),
        Padding(
          padding: const EdgeInsets.fromLTRB(6, 13, 14, 13),
          child: Row(children: [
            SizedBox(
              width: 104,
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text.rich(TextSpan(children: [
                      TextSpan(
                          text: f.big,
                          style:
                              V3.tight(34, weight: FontWeight.w800, height: 1)),
                      if (f.unit.isNotEmpty)
                        TextSpan(
                            text: f.unit == '%' ? '%' : ' ${f.unit}',
                            style: V3.inter(15,
                                weight: FontWeight.w700, color: V3.muted)),
                    ])),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 4),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(f.good ? 'KEEP DOING' : 'FIX',
                        style: V3.inter(10.5,
                            weight: FontWeight.w800,
                            color: f.good ? V3.green : V3.amberText,
                            letterSpacing: 1.1)),
                    const SizedBox(height: 2),
                    Text(f.title, style: V3.tight(16, weight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text(f.line,
                        style: V3.inter(13, color: V3.muted, height: 1.3)),
                  ]),
            ),
          ]),
        ),
      ]),
    );
  }
}

class _FormChip extends StatelessWidget {
  const _FormChip(this.name, this.value, this.good);
  final String name;
  final String value;
  final bool good;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
        decoration: BoxDecoration(
            color: V3.card, borderRadius: BorderRadius.circular(99)),
        child: Text.rich(TextSpan(children: [
          TextSpan(
              text: '$name  ', style: V3.inter(13, weight: FontWeight.w600)),
          TextSpan(
              text: value,
              style: V3.inter(13,
                  weight: FontWeight.w800,
                  color: good ? V3.green : V3.amberText)),
        ])),
      );
}

class _Strip extends StatelessWidget {
  const _Strip(this.items);
  final List<(String, String, String)> items;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
        decoration: BoxDecoration(
            color: V3.card, borderRadius: BorderRadius.circular(16)),
        child: Row(children: [
          for (var i = 0; i < items.length; i++)
            Expanded(
              child: Container(
                decoration: BoxDecoration(
                    border: i == 0
                        ? null
                        : const Border(left: BorderSide(color: V3.line))),
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Column(children: [
                  Text(items[i].$1,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: V3.inter(11, color: V3.muted)),
                  const SizedBox(height: 4),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text.rich(TextSpan(children: [
                      TextSpan(
                          text: items[i].$2,
                          style: V3.inter(16, weight: FontWeight.w800)),
                      TextSpan(
                          text: ' v ', style: V3.inter(12, color: _hollow)),
                      TextSpan(
                          text: items[i].$3,
                          style: V3.inter(16,
                              weight: FontWeight.w800, color: kCsOpp)),
                    ])),
                  ),
                ]),
              ),
            ),
        ]),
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
        Align(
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
            child: Text(a.question,
                style: V3.inter(14, weight: FontWeight.w600, color: V3.bg)),
          ),
        ),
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

class _AskBar extends StatelessWidget {
  const _AskBar({required this.busy, required this.onTap});
  final bool busy;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
          child: Material(
            color: V3.card2,
            shape:
                const StadiumBorder(side: BorderSide(color: Color(0xFF3A404C))),
            child: InkWell(
              key: const ValueKey('coach-ask'),
              customBorder: const StadiumBorder(),
              onTap: busy ? null : onTap,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 8, 8),
                child: Row(children: [
                  Expanded(
                      child: Text(
                          busy ? 'Working it out…' : 'Ask about this game',
                          style: V3.inter(15, color: V3.muted))),
                  Container(
                    width: 40,
                    height: 40,
                    decoration: const BoxDecoration(
                        color: V3.green, shape: BoxShape.circle),
                    child: busy
                        ? const Padding(
                            padding: EdgeInsets.all(11),
                            child: CircularProgressIndicator(
                                strokeWidth: 2, color: V3.bg))
                        : const Icon(Icons.mic, color: V3.bg, size: 22),
                  ),
                ]),
              ),
            ),
          ),
        ),
      );
}

// ------------------------------------------------------------------- shots

/// One shot as a dot: filled is a score (a goal is bigger, with a letter),
/// empty is a miss.
class _Dot extends StatelessWidget {
  const _Dot(this.m, this.shot, this.us, {this.size = 15});
  final MatchModel m;
  final CsShot shot;
  final bool us;
  final double size;
  @override
  Widget build(BuildContext context) {
    final c = us ? V3.green : kCsOpp;
    final big = shot.scored && m.sport.isBigScore(shot.e.value);
    final d = big ? size + 4 : size;
    return Container(
      width: d,
      height: d,
      alignment: Alignment.center,
      decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: shot.scored ? c : Colors.transparent,
          border: shot.scored ? null : Border.all(color: _hollow, width: 2)),
      child: big && m.sport.isGaa
          ? Text('G',
              style: V3.inter(size * .58,
                  weight: FontWeight.w800, color: V3.bg, height: 1))
          : null,
    );
  }
}

class _ShotBlock extends StatelessWidget {
  const _ShotBlock({required this.m, required this.us, required this.name});
  final MatchModel m;
  final bool us;
  final String name;
  @override
  Widget build(BuildContext context) {
    CsSide of(CsTotals t) => us ? t.us : t.opp;
    final all = of(csTotals(m));
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Expanded(
                child: Text(name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: V3.inter(14, weight: FontWeight.w700))),
            Text('${all.rate}%', style: V3.tight(22, weight: FontWeight.w800)),
            const SizedBox(width: 6),
            Text('${all.scores} from ${all.shotCount} shots',
                style: V3.inter(12, color: V3.muted)),
          ]),
      for (final h in [1, if (m.hasH2) 2])
        () {
          final s = of(csTotals(m, where: (e) => e.half == h));
          return Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(children: [
                    Expanded(
                        child: Text(h == 1 ? '1st half' : '2nd half',
                            style: V3.inter(12, color: V3.muted))),
                    Text(
                        s.shotCount == 0
                            ? 'No shots'
                            : '${s.scores} from ${s.shotCount} · ${s.rate}%',
                        style: V3.inter(12, weight: FontWeight.w600)),
                  ]),
                  const SizedBox(height: 6),
                  Wrap(
                      spacing: 4,
                      runSpacing: 5,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [for (final x in s.shots) _Dot(m, x, us)]),
                ]),
          );
        }(),
    ]);
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.m, required this.w});
  final MatchModel m;
  final CsWords w;
  @override
  Widget build(BuildContext context) {
    Widget item(Widget dot, String t) =>
        Row(mainAxisSize: MainAxisSize.min, children: [
          dot,
          const SizedBox(width: 5),
          Text(t, style: V3.inter(12, color: V3.muted)),
        ]);
    Widget dot(double d, {bool fill = true, String? letter}) => Container(
          width: d,
          height: d,
          alignment: Alignment.center,
          decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: fill ? V3.green : Colors.transparent,
              border: fill ? null : Border.all(color: _hollow, width: 2)),
          child: letter == null
              ? null
              : Text(letter,
                  style: V3.inter(8.5,
                      weight: FontWeight.w800, color: V3.bg, height: 1)),
        );
    return Wrap(spacing: 14, runSpacing: 6, children: [
      if (m.sport.isGaa) item(dot(16, letter: 'G'), 'Goal'),
      item(dot(10), m.sport.isGaa ? 'Point' : 'Score'),
      item(dot(10, fill: false),
          '${w.miss[0].toUpperCase()}${w.miss.substring(1)}'),
    ]);
  }
}

/// "How the game went": the lead as a step line, the best and worst spells
/// shaded, and each team's shots on a lane underneath.
class _FlowPainter extends CustomPainter {
  _FlowPainter(this.m, this.t);
  final MatchModel m;
  final CsTotals t;

  void _text(Canvas c, String s, Offset at, TextStyle st,
      {TextAlign align = TextAlign.left, double maxW = 200}) {
    final tp = TextPainter(
        text: TextSpan(text: s, style: st),
        textDirection: TextDirection.ltr,
        maxLines: 1,
        ellipsis: '…')
      ..layout(maxWidth: maxW);
    final dx = switch (align) {
      TextAlign.center => at.dx - tp.width / 2,
      TextAlign.right => at.dx - tp.width,
      _ => at.dx,
    };
    tp.paint(c, Offset(dx, at.dy));
  }

  @override
  void paint(Canvas canvas, Size size) {
    final ls = leadSeries(m.scoresOnly());
    final end = math.max(ls.axis.end, 1.0);
    final w = size.width;
    double x(double sec) => (sec.clamp(0, end)) / end * w;
    const top = 30.0;
    final laneO = size.height - 26, laneU = laneO - 26;
    final chartBottom = laneU - 26;
    var lo = 0, hi = 3;
    for (final p in ls.points) {
      lo = math.min(lo, p.$2);
      hi = math.max(hi, p.$2);
    }
    final span = math.max(hi - lo, 1);
    double y(num lead) => top + (hi - lead) / span * (chartBottom - top);
    final zero = y(0);
    final caps =
        V3.inter(9.5, weight: FontWeight.w700, color: const Color(0xFF8B909A));

    // Shaded spells.
    for (final b in csBands(m)) {
      final c = b.$4 ? V3.green : V3.amber;
      final r = RRect.fromLTRBR(x(b.$1), top - 6,
          math.max(x(b.$2), x(b.$1) + 4), laneO + 10, const Radius.circular(6));
      canvas.drawRRect(r, Paint()..color = c.withValues(alpha: .13));
      final mid = ((x(b.$1) + x(b.$2)) / 2).clamp(52.0, w - 52.0);
      _text(
          canvas,
          b.$3,
          Offset(mid, 4),
          V3.inter(10.5,
              weight: FontWeight.w700, color: b.$4 ? V3.green : V3.amberText),
          align: TextAlign.center);
    }

    final grid = Paint()
      ..color = const Color(0xFF3A404C)
      ..strokeWidth = 1;
    canvas.drawLine(Offset(0, zero), Offset(w, zero), grid);
    if (m.hasH2) {
      final hx = x(m.duration.toDouble());
      for (var yy = top - 4; yy < laneO + 10; yy += 5) {
        canvas.drawLine(Offset(hx, yy), Offset(hx, yy + 2), grid);
      }
      _text(canvas, 'HALF TIME', Offset(hx, size.height - 11), caps,
          align: TextAlign.center);
    }

    // The lead: green above the line, grey below.
    if (ls.points.length > 1) {
      final line = Path()..moveTo(x(ls.points.first.$1), y(ls.points.first.$2));
      for (final p in ls.points.skip(1)) {
        line.lineTo(x(p.$1), y(p.$2));
      }
      final area = Path.from(line)
        ..lineTo(x(ls.points.last.$1), zero)
        ..lineTo(x(ls.points.first.$1), zero)
        ..close();
      void half(Rect clip, Color c, double fill) {
        canvas.save();
        canvas.clipRect(clip);
        canvas.drawPath(area, Paint()..color = c.withValues(alpha: fill));
        canvas.drawPath(
            line,
            Paint()
              ..color = c
              ..style = PaintingStyle.stroke
              ..strokeWidth = 2.2
              ..strokeJoin = StrokeJoin.round);
        canvas.restore();
      }

      half(Rect.fromLTRB(0, 0, w, zero), V3.green, .22);
      half(Rect.fromLTRB(0, zero, w, chartBottom + 4), kCsOpp, .3);
      final d = ls.points.last.$2;
      if (d != 0) {
        _text(
            canvas,
            d > 0 ? '+$d' : '$d',
            Offset(w - 2, d > 0 ? y(d) - 16 : y(d) + 3),
            V3.inter(11,
                weight: FontWeight.w800, color: d > 0 ? V3.green : kCsOpp),
            align: TextAlign.right);
      }
    }

    // Shot lanes.
    void lane(double ly, CsSide s, Color c, String label, bool above) {
      canvas.drawLine(
          Offset(0, ly),
          Offset(w, ly),
          Paint()
            ..color = V3.line
            ..strokeWidth = 1);
      _text(canvas, label, Offset(0, above ? ly - 21 : ly + 9), caps,
          maxW: w * .6);
      final shots = [...s.shots]
        ..sort((a, b) => (a.e.value ?? 0).compareTo(b.e.value ?? 0));
      for (final sh in shots) {
        final at = Offset(x(sh.abs), ly);
        if (!sh.scored) {
          canvas.drawCircle(at, 3, Paint()..color = V3.card);
          canvas.drawCircle(
              at,
              3,
              Paint()
                ..color = _hollow
                ..style = PaintingStyle.stroke
                ..strokeWidth = 1.5);
        } else if (m.sport.isBigScore(sh.e.value)) {
          canvas.drawCircle(at, 7.2, Paint()..color = V3.card);
          canvas.drawCircle(at, 6, Paint()..color = c);
          if (m.sport.isGaa) {
            _text(canvas, 'G', Offset(at.dx, at.dy - 5),
                V3.inter(8, weight: FontWeight.w800, color: V3.bg, height: 1.2),
                align: TextAlign.center);
          }
        } else {
          canvas.drawCircle(at, 3.4, Paint()..color = c);
        }
      }
    }

    lane(laneU, t.us, V3.green, '${m.usName.toUpperCase()} SHOTS', true);
    lane(laneO, t.opp, kCsOpp, '${m.oppName.toUpperCase()} SHOTS', false);
    if (m.finished) {
      _text(canvas, 'FULL TIME', Offset(w, size.height - 11), caps,
          align: TextAlign.right);
    }
  }

  @override
  bool shouldRepaint(covariant _FlowPainter old) => true;
}

// ------------------------------------------------------- frees, kickouts

class _SetPlays extends StatelessWidget {
  const _SetPlays({required this.m, required this.t, required this.w});
  final MatchModel m;
  final CsTotals t;
  final CsWords w;

  Widget _tug(String label, int a, int b, {String? aText, String? bText}) =>
      Padding(
        padding: const EdgeInsets.only(top: 14),
        child: Column(children: [
          Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(aText ?? '$a',
                style: V3.tight(20, weight: FontWeight.w800, color: V3.green)),
            Expanded(
                child: Text(label,
                    textAlign: TextAlign.center,
                    style: V3.inter(13, color: V3.muted))),
            Text(bText ?? '$b',
                style: V3.tight(20, weight: FontWeight.w800, color: kCsOpp)),
          ]),
          const SizedBox(height: 5),
          Row(children: [
            Expanded(
                flex: math.max(a, 0) * 20 + 1,
                child: Container(
                    height: 8,
                    decoration: BoxDecoration(
                        color: V3.green,
                        borderRadius: BorderRadius.circular(4)))),
            const SizedBox(width: 3),
            Expanded(
                flex: math.max(b, 0) * 20 + 1,
                child: Container(
                    height: 8,
                    decoration: BoxDecoration(
                        color: kCsOpp,
                        borderRadius: BorderRadius.circular(4)))),
          ]),
        ]),
      );

  @override
  Widget build(BuildContext context) {
    final us = t.us, opp = t.opp;
    final frees = us.freesWon + opp.freesWon;
    final ff = us.fortyFives + opp.fortyFives;
    final ko = us.kickouts + opp.kickouts;
    final kos = '${w.kickout[0].toUpperCase()}${w.kickout.substring(1)}s';
    if (frees + ff + ko + us.turnovers + opp.turnovers == 0) {
      return _Card(children: [
        _H2(m.sport.isGaa ? 'Frees and $kos' : 'Frees and restarts'),
        const _Sub('Nothing recorded yet.'),
        Text(
            'Tap Free, 45, ${_cap(w.kickout)} won or ${_cap(w.kickout)} lost in the score keeper and they show here.',
            style: V3.inter(13, color: V3.muted, height: 1.35)),
      ]);
    }
    final h1 = csTotals(m, where: (e) => e.half == 1);
    final h2 = csTotals(m, where: (e) => e.half == 2);
    return _Card(children: [
      _H2(m.sport.isGaa ? 'Frees and $kos' : 'Frees and restarts'),
      Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Row(children: [
          Expanded(
              child: Text(m.usName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style:
                      V3.inter(12, weight: FontWeight.w600, color: V3.green))),
          Text(m.oppName,
              style: V3.inter(12, weight: FontWeight.w600, color: kCsOpp)),
        ]),
      ),
      if (frees > 0) _tug('Frees won', us.freesWon, opp.freesWon),
      if (frees > 0 && m.hasH2) ...[
        _tug('1st half frees', h1.us.freesWon, h1.opp.freesWon),
        _tug('2nd half frees', h2.us.freesWon, h2.opp.freesWon),
      ],
      if (ff > 0) _tug('45s won', us.fortyFives, opp.fortyFives),
      if (ko > 0)
        _tug('Own $kos won', us.koWon, opp.koWon,
            aText: '${us.koWon}/${us.kickouts}',
            bText: '${opp.koWon}/${opp.kickouts}'),
      if (us.turnovers + opp.turnovers > 0)
        _tug('Turnovers won', us.turnovers, opp.turnovers),
      if (ko == 0 && m.sport.isGaa)
        Container(
          margin: const EdgeInsets.only(top: 14),
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
          decoration: BoxDecoration(
              color: V3.card2, borderRadius: BorderRadius.circular(10)),
          child: Text(
              'No ${w.kickout}s recorded. Tap ${_cap(w.kickout)} won or ${_cap(w.kickout)} lost in the score keeper to see them here.',
              style: V3.inter(12.5, color: V3.muted, height: 1.35)),
        ),
    ]);
  }
}

String _cap(String s) =>
    s.isEmpty ? s : '${s[0].toUpperCase()}${s.substring(1)}';

// ----------------------------------------------------------------- players

class _Players extends StatelessWidget {
  const _Players({required this.m, required this.w});
  final MatchModel m;
  final CsWords w;

  Widget _tag(String t, {bool warn = false}) => Container(
        margin: const EdgeInsets.only(left: 4),
        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
        decoration: BoxDecoration(
            border: Border.all(color: warn ? V3.amberLine : V3.line),
            borderRadius: BorderRadius.circular(6)),
        child: Text(t,
            style: V3.inter(10.5,
                weight: FontWeight.w700,
                color: warn ? V3.amberText : V3.muted)),
      );

  @override
  Widget build(BuildContext context) {
    final ps = csPlayers(m);
    final (noMiss, noFree) = csUntagged(m);
    final given = ps.any((p) => p.freesGiven > 0);
    return _Card(children: [
      const _H2('Players'),
      const _Sub("Each player's shots in order, with frees"),
      if (ps.isEmpty)
        Text(
            'No players named yet. Tap a name while scoring and each player shows here.',
            style: V3.inter(13, color: V3.muted, height: 1.35)),
      for (var i = 0; i < ps.length; i++)
        Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
              border: i == 0
                  ? null
                  : const Border(top: BorderSide(color: V3.line))),
          child: Row(children: [
            SizedBox(
                width: 92,
                child: Text(csShortName(ps[i].name),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: V3.inter(13.5, weight: FontWeight.w600))),
            Expanded(
              child: Wrap(
                  spacing: 3,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    for (final s in ps[i].shots) _Dot(m, s, true, size: 13)
                  ]),
            ),
            if (ps[i].freesWon > 0) _tag('F${ps[i].freesWon}'),
            if (ps[i].freesGiven > 0) _tag('−${ps[i].freesGiven}', warn: true),
            SizedBox(
                width: 42,
                child: Text(ps[i].scored ? ps[i].text : '–',
                    textAlign: TextAlign.right,
                    style: V3.inter(15,
                        weight: FontWeight.w800,
                        color: ps[i].scored ? V3.text : _hollow))),
          ]),
        ),
      if (ps.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(top: 10),
          child: Text(
              'F2 is frees won${given ? ', −1 is frees given away' : ''}.',
              style: V3.inter(12, color: V3.muted)),
        ),
      if (noMiss + noFree > 0)
        Container(
          margin: const EdgeInsets.only(top: 12),
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
          decoration: BoxDecoration(
              color: V3.card2, borderRadius: BorderRadius.circular(10)),
          child: Text(
              '${[
                if (noMiss > 0) '$noMiss ${noMiss == 1 ? w.miss : w.misses}',
                if (noFree > 0) '$noFree ${noFree == 1 ? 'free' : 'frees'}'
              ].join(' and ')} ${noMiss + noFree == 1 ? 'has' : 'have'} no name. Tap a name while scoring to fill these in.',
              style: V3.inter(12.5, color: V3.muted, height: 1.35)),
        ),
    ]);
  }
}
