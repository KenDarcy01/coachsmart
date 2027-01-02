// Upload a plan (Ken 2026-12-13): the upload screen. Up to 6 photos or one
// PDF / Word / PowerPoint file, the team (its club brands the plan), an
// optional event and a note. "Send my plan" uploads the files to the
// private plan-uploads bucket and queues the build (plan_import_create).
//
// games: true (Add Game / Drill > Upload a document, Ken 2026-12-13): one
// document of games or drills, no event; the same hourly thread draws and
// animates each game and the coach checks them before they join the library.

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../coaching/v3_plan_models.dart' show planDay;
import '../game_upload/v3_game_upload_services.dart' show guCompressPhoto;
import '../session_plan/v3_session_plan_widgets.dart';
import '../v3_crest_image.dart';
import '../v3_theme.dart';
import 'v3_plan_import_cards.dart' show V3UploadSent;
import 'v3_plan_upload_api.dart';

class _Picked {
  _Picked(this.name, this.mime, this.bytes);
  final String name, mime;
  final Uint8List bytes;
  bool get isImage => mime.startsWith('image/');
}

const _docExt = ['pdf', 'doc', 'docx', 'ppt', 'pptx'];

String _mimeOf(String name) {
  final e = name.split('.').last.toLowerCase();
  return switch (e) {
    'pdf' => 'application/pdf',
    'doc' => 'application/msword',
    'docx' =>
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'ppt' => 'application/vnd.ms-powerpoint',
    'pptx' =>
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'png' => 'image/png',
    'jpg' || 'jpeg' => 'image/jpeg',
    _ => 'application/octet-stream',
  };
}

class V3PlanUploadPage extends StatefulWidget {
  const V3PlanUploadPage(
      {super.key,
      this.eventId,
      this.games = false,
      this.api = const V3PlanUploadApi()});
  final int? eventId;
  final bool games;
  final V3PlanUploadApi api;

  @override
  State<V3PlanUploadPage> createState() => _V3PlanUploadPageState();
}

class _V3PlanUploadPageState extends State<V3PlanUploadPage> {
  List<PlanUploadTeam>? _teams;
  bool _failed = false;
  PlanUploadTeam? _team;
  List<PlanUploadEvent> _events = const [];
  int? _eventId;
  final _files = <_Picked>[];
  final _note = TextEditingController();
  bool _busy = false, _picking = false;

  /// The upload just sent: the page shows it in the queue (Ken 2026-12-13).
  int? _sentId;

