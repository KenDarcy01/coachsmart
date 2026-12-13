import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coach_smart_v2/v3/session_plan/v3_plan_link_sheet.dart';
import 'package:coach_smart_v2/v3/session_plan/v3_session_plan_api.dart';

void main() {
  test('link labels and the line under a link', () {
    final l = PlanLink.fromJson({
      'share_id': 1,
      'url': 'https://coachsmart.app/s/1?k=abc',
      'audience': 'club',
      'opens': 3,
    });
    expect(planLinkLabel(l, 'Clontarf GAA'), 'Clontarf GAA coaches');
    expect(planLinkSub(l), 'opened 3 times · until you turn it off');
    final a =
        PlanLink.fromJson({'share_id': 2, 'audience': 'anyone', 'opens': 0});
    expect(planLinkLabel(a, ''), 'Anyone with the link');
    expect(planLinkSub(a), startsWith('not opened yet'));
  });

  testWidgets('lists links and turns one off', (tester) async {
    final calls = <Map<String, dynamic>>[];
    var revoked = false;
    Future<SpResult> call(String fn, Map<String, dynamic> b) async {
      calls.add(b);
      if (b['action'] == 'list') {
        return SpResult(true, {
          'shares': revoked
              ? []
              : [
                  {
                    'share_id': 7,
                    'url': 'u',
                    'audience': 'anyone',
                    'opens': 4,
                    'expires_at': '2026-12-20T10:00:00Z'
                  }
                ]
        });
      }
      if (b['action'] == 'revoke') {
        revoked = true;
        return const SpResult(true, {'ok': true});
      }
      return const SpResult(false, {});
    }

    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: PlanLinkSheet(planId: '5', title: 'Plan', call: call))));
    await tester.pumpAndSettle();
    expect(find.text('Links already out'), findsOneWidget);
    expect(find.textContaining('opened 4 times'), findsOneWidget);
    // No "My team" option (Ken 2026-12-13).
    expect(find.text('My team'), findsNothing);
    await tester.tap(find.byKey(const ValueKey('plan-link-off-7')));
    await tester.pumpAndSettle();
    expect(calls.any((c) => c['action'] == 'revoke' && c['share_id'] == 7),
        isTrue);
    expect(find.text('Links already out'), findsNothing);
  });

  testWidgets('Brand as: picks a club and sends it with the link',
      (tester) async {
    final calls = <Map<String, dynamic>>[];
    Future<SpResult> call(String fn, Map<String, dynamic> b) async {
      calls.add(b);
      if (b['action'] == 'list') {
        return const SpResult(true, {
          'shares': [],
          'club_id': 12,
          'clubs': [
            {'club_id': 12, 'club_name': 'Dublin GAA', 'crest': ''},
            {'club_id': 1, 'club_name': 'Clontarf GAA', 'crest': ''},
          ]
        });
      }
      return const SpResult(false, {});
    }

    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: PlanLinkSheet(planId: '5', title: 'Plan', call: call))));
    await tester.pumpAndSettle();
    expect(find.text('Brand as'), findsOneWidget);
    expect(find.text('Dublin GAA coaches'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('plan-link-brand-1')));
    await tester.pumpAndSettle();
    expect(find.text('Clontarf GAA coaches'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('plan-link-share')));
    await tester.pumpAndSettle();
    expect(
        calls.any((c) => c['action'] == 'create' && c['club_id'] == 1), isTrue);
  });

  testWidgets('warns that an under-18 line-up stays out of the link',
      (tester) async {
    Future<SpResult> call(String fn, Map<String, dynamic> b) async =>
        SpResult(true, {'shares': [], 'lineup_hidden': b['action'] == 'list'});
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: PlanLinkSheet(planId: '5', title: 'Plan', call: call))));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('plan-link-lineup-note')), findsOneWidget);
    expect(find.textContaining('left out of the link'), findsOneWidget);
  });
}
