import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nivara/design.dart';
import 'package:nivara/main.dart';
import 'package:nivara/market.dart';

void compactPhone(WidgetTester tester) {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = const Size(360, 720);
  addTearDown(tester.view.resetDevicePixelRatio);
  addTearDown(tester.view.resetPhysicalSize);
}

void main() {
  testWidgets('the photo-led welcome screen fits a compact phone', (
    tester,
  ) async {
    compactPhone(tester);
    await tester.pumpWidget(
      const ProviderScope(child: MaterialApp(home: Onboarding())),
    );
    await tester.pumpAndSettle();

    expect(find.byType(ImageBackdrop), findsOneWidget);
    expect(find.text('Explore properties'), findsOneWidget);
    expect(find.text('Already have an account? Sign in'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('the enquiry workspace separates received and sent leads', (
    tester,
  ) async {
    compactPhone(tester);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          feed('enquiries?page=1').overrideWith((ref) async => []),
          feed('enquiries/sent?page=1').overrideWith(
            (ref) async => [
              {
                'id': 'enquiry',
                'message': 'Can I view it this weekend?',
                'status': 'NEW',
                'property': {
                  'title': 'Serene Residences',
                  'status': 'APPROVED',
                  'slug': 'serene',
                },
              },
            ],
          ),
        ],
        child: const MaterialApp(home: AccountRecords(kind: 'enquiries')),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('No enquiries here yet.'), findsOneWidget);

    await tester.tap(find.text('Sent'));
    await tester.pumpAndSettle();
    expect(find.text('Serene Residences'), findsOneWidget);
    expect(find.textContaining('Can I view it this weekend?'), findsOneWidget);

    await tester.tap(find.text('Received'));
    await tester.pumpAndSettle();
    expect(find.text('No enquiries here yet.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
