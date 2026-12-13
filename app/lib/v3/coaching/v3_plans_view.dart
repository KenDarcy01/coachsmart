// v3 Coaching: the Plans half (a widget, not a page). Mine | Club pills,
// "+ New plan", and the coach's plans split into "On events" (each event's
// plan is its own copy) and "Reusable" (proposal approved by Ken
// 2026-11-11).
//
// * Mine, On events: my active plans that sit on an event, read straight
//   from session_plans (RLS lets the creator read them) with the event's
//   title, date and team.
// * Mine, Reusable: get_user_plans.
// * Club: get_club_plans. Another coach's plan opens read-only with
//   "Use This Plan".
// * Swipe a plan of mine to deactivate it (after a confirm); swipe my plan
//   on the Club list to take it off the club.
// * With [onPick] the view is a picker ("Use a saved plan" on an event):
//   only reusable plans show, and a tap previews the plan with "Use This
//   Plan".
import 'package:flutter/material.dart';

import '../games/v3_games.dart';
import '../match_report/v3_voice_sheet.dart';
import '../session_plan/v3_session_plan_api.dart';
import '../session_plan/v3_session_plan_models.dart';
import '../session_plan/v3_session_plan_page.dart';
import '../session_plan/v3_session_plan_widgets.dart';
import '../plan_upload/v3_plan_import_cards.dart';
import '../plan_upload/v3_plan_upload_api.dart';
import '../v3_crest_image.dart';
import '../v3_theme.dart';
import 'v3_plan_api.dart';
import 'v3_plan_models.dart';

class V3PlansView extends StatefulWidget {
  const V3PlansView({
    super.key,
    this.onNewPlan,
    this.onPick,
    this.api = const V3PlanApi(),
    this.gamesApi = const V3GamesApi(),
    this.dictation,
  });

  /// "+ New plan": opens the plan builder. Hidden when null.
  final void Function(BuildContext context)? onNewPlan;

  /// Picker mode: called with the plan id the coach chose to use.
  final void Function(String planId)? onPick;

  final V3PlanApi api;
  final V3GamesApi gamesApi;

  /// Tests pass a fake recogniser for the plan screen's voice panel.
  final V3Dictation? dictation;

  @override
  State<V3PlansView> createState() => _V3PlansViewState();
}

enum _Load { loading, ok, failed }

class _V3PlansViewState extends State<V3PlansView> {
  bool _club = false;
  _Load _mineState = _Load.loading;
  _Load? _clubState; // null: not asked for yet
  List<PlanItem> _onEvents = [], _reusable = [], _clubPlans = [];
  bool _eventsFailed = false;
  bool _uploadOn = false; // "Upload a plan" is switched on for me
  int? _myClub; // default club: colours for plans with no club of their own
  Map<int, List<String>> _colours = {};

  bool get _picking => widget.onPick != null;

  @override
  void initState() {
    super.initState();
    spPlansChanged.addListener(_plansChanged);
    _loadMine();
    if (widget.onNewPlan != null) {
      planUploadAllowed().then((v) {
        if (mounted && v) setState(() => _uploadOn = true);
      }, onError: (_) {});
    }
  }

  @override
  void dispose() {
    spPlansChanged.removeListener(_plansChanged);
    super.dispose();
  }

  /// A plan was saved, attached, shared or removed somewhere.
  void _plansChanged() {
    if (!mounted) return;
    _loadMine(quiet: true);
    if (_clubState != null) _loadClub(quiet: true);
  }

  Future<void> _loadMine({bool quiet = false}) async {
    if (!quiet) setState(() => _mineState = _Load.loading);
    final api = widget.api;
    try {
      final rowsF = api.myPlanRows().then<List<dynamic>?>((r) => r,
          onError: (_) => null); // the Reusable list still shows
      final r = await api.plan({'action': 'get_user_plans'});
      final rows = await rowsF;
      if (!mounted) return;
      if (!r.ok) {
        if (!quiet) setState(() => _mineState = _Load.failed);
        return;
      }
      setState(() {
        _reusable = reusablePlanItems(r.data, rows);
        _onEvents = eventPlanItems(rows);
        _eventsFailed = rows == null;
        _mineState = _Load.ok;
      });
      _loadColours();
    } catch (_) {
      if (mounted && !quiet) setState(() => _mineState = _Load.failed);
    }
  }