  @override
  void initState() {
    super.initState();
    _boot();
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _boot() async {
    setState(() => _failed = false);
    try {
      final teams = (await widget.api.teams()).where((t) => t.allowed).toList();
      int? eventTeam;
      if (widget.eventId != null) {
        eventTeam = await widget.api.eventTeam(widget.eventId!);
      }
      if (!mounted) return;
      final pick = teams.where((t) => t.teamId == eventTeam).firstOrNull ??
          (teams.length == 1 ? teams.first : null);
      setState(() => _teams = teams);
      if (pick != null) {
        await _setTeam(pick,
            eventId: eventTeam == pick.teamId ? widget.eventId : null);
      }
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    }
  }

  Future<void> _setTeam(PlanUploadTeam t, {int? eventId}) async {
    setState(() {
      _team = t;
      _eventId = eventId;
      _events = const [];
    });
    try {
      final ev = await widget.api.events(t.teamId);
      if (mounted && _team == t && !widget.games) setState(() => _events = ev);
    } catch (_) {}
  }

  int get _photoCount => _files.where((f) => f.isImage).length;
  bool get _hasDoc => _files.any((f) => !f.isImage);

  Future<void> _addPhotos({required bool camera}) async {
    if (_picking) return;
    final room = 6 - _photoCount;
    if (_hasDoc || room <= 0) {
      spSnack(context, 'Up to 6 photos, or one file.', warn: true);
      return;
    }
    setState(() => _picking = true);
    try {
      final p = ImagePicker();
      final picked = camera
          ? [
              if (await p.pickImage(
                      source: ImageSource.camera,
                      maxWidth: 2400,
                      maxHeight: 2400,
                      imageQuality: 90)
                  case final f?)
                f
            ]
          : await p.pickMultiImage(
              maxWidth: 2400, maxHeight: 2400, imageQuality: 90);
      for (final f in picked.take(room)) {
        final c = await compute(guCompressPhoto, await f.readAsBytes());
        if (c != null) {
          _files.add(_Picked(
              'photo-${_files.length + 1}.jpg', 'image/jpeg', c.hires.bytes));
        }
      }
    } catch (_) {
      if (mounted)
        spSnack(context, 'The photo could not be added.', warn: true);
    }
    if (mounted) setState(() => _picking = false);
  }

  Future<void> _addFile() async {
    if (_picking) return;
    setState(() => _picking = true);
    try {
      final r = await FilePicker.platform.pickFiles(
          type: FileType.custom,
          allowedExtensions: [
            ..._docExt,
            if (!widget.games) ...['jpg', 'jpeg', 'png']
          ],
          withData: true);
      final f = r?.files.firstOrNull;
      if (f != null && f.bytes != null) {
        final m = _mimeOf(f.name);
        if (f.bytes!.length > 20 * 1024 * 1024) {
          if (mounted) spSnack(context, 'That file is over 20 MB.', warn: true);
        } else if (m.startsWith('image/')) {
          if (_hasDoc || _photoCount >= 6) {
            if (mounted) {
              spSnack(context, 'Up to 6 photos, or one file.', warn: true);
            }
          } else {
            _files.add(_Picked(f.name, m, f.bytes!));
          }
        } else {
          _files
            ..clear()
            ..add(_Picked(f.name, m, f.bytes!));
        }
      }
    } catch (_) {
      if (mounted) spSnack(context, 'The file could not be added.', warn: true);
    }
    if (mounted) setState(() => _picking = false);
  }

  Future<void> _send() async {
    final team = _team;
    if (team == null) {
      spSnack(context, 'Pick the team first.', warn: true);
      return;
    }
    if (_files.isEmpty) {
      spSnack(
          context,
          widget.games
              ? 'Add the document first.'
              : 'Add a photo or a file of your plan.',
          warn: true);
      return;
    }
    setState(() => _busy = true);
    try {
      final folder = DateTime.now().millisecondsSinceEpoch;
      final out = <Map<String, String>>[];
      for (final (i, f) in _files.indexed) {
        final ext = f.isImage && f.mime == 'image/jpeg'
            ? 'jpg'
            : f.name.contains('.')
                ? f.name.split('.').last.toLowerCase()
                : 'bin';
        final path = '${widget.api.userId}/$folder/${i + 1}.$ext';
        await widget.api.upload(path, f.bytes, f.mime);
        out.add({'path': path, 'name': f.name, 'mime': f.mime});
      }
      final r = await widget.api.create(
          teamId: team.teamId,
          files: out,
          eventId: widget.games ? null : _eventId,
          note: _note.text.trim(),
          kind: widget.games ? 'games' : 'plan');
      if (!mounted) return;
      if (r['error'] != null) {
        setState(() => _busy = false);
        spSnack(context, '${r['error']}', warn: true);
        return;
      }
      planUploadsChanged.value++;
      setState(() {
        _busy = false;
        _sentId = (r['id'] as num?)?.toInt() ?? -1;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _busy = false);
      spSnack(
          context, 'The upload failed. Check your connection and try again.',
          warn: true);
    }
  }

  // ------------------------------------------------------------------ UI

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
        title: Text(widget.games ? 'Upload a document' : 'Upload a plan',
            style: V3.tight(17)),
      ),
      body: _body(),
    );
  }

  /// Clear the form for the next one (same team).
  void _again() => setState(() {
        _sentId = null;
        _files.clear();
        _note.clear();
        _eventId = null;
      });

  Widget _body() {
    if (_sentId != null) {
      return V3UploadSent(
        id: _sentId!,
        api: widget.api,
        message: widget.games
            ? "We'll draw the games and send you a push when they're ready to check."
            : "We'll send you a push when it's ready.",
        doneLabel: widget.games ? 'Done' : 'See it on Plans',
        againLabel:
            widget.games ? 'Upload another document' : 'Upload another plan',
        onDone: () => Navigator.of(context).maybePop(true),
        onAgain: _again,
      );
    }
    final teams = _teams;
    if (_failed) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Text('This could not be loaded.',
              style: V3.inter(16, color: V3.muted)),
          const SizedBox(height: 12),
          SpButton('Try again', outline: true, onPressed: _boot),
        ]),
      );
    }
    if (teams == null) {
      return const Center(child: CircularProgressIndicator(color: V3.green));
    }
    if (teams.isEmpty) {
      return Padding(
        padding: const EdgeInsets.all(28),
        child: Center(
          child: Text(
              widget.games
                  ? 'Uploading a document is not switched on for your teams yet.'
                  : 'Upload a plan is not switched on for your teams yet.',
              textAlign: TextAlign.center,
              style: V3.inter(17, color: V3.muted, height: 1.4)),
        ),
      );
    }
    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          Text(
              widget.games
                  ? 'Turn your document into games'
                  : 'Turn your plan into CoachSmart',
              style: V3.tight(24, weight: FontWeight.w700)),
          const SizedBox(height: 6),
          Text(
              widget.games
                  ? "Send a document of your games or drills. We draw each "
                      "game and animate it. Only you see the new games until "
                      "you add them to your club library."
                  : "Send photos of your written plan or the document. We draw the "
                      "games, animate them and build the plan in your club's colours.",
              style: V3.inter(16, color: V3.muted, height: 1.4)),
          _Label(widget.games ? 'Your document' : 'Your plan'),
          _thumbs(),
          const SizedBox(height: 8),
          Text(
              widget.games
                  ? 'One PDF, Word or PowerPoint file.'
                  : 'Up to 6 photos, or one PDF, Word or PowerPoint file.',
              style: V3.inter(14, color: V3.muted)),
          _Label(widget.games ? 'Team' : 'For'),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final t in teams) _teamChip(t),
          ]),
          if (_team != null && !widget.games) ...[
            const _Label('Event (optional)'),
            _eventRow(),
          ],
          const _Label('Anything we should know?'),
          TextField(
            controller: _note,
            minLines: 2,
            maxLines: 5,
            style: V3.inter(16),
            textCapitalization: TextCapitalization.sentences,
            decoration: InputDecoration(
              hintText: widget.games
                  ? 'e.g. only the games on pages 2 and 3, they are for U12s'
                  : 'e.g. 22 players, half the pitch, the box on page 2 is a 4 v 2',
              hintStyle: V3.inter(15, color: V3.muted),
              filled: true,
              fillColor: V3.card,
              contentPadding: const EdgeInsets.all(14),
              border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: V3.line)),
              enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: V3.line)),
              focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: V3.green)),
            ),
          ),
          const SizedBox(height: 22),
          SizedBox(
            height: 54,
            child: SpButton(widget.games ? 'Send my document' : 'Send my plan',
                key: const ValueKey('send-plan'),
                busy: _busy,
                onPressed: _busy ? null : _send),
          ),
          const SizedBox(height: 10),
          Text(
              "Usually ready within the hour, 7am to 11pm. We'll send you a "
              "push or an email.\nYou can send 3 ${widget.games ? 'documents' : 'plans'} a week.",
              textAlign: TextAlign.center,
              style: V3.inter(14, color: V3.muted, height: 1.45)),
        ],
      ),
    );
  }

  Widget _thumbs() {
    return SizedBox(
      height: 124,
      child: ListView(scrollDirection: Axis.horizontal, children: [
        for (final (i, f) in _files.indexed)
          Padding(
            padding: const EdgeInsets.only(right: 10),
            child: Stack(children: [
              Container(
                width: 96,
                height: 120,
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                    color: V3.card2,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: V3.line)),
                child: f.isImage
                    ? Image.memory(f.bytes, fit: BoxFit.cover)
                    : Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                            const Icon(Icons.description_outlined,
                                color: V3.green, size: 38),
                            const SizedBox(height: 6),
                            Padding(
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 6),
                              child: Text(f.name,
                                  maxLines: 2,
                                  textAlign: TextAlign.center,
                                  overflow: TextOverflow.ellipsis,
                                  style: V3.inter(12, color: V3.muted)),
                            ),
                          ]),
              ),
              Positioned(
                right: 4,
                top: 4,
                child: GestureDetector(
                  onTap: () => setState(() => _files.removeAt(i)),
                  child: Container(
                    width: 28,
                    height: 28,
                    decoration: const BoxDecoration(
                        color: Colors.black54, shape: BoxShape.circle),
                    child:
                        const Icon(Icons.close, size: 18, color: Colors.white),
                  ),
                ),
              ),
            ]),
          ),
        if (widget.games ? _files.isEmpty : (!_hasDoc && _photoCount < 6))
          InkWell(
            key: const ValueKey('add-plan-file'),
            borderRadius: BorderRadius.circular(10),
            onTap: _picking ? null : (widget.games ? _addFile : _addSheet),
            child: Container(
              width: 96,
              height: 120,
              decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: V3.barGrey, width: 1.5)),
              child: _picking
                  ? const Center(
                      child: SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(
                              strokeWidth: 2.5, color: V3.green)))
                  : Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                          const Icon(Icons.add, color: V3.green, size: 30),
                          Text(widget.games ? 'Choose file' : 'Photo or file',
                              style: V3.inter(13,
                                  weight: FontWeight.w600, color: V3.green)),
                        ]),
            ),
          ),
      ]),
    );
  }

  Future<void> _addSheet() async {
    final pick = await showModalBottomSheet<int>(
      context: context,
      backgroundColor: V3.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (c) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 14, 8, 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            if (!kIsWeb)
              _sheetRow(c, 0, Icons.photo_camera_outlined, 'Take a photo'),
            _sheetRow(c, 1, Icons.photo_library_outlined, 'Choose photos'),
            if (_photoCount == 0)
              _sheetRow(c, 2, Icons.description_outlined,
                  'Choose a file (PDF, Word, PowerPoint)'),
          ]),
        ),
      ),
    );
    if (pick == 0) await _addPhotos(camera: true);
    if (pick == 1) await _addPhotos(camera: false);
    if (pick == 2) await _addFile();
  }

  Widget _sheetRow(BuildContext c, int v, IconData icon, String label) =>
      ListTile(
        leading: Icon(icon, color: V3.green),
        title: Text(label, style: V3.inter(17)),
        onTap: () => Navigator.of(c).pop(v),
      );

  Widget _teamChip(PlanUploadTeam t) {
    final on = _team?.teamId == t.teamId;
    return InkWell(
      borderRadius: BorderRadius.circular(24),
      onTap: () => _setTeam(t),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
            color: on ? V3.greenTint : V3.card,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: on ? V3.green : V3.line, width: 1.5)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if ((t.crest ?? '').isNotEmpty) ...[
            V3CrestImage(t.crest, size: 22),
            const SizedBox(width: 8),
          ],
          Text(t.teamName,
              style: V3.inter(15,
                  weight: FontWeight.w600, color: on ? V3.green : V3.text)),
        ]),
      ),
    );
  }

  Widget _eventRow() {
    final e = _events.where((x) => x.eventId == _eventId).firstOrNull;
    final label = e == null
        ? 'No event'
        : [
            if (e.title.isNotEmpty) e.title,
            if (e.start != null) _when(e.start!),
          ].join(' · ');
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: _pickEvent,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
            color: V3.card,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: V3.line)),
        child: Row(children: [
          Expanded(
              child: Text(label,
                  style: V3.inter(16, color: e == null ? V3.muted : V3.text))),
          const Icon(Icons.chevron_right, color: V3.muted),
        ]),
      ),
    );
  }

  String _when(DateTime d) =>
      '${planDay(d)} · ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';

  Future<void> _pickEvent() async {
    final v = await showModalBottomSheet<int>(
      context: context,
      backgroundColor: V3.card,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (c) => SafeArea(
        child: ConstrainedBox(
          constraints:
              BoxConstraints(maxHeight: MediaQuery.of(c).size.height * 0.7),
          child: ListView(shrinkWrap: true, children: [
            const SizedBox(height: 10),
            ListTile(
                title: Text('No event', style: V3.inter(17)),
                subtitle: Text('Keep it in my plans to use any time',
                    style: V3.inter(14, color: V3.muted)),
                onTap: () => Navigator.of(c).pop(0)),
            for (final e in _events)
              ListTile(
                  title: Text(e.title.isEmpty ? 'Event' : e.title,
                      style: V3.inter(17)),
                  subtitle: e.start == null
                      ? null
                      : Text(_when(e.start!),
                          style: V3.inter(14, color: V3.muted)),
                  trailing: e.eventId == _eventId
                      ? const Icon(Icons.check, color: V3.green)
                      : null,
                  onTap: () => Navigator.of(c).pop(e.eventId)),
          ]),
        ),
      ),
    );
    if (v != null && mounted) setState(() => _eventId = v == 0 ? null : v);
  }
}

class _Label extends StatelessWidget {
  const _Label(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 22, bottom: 8),
        child: Text(text.toUpperCase(),
            style: V3.inter(12.5,
                weight: FontWeight.w700, color: V3.muted, letterSpacing: 1)),
      );
}
