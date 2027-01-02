// Upload a plan (Ken 2026-12-13): the cards at the top of Coaching > Plans
// for uploads still in play: in the queue, being built (steps), ready to
// check, or couldn't be built. Also the "Upload a plan" button.
import 'dart:async';

import 'package:flutter/material.dart';

import '../coaching/v3_plan_models.dart' show planDay;
import '../session_plan/v3_session_plan_api.dart' show spPlansChanged;
import '../session_plan/v3_session_plan_widgets.dart';
import '../v3_theme.dart';
import 'v3_plan_check_page.dart';
import 'v3_plan_upload_api.dart';
import 'v3_plan_upload_page.dart';

String puTime(DateTime d) =>
    '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';

Future<void> openPlanUpload(BuildContext context,
        {int? eventId, bool games = false}) =>
    Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => V3PlanUploadPage(eventId: eventId, games: games)));

/// "Upload a plan", only when it is switched on for a team I coach.
class V3UploadPlanButton extends StatefulWidget {
  const V3UploadPlanButton({super.key, this.eventId, this.builder});
  final int? eventId;

  /// Wraps the button (e.g. in an Expanded); gets null when hidden.
  final Widget Function(Widget? button)? builder;

  @override
  State<V3UploadPlanButton> createState() => _V3UploadPlanButtonState();
}

class _V3UploadPlanButtonState extends State<V3UploadPlanButton> {
  bool _on = false;

  @override
  void initState() {
    super.initState();
    planUploadAllowed().then((v) {
      if (mounted && v) setState(() => _on = true);
    });
  }

  @override
  Widget build(BuildContext context) {
    final b = _on
        ? SpButton('Upload a plan',
            key: const ValueKey('upload-plan'),
            icon: Icons.upload_file,
            outline: true,
            onPressed: () => openPlanUpload(context, eventId: widget.eventId))
        : null;
    return widget.builder?.call(b) ?? b ?? const SizedBox.shrink();
  }
}

/// My uploads still in play, as cards. Nothing when there are none.
/// games: the game documents (on Add Game) instead of the plans (on Plans).
class V3PlanImportCards extends StatefulWidget {
  const V3PlanImportCards(
      {super.key,
      this.games = false,
      this.title,
      this.onlyId,
      this.compact = false,
      this.titleTop = 26,
      this.api = const V3PlanUploadApi()});
  final bool games;

  /// Just this upload, as the full card (the screen after Send).
  final int? onlyId;

  /// Waiting and working uploads as short cards with a step bar; a tap opens
  /// the full card (Plans and Add Game lists).
  final bool compact;

  /// Space above the title: less when the cards sit at the top of a page.
  final double titleTop;

  /// A section heading shown above the cards (only when there are some).
  final String? title;
  final V3PlanUploadApi api;

  @override
  State<V3PlanImportCards> createState() => _V3PlanImportCardsState();
}

class _V3PlanImportCardsState extends State<V3PlanImportCards> {
  List<PlanImport> _list = const [];
  Timer? _timer;
  final _busy = <int>{};

  @override
  void initState() {
    super.initState();
    planUploadsChanged.addListener(_load);
    spPlansChanged.addListener(_load);
    _load();
    // While something is being built, look again every minute.
    _timer = Timer.periodic(const Duration(seconds: 60), (_) {
      if (_list.any((p) => p.waiting || p.working)) _load();
    });
  }