  /// The clubs' colours for the cards' bands (best effort: grey without).
  Future<void> _loadColours() async {
    try {
      _myClub ??= await widget.api.myClubId();
      final ids = <int>{
        if (_myClub != null) _myClub!,
        for (final p in [..._onEvents, ..._reusable])
          if (p.brandClubId != null) p.brandClubId!,
      }..removeAll(_colours.keys);
      if (ids.isEmpty) {
        if (mounted) setState(() {});
        return;
      }
      final c = await widget.api.clubColours(ids);
      if (mounted) setState(() => _colours = {..._colours, ...c});
    } catch (_) {}
  }

  Future<void> _loadClub({bool quiet = false}) async {
    if (!quiet) setState(() => _clubState = _Load.loading);
    try {
      final r = await widget.api.plan({'action': 'get_club_plans'});
      if (!mounted) return;
      if (!r.ok) {
        if (!quiet) setState(() => _clubState = _Load.failed);
        return;
      }
      setState(() {
        _clubPlans = clubPlanItems(r.data);
        _clubState = _Load.ok;
      });
    } catch (_) {
      if (mounted && !quiet) setState(() => _clubState = _Load.failed);
    }
  }

  void _setTab(bool club) {
    if (_club == club) return;
    setState(() => _club = club);
    if (club && _clubState == null) _loadClub();
  }

  Future<void> _refresh() => _club ? _loadClub() : _loadMine();

  void _snack(String text, {bool warn = false}) {
    if (mounted) spSnack(context, text, warn: warn);
  }

  // -------------------------------------------------------------- actions

