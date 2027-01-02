// v3 Add Game / Drill: a native copy of webviews/game-upload.html (the page
// the ResourcesAdd route shows in a web view). Add a game from a photo or
// (AI users) a written or spoken description; the AI drafts the
// fields (ai-process-game) and draws a clean diagram (diagram-to-drawio,
// drawn here by the CSScene port in v3_scene.dart); the coach checks the
// draft, can fix the drawing or revise the text by voice, and saves.
//
// Coaches without AI features type the details, add a photo and save. The
// in-app sketch pad was removed (Ken, 2026-12-13: never used).
// "Upload a document" (Ken 2026-12-13) sends a file of games to the
// plan-upload queue: the hourly thread builds the games by hand (no paid
// API) and the coach checks them; it shows when plan upload is on for a team
// they coach. The old AI "Import from a document" stays hidden (Ken,
// 2026-11-10: too expensive).
import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../games/v3_scene.dart';
import '../match_report/v3_voice_sheet.dart';
import '../plan_upload/v3_plan_import_cards.dart';
import '../plan_upload/v3_plan_upload_api.dart';
import '../v3_theme.dart';
import 'v3_game_upload_models.dart';
import 'v3_game_upload_services.dart';
import '../sport/v3_sport.dart';
import '../v3_speech_tidy.dart';
import '/auth/supabase_auth/auth_util.dart';

enum _Stage { create, processing, review }

/// A drawing the AI made, kept so "Fix the drawing" can send it back.
class _Diag {
  _Diag(
      {required this.scene,
      this.img,
      this.notes = '',
      this.drawing,
      this.context});
  Map<String, dynamic> scene;
  final GuImage? img;
  final String notes;
  final String? drawing;
  final GuDrawContext? context;
}

/// A picture on the review screen: the one diagram, or one phase of a drill
/// with phases (2 to 4 photos, Ken 2026-12-10), each fixable on its own.
class _Phase {
  _Phase({this.image, this.diag, String title = ''})
      : title = TextEditingController(text: title),
        tidied = diag != null ? guTidied(diag.scene) : '';
  GuImage? image;
  final _Diag? diag;
  final List<({Map<String, dynamic> scene, GuImage? image})> undo = [];
  String tidied;
  final TextEditingController title;
}

/// One diagram-to-drawio round (the page's standardiseDiagram).
class _Std {
  const _Std(
      {this.image,
      this.gameName,
      this.codes = const [],
      this.scene,
      this.error});
  final GuImage? image;
  final String? gameName;
  final List<String> codes;
  final Map<String, dynamic>? scene;
  final String? error;
}

class V3GameUploadPage extends StatefulWidget {
  const V3GameUploadPage(
      {super.key, this.services, this.testAiEnabled, this.testDictation});

  /// Tests pass a fake; the app uses the real edge functions.
  @visibleForTesting
  final V3GameUploadServices? services;

  /// Tests set the AI flag instead of asking Supabase.
  @visibleForTesting
  final bool? testAiEnabled;

  /// Tests pass a fake recogniser to the voice panel.
  @visibleForTesting
  final V3Dictation? testDictation;

  @override
  State<V3GameUploadPage> createState() => _V3GameUploadPageState();
}

class _V3GameUploadPageState extends State<V3GameUploadPage> {
  late final V3GameUploadServices _svc =
      widget.services ?? const V3GameUploadServices();

  bool _ai = false;
  _Stage _stage = _Stage.create;

  /// A game just sent for building: the page shows it in the queue.
  int? _sentId;

  // Create.
  static const GuMedia _tab = GuMedia.photo;
  final List<GuPhoto> _photos = [];
  final TextEditingController _desc = TextEditingController();
  bool _picking = false;

  /// The photos are the phases of one drill, one picture each.
  bool _asPhases = false;

  /// "Upload a document" shows (plan upload switched on for a team I coach).
  bool _docOn = false;

  // Processing.
  String _procTitle = 'Creating your draft…';
  String _procStatus = 'Reading your diagram…';
  int _elapsed = 0;
  Timer? _timer;

  // Review.
  final List<_Phase> _phases = [];
  int _phase = 0;
  _Phase? get _cur =>
      _phases.isEmpty ? null : _phases[_phase.clamp(0, _phases.length - 1)];
  String? _type;
  List<String> _ages = [], _codes = [], _skills = [];

  // The coach's club sport (multi-sport, Ken 2026-11-14): its codes and
  // skills. Soccer and rugby have one code, set without asking.
  V3Sport _sport = V3Sport.gaa;
  List<String> get _codeOpts => _sport.gameCodes;
  List<String> get _skillOpts => _sport.isGaa ? kGuSkills : _sport.gameSkills;
  final _video = TextEditingController();
  final _name = TextEditingController();
  final _setup = TextEditingController();
  final _howTo = TextEditingController();
  final _variations = TextEditingController();
  final _teaching = TextEditingController();
  final _nameFocus = FocusNode();
  bool _saving = false, _saved = false;
  int _reviewRound = 0;

  ValueNotifier<V3SheetNote?>? _sheetNote;

  @override
  void initState() {
    super.initState();
    _desc.addListener(() => setState(() {}));
    _loadAi();
    _loadSport();
    if (widget.testAiEnabled == null) {
      planUploadAllowed().then((v) {
        if (mounted && v) setState(() => _docOn = true);
      });
    }
  }

  Future<void> _loadSport() async {
    final s = await V3Sport.mine(currentUserUid);
    if (!mounted || s == _sport) return;
    setState(() {
      _sport = s;
      if (!s.pickCode) _codes = [...s.gameCodes];
    });
  }

  // The instant AI draft (Gemini text + Fable drawing) is switched off (Ken
  // 2026-12-13, "Queue only, keep voice tidy"): games go to the hourly queue
  // and are built by hand. The code stays for tests and to bring it back.
  Future<void> _loadAi() async {
    final on = widget.testAiEnabled ?? false;
    if (mounted && on) setState(() => _ai = true);
  }

  /// Photo / description go to the hourly queue (plan upload is on for a
  /// team I coach): mic, drawing help and "Send for building" show.
  bool get _queue => _docOn && !_ai;
  bool get _rich => _ai || _queue;