  @override
  void dispose() {
    planUploadsChanged.removeListener(_load);
    spPlansChanged.removeListener(_load);
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final l = await widget.api.list();
      if (mounted) {
        setState(() => _list = widget.onlyId != null
            ? l.where((p) => p.id == widget.onlyId).toList()
            : l.where((p) => p.isGames == widget.games).toList());
      }
    } catch (_) {}
  }

  Future<void> _cancel(PlanImport p) async {
    setState(() => _busy.add(p.id));
    try {
      final r = await widget.api.cancel(p.id);
      if (!mounted) return;
      if (r['error'] != null) spSnack(context, '${r['error']}', warn: true);
    } catch (_) {
      if (mounted) spSnack(context, 'Network error.', warn: true);
    }
    _busy.remove(p.id);
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    if (_list.isEmpty) return const SizedBox.shrink();
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (widget.title != null)
        Padding(
          padding: EdgeInsets.only(top: widget.titleTop, bottom: 6),
          child: Text(widget.title!.toUpperCase(),
              style: V3.inter(13,
                  weight: FontWeight.w700, color: V3.muted, letterSpacing: 1)),
        ),
      for (final p in _list)
        Padding(
          padding: const EdgeInsets.only(bottom: 12, top: 4),
          child:
              widget.compact && (p.waiting || p.working) ? _short(p) : _card(p),
        ),
    ]);
  }

  Widget _card(PlanImport p) {
    final (pill, pillBg, pillFg) = p.ready
        ? ('READY TO CHECK', V3.greenTint, V3.green)
        : p.failed
            ? ("COULDN'T BUILD", V3.redTint, V3.redText)
            : p.working
                ? ('BEING BUILT', V3.amberTint, V3.amberText)
                : ('IN THE QUEUE', V3.amberTint, V3.amberText);
    final head = [
      p.teamName,
      if (p.eventStart != null) planDay(p.eventStart!),
    ].join(' · ');
    final sub = [
      p.filesLabel,
      if ((p.waiting || p.working) && p.eta != null)
        'ready by about ${puTime(p.eta!)}',
      if (p.ready && p.title.isNotEmpty) p.title,
    ].join(' · ');
    return Container(
      key: ValueKey('plan-import-${p.id}'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
          color: V3.card,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: p.ready ? V3.green : V3.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
                color: pillBg, borderRadius: BorderRadius.circular(20)),
            child: Text(pill,
                style: V3.inter(12, weight: FontWeight.w700, color: pillFg)),
          ),
          const Spacer(),
          if (p.createdAt != null)
            Text('Sent ${puTime(p.createdAt!)}',
                style: V3.inter(13, color: V3.muted)),
        ]),
        const SizedBox(height: 10),
        Text(head, style: V3.inter(17, weight: FontWeight.w700)),
        if (sub.isNotEmpty)
          Text(sub, style: V3.inter(14.5, color: V3.muted, height: 1.4)),
        if (p.failed && p.error.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(p.error, style: V3.inter(15, color: V3.redText, height: 1.4)),
        ],
        if (p.waiting || p.working) ...[
          const SizedBox(height: 10),
          ..._steps(p),
        ],
        const SizedBox(height: 12),
        if (p.ready)
          SpButton(
              p.isOneGame
                  ? 'Check your game'
                  : p.isGames
                      ? 'Check your games'
                      : 'Check your plan',
              key: ValueKey('check-${p.id}'),
              onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => V3PlanCheckPage(id: p.id))))
        else if (p.failed && !p.isOneGame)
          SpButton('Upload again',
              outline: true,
              onPressed: () =>
                  openPlanUpload(context, eventId: p.eventId, games: p.isGames))
        else if (p.waiting)
          SpButton('Cancel',
              outline: true,
              busy: _busy.contains(p.id),
              onPressed: () => _cancel(p)),
      ]),
    );
  }

  /// Short card: name, where it is, a five step bar. Tap for the full card.
  Widget _short(PlanImport p) {
    final at = stageOf(p);
    final line = p.waiting
        ? 'In the queue · ${queueLine(p)}'
        : at == 2
            ? (p.isOneGame
                ? 'Reading your game'
                : p.isGames
                    ? 'Reading your document'
                    : 'Reading your plan')
            : buildLine(p);
    return Material(
      key: ValueKey('plan-import-${p.id}'),
      color: V3.card,
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: V3.line)),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => showModalBottomSheet(
          context: context,
          backgroundColor: V3.bg,
          isScrollControlled: true,
          builder: (_) => SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
              child: V3PlanImportCards(onlyId: p.id, api: widget.api),
            ),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 13, 14, 13),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(p.isOneGame ? 'Your game' : p.teamName,
                          style: V3.inter(16.5, weight: FontWeight.w700)),
                      const SizedBox(height: 2),
                      Text(line,
                          style: V3.inter(14, color: V3.muted, height: 1.35)),
                    ]),
              ),
              const SizedBox(width: 10),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                    color: V3.amberTint,
                    borderRadius: BorderRadius.circular(20)),
                child: Text(p.waiting ? 'QUEUED' : 'BUILDING',
                    style: V3.inter(12,
                        weight: FontWeight.w700, color: V3.amberText)),
              ),
            ]),
            const SizedBox(height: 10),
            Row(children: [
              for (var i = 0; i < 5; i++) ...[
                if (i > 0) const SizedBox(width: 4),
                Expanded(
                  child: Container(
                    height: 6,
                    decoration: BoxDecoration(
                        color: i < at
                            ? V3.green
                            : i == at
                                ? V3.amber
                                : V3.barGrey,
                        borderRadius: BorderRadius.circular(3)),
                  ),
                ),
              ],
            ]),
            if (p.eta != null) ...[
              const SizedBox(height: 7),
              Text('Ready by about ${puTime(p.eta!)} · tap for details',
                  style: V3.inter(13, color: V3.muted)),
            ],
          ]),
        ),
      ),
    );
  }

  List<Widget> _steps(PlanImport p) {
    final step = '${p.progress['step'] ?? ''}';
    final blocks = p.progress['blocks'], games = p.progress['games'];
    final reused = p.progress['reused'], fresh = p.progress['new'];
    final readDone = step == 'building' || step == 'ready';
    final rows = <(int, String, String)>[
      (2, 'Sent', ''),
      (
        p.waiting ? 1 : 2,
        'In the queue',
        p.waiting ? queueLine(p) : '',
      ),
      (
        readDone ? 2 : (p.working ? 1 : 0),
        p.isOneGame
            ? 'Read your game'
            : p.isGames
                ? 'Read your document'
                : 'Read your plan',
        readDone && blocks != null
            ? (p.isOneGame
                ? ''
                : p.isGames
                    ? '${games ?? blocks} games found'
                    : '$blocks blocks${games != null ? ', $games games found' : ''}')
            : ''
      ),
      (
        step == 'building' ? 1 : 0,
        p.isOneGame
            ? 'Drawing and animating it'
            : 'Drawing and animating games',
        step == 'building' && (reused != null || fresh != null)
            ? '${reused ?? 0} already in your library, ${fresh ?? 0} new'
            : ''
      ),
      (
        0,
        p.isGames
            ? 'Ready: only you can see it for now'
            : 'Ready in your plans',
        ''
      ),
    ];
    return [
      for (final (state, title, sub) in rows)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 5),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(
              width: 22,
              height: 22,
              margin: const EdgeInsets.only(top: 1),
              decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: state == 2
                      ? V3.green
                      : state == 1
                          ? V3.amber
                          : null,
                  border: state == 0
                      ? Border.all(color: V3.barGrey, width: 2)
                      : null),
              child: state == 2
                  ? const Icon(Icons.check, size: 15, color: Colors.black87)
                  : null,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: V3.inter(16,
                            color: state == 0 ? V3.muted : V3.text)),
                    if (sub.isNotEmpty)
                      Text(sub, style: V3.inter(13.5, color: V3.muted)),
                  ]),
            ),
          ]),
        ),
    ];
  }
}

