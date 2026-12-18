import 'dart:async';
import 'dart:io';
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:coach_smart_v2/v3/pitches/v3_pitch_api.dart';
import 'package:coach_smart_v2/v3/pitches/v3_pitch_controller.dart';
import 'package:coach_smart_v2/v3/pitches/v3_pitch_models.dart';
import 'package:coach_smart_v2/v3/pitches/v3_pitches_page.dart';
import 'package:coach_smart_v2/v3/pitches/v3_pitch_theme.dart';
import 'package:coach_smart_v2/v3/pitches/v3_pitch_board.dart';
import 'package:coach_smart_v2/v3/pitches/v3_pitch_sheets.dart';

// Saturday 21 November 2026, a week from the club's own sheet.
final _today = DateTime(2026, 11, 21);

List<Map<String, dynamic>> _hourly(int day, int from, int to,
        [int each = 60]) =>
    [
      for (var m = from * 60; m + each <= to * 60; m += each)
        {
          'weekday': day,
          'opens':
              '${(m ~/ 60).toString().padLeft(2, '0')}:${(m % 60).toString().padLeft(2, '0')}',
          'closes':
              '${((m + each) ~/ 60).toString().padLeft(2, '0')}:${((m + each) % 60).toString().padLeft(2, '0')}'
        }
    ];

Map<String, dynamic> _pitch(int id, String name, String venue,
        {String surface = 'grass',
        int split = 1,
        bool lights = false,
        List<Map<String, dynamic>> hours = const []}) =>
    {
      'pitch_id': id,
      'venue_id': venue.hashCode,
      'venue': venue,
      'name': name,
      'surface': surface,
      'split': split,
      'floodlit': lights,
      'hours': hours,
    };

Map<String, dynamic> _b(int id, int pitch, String from, String to, String title,
        {int part = 15,
        String kind = 'training',
        String code = 'Football',
        int? group,
        bool female = false}) =>
    {
      'booking_id': id,
      'pitch_id': pitch,
      'part': part,
      'starts_at': '2026-11-21T$from:00',
      'ends_at': '2026-11-21T$to:00',
      'kind': kind,
      'title': title,
      'status': 'confirmed',
      'code': code,
      'female': female,
      'group_id': group,
    };

Map<String, dynamic> sampleBoard() => {
      'durations': {'u12': 50, 'u16': 60, 'adult': 90, 'training': 60},
      'pitches': [
        _pitch(1, 'Clubhouse Astro', 'Clubhouse',
            surface: 'astro',
            split: 2,
            lights: true,
            hours: [
              for (var d = 1; d <= 5; d++) ..._hourly(d, 17, 21, 50),
              ..._hourly(6, 9, 17),
              ..._hourly(7, 9, 17),
            ]),
        _pitch(2, 'DCC Astro', 'Alfie Byrne Rd', surface: 'astro', hours: [
          {'weekday': 6, 'opens': '09:00', 'closes': '11:00'},
          {'weekday': 6, 'opens': '13:00', 'closes': '14:20'},
          {'weekday': 6, 'opens': '14:20', 'closes': '15:40'},
        ]),
        _pitch(3, 'Pitch 19', "St Anne's", hours: [
          {'weekday': 6, 'opens': '10:00', 'closes': '11:00'},
          {'weekday': 6, 'opens': '12:00', 'closes': '13:30'},
          {'weekday': 6, 'opens': '14:15', 'closes': '15:15'},
          {'weekday': 7, 'opens': '10:00', 'closes': '11:00'},
          {'weekday': 7, 'opens': '11:00', 'closes': '12:15'},
          {'weekday': 7, 'opens': '13:30', 'closes': '15:45'},
        ]),
        _pitch(4, 'Pitch 21', "St Anne's", hours: [
          {'weekday': 6, 'opens': '10:00', 'closes': '11:00'},
          {'weekday': 6, 'opens': '11:00', 'closes': '12:15'},
          {'weekday': 6, 'opens': '12:15', 'closes': '13:30'},
          {'weekday': 6, 'opens': '14:45', 'closes': '16:15'},
        ]),
        _pitch(5, 'Pitch 23', "St Anne's", split: 2, hours: [
          {'weekday': 6, 'opens': '08:00', 'closes': '10:00'},
          {'weekday': 6, 'opens': '11:00', 'closes': '12:00'},
          {'weekday': 6, 'opens': '12:30', 'closes': '14:00'},
          {'weekday': 6, 'opens': '17:00', 'closes': '18:00'},
        ]),
        _pitch(6, 'Pitch 30', "St Anne's", hours: [
          {'weekday': 6, 'opens': '09:30', 'closes': '11:00'},
        ]),
        _pitch(7, 'Pitch 34', "St Anne's", lights: true, hours: [
          {'weekday': 6, 'opens': '09:00', 'closes': '10:45'},
          {'weekday': 6, 'opens': '11:30', 'closes': '13:45'},
          {'weekday': 6, 'opens': '14:30', 'closes': '16:45'},
          {'weekday': 7, 'opens': '10:00', 'closes': '12:15'},
          {'weekday': 7, 'opens': '12:15', 'closes': '14:30'},
        ]),
      ],
      'closures': [
        {
          'closure_id': 1,
          'pitch_id': 4,
          'starts_on': '2026-11-21',
          'ends_on': '2026-11-22',
          'reason': 'Waterlogged'
        }
      ],
      'bookings': [
        _b(1, 1, '09:00', '10:00', '', group: 1),
        _b(2, 1, '10:00', '11:00', '', group: 1),
        _b(3, 1, '11:00', '12:00', '', group: 2),
        _b(4, 1, '14:00', '15:00', '', group: 3),
        _b(5, 2, '09:00', '11:00', 'U12 B v St Sylvesters', kind: 'match'),
        _b(6, 2, '13:00', '14:20', 'U9/10 Boys'),
        _b(7, 3, '12:00', '13:30', '', group: 5, female: true),
        _b(8, 4, '11:00', '12:15', '',
            group: 4, kind: 'match', code: 'Hurling'),
        _b(9, 5, '12:30', '14:00', 'U12 Girls v Naomh Barróg',
            kind: 'match', female: true),
        _b(10, 5, '17:00', '18:00', '', group: 6, part: 3),
        _b(11, 5, '17:00', '18:00', '',
            group: 7, part: 3, code: 'Hurling', kind: 'other'),
        _b(12, 7, '09:00', '10:45', '', group: 1),
      ],
      'booking_groups': {},
      'events': [
        {
          'event_id': 50,
          'team_id': 8,
          'team_name': 'Clontarf Boys 2012',
          'title': 'Match',
          'opposition': 'Raheny',
          'home_away': 'Home',
          'location': 'TBC',
          'type': 'Match',
          'code': 'Football',
          'starts_at': '2026-11-21T14:00:00',
        },
        {
          'event_id': 51,
          'team_id': 9,
          'team_name': 'Clontarf Girls 2015',
          'title': 'Training',
          'location': 'P34',
          'type': 'Training',
          'code': 'Football',
          'female': true,
          'starts_at': '2026-11-21T14:30:00',
          'matched_pitch_id': 7,
        },
        {
          // S&C in the gym: never needs a pitch.
          'event_id': 52,
          'team_id': 8,
          'team_name': 'Clontarf Boys 2012',
          'title': 'S&C',
          'location': 'Clubhouse',
          'type': 'Other',
          'code': 'S&C',
          'starts_at': '2026-11-21T10:00:00',
        },
      ],
      'fixtures': [
        {
          'game_id': 86376,
          'code': 'Camogie',
          'age': 'U21',
          'comp': 'U21 Division 2 Championship',
          'home': 'Clontarf',
          'away': 'Fingallians',
          'venue': 'Clontarf',
          'starts_at': '2026-11-22T10:30:00',
        }
      ],
      'teams': [
        {'team_id': 8, 'team_name': 'Clontarf Boys 2012'},
        {'team_id': 9, 'team_name': 'Clontarf Girls 2015', 'female': true},
      ],
      'groups': [
        {
          'group_id': 1,
          'name': 'Nursery',
          'code': 'Football',
          'sessions': 0,
          'booked': 3
        },
        {
          'group_id': 2,
          'name': 'U8 Boys',
          'code': 'Football',
          'sessions': 2,
          'booked': 2
        },
        {
          'group_id': 3,
          'name': 'U13 Boys',
          'code': 'Football',
          'team_id': 7,
          'team_name': 'Clontarf Boys 2013',
          'sessions': 2,
          'booked': 2
        },
        {
          'group_id': 4,
          'name': 'U12 Boys',
          'code': 'Hurling',
          'sessions': 2,
          'booked': 2
        },
        {
          'group_id': 5,
          'name': 'Minor Girls',
          'code': 'Ladies Football',
          'sessions': 2,
          'booked': 1
        },
        {
          'group_id': 6,
          'name': 'U10 Girls',
          'code': 'Ladies Football',
          'sessions': 2,
          'booked': 2
        },
        {
          'group_id': 7,
          'name': 'U10 Hurling',
          'code': 'Hurling',
          'sessions': 2,
          'booked': 2
        },
        {
          'group_id': 8,
          'name': 'U14 Boys',
          'code': 'Football',
          'team_id': 8,
          'team_name': 'Clontarf Boys 2012',
          'sessions': 2,
          'booked': 1
        },
        {
          'group_id': 9,
          'name': 'All Stars',
          'code': 'Other',
          'sessions': 1,
          'booked': 0
        },
      ],
      'week': {'published_at': '2026-11-20T18:05:00Z', 'changed': true},
    };