  Future<void> _open(PlanItem p) async {
    final api = widget.api;
    if (_picking) {
      final use = await Navigator.of(context).push<bool>(MaterialPageRoute(
          builder: (_) => SpPlanPreviewPage(
              call: api.call,
              userId: api.userId,
              summary: SpPlanSummary(planId: p.planId, title: p.title))));
      if (use == true && mounted) widget.onPick!(p.planId);
      return;
    }
    await Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => V3SessionPlanPage.open(
              planId: p.planId,
              eventId: p.event?.eventId,
              gamesApi: widget.gamesApi,
              call: api.callOverride,
              userId: api.userIdOverride,
              dictation: widget.dictation,
              aiProbe: api.aiProbe,
            )));
  }

  Future<bool> _deactivate(PlanItem p) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: V3.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text('Deactivate this plan?', style: V3.tight(20)),
        content: Text(
            p.event != null
                ? 'This plan will be taken off the event and removed from '
                    'your plans. This cannot be undone.'
                : p.shared
                    ? 'This plan is shared with your club. Deactivating '
                        'removes it from your plans and from the club list. '
                        'This cannot be undone.'
                    : 'This plan will be removed from your plans. This '
                        'cannot be undone.',
            style: V3.inter(16, color: V3.muted, height: 1.45)),
        actions: [
          TextButton(
              style: TextButton.styleFrom(minimumSize: const Size(64, 48)),
              onPressed: () => Navigator.pop(ctx, false),
              child: Text('Cancel', style: V3.inter(16, color: V3.muted))),
          TextButton(
              key: const ValueKey('confirm-deactivate'),
              style: TextButton.styleFrom(minimumSize: const Size(64, 48)),
              onPressed: () => Navigator.pop(ctx, true),
              child: Text('Deactivate',
                  style: V3.inter(16,
                      weight: FontWeight.w700, color: V3.redText))),
        ],
      ),
    );
    if (ok != true) return false;
    try {
      final r = await widget.api
          .plan({'action': 'deactivate_plan', 'plan_id': p.planId});
      if (!r.ok || r.map['ok'] != true) {
        _snack(spErrorText(r.data, 'Could not deactivate'), warn: true);
        return false;
      }
      _snack('Plan removed ✓');
      return true;
    } catch (_) {
      _snack('Network error', warn: true);
      return false;
    }
  }

  Future<bool> _removeFromClub(PlanItem p) async {
    try {
      final r = await widget.api.plan(
          {'action': 'set_plan_club', 'plan_id': p.planId, 'shared': false});
      if (!r.ok || r.map['ok'] != true) {
        _snack(spErrorText(r.data, 'Could not remove'), warn: true);
        return false;
      }
      _snack('Removed from club ✓');
      return true;
    } catch (_) {
      _snack('Network error', warn: true);
      return false;
    }
  }

  // ------------------------------------------------------------------- UI

  @override
  Widget build(BuildContext context) {
    final newPlan = widget.onNewPlan;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
        child: Row(children: [
          _tab('Mine', !_club, () => _setTab(false)),
          const SizedBox(width: 20),
          _tab('Club', _club, () => _setTab(true)),
          const Spacer(),
          if (newPlan != null)
            _NewButton(
                key: const ValueKey('new-plan'),
                onTap: () => _newPlanTray(newPlan)),
        ]),
      ),
      Expanded(
        child: RefreshIndicator(
          color: V3.green,
          backgroundColor: V3.card,
          onRefresh: _refresh,
          child: _club ? _clubList() : _mineList(),
        ),
      ),
    ]);
  }

  /// "+ New": Build a plan, Upload a plan (when switched on), or how to
  /// put a plan on a training (Ken picked tray B2, 2026-12-13).
  Future<void> _newPlanTray(void Function(BuildContext) newPlan) async {
    final upload = _uploadOn;
    final pick = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: V3.card,
      showDragHandle: true,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(4, 0, 4, 12),
                  child: Text('New plan', style: V3.tight(20)),
                ),
                _TrayOption(
                    key: const ValueKey('new-plan-build'),
                    icon: Icons.add,
                    title: 'Build a plan',
                    sub: 'Pick games, or say what you want',
                    onTap: () => Navigator.pop(ctx, 'build')),
                if (upload)
                  _TrayOption(
                      key: const ValueKey('upload-plan'),
                      icon: Icons.upload_file,
                      title: 'Upload a plan',
                      sub: 'A doc or photos of a plan you already have',
                      onTap: () => Navigator.pop(ctx, 'upload')),
                _TrayOption(
                    key: const ValueKey('new-plan-event'),
                    icon: Icons.calendar_month_outlined,
                    title: 'Put a plan on a training',
                    sub: 'Open the training in Events and tap Session plan',
                    onTap: () => Navigator.pop(ctx, 'event')),
              ]),
        ),
      ),
    );
    if (!mounted || pick == null) return;
    switch (pick) {
      case 'build':
        newPlan(context);
      case 'upload':
        openPlanUpload(context);
      case 'event':
        _snack('Open the training in Events, then tap Session plan.');
    }
  }

  Widget _tab(String label, bool on, VoidCallback onTap) => Semantics(
        button: true,
        selected: on,
        child: InkWell(
          key: ValueKey('pill-$label'),
          onTap: onTap,
          child: Container(
            height: 44,
            alignment: Alignment.center,
            padding: const EdgeInsets.only(top: 3),
            decoration: BoxDecoration(
                border: Border(
                    bottom: BorderSide(
                        color: on ? V3.green : Colors.transparent, width: 3))),
            child: Text(label,
                style: V3.inter(17,
                    weight: FontWeight.w700, color: on ? V3.text : V3.muted)),
          ),
        ),
      );

  /// A message that still scrolls, so pull-to-refresh works.
  Widget _message(String title, String body,
          {VoidCallback? retry, Widget? top}) =>
      ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(top != null ? 16 : 28,
            top != null ? 6 : 48, top != null ? 16 : 28, 24),
        children: [
          if (top != null) ...[top, const SizedBox(height: 36)],
          Text(title,
              textAlign: TextAlign.center,
              style: V3.inter(18, weight: FontWeight.w600)),
          if (body.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(body,
                textAlign: TextAlign.center,
                style: V3.inter(16, color: V3.muted, height: 1.5)),
          ],
          if (retry != null) ...[
            const SizedBox(height: 18),
            Center(
                child: SpButton('Try again', outline: true, onPressed: retry)),
          ],
        ],
      );

  Widget _loading() => const Center(
      child: Padding(
          padding: EdgeInsets.all(40),
          child: CircularProgressIndicator(color: V3.green)));

  Widget _mineList() {
    if (_mineState == _Load.loading) return _loading();
    if (_mineState == _Load.failed) {
      return _message('Your plans could not be loaded',
          'Check your connection and try again.',
          retry: _loadMine);
    }
    final events = _picking ? const <PlanItem>[] : _onEvents;
    if (events.isEmpty && _reusable.isEmpty && !_eventsFailed) {
      return _picking
          ? _message('No saved plans yet',
              'Plans you save without an event show here, ready to use again.')
          : _message(
              'No plans yet',
              widget.onNewPlan != null
                  ? 'Tap New to build one from your games.'
                  : 'Plans you make will show here.',
              // Uploads being built show even before the first plan.
              top:
                  const V3PlanImportCards(compact: true, title: 'Being built'));
    }
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 32),
      children: [
        if (!_picking) ...[
          // One list (Ken 2026-12-13): no "On events" / "Reusable" split;
          // a plan on an event says so on its card.
          const V3PlanImportCards(compact: true, title: 'Being built'),
          if (_eventsFailed)
            const _Note('Some plans could not be loaded. '
                'Pull down to try again.'),
          const SizedBox(height: 8),
          for (final p in _allMine()) _swipe(p, club: false),
        ] else ...[
          _SectionLabel('Reusable', count: _reusable.length),
          if (_reusable.isEmpty) const _Note('None yet.'),
          for (final p in _reusable) _swipe(p, club: false),
        ],
      ],
    );
  }

  /// My plans in one list, newest first (a plan on an event by its event's
  /// date, others by when they were made).
  List<PlanItem> _allMine() {
    final never = DateTime.fromMillisecondsSinceEpoch(0);
    DateTime when(PlanItem p) => p.event?.start ?? p.createdAt ?? never;
    return [..._onEvents, ..._reusable]
      ..sort((a, b) => when(b).compareTo(when(a)));
  }

  Widget _clubList() {
    final s = _clubState;
    if (s == null || s == _Load.loading) return _loading();
    if (s == _Load.failed) {
      return _message('Club plans could not be loaded',
          'Check your connection and try again.',
          retry: _loadClub);
    }
    if (_clubPlans.isEmpty) {
      return _message('No club plans yet',
          'Plans that coaches share with your club will show here.');
    }
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 32),
      children: [for (final p in _clubPlans) _swipe(p, club: true)],
    );
  }

  Widget _swipe(PlanItem p, {required bool club}) {
    final card = Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: _PlanCard(
          key: ValueKey('plan-${p.planId}'),
          plan: p,
          club: club,
          clubId: p.brandClubId ?? _myClub,
          colours: _colours[p.brandClubId ?? _myClub],
          onTap: () => _open(p)),
    );
    if (_picking || (club && !p.isOwn)) return card;
    return Dismissible(
      key: ValueKey('${club ? 'c' : 'm'}:${p.planId}'),
      direction: DismissDirection.endToStart,
      confirmDismiss: (_) => club ? _removeFromClub(p) : _deactivate(p),
      onDismissed: (_) => setState(() {
        (club ? _clubPlans : (p.event != null ? _onEvents : _reusable))
            .removeWhere((x) => x.planId == p.planId);
        if (club) {
          _loadMine(quiet: true);
        } else if (_clubState != null) {
          _loadClub(quiet: true);
        }
      }),
      background: Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Container(
          alignment: Alignment.centerRight,
          padding: const EdgeInsets.only(right: 20),
          decoration: BoxDecoration(
              color: club ? V3.amber : const Color(0xFFC0392B),
              borderRadius: BorderRadius.circular(14)),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(club ? Icons.link_off : Icons.delete_outline,
                color: Colors.white),
            const SizedBox(height: 2),
            Text(club ? 'Remove\nfrom Club' : 'Deactivate',
                textAlign: TextAlign.center,
                style:
                    V3.inter(13, weight: FontWeight.w700, color: Colors.white)),
          ]),
        ),
      ),
      child: card,
    );
  }
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.text, {this.count = 0});
  final String text;
  final int count;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(2, 14, 2, 8),
        child: Row(children: [
          Expanded(
            child: Text(text.toUpperCase(),
                style: V3.inter(13,
                    weight: FontWeight.w800,
                    color: V3.green,
                    letterSpacing: 1)),
          ),
          if (count > 0)
            Text('$count',
                style: V3.inter(13, weight: FontWeight.w600, color: V3.muted)),
        ]),
      );
}

