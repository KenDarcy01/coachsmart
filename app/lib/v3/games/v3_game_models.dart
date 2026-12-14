// Games and drills library: the data model shared by every v3 page that
// shows coaching games (Resources, Favourites, Session plan, Add a resource).
//
// A "game" is one row of public.games. Rows with club_id NULL are public;
// rows with a club_id belong to that club only (webviews/games-resource-v2.html
// loads `club_id IS NULL OR club_id = <my default club>`). A club game can be
// shared with more clubs (public.game_clubs, Ken 2026-12-12): each sharing club
// sees it under its own name with its own picture set; see [applyShare].
//
// Everything here is pure Dart (no Flutter, no network) so it can be unit
// tested and reused freely.

/// The columns every games query selects (same list as the web page).
const String kGameColumns = 'game_id,game_name,game_age,game_code,game_type,'
    'game_skill,game_setup,game_how_to_play,game_variations,'
    'game_teaching_points,game_pdf,game_video,game_image,game_images,club_id,'
    'created_by,sport_id,private_to';

/// Accounts that may delete any game (mirrors GAME_ADMINS in the web page
/// and in the ai-process-game edge function, which enforces it).
const List<String> kGameAdmins = ['ken.darcy@gmail.com'];

/// The kind of resource, from the first entry of `game_type`.
enum GameKind { game, warmup, drill, skill, video }

int _i(dynamic v) =>
    v is int ? v : (v is num ? v.toInt() : int.tryParse('$v') ?? 0);
int? _iN(dynamic v) => v == null ? null : _i(v);
String _s(dynamic v) => v == null ? '' : '$v';

/// Text arrays arrive as JSON lists; very old rows may hold a comma string.
List<String> _list(dynamic v) {
  if (v == null) return const [];
  if (v is List) {
    return [
      for (final e in v)
        if (e != null && '$e'.trim().isNotEmpty) '$e'.trim()
    ];
  }
  final s = '$v'.trim();
  if (s.isEmpty) return const [];
  return [
    for (final p in s.replaceAll(RegExp(r'^\{|\}$'), '').split(','))
      if (p.trim().replaceAll('"', '').isNotEmpty) p.trim().replaceAll('"', '')
  ];
}

/// One of a game's extra pictures (games.game_images): a drill's phase.
class V3GamePicture {
  const V3GamePicture(this.url,
      {this.label = '', this.width = 0, this.height = 0});

  /// From one entry of games.game_images, or null when it has no url.
  static V3GamePicture? fromJson(dynamic j) {
    if (j is! Map) return null;
    final url = _s(j['url']).trim();
    if (url.isEmpty) return null;
    return V3GamePicture(url,
        label: _s(j['label']).trim(), width: _i(j['w']), height: _i(j['h']));
  }

  final String url;

  /// "Phase 2: Add defenders"; may be empty.
  final String label;

  /// Pixel size when known (0 when not), so the page can size the frame.
  final int width, height;

  /// Height over width; 0 when unknown.
  double get ratio => width > 0 && height > 0 ? height / width : 0;

  Map<String, dynamic> toJson() => {
        'url': url,
        if (label.isNotEmpty) 'label': label,
        if (width > 0) 'w': width,
        if (height > 0) 'h': height,
      };

  /// "Phase 2: Add defenders" -> ("Phase 2", "Add defenders"); a label
  /// without "Phase N" gives ("", label).
  (String, String) get tagAndTitle {
    final m = RegExp(r'^(phase\s*\d+)\s*[:,\-–]?\s*(.*)$', caseSensitive: false)
        .firstMatch(label);
    if (m == null) return ('', label);
    return (m.group(1)!.replaceAll(RegExp(r'\s+'), ' '), m.group(2)!.trim());
  }
}

/// games.game_images: the pictures in order, skipping entries with no url.
List<V3GamePicture> parsePictures(dynamic v) => [
      if (v is List)
        for (final e in v)
          if (V3GamePicture.fromJson(e) case final p?) p
    ];

/// One public.game_clubs row: a club game shared with [clubId], with that
/// club's own picture set (empty = use the game's own).
class V3GameShare {
  const V3GameShare(this.gameId, this.clubId,
      {this.image = '', this.pictures = const []});

  static V3GameShare? fromJson(dynamic j) {
    if (j is! Map) return null;
    final g = _i(j['game_id']), c = _i(j['club_id']);
    if (g == 0 || c == 0) return null;
    return V3GameShare(g, c,
        image: _s(j['game_image']).trim(),
        pictures: parsePictures(j['game_images']));
  }