Map<String, dynamic> boardWithGroups() {
  final b = sampleBoard();
  b['throw_ins'] = {'5': '2026-11-21T09:30:00'};
  b['booking_groups'] = {
    for (final x in b['bookings'] as List)
      if ((x as Map)['group_id'] != null) '${x['booking_id']}': x['group_id']
  };
  // DCC has no slot on Saturday lunchtime or evening.
  b['blocks'] = [
    {
      'pitch_id': 2,
      'weekday': 6,
      'opens': '11:00',
      'closes': '13:00',
      'reason': 'No slot'
    },
    {
      'pitch_id': 2,
      'weekday': 6,
      'opens': '17:00',
      'closes': '22:00',
      'reason': 'No slot'
    },
  ];
  return b;
}

/// Holds every save until [release] is called.
class SlowPitchApi extends FakePitchApi {
  final _gate = Completer<void>();
  void release() => _gate.complete();
  @override
  Future<int?> saveBooking(int clubId, Map<String, dynamic> booking) async {
    await _gate.future;
    return super.saveBooking(clubId, booking);
  }
}

class FakePitchApi extends PitchApi {
  final emailed = <List<Map<String, dynamic>>>[];
  @override
  Future<String> emailCheck(
      int clubId, DateTime monday, List<Map<String, dynamic>> issues) async {
    emailed.add(issues);
    return 'admin@club.ie';
  }

  FakePitchApi({this.officer = true, this.loggedIn = true});
  final bool officer;
  bool loggedIn;
  @override
  bool get signedIn => loggedIn;
  @override
  Future<String?> signIn(String email, String password) async {
    if (password != 'secret') return 'Incorrect password. Please try again.';
    loggedIn = true;
    return null;
  }

  @override
  Future<PitchClub?> brand(int clubId) async => clontarf;
  final saved = <Map<String, dynamic>>[];

  static const clontarf = PitchClub(
      clubId: 1,
      name: 'Clontarf GAA',
      primary: '#e61e28',
      secondary: '#ffffff',
      third: '#0357a3');

  @override
  Future<List<PitchClub>> clubs() async => officer ? [clontarf] : [];
  @override
  Future<List<PitchClub>> memberClubs() async => [clontarf];
  @override
  Future<int> rollWeek(int clubId, DateTime monday) async => 0;
  @override
  Future<PitchBoard> board(int clubId, DateTime from, DateTime to) async =>
      PitchBoard.fromJson(boardWithGroups());
  @override
  Future<int?> saveBooking(int clubId, Map<String, dynamic> booking) async {
    saved.add(booking);
    return 900 + saved.length;
  }

  final repeats = <Map<String, dynamic>>[];
  @override
  Future<void> setRepeat(int clubId, int bookingId,
          {required bool weekly, DateTime? until, int every = 1}) async =>
      repeats.add(
          {'id': bookingId, 'weekly': weekly, 'until': until, 'every': every});
  @override
  Future<Map?> clubHome(int clubId) async => {
        'club': {
          'club_name': 'Clontarf GAA',
          'primary_colour': '#e61e28',
          'secondary_colour': '#ffffff',
        },
        'me': {'first_name': 'Ken'},
        'tiles': {
          'dashboard': {},
          'pitches': {'unread': 1},
          'newsletter': {'title': 'An Tarbh Times', 'status': 'built'},
          'messages': {},
          'sponsors': {},
          'officers': {},
          'spend': {'claims': 2, 'gear': 1},
          'lotto': {'lotto_id': 1},
        },
      };
  List<Map> later = [];
  @override
  Future<List<Map>> futureClashes(
          int clubId, int pitchId, int part, DateTime start, DateTime end,
          {int? bookingId, int? groupId}) async =>
      later;
  final filled = <Map<String, dynamic>>[];
  Set<int> autos = {};
  @override
  Future<Map<int, GroupHome>> groupHomes(int clubId) async =>
      {8: const GroupHome(3, day: 6, time: 11 * 60)};
  @override
  Future<Set<int>> autoIds(int clubId, DateTime monday) async => autos;
  @override
  Future<Map> autofill(int clubId, List<Map<String, dynamic>> items) async {
    filled.addAll(items);
    autos = {9};
    return {'added': items.length, 'skipped': 0};
  }

  final costs = <int, double?>{};
  @override
  Future<Map> insights(int clubId, DateTime from, DateTime to) async {
    final weeks = <Map>[];
    for (var w = 0; w < 4; w++) {
      final wk =
          DateTime(2026, 11, 2 + w * 7).toIso8601String().substring(0, 10);
      weeks.addAll([
        {
          'week': wk,
          'pitch_id': 1,
          'held': 3210,
          'booked': 1500 + w * 120,
          'closed': 0
        },
        {
          'week': wk,
          'pitch_id': 2,
          'held': 2400,
          'booked': 900 + w * 60,
          'closed': w == 2 ? 600 : 0
        },
        {
          'week': wk,
          'pitch_id': 3,
          'held': 1800,
          'booked': 600,
          'closed': w == 1 ? 1800 : 0
        },
        {
          'week': wk,
          'pitch_id': 7,
          'held': 600,
          'booked': 240 + w * 30,
          'closed': 0
        },
      ]);
    }
    return {
      'pitches': [
        {
          'pitch_id': 1,
          'name': 'Clubhouse Astro',
          'surface': 'astro',
          'venue': 'Clubhouse',
          'rented': false
        },
        {
          'pitch_id': 2,
          'name': 'Main pitch',
          'surface': 'grass',
          'venue': 'Clubhouse',
          'rented': false
        },
        {
          'pitch_id': 3,
          'name': 'P19',
          'surface': 'grass',
          'venue': "St Anne's",
          'rented': true,
          'cost': costs[3] ?? 25
        },
        {
          'pitch_id': 7,
          'name': 'DCC Astro',
          'surface': 'astro',
          'venue': 'DCC',
          'rented': true,
          'cost': costs[7]
        },
      ],
      'weeks': weeks,
      'heat': [
        for (var d = 1; d <= 7; d++)
          for (var h = 9; h <= 21; h++)
            if ((d <= 4 && h >= 18) || (d >= 6 && h <= 13))
              {'dow': d, 'hour': h, 'mins': 30 + ((d * h) % 4) * 60}
      ],
      'closures': [
        {
          'pitch_id': 3,
          'starts_on': '2026-11-09',
          'ends_on': '2026-11-15',
          'reason': 'Waterlogged',
          'days': 7,
          'still_on': 2
        },
        {
          'pitch_id': 2,
          'starts_on': '2026-11-21',
          'ends_on': '2026-11-21',
          'reason': '',
          'days': 1,
          'still_on': 0
        },
      ],
      'kinds': {
        'matches': 14,
        'training_min': 5400,
        'training': 72,
        'other': 3
      },
      'groups': [
        {
          'group_id': 1,
          'name': 'U10 Boys',
          'target': 2,
          'sessions': 8,
          'mins': 480
        },
        {
          'group_id': 2,
          'name': 'U12 Girls',
          'target': 2,
          'sessions': 5,
          'mins': 300
        },
        {
          'group_id': 3,
          'name': 'Minor Hurling',
          'target': 0,
          'sessions': 6,
          'mins': 450
        },
      ],
    };
  }

  @override
  Future<void> saveCost(int clubId, int pitchId, double? cost) async =>
      costs[pitchId] = cost;

  final closedGroups = <int>[];
  @override
  Future<List<ClosureGroup>> closureGroups(int clubId) async => const [
        ClosureGroup(
            groupId: 1, name: "St Anne's (DCC)", pitchIds: [3, 4, 5, 6])
      ];
  @override
  Future<void> closeGroup(int clubId, int groupId, DateTime from, DateTime to,
          String reason) async =>
      closedGroups.add(groupId);