/// Where an upload is: 0 sent, 1 in the queue, 2 reading, 3 drawing, 4 ready.
int stageOf(PlanImport p) {
  if (p.ready) return 4;
  if (p.waiting) return 1;
  final step = '${p.progress['step'] ?? ''}';
  return step == 'building' || p.status == 'building' ? 3 : 2;
}

String _ord(int n) {
  final t = n % 100;
  if (t >= 11 && t <= 13) return '${n}th';
  return switch (n % 10) {
    1 => '${n}st',
    2 => '${n}nd',
    3 => '${n}rd',
    _ => '${n}th'
  };
}

/// "2nd in line · next build starts at 15:05".
String queueLine(PlanImport p) => [
      if (p.queuePos != null) '${_ord(p.queuePos!)} in line',
      if (p.startAt != null) 'build starts at ${puTime(p.startAt!)}',
    ].join(' · ');

/// "3 already in your library, 2 new" while games are drawn.
String buildLine(PlanImport p) {
  final reused = p.progress['reused'], fresh = p.progress['new'];
  final base =
      p.isOneGame ? 'Drawing and animating it' : 'Drawing and animating games';
  if (p.isOneGame || (reused == null && fresh == null)) return base;
  return '$base · ${fresh ?? 0} new';
}

/// The screen after Send (Ken 2026-12-13): a tick, "Sent and in the queue",
/// the upload's full card with its steps, then Done and "another".
class V3UploadSent extends StatelessWidget {
  const V3UploadSent(
      {super.key,
      required this.id,
      required this.message,
      required this.doneLabel,
      required this.againLabel,
      required this.onDone,
      required this.onAgain,
      this.api = const V3PlanUploadApi()});
  final int id;
  final String message, doneLabel, againLabel;
  final VoidCallback onDone, onAgain;
  final V3PlanUploadApi api;

  @override
  Widget build(BuildContext context) => SafeArea(
        top: false,
        child: ListView(
          key: const ValueKey('upload-sent'),
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 28),
          children: [
            Center(
              child: Container(
                width: 64,
                height: 64,
                decoration: const BoxDecoration(
                    color: V3.greenTint, shape: BoxShape.circle),
                child: const Icon(Icons.check, color: V3.green, size: 36),
              ),
            ),
            const SizedBox(height: 12),
            Text('Sent and in the queue',
                textAlign: TextAlign.center,
                style: V3.inter(21, weight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text('$message You can leave this screen.',
                textAlign: TextAlign.center,
                style: V3.inter(15, color: V3.muted, height: 1.4)),
            const SizedBox(height: 14),
            if (id > 0) V3PlanImportCards(onlyId: id, api: api),
            const SizedBox(height: 4),
            SpButton(doneLabel,
                key: const ValueKey('sent-done'), onPressed: onDone),
            const SizedBox(height: 10),
            SpButton(againLabel,
                key: const ValueKey('sent-again'),
                outline: true,
                onPressed: onAgain),
          ],
        ),
      );
}