  bool get _canQueue =>
      _photos.isNotEmpty || _desc.text.trim().length >= kGuMinWords;
  bool _sending = false;

  Future<void> _sendToQueue() async {
    FocusScope.of(context).unfocus();
    const api = V3PlanUploadApi();
    setState(() => _sending = true);
    try {
      final teams = (await api.teams()).where((t) => t.allowed).toList();
      if (!mounted) return;
      if (teams.isEmpty) {
        setState(() => _sending = false);
        _say('Sending games is not switched on for your teams yet.',
            error: true);
        return;
      }
      var team = teams.first;
      if (teams.map((t) => t.clubId).toSet().length > 1) {
        final pick = await showModalBottomSheet<PlanUploadTeam>(
          context: context,
          backgroundColor: V3.card,
          shape: const RoundedRectangleBorder(
              borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
          builder: (c) => SafeArea(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 6),
                child: Text('Which club library?',
                    style: V3.tight(18, weight: FontWeight.w700)),
              ),
              for (final t in teams)
                ListTile(
                    title: Text(t.teamName, style: V3.inter(17)),
                    subtitle:
                        Text(t.clubName, style: V3.inter(14, color: V3.muted)),
                    onTap: () => Navigator.of(c).pop(t)),
            ]),
          ),
        );
        if (!mounted) return;
        if (pick == null) {
          setState(() => _sending = false);
          return;
        }
        team = pick;
      }
      final folder = DateTime.now().millisecondsSinceEpoch;
      final files = <Map<String, String>>[];
      for (final (i, ph) in _photos.indexed) {
        final path = '${api.userId}/$folder/${i + 1}.jpg';
        await api.upload(path, ph.hires.bytes, ph.hires.mimeType);
        files.add({
          'path': path,
          'name': 'photo-${i + 1}.jpg',
          'mime': ph.hires.mimeType
        });
      }
      final note = [
        _desc.text.trim(),
        if (_photos.length > 1)
          _asPhases
              ? '(The photos are the phases of one drill, in order.)'
              : '(Several photos of one drill.)',
      ].where((x) => x.isNotEmpty).join('\n\n');
      final r = await api.create(
          teamId: team.teamId, files: files, note: note, kind: 'game');
      if (!mounted) return;
      setState(() => _sending = false);
      if (r['error'] != null) {
        _say('${r['error']}', error: true);
        return;
      }
      planUploadsChanged.value++;
      setState(() {
        _photos.clear();
        _desc.clear();
        _asPhases = false;
        _sentId = (r['id'] as num?)?.toInt() ?? -1;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _sending = false);
      _say('The upload failed. Check your connection and try again.',
          error: true);
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _wake(false);
    for (final c in [
      _desc,
      _video,
      _name,
      _setup,
      _howTo,
      _variations,
      _teaching
    ]) {
      c.dispose();
    }
    _nameFocus.dispose();
    for (final p in _phases) {
      p.title.dispose();
    }
    super.dispose();
  }

  // ------------------------------------------------------------- helpers

  void _wake(bool on) {
    try {
      WakelockPlus.toggle(enable: on).catchError((_) {});
    } catch (_) {}
  }

  void _say(String text, {bool error = false, int ms = 2800}) {
    if (!mounted) return;
    final note = _sheetNote;
    if (note != null) {
      note.value = V3SheetNote(text, error: error);
      return;
    }
    final m = ScaffoldMessenger.of(context);
    m.hideCurrentSnackBar();
    m.showSnackBar(SnackBar(
        duration: Duration(milliseconds: ms),
        content: Text(text,
            textAlign: TextAlign.center, style: V3.inter(15, color: V3.bg)),
        backgroundColor: error ? V3.amber : V3.green));
  }

  void _toStage(_Stage s) {
    _timer?.cancel();
    _timer = null;
    if (s == _Stage.processing) {
      _elapsed = 0;
      _timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted) setState(() => _elapsed++);
      });
    }
    setState(() => _stage = s);
  }

  void _status(String title, String sub) => setState(() {
        _procTitle = title;
        _procStatus = sub;
      });

  static const bool _drawn = false;

  /// The draft will have one picture per photo.
  bool get _phased =>
      _asPhases && guCanPhase(tab: _tab, photos: _photos.length);

  void _setPhases(List<_Phase> next) {
    for (final p in _phases) {
      final c = p.title;
      // Disposed after the old fields have gone.
      WidgetsBinding.instance.addPostFrameCallback((_) => c.dispose());
    }
    _phases
      ..clear()
      ..addAll(next);
    _phase = 0;
  }

  bool get _canCreate => guCanCreate(
      tab: _tab,
      photos: _photos.length,
      drawn: _drawn,
      ai: _ai,
      words: _desc.text);

  // --------------------------------------------------------------- photos

  Future<void> _addPhotos() async {
    if (_picking || _photos.length >= kGuMaxPhotos) return;
    FocusScope.of(context).unfocus();
    final camera = await showModalBottomSheet<bool>(
      context: context,
      backgroundColor: V3.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            _SheetRow(
                icon: Icons.photo_camera_outlined,
                label: 'Take a photo',
                onTap: () => Navigator.pop(ctx, true)),
            _SheetRow(
                icon: Icons.photo_library_outlined,
                label: 'Choose from library',
                onTap: () => Navigator.pop(ctx, false)),
          ]),
        ),
      ),
    );
    if (camera == null || !mounted) return;
    setState(() => _picking = true);
    try {
      final got = await _svc.pickPhotos(
          camera: camera, max: kGuMaxPhotos - _photos.length);
      if (!mounted) return;
      setState(() => _photos.addAll(got));
    } catch (_) {
      _say('Could not add that photo. Please try again.', error: true);
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  // ---------------------------------------------------------------- voice

  Future<void> _voice({
    required String title,
    required String subtitle,
    required String placeholder,
    String text = '',
    required String submitLabel,
    String? busyLabel,
    required Future<bool> Function(String) onSubmit,
    required V3SpeechContext speech,
  }) async {
    if (_sheetNote != null) return;
    FocusScope.of(context).unfocus();
    final note = _sheetNote = ValueNotifier<V3SheetNote?>(null);
    await showV3VoiceSheet(context,
        title: title,
        subtitle: subtitle,
        placeholder: placeholder,
        text: text,
        submitLabel: submitLabel,
        busyLabel: busyLabel,
        onSubmit: onSubmit,
        onError: (m) => _say(m, error: true),
        note: note,
        dictation: widget.testDictation,
        speechTidy: V3SpeechTidy(speech,
            code: _codes.length == 1 ? _codes.first : null,
            sportId: _sport.id));
    _sheetNote = null;
    final last = note.value;
    note.dispose();
    if (last != null && mounted) _say(last.text, error: last.error);
  }

  void _openDescVoice() => _voice(
        title: 'Describe the drill',
        subtitle:
            "Setup, how to play, variations, coaching points. We'll also read any text in your photo.",
        placeholder: 'e.g. 4 v 2 in a 20m square, keep the ball for 5 passes…',
        text: _desc.text,
        submitLabel: 'Done',
        speech: V3SpeechContext.drillDescribe,
        onSubmit: (t) async {
          _desc.text = t;
          return true;
        },
      );

  void _openFbVoice() => _voice(
        title: 'Revise the draft',
        subtitle: 'Say or type what you would like changed.',
        placeholder: guRevisePlaceholder(_codes, sport: _sport),
        submitLabel: 'Revise',
        busyLabel: 'Revising…',
        onSubmit: _revise,
        speech: V3SpeechContext.drillRevise,
      );

  void _openDiagramFix() {
    if (_cur?.diag == null) return;
    _voice(
      title: 'Fix the drawing',
      subtitle: 'Say or type what is wrong. Only that changes.',
      placeholder:
          "e.g. there's no line down the middle, that's a shadow. Add a cone beside player 3.",
      submitLabel: 'Update',
      busyLabel: 'Redrawing…',
      onSubmit: _fixDrawing,
      speech: V3SpeechContext.drawingFix,
    );
  }

  // ------------------------------------------------------------- diagram

  Future<Uint8List> _draw(GuDiagramAnswer a, GuImage? from, double dpr) {
    final size = from == null ? null : sceneImageSize(from.bytes);
    final d = diagramFromAnswer(
        xml: a.xml,
        scene: a.scene,
        imgW: size?.w ?? 1000,
        imgH: size?.h ?? 1000);
    if (d == null) throw const GuError('no diagram returned');
    return _svc.diagramPng(d, dpr);
  }

  /// The page's standardiseDiagram: [img] is the picture (null when drawn
  /// from words), [fix] a change to an earlier drawing.
  Future<_Std> _standardise(GuImage? img,
      {GuFix? fix,
      String notes = '',
      String? drawing,
      GuDrawContext? drawCtx}) async {
    final dpr = MediaQuery.devicePixelRatioOf(context).clamp(1.0, 3.0);
    try {
      final a = GuDiagramAnswer.fromJson(await _svc.diagram(guDiagramBody(
          image: img,
          fix: fix,
          notes: notes,
          drawing: drawing,
          sport: _sport,
          context: drawCtx)));
      if (!a.ok) return _Std(error: a.error);
      var png = await _draw(a, img, dpr);
      var scene = a.scene;
      final words = (fix?.drawing?.isNotEmpty == true ? fix!.drawing : null) ??
          drawing ??
          '';
      // Drawn from words: the AI looks at its own drawing once and corrects
      // it (one look: more cost too much, Ken 2026-11-03).
      if (img == null && fix == null && words.isNotEmpty && scene != null) {
        try {
          final b = GuDiagramAnswer.fromJson(await _svc.diagram(guCheckBody(
              drawing: words,
              notes: notes,
              scene: scene,
              pngBase64: base64Encode(png),
              sport: _sport)));
          if (b.xml != null && b.scene != null) {
            png = await _draw(b, null, dpr);
            scene = b.scene;
          }
        } catch (_) {/* keep the drawing so far */}
      }
      return _Std(
          image: GuImage(png, 'image/png'),
          gameName: a.gameName,
          codes: a.codes,
          scene: scene);
    } catch (e) {
      return _Std(error: '$e');
    }
  }

  Future<bool> _fixDrawing(String text) async {
    final p = _cur;
    final d = p?.diag;
    if (p == null || d == null || text.trim().isEmpty) return false;
    final r = await _standardise(d.img,
        fix: GuFix(
            scene: d.scene,
            instruction: text,
            notes: d.notes,
            drawing: d.drawing),
        drawCtx: d.context);
    if (!mounted) return false;
    if (r.error != null || r.scene == null || r.image == null) {
      _say('Could not redraw it — please try again', error: true);
      return false;
    }
    setState(() {
      p.undo.add((scene: d.scene, image: p.image));
      d.scene = r.scene!;
      p.image = r.image;
      p.tidied = guTidied(r.scene);
    });
    _say('Drawing updated');
    return true;
  }

  void _undoFix() {
    final p = _cur;
    final d = p?.diag;
    if (p == null || p.undo.isEmpty || d == null) return;
    final prev = p.undo.removeLast();
    setState(() {
      d.scene = prev.scene;
      p.image = prev.image;
      p.tidied = guTidied(prev.scene);
    });
  }

  // --------------------------------------------------------------- create

  Future<void> _createDraft() async {
    FocusScope.of(context).unfocus();
    final words = _desc.text.trim();
    final fromWords = guFromWords(
        tab: _tab,
        photos: _photos.length,
        drawn: _drawn,
        ai: _ai,
        words: words);
    final phased = !fromWords && _phased;
    final photos = [..._photos];
    GuImage? source, diagramImg;
    if (!fromWords) {
      final missing = guMissingSource(
          tab: _tab, photos: _photos.length, drawn: _drawn, ai: _ai);
      if (missing != null) {
        _say(missing, error: true);
        return;
      }
      source = _photos.first.form;
      diagramImg = _photos.first.hires;
    }
    if (!mounted) return;

    // Without AI: straight to the form with what was typed.
    if (!_ai) {
      _setPhases(phased
          ? [for (final p in photos) _Phase(image: p.form)]
          : [_Phase(image: source)]);
      _showReview(GuDraft(howTo: words));
      return;
    }

    _status(
        'Creating your draft…',
        fromWords
            ? 'Drawing it from your description…'
            : phased
                ? 'Reading your ${photos.length} phases…'
                : 'Reading your diagram…');
    _toStage(_Stage.processing);
    _wake(true);

    final images = <GuImage>[
      if (source != null) source,
      if (source != null && _tab == GuMedia.photo)
        for (final p in _photos.skip(1)) p.form,
    ];
    Map<String, dynamic>? ai;
    _Std? std;
    List<_Std>? stds;
    Object? aiErr;
    final aiF = _svc
        .aiProcessGame(guSplitVoiceBody(words, images,
            sport: _sport, phases: phased ? photos.length : 0))
        .then((r) {
      ai = guUnwrapAi(r);
      if (mounted && fromWords) {
        _status('Creating your draft…',
            std == null ? 'Standardising diagram…' : 'Almost done…');
      }
    }).catchError((Object e) {
      aiErr = e;
    });
    // From a photo or sketch the text comes first, so the drawing AI knows
    // the drill: who the players are and what each line means (Ken
    // 2026-12-10). It also sees the upload's other photos.
    var drillText = '';
    if (!fromWords) {
      await aiF;
      if (!mounted) return;
      if (aiErr != null || ai == null) {
        _wake(false);
        _toStage(_Stage.create);
        _say('Error: ${aiErr ?? 'AI failed'}', error: true);
        return;
      }
      drillText = guDrillText(GuDraft.fromJson(ai!));
      _status('Creating your draft…',
          phased ? 'Drawing each phase…' : 'Standardising diagram…');
    }
    GuDrawContext ctxFor(int i) => GuDrawContext(
        others: _tab == GuMedia.photo
            ? [
                for (var j = 0; j < photos.length; j++)
                  if (j != i) photos[j].form
              ]
            : const [],
        phase: phased ? (n: i + 1, of: photos.length) : null,
        drillText: drillText);
    // A drill with phases: one drawing per photo, all at once.
    final stdF = phased
        ? Future.wait([
            for (final (i, p) in photos.indexed)
              _standardise(p.hires, notes: words, drawCtx: ctxFor(i))
          ]).then((r) {
            stds = r;
            return r.first;
          })
        : fromWords
            ? _standardise(null, drawing: words)
            : _standardise(diagramImg ?? source,
                notes: words, drawCtx: ctxFor(0));
    final drawnF = stdF.then((r) {
      std = r;
      if (mounted) {
        _status('Creating your draft…',
            ai == null ? 'Reading your diagram…' : 'Almost done…');
      }
    });
    await Future.wait([aiF, drawnF]);
    _wake(false);
    if (!mounted) return;
    if (aiErr != null || ai == null) {
      _toStage(_Stage.create);
      _say('Error: ${aiErr ?? 'AI failed'}', error: true);
      return;
    }
    final s = std;
    bool drew(_Std? x) => x != null && x.error == null && x.image != null;
    final draft = GuDraft.fromJson(ai!);
    String title(int i) =>
        i < draft.phaseTitles.length ? draft.phaseTitles[i] : '';
    if (phased) {
      // A phase that could not be drawn keeps its photo.
      final all = stds ?? const <_Std>[];
      _setPhases([
        for (var i = 0; i < photos.length; i++)
          if (i < all.length && drew(all[i]))
            _Phase(
                image: all[i].image,
                diag: all[i].scene == null
                    ? null
                    : _Diag(
                        scene: all[i].scene!,
                        img: photos[i].hires,
                        notes: words,
                        context: ctxFor(i)),
                title: title(i))
          else
            _Phase(image: photos[i].form, title: title(i))
      ]);
    } else {
      final drewIt = drew(s);
      _setPhases([
        _Phase(
            image: drewIt ? s!.image : source,
            diag: drewIt && s!.scene != null
                ? (fromWords
                    ? _Diag(scene: s.scene!, drawing: words)
                    : _Diag(
                        scene: s.scene!,
                        img: diagramImg ?? source,
                        notes: words,
                        context: ctxFor(0)))
                : null)
      ]);
    }
    if (fromWords && _phases.first.image == null) {
      _say(
          "Couldn't draw it this time. Go back and try again, or save it without a picture.",
          error: true,
          ms: 4000);
    }

    _type = guMatchType(draft.type) ?? _type;
    _ages = guPreselect(kGuAges, _ages, draft.ages);
    _codes = _sport.pickCode
        ? guPreselect(
            _codeOpts, _codes, guDraftCodes(s?.codes ?? const [], draft.sport))
        : [..._codeOpts];
    _skills = guPreselect(_skillOpts, _skills, draft.skills);
    _showReview(draft);
    // A clear written title on the diagram beats the AI's guess.
    if (s?.gameName != null) _name.text = s!.gameName!;
  }

  void _showReview(GuDraft d) {
    _reviewRound++;
    _phase = 0;
    _saved = false;
    _name.text = d.name;
    _setup.text = d.setup;
    _howTo.text = d.howTo;
    _variations.text = d.variations;
    _teaching.text = d.teaching;
    _toStage(_Stage.review);
  }

  // --------------------------------------------------------------- revise

  Future<bool> _revise(String feedback) async {
    feedback = feedback.trim();
    if (feedback.isEmpty) return false;
    try {
      final d = GuDraft.fromJson(guUnwrapAi(await _svc.aiProcessGame(
          guReviseBody(
              name: _name.text,
              setup: _setup.text,
              howTo: _howTo.text,
              variations: _variations.text,
              teaching: _teaching.text,
              feedback: feedback,
              sport: _sport))));
      if (!mounted) return false;
      setState(() {
        _name.text = d.name;
        _setup.text = d.setup;
        _howTo.text = d.howTo;
        _variations.text = d.variations;
        _teaching.text = d.teaching;
      });
      _say('Draft revised ✓');
      return true;
    } catch (_) {
      _say('Revision failed — please try again', error: true);
      return false;
    }
  }

  // ----------------------------------------------------------------- save

  Future<void> _save() async {
    if (_saving) return;
    if (_saved) {
      _say('This game is already saved');
      return;
    }
    final problem = guSaveProblem(
        name: _name.text, type: _type, codes: _codes, sport: _sport);
    if (problem != null) {
      _say(problem, error: true);
      if (_name.text.trim().isEmpty) _nameFocus.requestFocus();
      return;
    }
    FocusScope.of(context).unfocus();
    final visible = guVisibleSkills(_codes, sport: _sport);
    setState(() => _saving = true);
    try {
      final r = await _svc.aiProcessGame(guSaveBody(
          name: _name.text,
          type: _type!,
          ages: _ages,
          codes: _codes,
          skills: [
            for (final s in _skills)
              if (visible.contains(s)) s
          ],
          setup: _setup.text,
          howTo: _howTo.text,
          variations: _variations.text,
          teaching: _teaching.text,
          video: _video.text,
          image: _phases.firstOrNull?.image,
          phases: _phases.length < kGuMinPhases
              ? const []
              : [
                  for (final (i, p) in _phases.indexed)
                    if (p.image != null)
                      (image: p.image!, label: guPhaseLabel(i, p.title.text))
                ]));
      if (r['success'] != true) throw GuError('${r['error'] ?? 'Save failed'}');
      if (!mounted) return;
      setState(() => _saved = true);
      _say('Game saved!');
      await Future.delayed(const Duration(milliseconds: 1200));
      if (mounted) Navigator.of(context).maybePop(true);
    } catch (e) {
      _say('Error saving: ${e is GuError ? e.message : 'please try again'}',
          error: true, ms: 4000);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  // ---------------------------------------------------------------- build

  @override
  Widget build(BuildContext context) {
    return PopScope(
      // Once saved, Back (and the automatic close) leaves with the result,
      // so the games list reloads and shows the new game.
      canPop: _stage != _Stage.review || _saved,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _stage == _Stage.review) _toStage(_Stage.create);
      },
      child: Scaffold(
        backgroundColor: V3.bg,
        appBar: _stage == _Stage.processing
            ? null
            : AppBar(
                backgroundColor: V3.bg,
                elevation: 0,
                scrolledUnderElevation: 0,
                centerTitle: true,
                leading: IconButton(
                    tooltip: 'Back',
                    icon: const Icon(Icons.chevron_left,
                        color: V3.green, size: 40),
                    onPressed: () => _stage == _Stage.review
                        ? _toStage(_Stage.create)
                        : Navigator.of(context).maybePop()),
                title: Text(
                    _stage == _Stage.review
                        ? 'Review & Edit'
                        : 'Add Game / Drill',
                    style: V3.tight(18, weight: FontWeight.w600)),
              ),
        body: switch (_stage) {
          _Stage.create when _sentId != null => V3UploadSent(
              id: _sentId!,
              message:
                  "We'll draw it and send you a push when it's ready to check.",
              doneLabel: 'Done',
              againLabel: 'Add another game',
              onDone: () => Navigator.of(context).maybePop(),
              onAgain: () => setState(() => _sentId = null)),
          _Stage.create => _buildCreate(),
          _Stage.processing => _buildProcessing(),
          _Stage.review => _buildReview(),
        },
        // In the bottom bar so messages show above the button.
        bottomNavigationBar: switch (_stage) {
          _Stage.create when _sentId != null => null,
          _Stage.create => _queue
              ? _footer(_PrimaryButton(
                  label: 'Send for building',
                  icon: Icons.send_outlined,
                  busy: _sending,
                  onTap: _canQueue && !_sending ? _sendToQueue : null))
              : _footer(_PrimaryButton(
                  label: _ai ? 'Create Draft' : 'Continue',
                  icon: Icons.layers_outlined,
                  onTap: _canCreate ? _createDraft : null)),
          _Stage.processing => null,
          _Stage.review => _footer(_PrimaryButton(
              label: _saved
                  ? 'Saved ✓'
                  : _saving
                      ? 'Saving…'
                      : 'Save',
              icon: Icons.save_outlined,
              busy: _saving,
              onTap: _saved || _saving ? null : _save)),
        },
      ),
    );
  }

  Widget _footer(Widget button) => SafeArea(
        top: false,
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
          decoration: const BoxDecoration(
              color: V3.bg, border: Border(top: BorderSide(color: V3.line))),
          child: button,
        ),
      );

  Widget _buildCreate() {
    // One connected flow (Ken 2026-12-13): a short intro, then a photo, OR a
    // description, OR a document, then what is being built below.
    final descField = Stack(children: [
      _Field(
          controller: _desc,
          hint: _rich
              ? 'Where the players and cones are, who runs or passes where, '
                  'how to score…'
              : 'Describe the drill — setup, how to play, variations, '
                  'coaching points…',
          minLines: 4,
          rightPad: _rich ? 60 : 14),
      if (_rich)
        Positioned(
          right: 6,
          top: 6,
          child: IconButton(
            tooltip: 'Speak instead',
            iconSize: 26,
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            style: IconButton.styleFrom(
                backgroundColor: V3.greenTint, shape: const CircleBorder()),
            icon: const Icon(Icons.mic_none, color: V3.green),
            onPressed: _openDescVoice,
          ),
        ),
    ]);
    return ListView(
      key: const PageStorageKey('v3-game-create'),
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      children: [
        // Games already sent show first, so the coach sees them straight
        // away (Ken 2027-01-02).
        if (_docOn)
          const V3PlanImportCards(
              games: true,
              compact: true,
              titleTop: 4,
              title: 'Your games being built'),
        if (_queue) ...[
          Text('Send us your game',
              style: V3.tight(24, weight: FontWeight.w700)),
          const SizedBox(height: 6),
          Text(
              'A photo, a few words or a document is enough. We draw it, '
              'animate it and send it back for you to check, usually within '
              'half an hour (7am to 11pm).',
              style: V3.inter(16, color: V3.muted, height: 1.4)),
          const SizedBox(height: 18),
        ],
        _Label(_rich ? 'Photo of the drill' : 'Diagram',
            required: !_rich, optional: _rich ? '(optional)' : null),
        const SizedBox(height: 10),
        _photoPanel(),
        if (guCanPhase(tab: _tab, photos: _photos.length)) ...[
          const SizedBox(height: 12),
          _PhasesSwitch(
              value: _asPhases,
              onChanged: (v) => setState(() => _asPhases = v)),
        ],
        if (_rich) const _OrDivider() else const SizedBox(height: 22),
        _Label(_rich ? 'Describe it' : 'Description',
            optional: _rich ? '(type or tap the mic)' : '(optional)'),
        const SizedBox(height: 10),
        descField,
        if (_docOn) ...[
          const _OrDivider(),
          _DocRow(onTap: () => openPlanUpload(context, games: true)),
        ],
      ],
    );
  }

  Widget _photoPanel() {
    if (_photos.isEmpty) {
      return Material(
        color: V3.card,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: _addPhotos,
          child: Container(
            height: 190,
            decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: V3.line, width: 1.5)),
            child: Center(
              child: _picking
                  ? const CircularProgressIndicator(color: V3.green)
                  : Column(mainAxisSize: MainAxisSize.min, children: [
                      const Icon(Icons.add_photo_alternate_outlined,
                          color: V3.muted, size: 44),
                      const SizedBox(height: 10),
                      Text('Tap to add photo',
                          style: V3.inter(17, weight: FontWeight.w600)),
                      const SizedBox(height: 4),
                      Text('Diagrams, whiteboard, handwritten notes',
                          style: V3.inter(15, color: V3.muted)),
                    ]),
            ),
          ),
        ),
      );
    }
    Widget remove(int i) => Positioned(
          top: 4,
          right: 4,
          child: IconButton(
            tooltip: 'Remove photo',
            constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
            style: IconButton.styleFrom(
                backgroundColor: Colors.black.withValues(alpha: 0.6)),
            icon: const Icon(Icons.close, color: Colors.white, size: 20),
            onPressed: () => setState(() => _photos.removeAt(i)),
          ),
        );
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Stack(children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: AspectRatio(
            aspectRatio: 4 / 3,
            child: Container(
                color: V3.card,
                child: Image.memory(_photos.first.form.bytes,
                    fit: BoxFit.contain, gaplessPlayback: true)),
          ),
        ),
        remove(0),
      ]),
      const SizedBox(height: 10),
      Wrap(spacing: 10, runSpacing: 10, children: [
        for (var i = 1; i < _photos.length; i++)
          SizedBox(
            width: 84,
            height: 84,
            child: Stack(fit: StackFit.expand, children: [
              ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child:
                      Image.memory(_photos[i].form.bytes, fit: BoxFit.cover)),
              remove(i),
            ]),
          ),
        if (_photos.length < kGuMaxPhotos)
          SizedBox(
            width: 84,
            height: 84,
            child: Material(
              color: V3.card,
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                  side: const BorderSide(color: V3.line, width: 1.5)),
              child: InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: _addPhotos,
                child: Center(
                    child: _picking
                        ? const SizedBox(
                            width: 24,
                            height: 24,
                            child: CircularProgressIndicator(
                                strokeWidth: 2.5, color: V3.green))
                        : const Icon(Icons.add, color: V3.muted, size: 32)),
              ),
            ),
          ),
      ]),
    ]);
  }

  Widget _buildProcessing() {
    return SafeArea(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 28),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const SizedBox(
                width: 56,
                height: 56,
                child:
                    CircularProgressIndicator(strokeWidth: 4, color: V3.green)),
            const SizedBox(height: 26),
            Text(_procTitle,
                textAlign: TextAlign.center,
                style: V3.tight(22, weight: FontWeight.w700)),
            const SizedBox(height: 10),
            Text(_procStatus,
                textAlign: TextAlign.center,
                style: V3.inter(17, color: V3.muted)),
            const SizedBox(height: 14),
            Text(guElapsed(_elapsed),
                textAlign: TextAlign.center,
                style: V3.inter(15, color: V3.muted)),
            const SizedBox(height: 26),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                  color: V3.amberTint,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: V3.amberLine)),
              child: Text('This takes 60–90 seconds — keep this screen open',
                  textAlign: TextAlign.center,
                  style: V3.inter(15,
                      weight: FontWeight.w600, color: V3.amberText)),
            ),
          ]),
        ),
      ),
    );
  }

  Widget _buildReview() {
    final cur = _cur;
    final img = cur?.image;
    final showFix = _ai && cur?.diag != null;
    final phased = _phases.length >= kGuMinPhases;
    final skills = guVisibleSkills(_codes, sport: _sport);
    return ListView(
      // A new list, so each draft opens at the top.
      key: ValueKey('v3-game-review-$_reviewRound'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        if (phased)
          _PhaseViewer(
              phases: [for (final p in _phases) p.image],
              index: _phase,
              onChanged: (i) => setState(() => _phase = i))
        else if (img != null)
          ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: Container(
              color: V3.card,
              child: Image.memory(img.bytes,
                  key: const ValueKey('v3-game-diagram'),
                  fit: BoxFit.contain,
                  gaplessPlayback: true),
            ),
          ),
        if (phased && cur != null) ...[
          const SizedBox(height: 12),
          _Label('Phase ${_phase + 1} title', optional: '(optional)'),
          const SizedBox(height: 10),
          _Field(
              key: ValueKey('v3-phase-title-$_phase'),
              controller: cur.title,
              hint: _phase == 0 ? 'e.g. The pattern' : 'e.g. Add defenders',
              fieldKey: ValueKey('v3-phase-title-field-$_phase')),
        ],
        if (showFix) ...[
          const SizedBox(height: 10),
          if (cur!.tidied.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 8, left: 2),
              child: Text(cur.tidied,
                  style: V3.inter(15, color: V3.muted, height: 1.4)),
            ),
          _VoiceRest(
              label: phased
                  ? 'Fix phase ${_phase + 1} drawing'
                  : 'Fix the drawing',
              placeholder: 'e.g. that line is a shadow, remove it…',
              onTap: _openDiagramFix),
          if (cur.undo.isNotEmpty)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton(
                onPressed: _undoFix,
                style: TextButton.styleFrom(
                    minimumSize: const Size(44, 44), foregroundColor: V3.muted),
                child: Text('Undo last fix',
                    style: V3
                        .inter(15, color: V3.muted, weight: FontWeight.w500)
                        .copyWith(
                            decoration: TextDecoration.underline,
                            decorationColor: V3.muted)),
              ),
            ),
        ],
        const SizedBox(height: 20),
        const _Label('Type', required: true),
        const SizedBox(height: 10),
        _Chips(
            options: kGuTypes,
            selected: [if (_type != null) _type!],
            onTap: (o) => setState(() => _type = _type == o ? null : o)),
        const SizedBox(height: 20),
        const _Label('Age Group'),
        const SizedBox(height: 10),
        _Chips(
            options: kGuAges,
            selected: _ages,
            onTap: (o) => setState(() => _ages = _toggle(_ages, o, kGuAges))),
        const SizedBox(height: 20),
        if (_sport.pickCode) ...[
          const _Label('Code', required: true),
          const SizedBox(height: 10),
          _Chips(
              options: _codeOpts,
              selected: _codes,
              onTap: (o) =>
                  setState(() => _codes = _toggle(_codes, o, _codeOpts))),
          const SizedBox(height: 20),
        ],
        const _Label('Skills', optional: '(optional)'),
        const SizedBox(height: 10),
        _Chips(
            options: skills,
            selected: _skills,
            onTap: (o) =>
                setState(() => _skills = _toggle(_skills, o, _skillOpts))),
        const SizedBox(height: 20),
        const _Label('Video Link', optional: '(optional)'),
        const SizedBox(height: 10),
        _Field(
            controller: _video,
            hint: 'https://youtube.com/watch?v=…',
            keyboard: TextInputType.url),
        const SizedBox(height: 20),
        const _Label('Game Name', required: true),
        const SizedBox(height: 10),
        _Field(
            controller: _name,
            hint: 'Game name…',
            focusNode: _nameFocus,
            fieldKey: const ValueKey('v3-game-name')),
        for (final (label, c, hint) in [
          ('Setup', _setup, 'Setup instructions…'),
          ('How to Play', _howTo, 'Step-by-step instructions…'),
          ('Variations', _variations, 'Progressions and variations…'),
          ('Teaching Points', _teaching, 'Key coaching cues…'),
        ]) ...[
          const SizedBox(height: 20),
          _Label(label),
          const SizedBox(height: 10),
          _Field(controller: c, hint: hint, minLines: 3),
        ],
        if (_ai) ...[
          const SizedBox(height: 24),
          _VoiceRest(
              label: 'Revise with feedback',
              placeholder: 'Tell me what to change…',
              onTap: _openFbVoice),
        ],
      ],
    );
  }

  static List<String> _toggle(List<String> cur, String o, List<String> order) {
    final next = cur.contains(o) ? (cur.toList()..remove(o)) : [...cur, o];
    return [
      for (final x in order)
        if (next.contains(x)) x
    ];
  }
}