  final int gameId, clubId;
  final String image;
  final List<V3GamePicture> pictures;
}

/// game_clubs rows (row rules return only my clubs' rows).
List<V3GameShare> parseShares(dynamic rows) => [
      if (rows is List)
        for (final r in rows)
          if (V3GameShare.fromJson(r) case final s?) s
    ];

/// The game as I should see it when it is shared with clubs of mine.
/// Branding follows my default club ([myClubId]), like the animation and the
/// PDF card: its share wins; else the owning club's own pictures when I'm in
/// that club ([myClubs] or [myClubId]); else the first share of mine. A shared
/// game shows under that club's name ([V3Game.clubId]) and keeps its owner in
/// [V3Game.homeClubId], which alone may edit it.
V3Game applyShare(V3Game g, Iterable<V3GameShare> shares,
    {int? myClubId, Set<int> myClubs = const {}}) {
  final home = g.clubId;
  if (home == null || g.homeClubId != null) return g;
  final mine = [
    for (final s in shares)
      if (s.gameId == g.gameId) s
  ];
  if (mine.isEmpty) return g;
  // Every club of mine the game is linked to (Ken 2026-12-13: one tag each).
  final inHome = home == myClubId || myClubs.contains(home);
  final linked = <int>{
    if (inHome) home,
    for (final s in mine) s.clubId,
  };
  List<int> others(int shown) => [
        for (final c in linked)
          if (c != shown) c
      ];
  V3GameShare? pick;
  for (final s in mine) {
    if (s.clubId == myClubId) pick = s;
  }
  if (pick == null) {
    if (inHome) return g.copyWith(alsoClubIds: others(home));
    pick = mine.first;
  }
  if (pick.clubId == home) return g.copyWith(alsoClubIds: others(home));
  return g.copyWith(
    clubId: pick.clubId,
    homeClubId: home,
    image: pick.image.isNotEmpty ? pick.image : null,
    pictures: pick.pictures.isNotEmpty ? pick.pictures : null,
    alsoClubIds: others(pick.clubId),
  );
}

/// Club ids to names from my_coach_clubs ([{club_id, club_name}]).
Map<int, String> parseClubNames(dynamic rows) => {
      if (rows is List)
        for (final r in rows)
          if (r is Map && _i(r['club_id']) != 0)
            _i(r['club_id']): _s(r['club_name'])
    };

/// One game, drill, warmup, skill or video from public.games.
class V3Game {
  const V3Game({
    required this.gameId,
    required this.name,
    this.ages = const [],
    this.codes = const [],
    this.types = const [],
    this.skills = const [],
    this.setup = '',
    this.howToPlay = '',
    this.variations = '',
    this.teachingPoints = '',
    this.pdf = '',
    this.video = '',
    this.image = '',
    this.pictures = const [],
    this.clubId,
    this.homeClubId,
    this.alsoClubIds = const [],
    this.createdBy = '',
    this.sportId = 1,
    this.isPrivate = false,
  });

  factory V3Game.fromJson(Map j) => V3Game(
        gameId: _i(j['game_id']),
        name: _s(j['game_name']),
        ages: _list(j['game_age']),
        codes: _list(j['game_code']),
        types: _list(j['game_type']),
        skills: _list(j['game_skill']),
        setup: _s(j['game_setup']),
        howToPlay: _s(j['game_how_to_play']),
        variations: _s(j['game_variations']),
        teachingPoints: _s(j['game_teaching_points']),
        pdf: _s(j['game_pdf']),
        video: _s(j['game_video']),
        image: _s(j['game_image']),
        pictures: parsePictures(j['game_images']),
        clubId: _iN(j['club_id']),
        homeClubId: _iN(j['home_club_id']),
        alsoClubIds: [
          if (j['also_club_ids'] is List)
            for (final c in j['also_club_ids'] as List)
              if (_i(c) != 0) _i(c)
        ],
        createdBy: _s(j['created_by']),
        sportId: _iN(j['sport_id']) ?? 1,
        isPrivate: j['private_to'] != null,
      );

  final int gameId;
  final String name;

  /// Age groups, e.g. ['u8', 'u9'] (compare case-insensitively).
  final List<String> ages;

  /// Codes, e.g. ['Football', 'Hurling'].
  final List<String> codes;

  /// Types, e.g. ['Game'], ['Warmup'], ['Drill'], ['Skills'], ['Video'].
  final List<String> types;
  final List<String> skills;
  final String setup, howToPlay, variations, teachingPoints;
  final String pdf, video, image;