  final savedPitches = <Map<String, dynamic>>[];
  final savedBlocks = <int, List<PitchBlock>>{};
  @override
  Future<PitchSetup> setup(int clubId) async => PitchSetup.fromJson({
        'venues': [
          {'venue_id': 1, 'name': 'All', 'pitches': sampleBoard()['pitches']}
        ]
      });
  @override
  Future<List<(int, PitchBlock)>> blocks(int clubId) async =>
      PitchBoard.fromJson(boardWithGroups()).blocks;
  @override
  Future<void> savePitch(int clubId, Map<String, dynamic> pitch) async =>
      savedPitches.add(pitch);
  @override
  Future<void> saveBlocks(int clubId, int pitchId, List<PitchBlock> b) async =>
      savedBlocks[pitchId] = b;
  bool changesSeen = false;
  @override
  Future<Map> fixtureChanges(int clubId) async => {
        'unread': changesSeen ? 0 : 1,
        'alerts': [
          {
            'kind': 'moved',
            'title': 'U16 Football: Naomh Barrog v Clontarf',
            'detail': 'Moved from Sat 21 Nov 13:00 to Sat 21 Nov 14:30',
            'new_start': '2026-11-21T14:30:00',
            'unread': !changesSeen,
            'created_at': DateTime.now()
                .subtract(const Duration(hours: 2))
                .toUtc()
                .toIso8601String(),
          }
        ],
      };
  @override
  Future<void> fixtureChangesSeen(int clubId) async => changesSeen = true;
  @override
  Future<Map> fixturesWeek(int clubId, DateTime monday) async => {
        'official': [
          {
            'game_id': 86467,
            'code': 'Camogie',
            'age': 'U21',
            'comp': 'Camogie U21 Division 2 Championship',
            'home': 'Clontarf',
            'away': 'Fingallians',
            'is_home': true,
            'venue': 'Clontarf',
            'referee': 'R Somerfield',
            'status': 'fixture',
            'note': '',
            'starts_at': '2026-11-17T20:00:00',
            'booking': {
              'booking_id': 9,
              'pitch': 'Pitch 34',
              'status': 'confirmed',
              'starts_at': '2026-11-17T20:00:00'
            },
          },
          {
            'game_id': 86447,
            'code': 'Football',
            'age': 'U16',
            'comp': 'U16 Football B Shield',
            'home': 'Naomh Barrog',
            'away': 'Clontarf',
            'is_home': false,
            'venue': 'St Annes 14',
            'referee': 'D Harrington',
            'status': 'fixture',
            'note': 'Final .. ET if req.',
            'changes': [
              {
                'kind': 'moved',
                'detail': 'Moved from Sat 21 Nov 13:00 to Sat 21 Nov 14:30'
              }
            ],
            'starts_at': '2026-11-21T14:30:00',
          },
          {
            'game_id': 86500,
            'code': 'Football',
            'age': 'U14',
            'comp': 'U14 Football Division 3',
            'home': 'Clontarf',
            'away': 'Raheny',
            'is_home': true,
            'venue': 'TBC',
            'status': 'fixture',
            'starts_at': '2026-11-21T14:00:00',
            'event': {'event_id': 50, 'team_name': 'Clontarf Boys 2012'},
          },
        ],
        'unofficial': [
          {
            'event_id': 1779,
            'team_name': 'Clontarf Girls 2018',
            'female': true,
            'code': 'Football',
            'opposition': "St Vincent's",
            'location': "Pitch 30, St Anne's Park",
            'starts_at': '2026-11-22T09:30:00',
            'booking': {
              'booking_id': 3,
              'pitch': 'Pitch 30',
              'status': 'confirmed',
              'starts_at': '2026-11-22T09:30:00'
            },
          },
          {
            'event_id': 9001,
            'team_name': 'Clontarf Girls 2013',
            'female': true,
            'code': 'Football',
            'opposition': 'T1 / T3 Vincents Away. T2 TBC',
            'location': "Vincent's",
            'starts_at': '2026-11-21T13:45:00',
          },
          {
            'event_id': 1777,
            'team_name': 'Clontarf Girls 2012',
            'female': true,
            'code': 'Football',
            'opposition': 'Sylvesters',
            'home_away': 'Away',
            'location': 'Broomfield',
            'starts_at': '2026-11-20T19:30:00',
          },
        ],
      };

  @override
  Future<Map> publishedWeek(int clubId, DateTime monday) async {
    final b = boardWithGroups();
    final names = {
      for (final g in b['groups'] as List) (g as Map)['group_id']: g['name']
    };
    final teams = {
      for (final g in b['groups'] as List) (g as Map)['group_id']: g['team_id']
    };
    return {
      'published_at': '2026-11-20T18:05:00Z',
      'pitches': b['pitches'],
      'closures': b['closures'],
      'my_teams': [7],
      'hours': [
        for (final p in b['pitches'] as List)
          for (final h in ((p as Map)['hours'] as List? ?? const []))
            {...(h as Map), 'pitch_id': p['pitch_id']}
      ],
      'blocks': b['blocks'],
      'bookings': [
        for (final x in b['bookings'] as List)
          {
            ...(x as Map),
            'team_id': teams[x['group_id']],
            'name': names[x['group_id']] ??
                (x['title'] == '' ? 'Training' : x['title']),
          }
      ],
    };
  }
}

Future<void> _loadFonts() async {
  final dir = Platform.environment['SHOT_FONTS'];
  if (dir == null) return;
  for (final f in Directory(dir).listSync().whereType<File>()) {
    if (!f.path.endsWith('.ttf') && !f.path.endsWith('.otf')) continue;
    final name = f.uri.pathSegments.last.split('.').first;
    final family = name == 'MaterialIcons-Regular' ? 'MaterialIcons' : name;
    final loader = FontLoader(family)
      ..addFont(Future.value(ByteData.view(f.readAsBytesSync().buffer)));
    await loader.load();
  }
}

Future<void> _pump(WidgetTester t, Size size, FakePitchApi api,
    {String? look}) async {
  t.view.physicalSize = size * 2;
  t.view.devicePixelRatio = 2;
  addTearDown(t.view.reset);
  await t.pumpWidget(MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark(),
      home: RepaintBoundary(
          child: V3PitchesPage(
              clubId: 1, api: api, today: _today, look: look ?? 'club'))));
  await t.pumpAndSettle();
}

/// The planner opens on Fixtures; most tests start from the day board.
Future<void> _pumpBoard(WidgetTester t, Size size, FakePitchApi api,
    {bool week = false}) async {
  await _pump(t, size, api);
  final day = find.text(size.width >= 1000 ? 'Day board' : 'Day');
  if (day.evaluate().isNotEmpty) {
    await t.tap(day.first);
    await t.pumpAndSettle();
  }
  // The laptop board opens on Week; most tests want the day.
  if (size.width >= 1000 && !week) {
    await t.tap(find.text('Day').first);
    await t.pumpAndSettle();
  }
}