// ------------------------------------------------------------------ parts

/// "These photos are phases": each photo becomes its own picture, in order.
class _PhasesSwitch extends StatelessWidget {
  const _PhasesSwitch({required this.value, required this.onChanged});
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Material(
        color: value ? V3.greenTint : V3.card,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: BorderSide(color: value ? V3.green : V3.line, width: 1.5)),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: () => onChanged(!value),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 8, 12),
            child: Row(children: [
              const Icon(Icons.view_carousel_outlined,
                  color: V3.green, size: 26),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('These photos are phases',
                          style: V3.inter(16, weight: FontWeight.w600)),
                      const SizedBox(height: 2),
                      Text(
                          'Each photo gets its own picture, in order. Coaches swipe through them.',
                          style: V3.inter(14, color: V3.muted, height: 1.35)),
                    ]),
              ),
              Switch(
                  key: const ValueKey('v3-phases-switch'),
                  value: value,
                  activeThumbColor: V3.bg,
                  activeTrackColor: V3.green,
                  onChanged: onChanged),
            ]),
          ),
        ),
      );
}

/// The phase pictures on the review screen: swipe, with a "PHASE N" pill
/// and dots.
class _PhaseViewer extends StatefulWidget {
  const _PhaseViewer(
      {required this.phases, required this.index, required this.onChanged});
  final List<GuImage?> phases;
  final int index;
  final ValueChanged<int> onChanged;