  /// Extra pictures (a drill's phases). With two or more, the game page
  /// shows them in place of [image], which stays the cover in lists.
  final List<V3GamePicture> pictures;

  /// The phase pictures to show, or empty when the game has fewer than two.
  List<V3GamePicture> get phasePictures =>
      pictures.length >= 2 ? pictures : const [];

  /// Null for a public game; otherwise the club it shows under for me: the
  /// owning club, or the club of mine it is shared with (game_clubs).
  final int? clubId;

  /// The owning club (the one that edits it) when the game reached me
  /// through sharing with [clubId]; null otherwise.
  final int? homeClubId;

  /// Other clubs of mine the same game is linked to (owner or game_clubs),
  /// besides [clubId]: the lists tag each one too.
  final List<int> alsoClubIds;

  /// [clubId] then [alsoClubIds]: every club of mine to tag the game with.
  List<int> get tagClubIds => [if (clubId != null) clubId!, ...alsoClubIds];

  /// The owning club: [homeClubId] for a shared game, else [clubId].
  int? get ownerClubId => homeClubId ?? clubId;

  /// auth user id of the coach who added it ('' for older rows).
  final String createdBy;

  /// Built from the coach's upload and seen only by them until they edit it,
  /// use it in a plan or add it to the club library (Ken 2026-12-13).
  final bool isPrivate;

  /// games.sport_id: 1 GAA, 2 Soccer, 3 Rugby (V3Sport.fromId).
  final int sportId;

  Map<String, dynamic> toJson() => {
        'game_id': gameId,
        'game_name': name,
        'game_age': ages,
        'game_code': codes,
        'game_type': types,
        'game_skill': skills,
        'game_setup': setup,
        'game_how_to_play': howToPlay,
        'game_variations': variations,
        'game_teaching_points': teachingPoints,
        'game_pdf': pdf,
        'game_video': video,
        'game_image': image,
        'game_images': [for (final p in pictures) p.toJson()],
        'club_id': clubId,
        if (homeClubId != null) 'home_club_id': homeClubId,
        if (alsoClubIds.isNotEmpty) 'also_club_ids': alsoClubIds,
        'created_by': createdBy,
        'sport_id': sportId,
        if (isPrivate) 'private_to': createdBy,
      };

  V3Game copyWith({
    String? name,
    List<String>? codes,
    List<String>? types,
    String? setup,
    String? howToPlay,
    String? variations,
    String? teachingPoints,
    String? video,
    String? image,
    List<V3GamePicture>? pictures,
    int? clubId,
    int? homeClubId,
    List<int>? alsoClubIds,
    bool? isPrivate,
  }) =>
      V3Game(
        gameId: gameId,
        name: name ?? this.name,
        ages: ages,
        codes: codes ?? this.codes,
        types: types ?? this.types,
        skills: skills,
        setup: setup ?? this.setup,
        howToPlay: howToPlay ?? this.howToPlay,
        variations: variations ?? this.variations,
        teachingPoints: teachingPoints ?? this.teachingPoints,
        pdf: pdf,
        video: video ?? this.video,
        image: image ?? this.image,
        pictures: pictures ?? this.pictures,
        clubId: clubId ?? this.clubId,
        homeClubId: homeClubId ?? this.homeClubId,
        alsoClubIds: alsoClubIds ?? this.alsoClubIds,
        createdBy: createdBy,
        sportId: sportId,
        isPrivate: isPrivate ?? this.isPrivate,
      );

  Iterable<String> get _typesLower => types.map((t) => t.toLowerCase());

  /// Kind from the first type (web primaryType()).
  GameKind get kind => primaryKind(types);

  bool get isSkill => types.any((t) => t == 'Skills' || t == 'Skill');
  bool get isVideo => _typesLower.contains('video');
  bool get isWarmup => _typesLower.contains('warmup');
  bool get isDrill => _typesLower.contains('drill');

  /// A plain "game": none of warmup, drill, skill(s) or video.
  bool get isPlainGame => !_typesLower.any((t) =>
      t == 'warmup' ||
      t == 'drill' ||
      t == 'skill' ||
      t == 'skills' ||
      t == 'video');

  /// Skills rows have no heart and cannot be deleted.
  bool get canFavourite => !isSkill;

