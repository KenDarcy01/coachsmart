// Upload a plan (Ken 2026-12-13): "Check your plan". The plan the thread
// built, in the team's club colours: the run sheet, each game marked
// LIBRARY (reused) or NEW (drawn and animated for this plan), amber notes
// where the thread had to guess. "Looks good, save" puts the plan on the
// event (or in my plans) and the new games into the club library;
// "Something's wrong? Tell us" sends it back once with the coach's fix.
// Opened from the Plans card or the "ready" push (/planCheck?id=N).
import 'package:flutter/material.dart';

import '../coaching/v3_plan_models.dart' show planDay;
import '../games/v3_shared_game_page.dart';
import '../session_plan/v3_plan_view_page.dart';
import '../session_plan/v3_session_plan_api.dart' show spPlansChanged;
import '../session_plan/v3_session_plan_widgets.dart';
import '../v3_crest_image.dart';
import '../v3_theme.dart';
import 'v3_plan_upload_api.dart';

class V3PlanCheckPage extends StatefulWidget {
  const V3PlanCheckPage(
      {super.key, required this.id, this.api = const V3PlanUploadApi()});
  static const routeName = 'PlanCheck';
  static const routePath = 'planCheck';
  final int id;
  final V3PlanUploadApi api;

  @override
  State<V3PlanCheckPage> createState() => _V3PlanCheckPageState();
}

Color? _hex(dynamic v) {
  var s = '${v ?? ''}'.trim().replaceFirst('#', '');
  if (s.length == 3) s = s.split('').map((c) => '$c$c').join();
  if (s.length != 6) return null;
  final n = int.tryParse(s, radix: 16);
  return n == null ? null : Color(0xFF000000 | n);
}

/// The first club colour dark enough to carry white text (play.html rule).
Color clubAccent(Map d) {
  for (final k in ['primary_colour', 'secondary_colour', 'third_colour']) {
    final c = _hex(d[k]);
    if (c != null && c.computeLuminance() < 0.35) return c;
  }
  return const Color(0xFF2B3A1A);
}

class _Block {
  _Block(this.mins, this.title, this.sub, {this.gameId, this.image});
  final int? mins;
  final String title, sub;
  final int? gameId;
  final String? image;
}

int? _int(dynamic v) => v is num ? v.toInt() : int.tryParse('${v ?? ''}');

List<_Block> planBlocks(Map plan) {
  String first(dynamic v) {
    final s = '${v ?? ''}'.trim();
    return s.split('\n').first;
  }

  final out = <_Block>[];
  void simple(String key, String fallback) {
    final b = plan[key];
    if (b is! Map) return;
    final name = '${b['game_name'] ?? ''}'.trim();
    out.add(_Block(_int(b['duration_mins']), name.isEmpty ? fallback : name,
        first(b['description'])));
  }

  simple('pre_session', 'Pre-session');
  simple('warm_up', 'Warm-up');
  for (final d
      in (plan['drills'] is List ? plan['drills'] as List : const [])) {
    if (d is! Map) continue;
    out.add(_Block(
        _int(d['duration_mins']),
        '${d['game_name'] ?? 'Drill'}',
        first(d['coaching_points'] is List &&
                (d['coaching_points'] as List).isNotEmpty
            ? (d['coaching_points'] as List).first
            : d['description']),
        gameId: _int(d['game_id']),
        image: d['game_image'] as String?));
  }
  simple('cool_down', 'Cool-down');
  simple('post_session', 'After the session');
  return out;
}

class _V3PlanCheckPageState extends State<V3PlanCheckPage> {
  Map? _d;
  bool _failed = false, _saving = false;