  @override
  State<_PhaseViewer> createState() => _PhaseViewerState();
}

class _PhaseViewerState extends State<_PhaseViewer> {
  late final PageController _ctl = PageController(initialPage: widget.index);

  @override
  void dispose() {
    _ctl.dispose();
    super.dispose();
  }

  void _go(int i) => _ctl.animateToPage(i,
      duration: const Duration(milliseconds: 280), curve: Curves.easeOut);

  @override
  Widget build(BuildContext context) {
    final n = widget.phases.length;
    final i = widget.index;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
              color: V3.green, borderRadius: BorderRadius.circular(999)),
          child: Text('PHASE ${i + 1}',
              style: V3.inter(13, weight: FontWeight.w700, color: V3.bg)),
        ),
        const SizedBox(width: 10),
        Text('${i + 1} of $n', style: V3.inter(15, color: V3.muted)),
        const SizedBox(width: 10),
        Expanded(
          child: Text(i + 1 < n ? 'Swipe for the next' : '',
              textAlign: TextAlign.right,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: V3.inter(14, color: V3.muted)),
        ),
      ]),
      const SizedBox(height: 10),
      ClipRRect(
        borderRadius: BorderRadius.circular(14),
        child: AspectRatio(
          aspectRatio: 1,
          child: Container(
            color: V3.card,
            child: PageView.builder(
              key: const ValueKey('v3-phase-pages'),
              controller: _ctl,
              itemCount: n,
              onPageChanged: widget.onChanged,
              itemBuilder: (_, p) {
                final img = widget.phases[p];
                return img == null
                    ? const Center(
                        child: Icon(Icons.image_not_supported_outlined,
                            color: V3.muted, size: 40))
                    : Image.memory(img.bytes,
                        key: ValueKey('v3-phase-diagram-$p'),
                        fit: BoxFit.contain,
                        gaplessPlayback: true);
              },
            ),
          ),
        ),
      ),
      const SizedBox(height: 8),
      Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        for (var d = 0; d < n; d++)
          GestureDetector(
            key: ValueKey('v3-phase-dot-$d'),
            behavior: HitTestBehavior.opaque,
            onTap: () => _go(d),
            child: Padding(
              padding: const EdgeInsets.all(8),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                width: d == i ? 22 : 8,
                height: 8,
                decoration: BoxDecoration(
                    color: d == i ? V3.green : V3.line,
                    borderRadius: BorderRadius.circular(4)),
              ),
            ),
          ),
      ]),
    ]);
  }
}