  /// Something to show: a picture, any text section, a video or a PDF.
  /// Rows without content are hidden from lists (web hasContent()).
  bool get hasContent =>
      image.trim().isNotEmpty ||
      pictures.isNotEmpty ||
      setup.trim().isNotEmpty ||
      howToPlay.trim().isNotEmpty ||
      variations.trim().isNotEmpty ||
      teachingPoints.trim().isNotEmpty ||
      video.trim().isNotEmpty ||
      pdf.trim().isNotEmpty;

  /// True when any of the game's ages is in [ages] (case-insensitive).
  bool matchesAges(Iterable<String> ages) {
    final set = ages.map((a) => a.toLowerCase()).toSet();
    return this.ages.any((a) => set.contains(a.toLowerCase()));
  }

  /// YouTube video id when [video] is a YouTube link, else null.
  String? get youtubeId => youtubeIdOf(video);

  /// Numbered steps and intro text of "How to play".
  GameSteps get steps => splitSteps(howToPlay);

  /// "How to play" split into phases, or null when it names no phases.
  List<PhaseBlock>? get phases =>
      phaseBlocks(howToPlay, [for (final p in pictures) p.label]);

  /// The "Make it harder" ideas, from the Variations text.
  List<String> get harderIdeas => splitIdeas(variations);

  /// The club owns this game and it is my club: show Edit. A club the game
  /// is only shared with doesn't edit it. A game admin edits every game,
  /// public or shared, like Delete (Ken 2026-12-14); never Skills.
  bool canEdit(int? myClubId, {String email = ''}) {
    if (!isSkill && kGameAdmins.contains(email.toLowerCase())) return true;
    return ownerClubId != null && myClubId != null && ownerClubId == myClubId;
  }

  /// The coach who added it, or a game admin, may delete it (never Skills).
  bool canDelete({required String userId, required String email}) {
    if (isSkill) return false;
    if (kGameAdmins.contains(email.toLowerCase())) return true;
    return userId.isNotEmpty && createdBy == userId;
  }
}

/// Kind from a type list (web primaryType()): the first entry decides.
GameKind primaryKind(List<String> types) {
  if (types.isEmpty) return GameKind.game;
  switch (types.first.toLowerCase()) {
    case 'warmup':
      return GameKind.warmup;
    case 'drill':
      return GameKind.drill;
    case 'skill':
    case 'skills':
      return GameKind.skill;
    case 'video':
      return GameKind.video;
    default:
      return GameKind.game;
  }
}

/// Parses a list of games rows, skipping anything that is not a map.
List<V3Game> parseGames(dynamic rows) => [
      if (rows is List)
        for (final r in rows)
          if (r is Map) V3Game.fromJson(r)
    ];

/// Favourite ids from get_user_game_links (a list of ids or of rows).
Set<int> parseFavouriteIds(dynamic rows) {
  final out = <int>{};
  if (rows is! List) return out;
  for (final r in rows) {
    final v = r is Map ? (r['game_id'] ?? r.values.firstOrNull) : r;
    final id = _i(v);
    if (id != 0) out.add(id);
  }
  return out;
}

final _yt = RegExp(
    r'(?:youtube\.com/(?:watch\?v=|embed/|shorts/)|youtu\.be/)([a-zA-Z0-9_-]{11})');

/// YouTube id in [url], or null (same pattern as the web page).
String? youtubeIdOf(String url) => _yt.firstMatch(url)?.group(1);

/// Thumbnail for a YouTube id.
String youtubeThumb(String id) =>
    'https://img.youtube.com/vi/$id/hqdefault.jpg';

/// "How to play" split into intro lines and numbered steps.
class GameSteps {
  const GameSteps(this.intro, this.steps);
  final List<String> intro;
  final List<String> steps;
}

/// Separates text into intro lines and numbered steps ("1. ..." on their own
/// lines or inline). Fewer than two steps: everything is intro.
/// Port of splitSteps() in supabase/functions/_shared/pdf-kit.ts, so the app
/// shows steps the way the game card and session plan PDFs print them.
GameSteps splitSteps(String text) {
  var t = text.trim();
  if (RegExp(r'(^|\s)1[.)]\s').hasMatch(t) &&
      RegExp(r'\s2[.)]\s').hasMatch(t)) {
    t = t.replaceAll(RegExp(r'\s+(?=\d{1,2}[.)]\s)'), '\n');
  }
  final lines = [
    for (final l in t.split('\n'))
      if (l.trim().isNotEmpty) l.trim()
  ];
  final intro = <String>[], steps = <String>[];
  final num = RegExp(r'^(\d{1,2})[.)]\s+(.*)$');
  for (final line in lines) {
    final m = num.firstMatch(line);
    if (m != null) {
      steps.add(m.group(2)!);
    } else if (steps.isNotEmpty) {
      steps[steps.length - 1] = '${steps.last} $line';
    } else {
      intro.add(line);
    }
  }
  if (steps.length < 2) return GameSteps(lines, const []);
  return GameSteps(intro, steps);
}