Future<void> _shot(WidgetTester t, String name, {bool whole = false}) async {
  final dir = Platform.environment['SHOTS'];
  if (dir == null) return;
  await t.runAsync(() async {
    if (whole) {
      // The whole screen, so an open dialog is in the picture too.
      final view = t.binding.renderViews.first;
      final layer = view.debugLayer! as OffsetLayer;
      final img = await layer.toImage(Offset.zero & t.view.physicalSize);
      final png = await img.toByteData(format: ImageByteFormat.png);
      File('$dir/$name.png').writeAsBytesSync(png!.buffer.asUint8List());
      return;
    }
    final ro = t.firstRenderObject<RenderRepaintBoundary>(
        find.byType(RepaintBoundary).first);
    final img = await ro.toImage(pixelRatio: 2);
    final png = await img.toByteData(format: ImageByteFormat.png);
    File('$dir/$name.png').writeAsBytesSync(png!.buffer.asUint8List());
  });
}

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await _loadFonts();
  });

  group('rules', () {
    test('age-group names from birth-year teams', () {
      expect(
          groupName('Clontarf Boys 2012',
              season: 2026, clubName: 'Clontarf GAA'),
          'U14 Boys');
      expect(groupName('Clontarf Senior Footballers', clubName: 'Clontarf GAA'),
          'Senior Footballers');
      expect(ageOf('U21'), 21);
      expect(ageOf('Minor'), 18);
    });

    test('club accent: a clear club colour that reads on the white page', () {
      expect(pickAccent(['#e61e28', '#ffffff']), const Color(0xFFE61E28));
      // On white the club's main colour usually reads; a pale one is skipped.
      expect(pickAccent(['#1e3f94', '#f04e23']), const Color(0xFF1E3F94));
      expect(pickAccent(['#6e1a2a', '#e8b230']), const Color(0xFF6E1A2A));
      expect(pickAccent(['#ffe600', '#1e3f94']), const Color(0xFF1E3F94));
      // Nothing usable: CoachSmart green.
      expect(pickAccent(['#ffffff', '#000000']), const Color(0xFF3F7D0B));
    });

    test('shareable pitches: training shares, else flagged; match clashes', () {
      Map<String, dynamic> board(bool share, String kind2) => {
            ...sampleBoard(),
            'bookings': [
              _b(1, 1, '17:00', '18:00', 'A'),
              _b(2, 1, '17:00', '18:00', 'B', kind: kind2),
            ],
            'shareable': {'1': share},
          };
      final day = DateTime(2026, 11, 21);
      final shared = PitchBoard.fromJson(board(true, 'training'));
      expect(shared.clashesOn(day), isEmpty);
      expect(shared.sharedIds(day), {1, 2});
      expect(shared.doubledOn(day), isEmpty);
      final notShared = PitchBoard.fromJson(board(false, 'training'));
      expect(notShared.clashesOn(day), isEmpty);
      expect(notShared.doubledIds(day), {1, 2});
      final match = PitchBoard.fromJson(board(true, 'match'));
      expect(match.clashesOn(day).length, 1);
      expect(match.sharedIds(day), isEmpty);
    });

    test('clashes need the same part of a pitch at the same time', () {
      final b = PitchBoard.fromJson(boardWithGroups());
      final c = b.clashesOn(_today);
      expect(c.length, 1);
      expect({c.first.$1.bookingId, c.first.$2.bookingId}, {10, 11});
      // Two training sessions may share a space; a match never shares
      // (Ken 2026-12-18).
      Booking at(int id, String kind) => Booking(
          bookingId: id,
          start: _today,
          end: _today.add(const Duration(hours: 1)),
          kind: kind,
          pitchId: 1);
      expect(at(1, 'training').canShareWith(at(2, 'training')), isTrue);
      expect(at(1, 'training').canShareWith(at(2, 'match')), isFalse);
      // Left half and right half do not clash.
      final l = Booking(
          bookingId: 1,
          start: _today,
          end: _today.add(const Duration(hours: 1)),
          part: PitchPart.left);
      final r = Booking(
          bookingId: 2,
          start: _today,
          end: _today.add(const Duration(hours: 1)),
          part: PitchPart.right);
      expect(l.overlaps(r), isFalse);
    });

    test('free places use the slots the club holds and skip closed pitches',
        () {
      final b = PitchBoard.fromJson(boardWithGroups());
      final at = DateTime(2026, 11, 21, 12, 0);
      final opts = b.optionsFor(at, 60);
      final names = opts.map((o) => o.pitch.name).toList();
      expect(names, contains('Clubhouse Astro'));
      expect(names, isNot(contains('Pitch 30'))); // closed
      // Minor Girls has Pitch 19 at 12:00, so only its later slot is offered.
      final p19 = opts.firstWhere((o) => o.pitch.name == 'Pitch 19');
      expect(p19.exact, isFalse);
      expect(timeOf(p19.start), '14:15');
      final astro = opts.firstWhere((o) => o.pitch.name == 'Clubhouse Astro');
      expect(astro.exact, isTrue);
      expect(timeOf(astro.start), '12:00');
    });

    test('an event is not shown again when its team has a booking that day',
        () {
      final j = boardWithGroups();
      final day = DateTime(2026, 11, 21);
      expect(PitchBoard.fromJson(j).matchedOn(day).map((e) => e.eventId),
          contains(51));
      (j['bookings'] as List).add({
        'booking_id': 99,
        'pitch_id': 7,
        'part': 15,
        'starts_at': '2026-11-21T15:00:00',
        'ends_at': '2026-11-21T16:00:00',
        'kind': 'training',
        'status': 'confirmed',
        'team_id': 9,
      });
      expect(PitchBoard.fromJson(j).matchedOn(day).map((e) => e.eventId),
          isNot(contains(51)));
    });

    test('a dropped booking moves on the board before the save returns',
        () async {
      final api = SlowPitchApi();
      final c = PitchController(FakePitchApi.clontarf, api: api, today: _today);
      await c.load();
      final b = c.board!.bookings.firstWhere((x) => x.bookingId == 10);
      final to = DateTime(2026, 11, 21, 19);
      final done = c.moveBooking(
          b, 1, PitchPart.full, to, to.add(const Duration(hours: 1)));
      final now = c.board!.bookings.firstWhere((x) => x.bookingId == 10);
      expect(now.start, to);
      expect(now.pitchId, 1);
      expect(api.saved, isEmpty);
      api.release();
      expect(await done, isNull);
      expect(api.saved.single['booking_id'], 10);
    });

    test('slot lookup', () {
      final p = PitchBoard.fromJson(sampleBoard()).pitches.first;
      expect(p.slotAt(1, 17 * 60 + 55)?.label, '17:50–18:40');
      expect(p.slotAt(1, 16 * 60), isNull);
    });

    test('inbox: unplaced events and fixtures, not matched ones', () {
      final b = PitchBoard.fromJson(boardWithGroups());
      final items = b.inbox(clubName: 'Clontarf GAA', season: 2026);
      expect(items.map((i) => i.title),
          ['U14 Boys v Raheny', 'U21 Camogie v Fingallians']);
    });
  });

  testWidgets('publish: check for problems first (rules, no AI)', (t) async {
    final api = FakePitchApi();
    await _pumpBoard(t, const Size(1440, 900), api);
    await t.tap(find.text('Publish changes'));
    await t.pumpAndSettle();
    expect(find.text('Check for problems first?'), findsOneWidget);
    await t.tap(find.text('Check'));
    await t.pumpAndSettle();
    expect(find.textContaining('to look at'), findsOneWidget);
    expect(find.text('Email me this list'), findsOneWidget);
    expect(find.text('Publish anyway'), findsOneWidget);
    expect(find.textContaining('has no pitch yet'), findsWidgets);
    await _shot(t, 'pp-publish-check', whole: true);
    await t.tap(find.text('Email me this list'));
    await t.pumpAndSettle();
    expect(api.emailed.single, isNotEmpty);
    expect(api.emailed.single.any((i) => '${i['text']}'.contains('session')),
        isFalse);
    expect(find.textContaining('Emailed to admin@club.ie'), findsOneWidget);
    await t.tap(find.text('Close'));
    await t.pumpAndSettle();
    expect(find.textContaining('to look at'), findsNothing);
  });

  testWidgets('laptop: day board with inbox, groups, clash and closed pitch',
      (t) async {
    final api = FakePitchApi();
    await _pumpBoard(t, const Size(1440, 900), api);
    // The fixtures and groups panel is tucked in until its tab is tapped.
    expect(find.text('U14 Boys v Raheny').hitTestable(), findsNothing);
    await _shot(t, 'pp-board-panel-in');
    await t.tap(find.text('Needs a pitch · Groups'));
    await t.pumpAndSettle();
    expect(find.text('Saturday 21 November'), findsOneWidget);
    expect(find.text('Clubhouse Astro'), findsWidgets);
    expect(find.text('U14 Boys v Raheny'), findsOneWidget);
    expect(find.text('Closed'), findsOneWidget);
    // Only times marked unavailable are shaded, not every gap.
    expect(find.text('Unavailable'), findsWidgets);
    expect(find.text('Publish changes'), findsOneWidget);
    expect(find.textContaining('1 clash'), findsOneWidget);
    await _shot(t, 'pp-board');

    await t.tap(find.text('U14 Boys v Raheny'));
    await t.pumpAndSettle();
    expect(find.text('Free pitches'), findsOneWidget);
    // Picking another pitch moves the tick and the button to it.
    final second = find
        .descendant(
            of: find.byType(Dialog), matching: find.textContaining('Pitch'))
        .evaluate()
        .map((e) => (e.widget as Text).data ?? '')
        .firstWhere((s) => RegExp(r'^Pitch \w+$').hasMatch(s));
    await t.tap(find.text(second).last);
    await t.pumpAndSettle();
    expect(find.text('Place on $second'), findsOneWidget);
    expect(find.byIcon(Icons.check_circle), findsOneWidget);
    // It can be moved to another day or time to find a free pitch.
    await t.tap(find.text('Sun 22'));
    await t.pumpAndSettle();
    expect(find.textContaining('Booking it for Sun'), findsOneWidget);
    await _shot(t, 'pp-place');
  });

  testWidgets('laptop: week view shows one pitch over seven days', (t) async {
    // The board opens on Week, on the first pitch (Clubhouse Astro).
    await _pumpBoard(t, const Size(1440, 900), FakePitchApi(), week: true);
    for (final d in ['Mon 16', 'Tue 17', 'Sat 21', 'Sun 22']) {
      expect(find.text(d), findsOneWidget);
    }
    expect(find.text('Nursery'), findsWidgets);
    await _shot(t, 'pp-week');
    // A day heading opens that day on the day board.
    await t.tap(find.text('Mon 16'));
    await t.pumpAndSettle();
    expect(find.text('Monday 16 November'), findsOneWidget);
  });

  test('time outside the slots is Unavailable on every pitch', () {
    final b = PitchBoard.fromJson(boardWithGroups());
    final dcc = b.blocksOn(2, 6);
    String l(PitchBlock x) => '${x.slot.label} ${x.reason}';
    expect(dcc.map(l),
        containsAll(['15:40–17:00 Unavailable', '08:00–09:00 Unavailable']));
    expect(dcc.any((x) => x.slot.opens == 9 * 60), isFalse);
    expect(b.blocksOn(3, 6).map(l), contains('11:00–12:00 Unavailable'));
  });

  testWidgets('laptop: fill fixtures from the home defaults', (t) async {
    final api = FakePitchApi();
    await _pump(t, const Size(1440, 900), api);
    await t.tap(find.text('By day'));
    await t.pumpAndSettle();
    await t.tap(find.text('Fill from defaults'));
    await t.pumpAndSettle();
    // U14 Boys v Raheny goes on its group's pitch at the league time.
    expect(api.filled.length, 1);
    expect(api.filled.first['gaa_game_id'], 86500);
    expect(api.filled.first['event_id'], 50);
    expect(api.filled.first['pitch_id'], 3);
    expect(api.filled.first['starts_at'], startsWith('2026-11-21T14:00'));
    expect(find.text('Auto'), findsOneWidget);
    expect(find.text('Undo fill'), findsOneWidget);
    await _shot(t, 'pp-fill');
  });

  testWidgets('laptop: close a group of pitches at once', (t) async {
    final api = FakePitchApi();
    await _pumpBoard(t, const Size(1440, 900), api);
    await t.tap(find.text('Close a pitch').first);
    await t.pumpAndSettle();
    await t.tap(find.text('Clubhouse Astro').last);
    await t.pumpAndSettle();
    await t.tap(find.text("St Anne's (DCC) (all 4 pitches)").last);
    await t.pumpAndSettle();
    expect(find.text('Pitch 19, Pitch 21, Pitch 23, Pitch 30'), findsOneWidget);
    await _shot(t, 'pp-close-group', whole: true);
    await t.tap(find.text("Close St Anne's (DCC)"));
    await t.pumpAndSettle();
    expect(api.closedGroups, [1]);
  });

  testWidgets('laptop: insights dashboard with rented pitch cost', (t) async {
    final api = FakePitchApi();
    await _pump(t, const Size(1440, 1400), api);
    await t.tap(find.text('Insights').first);
    await t.pumpAndSettle();
    expect(find.text('Utilisation'), findsWidgets);
    expect(find.text('Unused paid slots'), findsOneWidget);
    await _shot(t, 'pp-insights');
  });

  testWidgets('laptop: weekend grass, one look at Saturday and Sunday',
      (t) async {
    await _pump(t, const Size(1440, 1100), FakePitchApi());
    await t.tap(find.text('Grass').first);
    await t.pumpAndSettle();
    expect(find.text('Clubhouse Astro'), findsNothing);
    expect(find.text('Pitch 19'), findsOneWidget);
    expect(find.text('Closed · Waterlogged'), findsNWidgets(2));
    expect(find.text('Free'), findsWidgets);
    // Overlapping bookings are flagged here too.
    expect(find.textContaining(': 1 clash'), findsOneWidget);
    expect(find.text('Clash'), findsNWidgets(2));
    // The panel is tucked in until its tab is tapped.
    expect(find.text('Weekend · needs a pitch'.toUpperCase()).hitTestable(),
        findsNothing);
    await _shot(t, 'pp-grass-closed');
    await t.tap(find.text('Needs a pitch · Groups'));
    await t.pumpAndSettle();
    expect(find.text('Weekend · needs a pitch'.toUpperCase()), findsOneWidget);
    final cards = find.descendant(
        of: find.byType(PitchInbox),
        matching: find.byType(Draggable<PitchDrag>));
    expect(cards, findsWidgets);
    await _shot(t, 'pp-weekend-grass');
    // Drag the first weekend fixture onto a free slot: the place sheet opens.
    final from = t.getCenter(cards.first);
    final to = t.getCenter(find.text('Free').first);
    final g = await t.startGesture(from);
    await t.pump(const Duration(milliseconds: 100));
    await g.moveTo(to);
    await t.pump();
    await g.up();
    await t.pumpAndSettle();
    expect(find.byType(PlaceSheet), findsOneWidget);
    await _shot(t, 'pp-weekend-drop', whole: true);
    await t.tapAt(const Offset(5, 5));
    await t.pumpAndSettle();
    await t.tap(find.text('Free').first);
    await t.pumpAndSettle();
    expect(find.text('Add booking'), findsWidgets);
    Navigator.of(t.element(find.text('Add booking').first)).pop();
    await t.pumpAndSettle();
    // Weekdays: Monday to Friday side by side.
    await t.tap(find.text('Weekdays'));
    await t.pumpAndSettle();
    expect(find.text('WEEKDAYS · NEEDS A PITCH'), findsOneWidget);
    expect(find.textContaining('MON 16 NOV'), findsOneWidget);
    expect(find.textContaining('FRI 20 NOV'), findsOneWidget);
    await _shot(t, 'pp-grass-weekdays');
  });

  testWidgets('phone: weekend grass tab', (t) async {
    await _pump(t, const Size(390, 844), FakePitchApi());
    await t.tap(find.text('Grass'));
    await t.pumpAndSettle();
    expect(find.text('Pitch 19'), findsOneWidget);
    await _shot(t, 'pp-weekend-phone');
  });

  testWidgets('laptop: availability, add a not-available time', (t) async {
    final api = FakePitchApi();
    await _pump(t, const Size(1440, 900), api);
    await t.tap(find.text('Availability').first);
    await t.pumpAndSettle();
    expect(find.text('Astros'), findsOneWidget);
    await t.tap(find.text('DCC Astro').first);
    await t.pumpAndSettle();
    expect(find.text('11:00–13:00 · Unavailable'), findsOneWidget);
    expect(find.text('09:00–11:00'), findsOneWidget);
    await _shot(t, 'pp-availability');
    // Monday: not available 08:00-22:00.
    await t.tap(find.byTooltip('Add a time').first);
    await t.pumpAndSettle();
    await t.tap(find.text('Unavailable').last);
    await t.pumpAndSettle();
    await t.enterText(find.widgetWithText(TextField, 'From'), '08:00');
    await t.enterText(find.widgetWithText(TextField, 'To'), '22:00');
    await t.tap(find.text('Save'));
    await t.pumpAndSettle();
    final saved = api.savedBlocks[2]!;
    expect(saved.length, 3);
    expect(saved.last.slot.weekday, 1);
    expect(saved.last.reason, 'Unavailable');
    expect(api.savedPitches, isEmpty);
  });

  testWidgets('phone: four tabs and the week as a checklist', (t) async {
    await _pump(t, const Size(390, 844), FakePitchApi());
    for (final l in ['To do', 'Day', 'Grass', 'Published']) {
      expect(find.text(l), findsOneWidget);
    }
    expect(find.text('Slots'), findsNothing);
    expect(find.textContaining('Needs a pitch ('), findsOneWidget);
    expect(find.text('Fill them from the usual pitches'), findsOneWidget);
    expect(find.textContaining('Official fixture changes (1)'), findsOneWidget);
    await _shot(t, 'pp-todo-phone');
    await t.scrollUntilVisible(find.text('See all fixtures this week'), 300,
        scrollable: find.byType(Scrollable).last);
    expect(find.text('Publish the week'), findsOneWidget);
    await _shot(t, 'pp-todo-phone-2');
    await t.ensureVisible(find.text('See all fixtures this week'));
    await t.pumpAndSettle();
    await t.tap(find.text('See all fixtures this week'));
    await t.pumpAndSettle();
    expect(find.text('Back to the checklist'), findsOneWidget);
  });

  testWidgets('phone, signed out: the club\'s own sign-in', (t) async {
    final api = FakePitchApi(loggedIn: false);
    await _pump(t, const Size(390, 844), api);
    expect(find.text('Pitch planner'), findsOneWidget);
    expect(find.text('Clontarf GAA'), findsOneWidget);
    await _shot(t, 'pp-signin');
    await t.enterText(find.byType(TextField).at(0), 'admin@club.ie');
    await t.enterText(find.byType(TextField).at(1), 'wrong');
    await t.tap(find.text('Sign in'));
    await t.pumpAndSettle();
    expect(find.text('Incorrect password. Please try again.'), findsOneWidget);
    await t.enterText(find.byType(TextField).at(1), 'secret');
    await t.tap(find.text('Sign in'));
    await t.pumpAndSettle();
    expect(find.text('To do'), findsOneWidget);
    await _shot(t, 'pp-club-phone');
  });

  testWidgets('phone in the app: black CoachSmart look', (t) async {
    await _pump(t, const Size(390, 844), FakePitchApi(), look: 'app');
    expect(PT.dark, isTrue);
    expect(find.textContaining('Needs a pitch ('), findsOneWidget);
    await _shot(t, 'pp-todo-app');
    await t.tap(find.text('Day'));
    await t.pumpAndSettle();
    await _shot(t, 'pp-day-app');
    // A pitch pill shows just that pitch.
    final row = find.byWidgetPredicate(
        (w) => w is Scrollable && w.axisDirection == AxisDirection.right);
    await t.scrollUntilVisible(
        find.descendant(of: row, matching: find.text('Pitch 34')), 200,
        scrollable: row.first);
    await t.tap(find.descendant(of: row, matching: find.text('Pitch 34')));
    await t.pumpAndSettle();
    expect(find.text('Clubhouse Astro'), findsNothing);
    await _shot(t, 'pp-day-pitch-app');
    PT.dark = false;
  });

  testWidgets('laptop: tapping a group shows its sessions', (t) async {
    await _pumpBoard(t, const Size(1440, 900), FakePitchApi());
    await t.tap(find.text('Needs a pitch · Groups'));
    await t.pumpAndSettle();
    final nursery = find
        .descendant(of: find.byType(PitchInbox), matching: find.text('Nursery'))
        .first;
    await t.ensureVisible(nursery);
    await t.pumpAndSettle();
    await t.tap(nursery);
    await t.pumpAndSettle();
    expect(find.text('+ Add a session'), findsOneWidget);
    expect(find.text('Nursery  ×'), findsOneWidget);
    await _shot(t, 'pp-focus');
    await t.tap(find.text('Nursery  ×'));
    await t.pumpAndSettle();
    expect(find.text('+ Add a session'), findsNothing);
  });

  test('pitches on the same ground block each other (23 and 23A)', () {
    final j = sampleBoard();
    final board = PitchBoard.fromJson({
      ...j,
      'pitches': [
        ...(j['pitches'] as List),
        {
          'pitch_id': 9,
          'venue_id': 1,
          'venue': "St Anne's",
          'name': 'Pitch 23A',
          'surface': 'grass',
          'split': 1,
          'hours': [
            {'weekday': 6, 'opens': '17:00', 'closes': '18:00'}
          ],
        }
      ],
      'shared': [
        [5, 9]
      ],
    });
    final p23a = board.pitch(9)!;
    final sat = DateTime(2026, 11, 21);
    final booked23 =
        board.bookingsOn(sat, pitchId: 5).where((b) => b.confirmed);
    expect(booked23, isNotEmpty);
    final b = booked23.first;
    expect(board.sharesWith(5), [9]);
    expect(board.isFree(p23a, b.start, b.end, PitchPart.full), isFalse);
    expect(
        board.isFree(p23a, DateTime(2026, 11, 21, 6), DateTime(2026, 11, 21, 7),
            PitchPart.full),
        isTrue);
  });

  testWidgets('a match booking can start before the throw-in', (t) async {
    await _pumpBoard(t, const Size(1440, 1100), FakePitchApi());
    await t.tap(find.textContaining('St Sylvesters').first);
    await t.pumpAndSettle();
    expect(find.text('Throw-in Sat 09:30 · pitch from'), findsOneWidget);
    await t.tap(find.text('45 min before'));
    await t.pumpAndSettle();
    expect(find.textContaining('08:45–'), findsWidgets);
    await _shot(t, 'pp-throw-in', whole: true);
  });

  testWidgets('training that clashes with a later booking warns first',
      (t) async {
    final api = FakePitchApi()
      ..later = [
        {
          'title': 'U14 Boys v Raheny',
          'pitch': 'Clubhouse Astro',
          'starts_at': '2026-12-12T11:00:00',
          'ends_at': '2026-12-12T12:30:00',
        }
      ];
    await _pumpBoard(t, const Size(1440, 1000), api);
    await t.tap(find.text('U8 Boys').hitTestable().first);
    await t.pumpAndSettle();
    await t.tap(find.text('Save'));
    await t.pumpAndSettle();
    expect(find.text('Clashes in later weeks'), findsOneWidget);
    expect(find.text('U14 Boys v Raheny'), findsWidgets);
    await _shot(t, 'pp-future-clash', whole: true);
    await t.tap(find.text('Pick another slot'));
    await t.pumpAndSettle();
    expect(api.saved, isEmpty);
    await t.tap(find.text('Save'));
    await t.pumpAndSettle();
    await t.tap(find.text('Keep it anyway'));
    await t.pumpAndSettle();
    expect(api.saved, hasLength(1));
  });

  testWidgets('mock-up: grass on weekdays with evening slots', (t) async {
    await _pump(t, const Size(1440, 1100), _WeekdayGrassApi());
    await t.tap(find.text('Grass').first);
    await t.pumpAndSettle();
    await t.tap(find.text('Weekdays'));
    await t.pumpAndSettle();
    expect(find.text('Pitch 35'), findsOneWidget);
    expect(find.text('Free'), findsWidgets);
    await _shot(t, 'pp-grass-weekdays-mock');
  });

  testWidgets('laptop: fixtures, girls and boys like the club sheet',
      (t) async {
    await _pump(t, const Size(1440, 1100), FakePitchApi());
    await t.tap(find.text('Fixtures').first);
    await t.pumpAndSettle();
    await t.tap(find.text('Girls and boys'));
    await t.pumpAndSettle();
    expect(find.text('LADIES / GIRLS'), findsOneWidget);
    expect(find.text('MEN / BOYS'), findsOneWidget);
    expect(find.text('Clontarf v Fingallians'), findsWidgets);
    expect(find.text('OFFICIAL FIXTURES'), findsNothing);
    expect(find.text('Official'), findsWidgets);
    expect(find.text('Unofficial'), findsWidgets);
    expect(find.text('Unassigned'), findsWidgets);
    await t.scrollUntilVisible(find.text('MEN / BOYS'), 200,
        scrollable: find.byType(Scrollable).last);
    await _shot(t, 'pp-fixtures-sheet');
  });

  testWidgets('laptop: fixtures tab, official and unofficial', (t) async {
    await _pump(t, const Size(1440, 900), FakePitchApi());
    await t.tap(find.text('Fixtures').first);
    await t.pumpAndSettle();
    // League changes are folded behind a bar until tapped.
    expect(find.text('1 change to official fixtures · 1 new'), findsOneWidget);
    expect(find.text('Show'), findsOneWidget);
    await t.tap(find.text('1 change to official fixtures · 1 new'));
    await t.pumpAndSettle();
    expect(find.text('Hide'), findsOneWidget);
    await t.tap(find.text('Hide'));
    await t.pumpAndSettle();
    await t.tap(find.text('By day'));
    await t.pumpAndSettle();
    expect(find.text('OFFICIAL FIXTURES'), findsOneWidget);
    expect(find.text('UNOFFICIAL MATCHES'), findsOneWidget);
    expect(find.text('U21 Camogie: Clontarf v Fingallians'), findsOneWidget);
    expect(find.text('Pitch 34 · 20:00'), findsOneWidget);
    expect(find.text('Unassigned'), findsNWidgets(2));
    expect(find.text("U8 Girls v St Vincent's"), findsOneWidget);
    // League changes: listed at the top and flagged on the fixture.
    expect(find.text('⚠ Time changed'), findsOneWidget);
    await _shot(t, 'pp-fixtures');
    // The Unassigned chip opens the place sheet.
    await t.tap(find.text('Unassigned').first);
    await t.pumpAndSettle();
    expect(find.text('Free pitches'), findsOneWidget);
    Navigator.of(t.element(find.text('Free pitches'))).pop();
    await t.pumpAndSettle();
    // So does an unofficial match the board's list doesn't have.
    await t.ensureVisible(find.text('Unassigned').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Unassigned').last);
    await t.pumpAndSettle();
    expect(find.text('Free pitches'), findsOneWidget);
  });

  testWidgets('friendlies: entered by the admin, placed or declined',
      (t) async {
    final api = _FriendlyApi();
    await _pump(t, const Size(1440, 900), api);
    await t.tap(find.text('By day'));
    await t.pumpAndSettle();
    // Away friendly: straight onto Fixtures, no pitch needed.
    expect(find.text('U10 Girls v Naomh Barrog'), findsOneWidget);
    expect(find.text('Away · Kilbarrack'), findsOneWidget);
    // Home friendly: waiting for a pitch.
    expect(find.text('U8 Boys v Raheny'), findsOneWidget);
    await _shot(t, 'pp-friendlies');
    // Adding one.
    await t.tap(find.text('+ Add a friendly'));
    await t.pumpAndSettle();
    expect(find.text('Add a friendly or request'), findsOneWidget);
    await t.tap(find.text('Away friendly'));
    await t.pumpAndSettle();
    expect(find.text('Venue'), findsOneWidget);
    // Group box: type to narrow the list, then pick (Ken 2026-12-18).
    final groupBox = find.descendant(
        of: find.byType(PitchGroupPicker), matching: find.byType(TextField));
    await t.tap(groupBox);
    await t.pumpAndSettle();
    await t.enterText(groupBox, 'u13');
    await t.pumpAndSettle();
    expect(find.text('U8 Boys'), findsNothing);
    await t.tap(find.text('U13 Boys').last);
    await t.pumpAndSettle();
    await t.enterText(find.widgetWithText(TextField, 'Opposition'), 'Raheny');
    await t.enterText(find.widgetWithText(TextField, 'Time'), '10:30');
    await _shot(t, 'pp-friendly-sheet', whole: true);
    await t.tap(find.text('Add to Fixtures'));
    await t.pumpAndSettle();
    expect(api.requests.single['purpose'], 'away');
    expect(api.requests.single['group_id'], 3);
    expect(api.requests.single['starts_at'], startsWith('2026-11-21T10:30'));

    // On the board it waits in Needs a pitch; declining removes it.
    await t.tap(find.text('Day board').first);
    await t.pumpAndSettle();
    await t.tap(find.text('Day').first);
    await t.pumpAndSettle();
    await t.tap(find.text('Needs a pitch · Groups'));
    await t.pumpAndSettle();
    expect(find.text('+ Add a friendly or request'), findsOneWidget);
    final card = find.descendant(
        of: find.byType(PitchInbox), matching: find.text('U8 Boys v Raheny'));
    await t.ensureVisible(card);
    await t.pumpAndSettle();
    await t.tap(card);
    await t.pumpAndSettle();
    expect(find.text('Home friendly'), findsOneWidget);
    await t.tap(find.text('Decline'));
    await t.pumpAndSettle();
    expect(api.deleted, [700]);
  });

  test('groups move up an age group each January', () {
    final g = PitchGroup.fromJson(
        {'group_id': 2, 'name': 'U9 Boys', 'birth_year': 2018});
    expect(g.birthYear, 2018);
  });

  testWidgets('groups: in use or turned off, edit, turn off, remove',
      (t) async {
    await _pump(t, const Size(1440, 900), _GroupsOffApi());
    await t.tap(find.text('Groups').last);
    await t.pumpAndSettle();
    expect(find.text('In use (9)'), findsOneWidget);
    expect(find.text('18 Girls'), findsNothing);
    await _shot(t, 'pp-groups-on');
    await t.tap(find.text('Turned off (2)'));
    await t.pumpAndSettle();
    expect(find.text('18 Girls'), findsOneWidget);
    await _shot(t, 'pp-groups-off');
    await t.tap(find.text('In use (9)'));
    await t.pumpAndSettle();
    await t.tap(find.text('U8 Boys · 2018'));
    await t.pumpAndSettle();
    expect(find.text('Turn off'), findsOneWidget);
    expect(find.text('Remove group'), findsOneWidget);
    await _shot(t, 'pp-groups-edit', whole: true);
  });

  testWidgets('a pitch that can\'t be shared warns, then books anyway',
      (t) async {
    final c = PitchController(FakePitchApi.clontarf,
        api: _NotShareableApi(), today: _today);
    await c.load();
    final pitch = c.board!.pitches.firstWhere((p) => p.pitchId == 1);
    final day = c.board!.bookings.single.start;
    bool? ok;
    Future<void> ask(WidgetTester t, String kind) async {
      await t.pumpWidget(MaterialApp(
          home: Builder(
              builder: (ctx) => TextButton(
                  onPressed: () async => ok = await pitchInUseOk(ctx, c,
                      pitch: pitch,
                      start: day,
                      end: day.add(const Duration(hours: 1)),
                      part: PitchPart.full,
                      kind: kind),
                  child: const Text('go')))));
      await t.tap(find.text('go'));
      await t.pumpAndSettle();
    }

    await ask(t, 'training');
    expect(find.text('${pitch.name} can\'t be shared'), findsOneWidget);
    await t.tap(find.text('Pick another slot'));
    await t.pumpAndSettle();
    expect(ok, isFalse);
    await ask(t, 'match');
    expect(find.text('${pitch.name} is already booked then'), findsOneWidget);
    await t.tap(find.text('Book it anyway'));
    await t.pumpAndSettle();
    expect(ok, isTrue);
  });

  testWidgets('add a pitch: needs a name, Save adds slots not yet added',
      (t) async {
    final api = FakePitchApi();
    await _pump(t, const Size(1440, 900), api);
    await t.tap(find.text('Pitches and venues').last);
    await t.pumpAndSettle();
    await t.tap(find.text('+ Add a pitch').first);
    await t.pumpAndSettle();
    // Sunday 11:00-13:00 in one slot, without tapping "Add these slots".
    for (final d in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sun']) {
      await t.tap(find.text(d).last);
    }
    await t.enterText(find.widgetWithText(TextField, 'From'), '11:00');
    await t.enterText(find.widgetWithText(TextField, 'To'), '13:00');
    await t.enterText(find.widgetWithText(TextField, 'Each (min)'), '120');
    await t.tap(find.text('Save').last);
    await t.pumpAndSettle();
    expect(find.text('Give the pitch a name'), findsOneWidget);
    expect(api.savedPitches, isEmpty);
    await t.enterText(find.widgetWithText(TextField, 'Name'), 'UCD Astro');
    await t.tap(find.text('Save').last);
    await t.pumpAndSettle();
    expect(api.savedPitches.single['name'], 'UCD Astro');
    final slots = api.savedPitches.single['hours'] as List;
    expect(slots, [
      {'weekday': 7, 'opens': '11:00', 'closes': '13:00'}
    ]);
  });

  testWidgets('new booking: every week from its date to an end date',
      (t) async {
    final api = FakePitchApi();
    await _pumpBoard(t, const Size(1440, 900), api);
    // Pitch 19 at 08:30, an empty part of the grid.
    final head = t.getRect(find.text('Pitch 19'));
    await t.tapAt(Offset(head.center.dx, head.bottom + 60));
    await t.pumpAndSettle();
    expect(find.text('Repeats'), findsOneWidget);
    expect(find.text('No end date'), findsOneWidget);
    await t.ensureVisible(find.text('Other').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Other').last);
    await t.pumpAndSettle();
    // Other bookings start as this week only.
    expect(find.text('No end date'), findsNothing);
    await t.ensureVisible(find.text('Every 2 weeks').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Every 2 weeks').last);
    await t.pumpAndSettle();
    expect(find.textContaining('swap a slot with another group'),
        findsOneWidget);
    await t.ensureVisible(find.text('No end date').last);
    await t.pumpAndSettle();
    await t.tap(find.text('No end date').last);
    await t.pumpAndSettle();
    await t.tap(find.text('OK'));
    await t.pumpAndSettle();
    expect(find.text('No end date'), findsNothing);
    await t.enterText(
        find.widgetWithText(TextField, 'One-off'), 'Schools blitz');
    await t.pumpAndSettle();
    await _shot(t, 'pp-repeat', whole: true);
    await t.ensureVisible(find.text('Add booking'));
    await t.pumpAndSettle();
    await t.tap(find.text('Add booking'));
    await t.pumpAndSettle();
    expect(api.repeats.single['weekly'], true);
    expect(api.repeats.single['until'], isNotNull);
    expect(api.repeats.single['every'], 2);
  });

  testWidgets('laptop: tap an empty part of a pitch to add a booking',
      (t) async {
    await _pumpBoard(t, const Size(1440, 900), FakePitchApi());
    await t.tap(find.text('+ New booking'));
    await t.pumpAndSettle();
    expect(find.text('New booking'), findsOneWidget);
    expect(find.text('Add booking'), findsOneWidget);
    Navigator.of(t.element(find.text('New booking'))).pop();
    await t.pumpAndSettle();
    // Pitch 19 at 08:30: no held slot there, so the grid itself takes the tap.
    final head = t.getRect(find.text('Pitch 19'));
    await t.tapAt(Offset(head.center.dx, head.bottom + 60));
    await t.pumpAndSettle();
    expect(find.text('New booking'), findsOneWidget);
  });

  testWidgets('phone: day by pitch', (t) async {
    await _pumpBoard(t, const Size(390, 1400), FakePitchApi());
    expect(find.textContaining('need a pitch'), findsOneWidget);
    expect(find.textContaining('1 clash'), findsOneWidget);
    await _shot(t, 'pp-phone');
    await t.tap(find.text('Add a booking').first);
    await t.pumpAndSettle();
    expect(find.text('New booking'), findsOneWidget);
  });

  testWidgets('member: published week, read-only', (t) async {
    await _pump(t, const Size(390, 1100), FakePitchApi(officer: false));
    expect(find.textContaining('Published'), findsOneWidget);
    expect(find.text('Close a pitch'), findsNothing);
    expect(find.text('YOUR TEAMS THIS WEEK'), findsNothing);
    await _shot(t, 'pp-member');
  });

  testWidgets('member on a laptop: week grid per pitch', (t) async {
    await _pump(t, const Size(1440, 1000), FakePitchApi(officer: false));
    expect(find.text('YOUR TEAMS THIS WEEK'), findsNothing);
    expect(find.text('Sat 21'), findsWidgets);
    await t.tap(find.text('Pitch 21').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Clubhouse Astro').first);
    await t.pumpAndSettle();
    await _shot(t, 'pp-member-wide');
    // Team pills filter to one team.
    expect(find.text('All teams'), findsOneWidget);
    await t.tap(find.text('U8 Boys').first);
    await t.pumpAndSettle();
    expect(find.text('U8 BOYS THIS WEEK'), findsOneWidget);
    await _shot(t, 'pp-member-team');
  });

  // Ken 2026-12-18: on a laptop the members' view works like the day
  // board (Week | Day, location filters, date mover), read-only, with a
  // "My teams" pill.
  testWidgets('member on a laptop: day board, read-only', (t) async {
    await _pump(t, const Size(1440, 1000), FakePitchApi(officer: false));
    expect(find.text('My teams'), findsOneWidget);
    expect(find.text('Pick a date'), findsOneWidget);
    await t.tap(find.text('Day').first);
    await t.pumpAndSettle();
    expect(find.text('All locations'), findsOneWidget);
    expect(find.text('Close a pitch'), findsNothing);
    await _shot(t, 'pp-member-day');
    // Grass: every grass pitch, Saturday then Sunday.
    await t.tap(find.text('Grass').last);
    await t.pumpAndSettle();
    expect(find.textContaining('Grass, weekend of'), findsOneWidget);
    expect(find.textContaining('Saturday'), findsWidgets);
    expect(find.textContaining('Sunday'), findsWidgets);
    await _shot(t, 'pp-member-grass');
    await t.tap(find.text('Day').first);
    await t.pumpAndSettle();
    await t.tap(find.text('›').first);
    await t.pumpAndSettle();
    await t.tap(find.text('All teams').first);
    await t.pumpAndSettle();
    expect(find.text('YOUR TEAMS THIS WEEK'), findsNothing);
    await t.tap(find.text('My teams').first);
    await t.pumpAndSettle();
    expect(find.text('YOUR TEAMS THIS WEEK'), findsOneWidget);
  });

  // Ken 2026-12-18: trainings sharing a pitch show side by side with a
  // "Shared" tag, and the team card names who they share with.
  testWidgets('member: shared training is tagged', (t) async {
    final api = _SharedApi();
    await _pump(t, const Size(390, 1400), api);
    expect(find.text('Shared'), findsWidgets);
    await t.tap(find.text('My teams').first);
    await t.pumpAndSettle();
    expect(find.textContaining('Shared with Visitors'), findsWidgets);
    await _shot(t, 'pp-member-shared');
    await _pump(t, const Size(1440, 1000), api);
    expect(find.text('Shared'), findsWidgets);
    await _shot(t, 'pp-member-shared-wide');
  });
}

/// Friendlies and requests the admin entered (Ken 2026-12-03): a home
/// friendly waiting for a pitch, and an away friendly on Fixtures.
class _FriendlyApi extends FakePitchApi {
  final requests = <Map<String, dynamic>>[];
  final deleted = <int>[];
  @override
  Future<PitchBoard> board(int clubId, DateTime from, DateTime to) async {
    final j = boardWithGroups();
    (j['bookings'] as List).add({
      'booking_id': 700,
      'pitch_id': null,
      'part': 15,
      'starts_at': '2026-11-22T11:00:00',
      'ends_at': '2026-11-22T12:00:00',
      'kind': 'match',
      'status': 'requested',
      'note': 'Asked by phone',
    });
    (j['booking_groups'] as Map)['700'] = 2;
    j['booking_extras'] = {
      '700': {'opposition': 'Raheny', 'friendly': true, 'away': false},
    };
    return PitchBoard.fromJson(j);
  }

  @override
  Future<Map> fixturesWeek(int clubId, DateTime monday) async {
    final r =
        Map<String, dynamic>.from(await super.fixturesWeek(clubId, monday));
    r['unofficial'] = [
      ...(r['unofficial'] as List),
      {
        'event_id': null,
        'friendly_id': 700,
        'group_id': 2,
        'team_name': 'U8 Boys',
        'code': 'Football',
        'opposition': 'Raheny',
        'home_away': 'Home',
        'location': '',
        'starts_at': '2026-11-22T11:00:00',
        'ends_at': '2026-11-22T12:00:00',
        'booking': {'booking_id': 700, 'status': 'requested', 'pitch': null},
      },
      {
        'event_id': null,
        'friendly_id': 701,
        'group_id': 6,
        'team_name': 'U10 Girls',
        'code': 'Ladies Football',
        'female': true,
        'opposition': 'Naomh Barrog',
        'home_away': 'Away',
        'location': 'Kilbarrack',
        'starts_at': '2026-11-21T12:00:00',
        'ends_at': '2026-11-21T13:00:00',
        'booking': {'booking_id': 701, 'status': 'offsite', 'pitch': null},
      },
    ];
    return r;
  }

  @override
  Future<void> saveRequest(int clubId, Map<String, dynamic> p) async =>
      requests.add(p);
  @override
  Future<void> deleteBooking(int clubId, int bookingId,
          {bool following = true}) async =>
      deleted.add(bookingId);
}

/// Groups tab mock (Ken 2026-12-06): two groups turned off.
class _GroupsOffApi extends FakePitchApi {
  @override
  Future<PitchBoard> board(int clubId, DateTime from, DateTime to) async {
    final j = boardWithGroups();
    j['groups'] = <dynamic>[
      ...(j['groups'] as List),
      ...<Map<String, dynamic>>[
        {
          'group_id': 40,
          'name': '18 Girls',
          'code': 'Ladies Football',
          'team_id': 30,
          'team_name': '18 Girls',
          'is_active': false
        },
        {
          'group_id': 41,
          'name': 'U10 Boys CGs - Football',
          'code': 'Football',
          'birth_year': 2016,
          'is_active': false
        },
      ]
    ];
    for (final g in (j['groups'] as List)) {
      if ((g as Map)['name'] == 'U8 Boys') g['birth_year'] = 2018;
      if (g['name'] == 'U13 Boys') g['birth_year'] = 2013;
      if (g['name'] == 'U14 Boys') g['birth_year'] = 2012;
      if (g['name'] == 'U10 Girls') g['birth_year'] = 2016;
    }
    return PitchBoard.fromJson(j);
  }
}

/// Mock-up data (Ken 2026-11-23): weekday evening slots on the grass, like
/// Clontarf's floodlit P34 and P35, with a few teams booked.
class _WeekdayGrassApi extends FakePitchApi {
  @override
  Future<PitchBoard> board(int clubId, DateTime from, DateTime to) async {
    final j = boardWithGroups();
    Map<String, dynamic> slot(int d, String o, String c) =>
        {'weekday': d, 'opens': o, 'closes': c};
    final pitches = [
      for (final p in (j['pitches'] as List).cast<Map<String, dynamic>>())
        if (p['pitch_id'] == 7)
          {
            ...p,
            'hours': [
              ...(p['hours'] as List),
              for (var d = 1; d <= 5; d++) ...[
                slot(d, '18:45', '20:00'),
                slot(d, '20:00', '21:15'),
              ]
            ]
          }
        else if (p['pitch_id'] == 3 || p['pitch_id'] == 4)
          {
            ...p,
            'hours': [
              ...(p['hours'] as List),
              for (var d = 1; d <= 5; d++) slot(d, '17:30', '18:30'),
            ]
          }
        else
          p,
      {
        'pitch_id': 8,
        'venue_id': "St Anne's".hashCode,
        'venue': "St Anne's",
        'name': 'Pitch 35',
        'surface': 'grass',
        'split': 1,
        'floodlit': true,
        'hours': [
          for (var d = 1; d <= 5; d++) ...[
            slot(d, '18:45', '20:00'),
            slot(d, '20:00', '21:15'),
          ]
        ],
      },
    ];
    Map<String, dynamic> bk(
            int id, int pitch, int day, String from, String to, String title,
            {String kind = 'training', bool female = false}) =>
        {
          'booking_id': id,
          'pitch_id': pitch,
          'part': 15,
          'starts_at': '2026-11-${day.toString().padLeft(2, '0')}T$from:00',
          'ends_at': '2026-11-${day.toString().padLeft(2, '0')}T$to:00',
          'kind': kind,
          'title': title,
          'status': 'confirmed',
          'code': 'Football',
          'female': female,
        };
    return PitchBoard.fromJson({
      ...j,
      'pitches': pitches,
      'bookings': [
        ...(j['bookings'] as List),
        bk(901, 7, 16, '20:00', '21:15', 'U21 Ladies Football', female: true),
        bk(902, 7, 17, '18:45', '20:00', 'U21 Camogie v Fingallians',
            kind: 'match', female: true),
        bk(903, 7, 18, '18:45', '20:00', 'Dave Hare Coaching'),
        bk(904, 7, 18, '20:00', '21:15', 'U21 Ladies Football', female: true),
        bk(905, 7, 19, '20:00', '21:15', 'Adult Camogie', female: true),
        bk(906, 8, 16, '18:45', '20:00', 'U16 Boys'),
        bk(907, 8, 17, '20:00', '21:15', 'U21 Hurlers'),
        bk(908, 8, 18, '20:00', '21:15', 'U21 Mens Football'),
        bk(909, 8, 19, '20:00', '21:15', 'U21 Hurlers'),
        bk(910, 3, 18, '17:30', '18:30', 'U14 Girls', female: true),
      ],
    });
  }
}

class _SharedApi extends FakePitchApi {
  _SharedApi() : super(officer: false);
  @override
  Future<Map> publishedWeek(int clubId, DateTime monday) async {
    final w = await super.publishedWeek(clubId, monday);
    final mine = (w['bookings'] as List)
        .cast<Map>()
        .firstWhere((b) => b['team_id'] == 7 && b['kind'] != 'match');
    return {
      ...w,
      'bookings': [
        ...w['bookings'] as List,
        {...mine, 'team_id': 999, 'name': 'Visitors', 'group_id': null},
      ],
    };
  }
}

class _NotShareableApi extends FakePitchApi {
  @override
  Future<PitchBoard> board(int clubId, DateTime from, DateTime to) async =>
      PitchBoard.fromJson({
        ...sampleBoard(),
        'bookings': [_b(1, 1, '17:00', '18:00', 'Nursery')],
        'shareable': {'1': false},
      });
}
