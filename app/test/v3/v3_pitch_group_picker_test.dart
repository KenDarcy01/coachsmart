import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:coach_smart_v2/v3/pitches/v3_pitch_models.dart';
import 'package:coach_smart_v2/v3/pitches/v3_pitch_sheets.dart';

void main() {
  testWidgets('typing narrows groups, pick sets id', (t) async {
    int? picked = -1;
    await t.pumpWidget(MaterialApp(
        home: Scaffold(
            body: PitchGroupPicker(
                groups: const [
          PitchGroup(groupId: 1, name: 'U10 Boys'),
          PitchGroup(groupId: 2, name: 'U8 Girls'),
          PitchGroup(groupId: 3, name: 'Adult Camogie'),
        ],
                selected: null,
                noneLabel: 'No group',
                onPick: (v) => picked = v))));
    await t.tap(find.byType(TextField));
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextField), 'girl');
    await t.pumpAndSettle();
    expect(find.text('U8 Girls'), findsWidgets);
    expect(find.text('U10 Boys'), findsNothing);
    await t.tap(find.text('U8 Girls').last);
    await t.pumpAndSettle();
    expect(picked, 2);
  });
}