/// One phase of "How to play": "Phase 2" tag, its title, a grey note
/// (timing), then text lines and numbered steps.
class PhaseBlock {
  PhaseBlock(this.tag);
  final String tag;
  String title = '', sub = '';
  final List<String> intro = [], steps = [];
}

/// Splits "How to play" into phases when the text has "Phase N" in it, else
/// null (then use [splitSteps]). A phase can be its own line ("PHASE 1:
/// RAISE, lift the heart rate (0:00 to 0:40). Out and back"), start a
/// numbered step ("7. Phase 2: add a defender ...", "1. Phase 1
/// (anticlockwise): ...", "1. Phase 1, the pattern: ...") or a bullet. Steps
/// before a "Phase 2" become Phase 1. A phase with no title of its own takes
/// its picture label's title ("Phase 2: Add defenders") when there is one.
/// Port of splitPhases() in supabase/functions/_shared/pdf-kit.ts, so the
/// game card PDF prints the same headings (Ken 2026-12-11).
List<PhaseBlock>? phaseBlocks(String text, [List<String> labels = const []]) {
  var t = text.trim();
  if (RegExp(r'(^|\s)1[.)]\s').hasMatch(t) &&
      RegExp(r'\s2[.)]\s').hasMatch(t)) {
    t = t.replaceAll(RegExp(r'\s+(?=\d{1,2}[.)]\s)'), '\n');
  }
  final lines = [
    for (final l in t.split('\n'))
      if (l.trim().isNotEmpty) l.trim(),
  ];
  final ph = RegExp(r'^phase\s*(\d{1,2})\b\s*(.*)$', caseSensitive: false);
  final numRe = RegExp(r'^(\d{1,2})[.)]\s+(.*)$');
  final bulRe = RegExp(r'^[•*\-–]\s*(.*)$');
  String bodyOf(String l) =>
      (numRe.firstMatch(l)?.group(2) ?? bulRe.firstMatch(l)?.group(1) ?? l)
          .trim();
  if (!lines.any((l) => ph.hasMatch(bodyOf(l)))) return null;
  final numbered = lines.where((l) => numRe.hasMatch(l)).length >= 2;
  // "RUNNING MECHANICS, sharpen" -> "Running mechanics, sharpen".
  final shout = RegExp(r'^[A-Z]{4,}[,:.]?$');
  String cap(String s) {
    final w = s.split(' ');
    for (var i = 0; i < w.length && shout.hasMatch(w[i]); i++) {
      w[i] = i > 0
          ? w[i].toLowerCase()
          : w[i][0] + w[i].substring(1).toLowerCase();
    }
    final r = w.join(' ');
    return r.isEmpty ? r : r[0].toUpperCase() + r.substring(1);
  }

  final blocks = <PhaseBlock>[];
  var cur = PhaseBlock('');
  void push() {
    if (cur.tag.isNotEmpty || cur.intro.isNotEmpty || cur.steps.isNotEmpty) {
      blocks.add(cur);
    }
  }

  final lead = RegExp(r'^[:,\-–.]\s*');
  for (final line in lines) {
    final isNum = numRe.hasMatch(line);
    final isBul = !isNum && bulRe.hasMatch(line);
    var body = bodyOf(line);
    final pm = ph.firstMatch(body);
    if (pm != null) {
      push();
      cur = PhaseBlock('Phase ${int.parse(pm.group(1)!)}');
      var rest = pm.group(2)!.trim();
      if (!isNum && !isBul) {
        // A heading line: title, then "(timing)" and any note after the
        // first full stop.
        rest = rest.replaceFirst(lead, '');
        final dot = rest.indexOf(RegExp(r'\.\s'));
        var head = dot >= 0
            ? rest.substring(0, dot)
            : rest.replaceFirst(RegExp(r'\.$'), '');
        final note = dot >= 0 ? rest.substring(dot + 1).trim() : '';
        var time = '';
        final tm = RegExp(r'\s*\(([^)]*)\)\s*$').firstMatch(head);
        if (tm != null) {
          time = tm.group(1)!.trim();
          head = head.substring(0, tm.start);
        }
        cur.title = cap(head.trim());
        cur.sub = [time, note].where((s) => s.isNotEmpty).join(' · ');
        continue;
      }
      final paren =
          RegExp(r'^\(([^)]{1,60})\)\s*[:,\-–.]?\s*(.*)$').firstMatch(rest);
      final named =
          RegExp(r'^[,\-–]\s*([^:.]{1,40}):\s*(.*)$').firstMatch(rest);
      if (paren != null) {
        cur.title = cap(paren.group(1)!.trim());
        rest = paren.group(2)!;
      } else if (named != null) {
        cur.title = cap(named.group(1)!.trim());
        rest = named.group(2)!;
      } else {
        rest = rest.replaceFirst(lead, '');
      }
      body = rest.trim();
      if (body.isEmpty) continue;
    }
    if (isNum && numbered) {
      cur.steps.add(cap(body));
    } else if (!isNum && !isBul && numbered && cur.steps.isNotEmpty) {
      cur.steps[cur.steps.length - 1] = '${cur.steps.last} $body';
    } else {
      cur.intro.add(isBul ? '• ${cap(body)}' : cap(body));
    }
  }
  push();
  // Steps before "Phase 2" are Phase 1.
  if (blocks.length > 1 &&
      blocks[0].tag.isEmpty &&
      blocks[1].tag == 'Phase 2') {
    final first = PhaseBlock('Phase 1')
      ..intro.addAll(blocks[0].intro)
      ..steps.addAll(blocks[0].steps);
    blocks[0] = first;
  }
  final labelRe = RegExp(
    r'^phase\s*(\d+)\s*[:,\-–]?\s*(.*)$',
    caseSensitive: false,
  );
  for (final b in blocks) {
    if (b.tag.isEmpty || b.title.isNotEmpty) continue;
    for (final l in labels) {
      final m = labelRe.firstMatch(l.trim());
      if (m != null &&
          'Phase ${int.parse(m.group(1)!)}' == b.tag &&
          m.group(2)!.trim().isNotEmpty) {
        b.title = cap(m.group(2)!.trim());
        break;
      }
    }
  }
  return blocks;
}