  /// A document of games from Add Game: no plan, just the new games.
  bool get _games => _d != null && '${_d!['kind'] ?? 'plan'}' != 'plan';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _failed = false);
    try {
      final d = await widget.api.get(widget.id);
      if (!mounted) return;
      if (d == null) throw Exception();
      setState(() => _d = d);
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    }
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      final r = await widget.api.save(widget.id);
      if (!mounted) return;
      if (r['error'] != null) {
        setState(() => _saving = false);
        spSnack(context, '${r['error']}', warn: true);
        return;
      }
      spPlansChanged.value++;
      planUploadsChanged.value++;
      spSnack(
          context,
          _games
              ? 'Added to your club library ✓'
              : _d?['event_id'] != null
                  ? 'Saved on your event ✓'
                  : 'Saved in your plans ✓');
      Navigator.of(context).maybePop();
    } catch (_) {
      if (!mounted) return;
      setState(() => _saving = false);
      spSnack(context, 'Network error. Please try again.', warn: true);
    }
  }

  Future<void> _redo() async {
    final ctl = TextEditingController();
    final note = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: V3.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (c) => Padding(
        padding: EdgeInsets.fromLTRB(
            20, 18, 20, 16 + MediaQuery.of(c).viewInsets.bottom),
        child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text("What's wrong?",
                  textAlign: TextAlign.center, style: V3.tight(21)),
              const SizedBox(height: 6),
              Text(
                  'We fix it and send it back, usually within 1 to 2 hours. '
                  'You can send a plan back once.',
                  textAlign: TextAlign.center,
                  style: V3.inter(15, color: V3.muted, height: 1.4)),
              const SizedBox(height: 14),
              TextField(
                controller: ctl,
                autofocus: true,
                minLines: 3,
                maxLines: 6,
                style: V3.inter(16),
                textCapitalization: TextCapitalization.sentences,
                decoration: InputDecoration(
                  hintText: 'e.g. Game 2 is a 4 v 2, not 3 v 2. The warm-up '
                      'is 15 minutes.',
                  hintStyle: V3.inter(15, color: V3.muted),
                  filled: true,
                  fillColor: V3.bg,
                  border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(color: V3.line)),
                ),
              ),
              const SizedBox(height: 14),
              SpButton('Send it back',
                  onPressed: () => Navigator.of(c).pop(ctl.text.trim())),
            ]),
      ),
    );
    if (note == null || note.isEmpty || !mounted) return;
    try {
      final r = await widget.api.redo(widget.id, note);
      if (!mounted) return;
      if (r['error'] != null) {
        spSnack(context, '${r['error']}', warn: true);
        return;
      }
      planUploadsChanged.value++;
      spSnack(context, "Sent back. We'll send you a push when it's fixed.");
      Navigator.of(context).maybePop();
    } catch (_) {
      if (mounted) spSnack(context, 'Network error.', warn: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: V3.bg,
      appBar: AppBar(
        backgroundColor: V3.bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: true,
        leading: IconButton(
            icon: const Icon(Icons.chevron_left, color: V3.green, size: 40),
            onPressed: () => Navigator.of(context).maybePop()),
        title: Text(_games ? 'Check your games' : 'Check your plan',
            style: V3.tight(17)),
      ),
      body: _body(),
    );
  }

  Widget _body() {
    final d = _d;
    if (_failed) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text('This could not be loaded.',
              style: V3.inter(16, color: V3.muted)),
          const SizedBox(height: 12),
          SpButton('Try again', outline: true, onPressed: _load),
        ]),
      );
    }
    if (d == null) {
      return const Center(child: CircularProgressIndicator(color: V3.green));
    }
    final status = '${d['status'] ?? ''}';
    if (status != 'ready') {
      final msg = switch (status) {
        'saved' => _games
            ? 'These games are in your club library.'
            : 'This plan is saved. Find it in Coaching > Plans.',
        'failed' => _games
            ? "We couldn't build these games. ${d['error'] ?? ''}"
            : "We couldn't build this plan. ${d['error'] ?? ''}",
        'cancelled' => 'This upload was cancelled.',
        _ => "It's still being built. We'll send you a push when it's ready.",
      };
      return Padding(
        padding: const EdgeInsets.all(28),
        child: Center(
            child: Text(msg,
                textAlign: TextAlign.center,
                style: V3.inter(17, color: V3.muted, height: 1.45))),
      );
    }
    final plan = (d['plan_json'] is Map) ? d['plan_json'] as Map : const {};
    final games = <int, Map>{
      for (final g in (d['games'] is List ? d['games'] as List : const []))
        if (g is Map && _int(g['game_id']) != null) _int(g['game_id'])!: g
    };
    final flags = (d['flags'] is List ? d['flags'] as List : const [])
        .whereType<Map>()
        .toList();
    final blocks = _games
        ? [
            for (final g in games.values)
              _Block(null, '${g['game_name'] ?? 'Game'}', '',
                  gameId: _int(g['game_id']),
                  image: g['game_image'] as String?)
          ]
        : planBlocks(plan);
    final accent = clubAccent(d);
    final when = puClock(d['event_date_time']);
    final total = _int(plan['total_duration_mins']);
    final headSub = [
      if (when != null) planDay(when),
      if (when != null)
        '${when.hour.toString().padLeft(2, '0')}:${when.minute.toString().padLeft(2, '0')}',
      if (total != null) '$total min',
    ].join(' · ');
    final loose = flags.where((f) => _int(f['game_id']) == null).toList();
    final planId = _int(d['plan_id']);

    return Column(children: [
      Expanded(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
          children: [
            Container(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(18),
                gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [accent, Color.lerp(accent, Colors.black, 0.35)!]),
              ),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(children: [
                      V3CrestImage(d['crest'] as String?, size: 38),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                            [d['club_name'], d['team_name']]
                                .where((x) => '${x ?? ''}'.isNotEmpty)
                                .join(' · '),
                            style: V3.inter(15,
                                weight: FontWeight.w600, color: Colors.white)),
                      ),
                    ]),
                    const SizedBox(height: 10),
                    Text(
                        _games
                            ? '${d['title'] ?? 'Your games'}'
                            : '${plan['session_title'] ?? d['title'] ?? 'Session plan'}',
                        style: V3.tight(26,
                            weight: FontWeight.w800, color: Colors.white)),
                    if (headSub.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(headSub, style: V3.inter(15, color: Colors.white70)),
                    ],
                  ]),
            ),
            for (final f in loose) _flag('${f['text'] ?? ''}'),
            const SizedBox(height: 18),
            Text(_games ? 'GAMES' : 'RUN SHEET',
                style: V3.inter(12.5,
                    weight: FontWeight.w700,
                    color: V3.muted,
                    letterSpacing: 1)),
            const SizedBox(height: 6),
            for (final b in blocks)
              _blockRow(
                  b,
                  games[b.gameId],
                  flags.where((f) =>
                      _int(f['game_id']) == b.gameId && b.gameId != null)),
            const SizedBox(height: 12),
            Text(
                _games
                    ? 'Tap a game to see it. They join your club library only '
                        'when you save. Nothing is shared until then.'
                    : 'New games join your club library only when you save. '
                        'Nothing is shared until then.',
                style: V3.inter(14, color: V3.muted, height: 1.45)),
            if (planId != null) ...[
              const SizedBox(height: 14),
              SpButton('See the PDF',
                  outline: true,
                  icon: Icons.picture_as_pdf_outlined,
                  onPressed: () => Navigator.of(context).push(MaterialPageRoute(
                      builder: (_) => V3PlanViewPage(planId: '$planId')))),
            ],
          ],
        ),
      ),
      SafeArea(
        top: false,
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
          decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: V3.line))),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            SizedBox(
              width: double.infinity,
              height: 52,
              child: SpButton(
                  _games ? 'Looks good, add to library' : 'Looks good, save',
                  key: const ValueKey('save-import'),
                  busy: _saving,
                  onPressed: _saving ? null : _save),
            ),
            if ((_int(d['redo_count']) ?? 0) < 1)
              TextButton(
                  onPressed: _saving ? null : _redo,
                  child: Text("Something's wrong? Tell us",
                      style: V3.inter(16,
                          weight: FontWeight.w600, color: V3.green))),
          ]),
        ),
      ),
    ]);
  }

  Widget _flag(String text) => Container(
        margin: const EdgeInsets.only(top: 8),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
            color: V3.amberTint,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: V3.amberLine)),
        child:
            Text(text, style: V3.inter(14.5, color: V3.amberText, height: 1.4)),
      );

  Widget _blockRow(_Block b, Map? g, Iterable<Map> flags) {
    final img = (g?['game_image'] as String?) ?? b.image;
    final isNew = g?['is_new'] == true;
    final phases = _int(g?['phases']) ?? 0;
    final animated = '${g?['game_video'] ?? ''}'.contains('drills/play.html');
    final pill = g == null
        ? null
        : isNew
            ? (phases > 1 ? 'NEW · $phases PHASES' : 'NEW')
            : 'LIBRARY';
    final sub = [
      if (b.mins != null && (img != null || g != null)) '${b.mins} min',
      if (animated) '▶ Watch animation' else if (b.sub.isNotEmpty) b.sub,
    ].join(' · ');
    return InkWell(
      onTap: b.gameId == null
          ? null
          : () => Navigator.of(context).push(MaterialPageRoute(
              builder: (_) => V3SharedGamePage(gameId: b.gameId!))),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: const BoxDecoration(
            border: Border(top: BorderSide(color: V3.line))),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (img != null && img.isNotEmpty)
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Image.network(img,
                  width: 64,
                  height: 64,
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) =>
                      Container(width: 64, height: 64, color: V3.card2)),
            )
          else
            SizedBox(
              width: 64,
              child: Column(children: [
                Text(b.mins == null ? '' : '${b.mins}',
                    style:
                        V3.inter(19, weight: FontWeight.w700, color: V3.green)),
                if (b.mins != null)
                  Text('MIN',
                      style: V3.inter(10.5,
                          weight: FontWeight.w600, color: V3.muted)),
              ]),
            ),
          const SizedBox(width: 12),
          Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(
                    child: Text(b.title,
                        style: V3.inter(16.5, weight: FontWeight.w600))),
                if (pill != null)
                  Container(
                    margin: const EdgeInsets.only(left: 8),
                    padding:
                        const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                    decoration: BoxDecoration(
                        color: isNew ? V3.amberTint : V3.greenTint,
                        borderRadius: BorderRadius.circular(20)),
                    child: Text(pill,
                        style: V3.inter(11.5,
                            weight: FontWeight.w700,
                            color: isNew ? V3.amberText : V3.green)),
                  ),
              ]),
              if (sub.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Text(sub,
                      style: V3.inter(14, color: V3.muted, height: 1.35)),
                ),
              for (final f in flags) _flag('${f['text'] ?? ''}'),
            ]),
          ),
        ]),
      ),
    );
  }
}