class _Note extends StatelessWidget {
  const _Note(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(2, 0, 2, 10),
        child: Text(text, style: V3.inter(15, color: V3.muted, height: 1.45)),
      );
}

class _NewButton extends StatelessWidget {
  const _NewButton({super.key, required this.onTap});
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: 'New plan',
        child: Material(
          color: V3.green,
          borderRadius: BorderRadius.circular(22),
          child: InkWell(
            borderRadius: BorderRadius.circular(22),
            onTap: onTap,
            child: Container(
              height: 44,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              alignment: Alignment.center,
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.add, color: Colors.black87, size: 22),
                const SizedBox(width: 4),
                Text('New',
                    style: V3.inter(16,
                        weight: FontWeight.w800, color: Colors.black87)),
              ]),
            ),
          ),
        ),
      );
}

class _TrayOption extends StatelessWidget {
  const _TrayOption(
      {super.key,
      required this.icon,
      required this.title,
      required this.sub,
      required this.onTap});
  final IconData icon;
  final String title, sub;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Material(
          color: V3.bg,
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: const BorderSide(color: V3.line)),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                      color: V3.green.withValues(alpha: 0.16),
                      borderRadius: BorderRadius.circular(12)),
                  child: Icon(icon, color: V3.green),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title,
                            style: V3.inter(16, weight: FontWeight.w700)),
                        const SizedBox(height: 2),
                        Text(sub,
                            style: V3.inter(14, color: V3.muted, height: 1.35)),
                      ]),
                ),
              ]),
            ),
          ),
        ),
      );
}

