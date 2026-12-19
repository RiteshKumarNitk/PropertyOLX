// On-device journey for the Android app against the local demo API.
// flutter test integration_test -d <emulator> \
//   --dart-define=API_BASE_URL=http://10.0.2.2:3300 --dart-define=E2E_PASSWORD=<demo password>
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:nivara/main.dart' as app;
import 'package:nivara/market.dart';

const email = String.fromEnvironment(
  'E2E_EMAIL',
  defaultValue: 'customer@nivara-demo.test',
);
const password = String.fromEnvironment('E2E_PASSWORD');

Future<void> pumpUntil(
  WidgetTester tester,
  Finder finder, {
  Duration timeout = const Duration(seconds: 60),
}) async {
  final end = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 300));
    if (finder.evaluate().isNotEmpty) return;
  }
  throw TestFailure('Timed out waiting for $finder');
}

/// Scrolls the first list on screen until [finder] is built (lists build lazily).
Future<void> scrollUntilFound(
  WidgetTester tester,
  Finder finder, {
  int steps = 30,
}) async {
  for (var i = 0; i < steps; i++) {
    await tester.pump(const Duration(milliseconds: 400));
    if (finder.evaluate().isNotEmpty) return;
    if (find.byType(Scrollable).evaluate().isNotEmpty) {
      await tester.drag(
        find.byType(Scrollable).first,
        const Offset(0, -350),
        warnIfMissed: false,
      );
    }
  }
  throw TestFailure('Could not find $finder after scrolling');
}

Future<void> tapNav(WidgetTester tester, String label) async {
  await tester.tap(
    find.descendant(of: find.byType(NavigationBar), matching: find.text(label)),
  );
  await tester.pump(const Duration(milliseconds: 500));
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('customer signs in, searches, opens, compares and signs out', (
    tester,
  ) async {
    expect(password, isNotEmpty, reason: 'Pass --dart-define=E2E_PASSWORD');
    await app.main();

    // First launch shows onboarding; later launches go straight to Home.
    await pumpUntil(
      tester,
      find.byWidgetPredicate(
        (w) => w is NavigationBar || (w is Text && w.data == 'Explore properties'),
      ),
    );
    if (find.text('Explore properties').evaluate().isNotEmpty) {
      await tester.tap(find.text('Explore properties'));
    }
    await pumpUntil(tester, find.text('Browse by property type'));
    await scrollUntilFound(tester, find.byType(PropertyTile));

    // Sign in through the real Better Auth endpoint (bearer session on Android).
    await tapNav(tester, 'Account');
    // Shown to guests and signed-in users alike.
    await pumpUntil(tester, find.text('Help and support'));
    if (find.text('My properties').evaluate().isEmpty) {
      await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
      await pumpUntil(tester, find.widgetWithText(TextFormField, 'Email'));
      expect(find.text('Skip for now'), findsOneWidget);
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Email'),
        email,
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Password'),
        password,
      );
      await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    }
    // "My properties" is only shown to a signed-in user.
    try {
      await pumpUntil(tester, find.text('My properties'));
    } on TestFailure {
      final shown = find
          .byType(Text)
          .evaluate()
          .map((e) => (e.widget as Text).data)
          .whereType<String>()
          .join(' | ');
      throw TestFailure('Sign-in did not complete. Screen text: $shown');
    }

    // Search results and the detail screen.
    await tapNav(tester, 'Explore');
    await scrollUntilFound(tester, find.byType(PropertyTile));
    await tester.ensureVisible(find.byType(PropertyTile).first);
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(find.byType(PropertyTile).first);
    await scrollUntilFound(tester, find.text('Property overview'));
    expect(find.text('Send enquiry'), findsOneWidget);
    expect(find.text('View phone'), findsOneWidget);

    // Add this property to the comparison list.
    await tester.drag(find.byType(Scrollable).first, const Offset(0, 3000));
    await tester.pump(const Duration(milliseconds: 400));
    await scrollUntilFound(
      tester,
      find.widgetWithText(OutlinedButton, 'Compare'),
    );
    await tester.tap(find.widgetWithText(OutlinedButton, 'Compare'));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('Comparing'), findsWidgets);
    await tester.pageBack();
    await pumpUntil(tester, find.byType(CompareBar));
    expect(find.textContaining('of 3 selected'), findsOneWidget);
    await tester.tap(find.widgetWithText(TextButton, 'Clear'));
    await tester.pump(const Duration(milliseconds: 500));

    // Saved list requires the session; it must load without asking to sign in.
    await tapNav(tester, 'Saved');
    await pumpUntil(tester, find.byType(PropertyCollection));
    await tester.pump(const Duration(seconds: 2));
    expect(find.text('Sign in to continue'), findsNothing);

    // Sign out from Settings.
    await tapNav(tester, 'Account');
    final settings = find.widgetWithText(ListTile, 'Settings');
    await pumpUntil(tester, settings);
    await tester.tap(settings.first);
    await scrollUntilFound(tester, find.text('Sign out'));
    await tester.ensureVisible(find.text('Sign out'));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(find.text('Sign out'));
    await pumpUntil(tester, find.widgetWithText(FilledButton, 'Sign in'));
  });
}
