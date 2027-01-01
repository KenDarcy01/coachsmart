// "Share as a link" for a session plan (Ken 2026-12-13, thread "Design branded
// share link for session plans"). The link opens a branded page on
// coachsmart.app/s/<club>?k=<token> that loads the plan live, so it can be
// turned off later. Ken picked all three audiences, club coaches by default:
//   club    signed-in coaches of the club
//   team    signed-in members of the session's team (plans on a session only)
//   anyone  no sign-in; runs out after 24 hours, 7 days or at the session
// Backend: the plan-share edge function (create / list / revoke).
import 'package:flutter/material.dart';

import '../tracking/v3_track.dart';
import '../v3_share.dart';
import '../v3_theme.dart';
import 'v3_session_plan_api.dart';
import 'v3_session_plan_widgets.dart';

const String kPlanShareFn = 'plan-share';

/// One link already out, as the `list` action returns it.
class PlanLink {
  PlanLink(
      {required this.id,
      required this.url,
      required this.audience,
      this.expiresAt,
      this.opens = 0,
      this.clubName = '',
      this.createdAt});

  factory PlanLink.fromJson(Map j) => PlanLink(
        id: (j['share_id'] as num?)?.toInt() ?? 0,
        url: '${j['url'] ?? ''}',
        audience: '${j['audience'] ?? 'club'}',
        expiresAt: DateTime.tryParse('${j['expires_at'] ?? ''}')?.toLocal(),
        opens: (j['opens'] as num?)?.toInt() ?? 0,
        clubName: '${j['club_name'] ?? ''}',
        createdAt: DateTime.tryParse('${j['created_at'] ?? ''}')?.toLocal(),
      );

  final int id;
  final String url, audience;
  final DateTime? expiresAt, createdAt;
  final int opens;
  final String clubName;
}

/// A club the coach can brand a link with ("Brand as", Ken 2026-12-13): shown
/// only when they coach at two or more clubs in the same sport.
class BrandClub {
  const BrandClub(this.id, this.name, this.crest);
  final int id;
  final String name, crest;
}

List<BrandClub> parseBrandClubs(dynamic rows) => [
      if (rows is List)
        for (final c in rows)
          if (c is Map && c['club_id'] is num)
            BrandClub((c['club_id'] as num).toInt(), '${c['club_name'] ?? ''}',
                '${c['crest'] ?? ''}')
    ];

const _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const _months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

String _when(DateTime d) {
  final hh = d.hour.toString().padLeft(2, '0');
  final mm = d.minute.toString().padLeft(2, '0');
  return '${_days[d.weekday - 1]} ${d.day} ${_months[d.month - 1]} $hh:$mm';
}

/// Who a link is for, in words.
String planLinkLabel(PlanLink l, String clubName) => switch (l.audience) {
      'team' => 'My team',
      'anyone' => 'Anyone with the link',
      _ => (l.clubName.isNotEmpty ? l.clubName : clubName).isEmpty
          ? 'Club coaches'
          : '${l.clubName.isNotEmpty ? l.clubName : clubName} coaches',
    };

/// The line under a link: how often it was opened and when it runs out.
String planLinkSub(PlanLink l) {
  final opened = l.opens == 0
      ? 'not opened yet'
      : 'opened ${l.opens} time${l.opens == 1 ? '' : 's'}';
  final end = l.expiresAt == null
      ? 'until you turn it off'
      : 'ends ${_when(l.expiresAt!)}';
  return '$opened · $end';
}

/// Opens the sheet. [planId] must be a saved plan.
/// The game page reuses it for club and private games (Ken 2027-01-01): pass
/// [fn] 'game-share', [target] {'game_id': id} and its own [intro].
Future<void> showPlanLinkSheet(BuildContext context,
    {required String planId,
    required String title,
    int? eventId,
    required SpCall call,
    String fn = kPlanShareFn,
    Map<String, dynamic>? target,
    String? intro,
    String track = 'plan_link'}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    // Leaves a strip of the page showing above the tray, so a tap there closes it
    // (Ken 2026-12-13: hard to slide down when it fills the screen).
    constraints:
        BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.86),
    backgroundColor: V3.card,
    shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
    builder: (_) => PlanLinkSheet(
        planId: planId,
        title: title,
        eventId: eventId,
        call: call,
        fn: fn,
        target: target,
        intro: intro,
        track: track),
  );
}

class PlanLinkSheet extends StatefulWidget {
  const PlanLinkSheet(
      {super.key,
      required this.planId,
      required this.title,
      this.eventId,
      required this.call,
      this.fn = kPlanShareFn,
      this.target,
      this.intro,
      this.track = 'plan_link'});
  final String planId, title;
  final int? eventId;
  final SpCall call;

  /// Edge function and what the link is for (plan-share + plan_id by default).
  final String fn;
  final Map<String, dynamic>? target;
  final String? intro;