/// A plan card, style B (Ken 2026-12-13): a band in the club's colour with
/// the crest, "SESSION PLAN · 75 MIN" and the title; then the time bar with
/// labels under it, the drill names, and the team or event. Club plans show
/// who shared it instead.
class _PlanCard extends StatelessWidget {
  const _PlanCard(
      {super.key,
      required this.plan,
      this.club = false,
      this.clubId,
      this.colours,
      this.onTap});
  final PlanItem plan;
  final bool club;
  final int? clubId;
  final List<String>? colours;
  final VoidCallback? onTap;

  static Color? _hex(String v) {
    final h = v.trim().replaceFirst('#', '');
    if (!RegExp(r'^[0-9a-fA-F]{6}$').hasMatch(h)) return null;
    return Color(0xFF000000 | int.parse(h, radix: 16));
  }

  static double _lum(Color c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;

  /// The band colour: the club's first colour that isn't near white.
  static Color bandColour(List<String>? colours) {
    for (final v in colours ?? const <String>[]) {
      final c = _hex(v);
      if (c != null && _lum(c) < 0.92) return c;
    }
    return V3.card2;
  }

  @override
  Widget build(BuildContext context) {
    final p = plan;
    final band = bandColour(colours);
    final onBand = _lum(band) > 0.6 ? const Color(0xFF14181B) : Colors.white;
    // Drill bars on the dark card: lift a very dark club colour.
    final bar = _lum(band) < 0.3 || band == V3.card2
        ? (band == V3.card2 ? V3.green : Color.lerp(band, Colors.white, 0.45)!)
        : band;
    final bar2 = Color.lerp(bar, Colors.white, 0.4)!;
    final names = p.drillNames;
    final where = club ? clubPlanLine(p) : p.whereLine;
    final kicker = [
      'SESSION PLAN',
      if ((p.minutes ?? 0) > 0) '${p.minutes} MIN',
    ].join(' · ');
    return Material(
      color: V3.card,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: V3.line)),
      child: InkWell(
        onTap: onTap,
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Container(
            color: band,
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            child: Row(children: [
              if (clubId != null) ...[
                V3CrestImage(
                    'https://gyfporsbdftvtakdvukt.supabase.co/storage/v1/object/public/crests/club-$clubId-e.png',
                    size: 34),
                const SizedBox(width: 11),
              ],
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(kicker,
                          style: V3.inter(11,
                              weight: FontWeight.w800,
                              color: onBand.withValues(alpha: 0.85),
                              letterSpacing: 1.2)),
                      const SizedBox(height: 2),
                      Text(p.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: V3.inter(17,
                              weight: FontWeight.w800,
                              color: onBand,
                              height: 1.2)),
                    ]),
              ),
            ]),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 13),
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (p.blocks.length > 1) ...[
                _Glance(p.blocks, drill: bar, drill2: bar2),
                const SizedBox(height: 10),
              ],
              if (names.isNotEmpty) ...[
                Text(names.join(' · '),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: V3.inter(15, height: 1.4)),
                const SizedBox(height: 6),
              ],
              Text(
                  where.isNotEmpty
                      ? where
                      : [
                          if ((p.games ?? 0) > 0) gamesCount(p.games!),
                          if (p.createdAt != null) planDate(p.createdAt!),
                        ].join(' · '),
                  style: V3.inter(14, color: V3.muted)),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// The plan's parts as one bar, each part as long as its minutes, with