class _Label extends StatelessWidget {
  const _Label(this.text, {this.required = false, this.optional});
  final String text;
  final bool required;
  final String? optional;

  @override
  Widget build(BuildContext context) => Text.rich(TextSpan(children: [
        TextSpan(text: text, style: V3.inter(16, weight: FontWeight.w600)),
        if (required)
          TextSpan(text: ' *', style: V3.inter(16, color: V3.redText)),
        if (optional != null)
          TextSpan(text: ' $optional', style: V3.inter(15, color: V3.muted)),
      ]));
}

class _Field extends StatelessWidget {
  const _Field(
      {super.key,
      required this.controller,
      required this.hint,
      this.minLines = 1,
      this.rightPad = 14,
      this.keyboard,
      this.focusNode,
      this.fieldKey});
  final TextEditingController controller;
  final String hint;
  final int minLines;
  final double rightPad;
  final TextInputType? keyboard;
  final FocusNode? focusNode;
  final Key? fieldKey;

  @override
  Widget build(BuildContext context) {
    final multi = minLines > 1;
    return TextField(
      key: fieldKey,
      controller: controller,
      focusNode: focusNode,
      minLines: minLines,
      maxLines: multi ? null : 1,
      keyboardType: keyboard ?? (multi ? TextInputType.multiline : null),
      textCapitalization:
          multi ? TextCapitalization.sentences : TextCapitalization.none,
      style: V3.inter(17, height: 1.4),
      cursorColor: V3.green,
      decoration: InputDecoration(
        hintText: hint,
        hintMaxLines: 3,
        hintStyle: V3.inter(17, color: V3.muted.withValues(alpha: 0.7)),
        filled: true,
        fillColor: V3.card,
        contentPadding: EdgeInsets.fromLTRB(14, 14, rightPad, 14),
        enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: V3.line, width: 1.5)),
        focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: V3.green, width: 1.5)),
      ),
    );
  }
}

