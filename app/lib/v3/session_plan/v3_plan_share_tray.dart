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

/// The share tray for a session plan, in the original list style (Ken
/// 2026-12-13): "Share as a link", "Phone version" or "A4 print version".
/// Picking a PDF turns the tray into the club list (crests, at two or more
/// clubs) with one Share PDF button. The PDF is made while they choose, so
/// the Share tap opens the phone's share tray straight away.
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
  /// null until Phone or A4 is picked.
  String? _format;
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
      if (_format != null) _prepare();
    });
  }

  void _pickFormat(String f) {
    setState(() => _format = f);
    if (_clubsLoaded) _prepare();
  }

  /// Makes (or reuses) the PDF for the current format and club.
  void _prepare() {
    final format = _format;
    if (format == null) return;
    final key = _key;
    setState(() {
      _ready = null;
      _failed = false;
    });
    final f = _made[key] ??= widget.make(format, _club);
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

  Widget _option(IconData icon, String title, String sub, VoidCallback onTap,
          {Key? key}) =>
      ListTile(
        key: key,
        minTileHeight: 64,
        leading: Icon(icon, color: V3.green, size: 28),
        title: Text(title, style: V3.inter(17, weight: FontWeight.w600)),
        subtitle: Text(sub, style: V3.inter(14, color: V3.muted)),
        onTap: onTap,
      );

  Widget _pickList() => Column(mainAxisSize: MainAxisSize.min, children: [
        Text('Share the plan', style: V3.tight(20)),
        const SizedBox(height: 8),
        if (widget.allowLink)
          _option(
              Icons.link,
              'Share as a link',
              'Club colours and animations; you pick who can open it',
              () => Navigator.of(context).pop('link'),
              key: const ValueKey('pdf-link')),
        _option(
            Icons.phone_iphone,
            'Phone version',
            'Easy to read on a phone; good for WhatsApp',
            () => _pickFormat('mobile'),
            key: const ValueKey('pdf-mobile')),
        _option(
            Icons.description_outlined,
            'A4 print version',
            'The overview page plus a card for each drill',
            () => _pickFormat('a4'),
            key: const ValueKey('pdf-a4')),
      ]);

  Widget _crest(BrandClub c) => c.crest.isEmpty
      ? const Icon(Icons.shield_outlined, color: V3.green)
      : Image.network(c.crest,
          width: 36,
          height: 36,
          errorBuilder: (_, __, ___) =>
              const Icon(Icons.shield_outlined, color: V3.green));

  Widget _pdfStep() {
    final busy = !_clubsLoaded || (_ready == null && !_failed);
    final many = _clubs.length > 1;
    return Column(mainAxisSize: MainAxisSize.min, children: [
      Text(many ? 'Which club is this PDF for?' : 'Share the PDF',
          style: V3.tight(20)),
      const SizedBox(height: 4),
      Text(
          many
              ? 'Its crest and colours go on the PDF'
              : (_format == 'a4' ? 'A4 print version' : 'Phone version'),
          style: V3.inter(14, color: V3.muted)),
      const SizedBox(height: 8),
      if (many)
        Flexible(
          child: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              for (final c in _clubs)
                ListTile(
                  key: ValueKey('pdf-brand-${c.id}'),
                  minTileHeight: 60,
                  leading: _crest(c),
                  title: Text(c.name,
                      style: V3.inter(17, weight: FontWeight.w600)),
                  trailing: _club == c.id
                      ? const Icon(Icons.check_circle, color: V3.green)
                      : null,
                  onTap: () {
                    if (_club == c.id) return;
                    setState(() => _club = c.id);
                    _prepare();
                  },
                ),
            ]),
          ),
        ),
      Padding(
        padding: const EdgeInsets.fromLTRB(10, 12, 10, 4),
        child: SizedBox(
          width: double.infinity,
          child: SpButton(
              busy
                  ? 'Making the PDF…'
                  : _failed
                      ? 'Try again'
                      : V3Share.isDesktopWeb
                          ? 'Download PDF'
                          : 'Share PDF',
              key: const ValueKey('pdf-share'),
              icon: V3Share.isDesktopWeb ? Icons.download : Icons.ios_share,
              busy: busy,
              onPressed: _failed ? _prepare : _share),
        ),
      ),
      if (_failed)
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text('The PDF could not be made.',
              style: V3.inter(14, color: V3.redText)),
        ),
    ]);
  }

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 14, 8, 8),
          child: _format == null ? _pickList() : _pdfStep(),
        ),
      );
}