/// short labels under the parts wide enough to hold one.
class _Glance extends StatelessWidget {
  const _Glance(this.blocks, {required this.drill, required this.drill2});
  final List<PlanBlock> blocks;
  final Color drill, drill2;

  Color _colour(int i) {
    final b = blocks[i];
    if (b.tone != 'drill') return spToneColor(b.tone);
    var n = 0;
    for (var j = 0; j < i; j++) {
      if (blocks[j].tone == 'drill') n++;
    }
    return n.isEven ? drill : drill2;
  }

  @override
  Widget build(BuildContext context) {
    final total = blocks.fold<int>(0, (t, b) => t + b.mins);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      ClipRRect(
        borderRadius: BorderRadius.circular(5),
        child: SizedBox(
          height: 10,
          child: Row(children: [
            for (var i = 0; i < blocks.length; i++) ...[
              if (i > 0) const SizedBox(width: 2),
              Expanded(
                  flex: blocks[i].mins, child: ColoredBox(color: _colour(i))),
            ],
          ]),
        ),
      ),
      const SizedBox(height: 4),
      Row(children: [
        for (var i = 0; i < blocks.length; i++) ...[
          if (i > 0) const SizedBox(width: 2),
          Expanded(
            flex: blocks[i].mins,
            child: blocks[i].mins / total >= 0.14
                ? Text(blocks[i].label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: V3.inter(12, color: V3.muted))
                : const SizedBox.shrink(),
          ),
        ],
      ]),
    ]);
  }
}