  /// Analytics event prefix: <track>_share, <track>_off.
  final String track;

  @override
  State<PlanLinkSheet> createState() => _PlanLinkSheetState();
}

class _PlanLinkSheetState extends State<PlanLinkSheet> {
  String _audience = 'club';
  String _expires = '7d';
  bool _busy = false;
  String _clubName = '';
  List<PlanLink> _links = [];
  List<BrandClub> _clubs = [];

  /// The plan has a match line-up for an under-18 team: shared links leave it out.
  bool _lineupHidden = false;
  int? _brand;
  final Set<int> _turningOff = {};

  bool get _onSession => widget.eventId != null;

  Map<String, dynamic> get _target =>
      widget.target ?? {'plan_id': widget.planId};

  @override
  void initState() {
    super.initState();
    _loadLinks();
  }

  Future<void> _loadLinks() async {
    final r = await widget.call(widget.fn, {
      'action': 'list',
      ..._target,
      if (widget.eventId != null) 'event_id': widget.eventId,
    });
    if (!mounted || !r.ok) return;
    final rows = r.map['shares'];
    setState(() {
      _links = [
        if (rows is List)
          for (final s in rows)
            if (s is Map) PlanLink.fromJson(s)
      ];
      _clubs = parseBrandClubs(r.map['clubs']);
      _lineupHidden = r.map['lineup_hidden'] == true;
      final def = (r.map['club_id'] as num?)?.toInt();
      if (_brand == null || !_clubs.any((c) => c.id == _brand)) {
        _brand = def ?? (_clubs.isEmpty ? null : _clubs.first.id);
      }
    });
  }