/// Splits "• a • b", "- a - b" or multi-line text into separate ideas.
/// Port of splitIdeas() in pdf-kit.ts (the "Make it harder" lines).
List<String> splitIdeas(String text) {
  final t = text.trim();
  if (t.isEmpty) return const [];
  var parts = t.split(RegExp(r'\n+|\s*•\s*'));
  if (RegExp(r'^[-–]\s').hasMatch(t)) {
    parts = [for (final p in parts) ...p.split(RegExp(r'(?:^|\s)[-–]\s+'))];
  }
  return [
    for (final p in parts)
      if (p.replaceFirst(RegExp(r'^\s*(?:[-–*]|\d+[.)])\s*'), '').trim()
          case final s when s.isNotEmpty)
        s
  ];
}

/// Splits text into its non-empty lines (Setup, Teaching points).
List<String> textLines(String text) => [
      for (final l in text.split('\n'))
        if (l.trim().isNotEmpty) l.trim()
    ];

/// Plural label for a kind, as the stage sections are headed.
String kindSectionLabel(GameKind k) => switch (k) {
      GameKind.video => 'Videos',
      GameKind.warmup => 'Warmups',
      GameKind.drill => 'Drills',
      GameKind.game => 'Games',
      GameKind.skill => 'Skills',
    };

/// Groups [games] into the stage sections, in the page's order
/// (Videos, Warmups, Drills, Games, Skills). A game can sit in more than one
/// section when it has several types, as on the web page.
Map<GameKind, List<V3Game>> groupByKind(Iterable<V3Game> games) {
  final out = {
    GameKind.video: <V3Game>[],
    GameKind.warmup: <V3Game>[],
    GameKind.drill: <V3Game>[],
    GameKind.game: <V3Game>[],
    GameKind.skill: <V3Game>[],
  };
  for (final g in games) {
    if (g.isVideo) out[GameKind.video]!.add(g);
    if (g.isWarmup) out[GameKind.warmup]!.add(g);
    if (g.isDrill) out[GameKind.drill]!.add(g);
    if (g.isPlainGame) out[GameKind.game]!.add(g);
    if (g.isSkill) out[GameKind.skill]!.add(g);
  }
  return out;
}

/// The text shown in the delete confirm.
String deleteGameText(V3Game g) =>
    '"${g.name}" will be removed for everyone, including from anyone\'s '
    'favourites. Saved session plans keep their copy. This can\'t be undone.';
