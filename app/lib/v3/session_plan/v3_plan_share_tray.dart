// The one share tray for a session plan (Ken 2026-12-13): "Share as a link",
// or a PDF where the coach picks Phone / A4 and (at two or more clubs) the
// club, then taps one Share button. The PDF is made while they choose, so the
// Share tap opens the phone's share tray straight away.
//
// Used by the session plan editor and the event's View plan page.

import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../v3_share.dart';
import '../v3_theme.dart';
import 'v3_plan_link_sheet.dart';
import 'v3_session_plan_widgets.dart';

/// Opens the tray. Returns 'link' when the coach picked "Share as a link"
/// (the caller then opens the link sheet), 'pdf' after a PDF share, or null.
Future<String?> showPlanShareTray(
  BuildContext context, {
  required Future<(List<BrandClub>, int?)> brands,
  required Future<(Uint8List, String)> Function(String format, int? brandAs)
      make,
  bool allowLink = true,
}) =>
    showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: V3.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) =>
          PlanShareTray(brands: brands, make: make, allowLink: allowLink),
    );

/// The share tray for a session plan: a link, or a PDF made while the coach
/// picks the format and club, then one Share button.
class PlanShareTray extends StatefulWidget {
  const PlanShareTray(
      {super.key,
      required this.brands,
      required this.make,
      this.allowLink = true});
  final bool allowLink;
  final Future<(List<BrandClub>, int?)> brands;
  final Future<(Uint8List, String)> Function(String format, int? brandAs) make;
  @override
  State<PlanShareTray> createState() => PlanShareTrayState();
}

class PlanShareTrayState extends State<PlanShareTray> {
  String _format = 'mobile';
  List<BrandClub> _clubs = const [];
  int? _club;
  bool _clubsLoaded = false;
  final _made = <String, Future<(Uint8List, String)>>{};
  (Uint8List, String)? _ready;
  bool _failed = false;

  String get _key => '$_format:${_club ?? ''}';

  @override
  void initState() {
    super.initState();
    widget.brands.then((b) {
      if (!mounted) return;
      setState(() {
        _clubs = b.$1;
        _club = _clubs.length > 1
            ? (b.$2 != null && _clubs.any((c) => c.id == b.$2)
                ? b.$2
                : _clubs.first.id)
            : null;
        _clubsLoaded = true;
      });
      _prepare();
    });
  }

  /// Makes (or reuses) the PDF for the current format and club.
  void _prepare() {
    final key = _key;
    setState(() {
      _ready = null;
      _failed = false;
    });
    final f = _made[key] ??= widget.make(_format, _club);
    f.then((v) {
      if (mounted && key == _key) setState(() => _ready = v);
    }, onError: (_) {
      _made.remove(key);
      if (mounted && key == _key) setState(() => _failed = true);
    });
  }

  Future<void> _share() async {
    final r = _ready;
    if (r == null) return;
    // Straight from the tap, so the phone's share tray opens at once.
    await V3Share.pdf(context, r.$1, name: r.$2);
    if (mounted) Navigator.of(context).pop('pdf');
  }

  Widget _chip(String label, bool on, VoidCallback onTap, {Key? key}) =>
      ChoiceChip(
        key: key,
        label: Text(label),
        selected: on,
        onSelected: (_) => onTap(),
        showCheckmark: false,
        labelStyle:
            V3.inter(15, weight: FontWeight.w700, color: on ? V3.bg : V3.text),
        selectedColor: V3.green,
        backgroundColor: V3.card2,
        side: BorderSide(color: on ? V3.green : V3.line),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      );

  @override
  Widget build(BuildContext context) {
    final busy = _ready == null && !_failed;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(18, 14, 18, 14),
        child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Share the plan', style: V3.tight(20)),
              const SizedBox(height: 6),
              if (widget.allowLink) ...[
                ListTile(
                  key: const ValueKey('pdf-link'),
                  contentPadding: EdgeInsets.zero,
                  minTileHeight: 60,
                  leading: const Icon(Icons.link, color: V3.green, size: 28),
                  title: Text('Share as a link',
                      style: V3.inter(17, weight: FontWeight.w600)),
                  subtitle: Text(
                      'Club colours and animations; you pick who can open it',
                      style: V3.inter(14, color: V3.muted)),
                  onTap: () => Navigator.of(context).pop('link'),
                ),
                const Divider(color: V3.line, height: 18),
              ],
              Text(widget.allowLink ? 'Or a PDF' : 'Share a PDF',
                  style: V3.inter(15, weight: FontWeight.w700)),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [
                _chip('Phone', _format == 'mobile', () {
                  if (_format == 'mobile') return;
                  _format = 'mobile';
                  _prepare();
                }, key: const ValueKey('pdf-mobile')),
                _chip('A4 print', _format == 'a4', () {
                  if (_format == 'a4') return;
                  _format = 'a4';
                  _prepare();
                }, key: const ValueKey('pdf-a4')),
              ]),
              if (_clubs.length > 1) ...[
                const SizedBox(height: 14),
                Text('Club crest and colours',
                    style: V3.inter(15, weight: FontWeight.w700)),
                const SizedBox(height: 8),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final c in _clubs)
                    _chip(c.name, _club == c.id, () {
                      if (_club == c.id) return;
                      _club = c.id;
                      _prepare();
                    }, key: ValueKey('pdf-brand-${c.id}')),
                ]),
              ],
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: SpButton(
                    !_clubsLoaded || busy
                        ? 'Making the PDF…'
                        : _failed
                            ? 'Try again'
                            : 'Share PDF',
                    key: const ValueKey('pdf-share'),
                    icon: Icons.ios_share,
                    busy: !_clubsLoaded || busy,
                    onPressed: _failed ? _prepare : _share),
              ),
              if (_failed)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text('The PDF could not be made.',
                      style: V3.inter(14, color: V3.redText)),
                ),
            ]),
      ),
    );
  }
}
