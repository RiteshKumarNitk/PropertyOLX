import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nivara/api.dart';
import 'package:nivara/main.dart';
import 'package:nivara/market.dart';

Widget signIn(Map<String, dynamic> config) => ProviderScope(
  overrides: [configProvider.overrideWith((ref) async => config)],
  child: const MaterialApp(home: Login()),
);

void main() {
  testWidgets('guests can skip sign-in', (tester) async {
    await tester.pumpWidget(signIn(const {}));
    await tester.pumpAndSettle();
    expect(find.text('Skip for now'), findsOneWidget);
    expect(find.text('Continue as guest'), findsOneWidget);
    // Optional features stay hidden until the server switches them on.
    expect(find.text('Continue with Google'), findsNothing);
    expect(find.text('Forgot password?'), findsNothing);
  });

  testWidgets(
    'Google sign-in and password reset appear when the server offers them',
    (tester) async {
      await tester.pumpWidget(
        signIn(const {
          'googleClientId': 'web-client.apps.googleusercontent.com',
          'passwordReset': true,
        }),
      );
      await tester.pumpAndSettle();
      expect(find.text('Continue with Google'), findsOneWidget);
      expect(find.text('or use your email'), findsOneWidget);
      expect(find.text('Forgot password?'), findsOneWidget);

      // Creating an account hides the reset link.
      await tester.tap(find.text('Create account').first);
      await tester.pumpAndSettle();
      expect(find.text('Forgot password?'), findsNothing);
    },
  );

  testWidgets('help pages show the sections sent by the website', (
    tester,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          settingsProvider.overrideWith(
            (ref) async => {'email': 'help@example.test'},
          ),
          feed('info/support').overrideWith(
            (ref) async => {
              'title': 'Help and support',
              'summary': 'Answers to common questions.',
              'updated': '2026-12-19',
              'sections': [
                {
                  'heading': 'Posting a property',
                  'body': ['Posting is free.'],
                },
              ],
            },
          ),
        ],
        child: const MaterialApp(home: Info(item: 'support')),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Posting a property'), findsOneWidget);
    expect(find.text('Posting is free.'), findsOneWidget);
    expect(find.text('Last updated 19 Dec 2026'), findsOneWidget);
    expect(find.text('help@example.test'), findsOneWidget);
  });
}