class _Chips extends StatelessWidget {
  const _Chips(
      {required this.options, required this.selected, required this.onTap});
  final List<String> options;
  final List<String> selected;
  final void Function(String) onTap;

  @override
  Widget build(BuildContext context) => Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final o in options)
            Builder(builder: (_) {
              final on = selected.contains(o);
              return Material(
                color: on ? V3.greenTint : V3.card,
                shape: StadiumBorder(
                    side:
                        BorderSide(color: on ? V3.green : V3.line, width: 1.5)),
                child: InkWell(
                  customBorder: const StadiumBorder(),
                  onTap: () => onTap(o),
                  child: ConstrainedBox(
                    constraints:
                        const BoxConstraints(minHeight: 44, minWidth: 56),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Center(
                        widthFactor: 1,
                        child: Text(o,
                            style: V3.inter(16,
                                weight: FontWeight.w600,
                                color: on ? V3.green : V3.text)),
                      ),
                    ),
                  ),
                ),
              );
            }),
        ],
      );
}

class _PrimaryButton extends StatelessWidget {
  const _PrimaryButton(
      {required this.label, required this.icon, this.onTap, this.busy = false});
  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final bool busy;

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 54,
        width: double.infinity,
        child: FilledButton(
          onPressed: onTap,
          style: FilledButton.styleFrom(
              backgroundColor: V3.green,
              foregroundColor: V3.bg,
              disabledBackgroundColor: V3.green.withValues(alpha: 0.35),
              disabledForegroundColor: V3.bg.withValues(alpha: 0.7),
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14))),
          child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            if (busy)
              const SizedBox(
                  width: 20,
                  height: 20,
                  child:
                      CircularProgressIndicator(strokeWidth: 2.5, color: V3.bg))
            else
              Icon(icon, size: 22),
            const SizedBox(width: 10),
            Text(label,
                style: V3.inter(17, weight: FontWeight.w700, color: V3.bg)),
          ]),
        ),
      );
}