  void _snack(String msg) =>
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));

  Future<void> _share() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final r = await widget.call(widget.fn, {
        'action': 'create',
        ..._target,
        'audience': _audience,
        if (_audience == 'anyone') 'expires': _expires,
        if (widget.eventId != null) 'event_id': widget.eventId,
        if (_clubs.length > 1 && _brand != null) 'club_id': _brand,
      });
      if (!mounted) return;
      final share = r.map['share'];
      if (!r.ok || share is! Map) {
        _snack(switch ('${r.map['error'] ?? ''}') {
          'no_club' => 'No club found on your account',
          'no_team' => 'Only plans on a session can go to the team',
          'session_over' => 'That session is over, pick 24 hours or 7 days',
          'not_your_club' => 'You can only brand it with a club you coach at',
          _ => 'Could not make the link, please try again',
        });
        return;
      }
      _clubName = '${r.map['club_name'] ?? _clubName}';
      final link = PlanLink.fromJson(share);
      V3Track.event('${widget.track}_share', {'audience': _audience});
      await V3Share.text(context, '${widget.title}\n${link.url}',
          subject: widget.title,
          desktopCopy: link.url,
          copiedNote: 'Link copied');
      await _loadLinks();
    } catch (_) {
      if (mounted) _snack('Network error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _turnOff(PlanLink l) async {
    setState(() => _turningOff.add(l.id));
    final r = await widget
        .call(widget.fn, {'action': 'revoke', 'share_id': l.id}).catchError(
            (_) => const SpResult(false, null));
    if (!mounted) return;
    setState(() => _turningOff.remove(l.id));
    if (r.ok && r.map['ok'] == true) {
      V3Track.event('${widget.track}_off', {'audience': l.audience});
      _snack('Link turned off. It no longer opens for anyone.');
      _loadLinks();
    } else {
      _snack('Could not turn the link off');
    }
  }

  Widget _option(String value, String title, String sub,
      {bool enabled = true, Widget? extra}) {
    final on = _audience == value;
    return Opacity(
      opacity: enabled ? 1 : 0.45,
      child: GestureDetector(
        key: ValueKey('plan-link-$value'),
        behavior: HitTestBehavior.opaque,
        onTap: enabled ? () => setState(() => _audience = value) : null,
        child: Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          decoration: BoxDecoration(
            color: on ? V3.greenTint : V3.card2,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: on ? V3.green : V3.line, width: 1.5),
          ),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Icon(
                  on ? Icons.radio_button_checked : Icons.radio_button_off,
                  color: on ? V3.green : V3.muted,
                  size: 22),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: V3.inter(16, weight: FontWeight.w700)),
                    const SizedBox(height: 3),
                    Text(sub,
                        style: V3.inter(14, color: V3.muted, height: 1.35)),
                    if (on && extra != null) ...[
                      const SizedBox(height: 10),
                      extra
                    ],
                  ]),
            ),
          ]),
        ),
      ),
    );
  }

  Widget _chip(String value, String label) {
    final on = _expires == value;
    return GestureDetector(
      key: ValueKey('plan-link-exp-$value'),
      onTap: () => setState(() => _expires = value),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: on ? V3.green : Colors.transparent,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: on ? V3.green : V3.line),
        ),
        child: Text(label,
            style: V3.inter(14,
                weight: FontWeight.w600, color: on ? Colors.black87 : V3.text)),
      ),
    );
  }

  String get _brandName =>
      _clubs.where((c) => c.id == _brand).map((c) => c.name).firstOrNull ?? '';

  Widget _brandChip(BrandClub c) {
    final on = c.id == _brand;
    return GestureDetector(
      key: ValueKey('plan-link-brand-${c.id}'),
      onTap: () => setState(() => _brand = c.id),
      child: Container(
        padding: const EdgeInsets.fromLTRB(6, 6, 12, 6),
        decoration: BoxDecoration(
          color: on ? V3.greenTint : V3.card2,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: on ? V3.green : V3.line, width: 1.5),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (c.crest.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: Image.network(c.crest,
                  width: 26,
                  height: 26,
                  errorBuilder: (_, __, ___) => const SizedBox(width: 26)),
            ),
          Text(c.name,
              style: V3.inter(14,
                  weight: FontWeight.w600, color: on ? V3.text : V3.muted)),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
            18, 0, 18, 16 + MediaQuery.of(context).viewInsets.bottom),
        child: SingleChildScrollView(
          child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(children: [
                  Expanded(child: Text('Share as a link', style: V3.tight(22))),
                  IconButton(
                    key: const ValueKey('plan-link-close'),
                    tooltip: 'Close',
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close, color: V3.muted, size: 26),
                  ),
                ]),
                const SizedBox(height: 4),
                Text(
                    widget.intro ??
                        'A page in your club colours with the animations. '
                            'Nothing to download, and you can turn it off.',
                    style: V3.inter(14, color: V3.muted, height: 1.35)),
                const SizedBox(height: 14),
                if (_lineupHidden)
                  Container(
                    key: const ValueKey('plan-link-lineup-note'),
                    margin: const EdgeInsets.only(bottom: 14),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                        color: kSpWarm.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(12)),
                    child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Icon(Icons.shield_outlined,
                              color: kSpWarm, size: 20),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                                'The match line-up is left out of the link. '
                                'It names players on an under-18 team, so it '
                                'stays in your own plan and PDF only.',
                                style: V3.inter(14, height: 1.35)),
                          ),
                        ]),
                  ),
                if (_clubs.length > 1) ...[
                  Text('Brand as',
                      style: V3.inter(15, weight: FontWeight.w700)),
                  const SizedBox(height: 8),
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final c in _clubs) _brandChip(c),
                  ]),
                  const SizedBox(height: 14),
                ],
                _option(
                    'club',
                    _brandName.isEmpty ? 'Club coaches' : '$_brandName coaches',
                    'Opens only for signed-in coaches of ${_brandName.isEmpty ? 'your club' : _brandName}. Everyone else sees the crest and nothing else.'),
                // "My team" taken off (Ken 2026-12-13: overkill for now).
                _option('anyone', 'Anyone with the link',
                    'No sign-in. It stops working when it runs out, or when you turn it off.',
                    extra: Wrap(spacing: 8, runSpacing: 8, children: [
                      _chip('24h', '24 hours'),
                      _chip('7d', '7 days'),
                      if (_onSession) _chip('session', 'Until the session'),
                    ])),
                const SizedBox(height: 4),
                SizedBox(
                  width: double.infinity,
                  child: SpButton(
                      V3Share.isDesktopWeb ? 'Copy link' : 'Share link',
                      key: const ValueKey('plan-link-share'),
                      icon: V3Share.isDesktopWeb ? Icons.link : Icons.ios_share,
                      busy: _busy,
                      onPressed: _busy ? null : _share),
                ),
                if (_links.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  const Divider(color: V3.line, height: 1),
                  const SizedBox(height: 12),
                  Text('Links already out',
                      style: V3.inter(15, weight: FontWeight.w700)),
                  const SizedBox(height: 4),
                  for (final l in _links)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(children: [
                        Expanded(
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(planLinkLabel(l, _clubName),
                                    style:
                                        V3.inter(15, weight: FontWeight.w600)),
                                const SizedBox(height: 2),
                                Text(planLinkSub(l),
                                    style: V3.inter(13, color: V3.muted)),
                              ]),
                        ),
                        TextButton(
                          key: ValueKey('plan-link-off-${l.id}'),
                          onPressed: _turningOff.contains(l.id)
                              ? null
                              : () => _turnOff(l),
                          style: TextButton.styleFrom(
                              minimumSize: const Size(48, 44)),
                          child: Text('Turn off',
                              style: V3.inter(15,
                                  weight: FontWeight.w700, color: V3.redText)),
                        ),
                      ]),
                    ),
                ],
              ]),
        ),
      ),
    );
  }
}
