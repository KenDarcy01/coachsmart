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
      this.api = const V3PlanUploadApi()});
  final bool games;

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
        setState(
            () => _list = l.where((p) => p.isGames == widget.games).toList());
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
          padding: const EdgeInsets.only(top: 26, bottom: 6),
          child: Text(widget.title!.toUpperCase(),
              style: V3.inter(13,
                  weight: FontWeight.w700, color: V3.muted, letterSpacing: 1)),
        ),
      for (final p in _list)
        Padding(
          padding: const EdgeInsets.only(bottom: 12, top: 4),
          child: _card(p),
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

  List<Widget> _steps(PlanImport p) {
    final step = '${p.progress['step'] ?? ''}';
    final blocks = p.progress['blocks'], games = p.progress['games'];
    final reused = p.progress['reused'], fresh = p.progress['new'];
    final readDone = step == 'building' || step == 'ready';
    final rows = <(int, String, String)>[
      (2, 'Sent', ''),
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
      (0, 'Ready for you to check', ''),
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