/// "or" between the ways to send a game.
class _OrDivider extends StatelessWidget {
  const _OrDivider();

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 18),
        child: Row(children: [
          const Expanded(child: Divider(color: V3.line, thickness: 1)),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Text('OR',
                style: V3.inter(13,
                    weight: FontWeight.w700,
                    color: V3.muted,
                    letterSpacing: 1.2)),
          ),
          const Expanded(child: Divider(color: V3.line, thickness: 1)),
        ]),
      );
}

/// "Upload a document": one row in the same style as the photo panel.
class _DocRow extends StatelessWidget {
  const _DocRow({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
        color: V3.card,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          key: const ValueKey('v3-game-upload-doc'),
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.fromLTRB(16, 14, 10, 14),
            decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: V3.line, width: 1.5)),
            child: Row(children: [
              const Icon(Icons.upload_file, color: V3.green, size: 30),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Upload a document',
                          style: V3.inter(17, weight: FontWeight.w600)),
                      const SizedBox(height: 2),
                      Text('PDF, Word or PowerPoint, one or more games',
                          style: V3.inter(15, color: V3.muted)),
                    ]),
              ),
              const Icon(Icons.chevron_right, color: V3.muted),
            ]),
          ),
        ),
      );
}

class _VoiceRest extends StatelessWidget {
  const _VoiceRest(
      {required this.label, required this.placeholder, required this.onTap});
  final String label, placeholder;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
        color: V3.card,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: const BorderSide(color: V3.line, width: 1.5)),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
            child: Row(children: [
              Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(label, style: V3.inter(16, weight: FontWeight.w600)),
                      const SizedBox(height: 4),
                      Text(placeholder, style: V3.inter(15, color: V3.muted)),
                    ]),
              ),
              Container(
                width: 48,
                height: 48,
                decoration: const BoxDecoration(
                    color: V3.greenTint, shape: BoxShape.circle),
                child: const Icon(Icons.mic_none, color: V3.green, size: 26),
              ),
            ]),
          ),
        ),
      );
}

class _SheetRow extends StatelessWidget {
  const _SheetRow(
      {required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: SizedBox(
          height: 58,
          child: Row(children: [
            Icon(icon, color: V3.green, size: 26),
            const SizedBox(width: 14),
            Flexible(
                child: Text(label,
                    overflow: TextOverflow.ellipsis,
                    style: V3.inter(17, weight: FontWeight.w600))),
          ]),
        ),
      );
}
