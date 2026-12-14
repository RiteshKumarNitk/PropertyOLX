import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'api.dart';
import 'market.dart';
import 'wizard.dart';

const navy = Color(0xff153d60);
const ink = Color(0xff16222e);
const muted = Color(0xff5f6d7a);
const line = Color(0xffe2e7ed);
const wash = Color(0xfff5f7f9);
const accent = Color(0xffe8a317);
const demoTone = Color(0xff6b4fa0);
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (pushEnabled) {
    await Firebase.initializeApp(
      options: const FirebaseOptions(
        apiKey: String.fromEnvironment('FIREBASE_API_KEY'),
        appId: String.fromEnvironment('FIREBASE_APP_ID'),
        messagingSenderId: String.fromEnvironment('FIREBASE_SENDER_ID'),
        projectId: String.fromEnvironment('FIREBASE_PROJECT_ID'),
        iosBundleId: 'in.nivara.nivara',
      ),
    );
  }
  runApp(const ProviderScope(child: Nivara()));
}

final router = GoRouter(
  routes: [
    GoRoute(path: '/splash', builder: (context, state) => const Splash()),
    GoRoute(
      path: '/onboarding',
      builder: (context, state) => const Onboarding(),
    ),
    GoRoute(
      path: '/login',
      builder: (context, state) =>
          Login(next: state.uri.queryParameters['next']),
    ),
    ShellRoute(
      builder: (context, state, child) =>
          Navigation(path: state.uri.path, child: child),
      routes: [
        GoRoute(path: '/', builder: (context, state) => const Home()),
        GoRoute(
          path: '/explore',
          builder: (context, state) => Explore(
            key: ValueKey(state.uri),
            initial: state.uri.queryParameters,
          ),
        ),
        GoRoute(
          path: '/post',
          builder: (context, state) => RequireAccount(
            child: Wizard(
              key: ValueKey(state.uri),
              id: state.uri.queryParameters['id'],
            ),
          ),
        ),
        GoRoute(
          path: '/saved',
          builder: (context, state) => const RequireAccount(
            child: PropertyCollection(
              title: 'Saved properties',
              path: 'favourites',
            ),
          ),
        ),
        GoRoute(path: '/profile', builder: (context, state) => const Profile()),
      ],
    ),
    GoRoute(
      path: '/property/:slug',
      builder: (context, state) =>
          PropertyDetail(slug: state.pathParameters['slug']!),
    ),
    GoRoute(
      path: '/listings',
      builder: (context, state) =>
          const RequireAccount(child: AccountRecords(kind: 'listings')),
    ),
    GoRoute(
      path: '/enquiries',
      builder: (context, state) =>
          const RequireAccount(child: AccountRecords(kind: 'enquiries')),
    ),
    GoRoute(
      path: '/notifications',
      builder: (context, state) =>
          const RequireAccount(child: AccountRecords(kind: 'notifications')),
    ),
    GoRoute(
      path: '/settings',
      builder: (context, state) => const RequireAccount(child: Settings()),
    ),
    GoRoute(
      path: '/compare',
      builder: (context, state) => const CompareScreen(),
    ),
    GoRoute(
      path: '/info/:key',
      builder: (context, state) => Info(item: state.pathParameters['key']!),
    ),
  ],
  initialLocation: '/splash',
);

class Nivara extends StatelessWidget {
  const Nivara({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp.router(
    title: 'Nivara',
    debugShowCheckedModeBanner: false,
    routerConfig: router,
    scaffoldMessengerKey: messengerKey,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: navy,
        primary: navy,
        surface: Colors.white,
      ),
      useMaterial3: true,
      scaffoldBackgroundColor: Colors.white,
      dividerColor: line,
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        foregroundColor: ink,
        elevation: 0,
        scrolledUnderElevation: 0.5,
        titleTextStyle: TextStyle(
          color: ink,
          fontSize: 17,
          fontWeight: FontWeight.w600,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(6)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(6),
          borderSide: const BorderSide(color: Color(0xffcfd8e1)),
        ),
        isDense: true,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: navy,
          minimumSize: const Size(0, 44),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
          textStyle: const TextStyle(fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: navy,
          minimumSize: const Size(0, 44),
          side: const BorderSide(color: Color(0xffcfd8e1)),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
          textStyle: const TextStyle(fontWeight: FontWeight.w600),
        ),
      ),
      chipTheme: ChipThemeData(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        side: const BorderSide(color: Color(0xffcfd8e1)),
        labelStyle: const TextStyle(fontSize: 13, color: ink),
        backgroundColor: Colors.white,
        selectedColor: const Color(0xffdbe7f1),
        checkmarkColor: navy,
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        margin: const EdgeInsets.symmetric(vertical: 6),
        color: Colors.white,
        surfaceTintColor: Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
          side: const BorderSide(color: line),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Colors.white,
        indicatorColor: const Color(0xffdbe7f1),
        height: 64,
        labelTextStyle: WidgetStateProperty.all(
          const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
        ),
      ),
    ),
  );
}

class Splash extends ConsumerStatefulWidget {
  const Splash({super.key});
  @override
  ConsumerState<Splash> createState() => _SplashState();
}

class _SplashState extends ConsumerState<Splash> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (configurationProblem != null) return;
      final seen = await ref.read(apiProvider).storage.read(key: 'onboarded');
      if (mounted) context.go(seen == 'true' ? '/' : '/onboarding');
    });
  }

  @override
  Widget build(BuildContext context) {
    final problem = configurationProblem;
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: 18,
            children: [
              const Brand(size: 34),
              if (problem == null)
                const CircularProgressIndicator()
              else
                Text(problem, textAlign: TextAlign.center),
            ],
          ),
        ),
      ),
    );
  }
}

class Onboarding extends ConsumerWidget {
  const Onboarding({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    body: SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Brand(size: 30),
            const SizedBox(height: 22),
            Text(
              'Find a home you’ll love in Jaipur.',
              style: Theme.of(context).textTheme.headlineMedium
                  ?.copyWith(color: ink, fontWeight: FontWeight.w700),
            ),
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 18),
              child: Text(
                'Search verified listings, compare your shortlist side by side and contact owners and brokers directly.',
              ),
            ),
            FilledButton(
              onPressed: () async {
                await ref
                    .read(apiProvider)
                    .storage
                    .write(key: 'onboarded', value: 'true');
                if (context.mounted) context.go('/');
              },
              child: const Text('Explore Nivara'),
            ),
          ],
        ),
      ),
    ),
  );
}

/// The Nivara wordmark, matching the website header.
class Brand extends StatelessWidget {
  const Brand({super.key, this.size = 24});
  final double size;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: size * 1.2,
        height: size * 1.2,
        decoration: BoxDecoration(
          color: navy,
          borderRadius: BorderRadius.circular(size * .28),
        ),
        child: Icon(Icons.apartment, color: Colors.white, size: size * .78),
      ),
      SizedBox(width: size * .3),
      Text.rich(
        TextSpan(
          text: 'nivara',
          children: const [
            TextSpan(
              text: '.',
              style: TextStyle(color: accent),
            ),
          ],
        ),
        style: TextStyle(
          fontSize: size,
          fontWeight: FontWeight.w800,
          color: navy,
          letterSpacing: -size * .05,
        ),
      ),
    ],
  );
}

class Navigation extends ConsumerWidget {
  const Navigation({super.key, required this.path, required this.child});
  final String path;
  final Widget child;
  static const paths = ['/', '/explore', '/post', '/saved', '/profile'];
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: const Brand(size: 21),
      actions: [
        IconButton(
          onPressed: () => context.push('/notifications'),
          icon: const Icon(Icons.notifications_none),
          tooltip: 'Notifications',
        ),
      ],
    ),
    body: child,
    bottomNavigationBar: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const CompareBar(),
        NavigationBar(
          selectedIndex: paths.contains(path) ? paths.indexOf(path) : 0,
          onDestinationSelected: (i) => context.go(paths[i]),
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home, color: navy),
              label: 'Home',
            ),
            NavigationDestination(
              icon: Icon(Icons.search),
              selectedIcon: Icon(Icons.search, color: navy),
              label: 'Search',
            ),
            NavigationDestination(
              icon: Icon(Icons.add_box, color: navy),
              label: 'Post',
            ),
            NavigationDestination(
              icon: Icon(Icons.favorite_border),
              selectedIcon: Icon(Icons.favorite, color: navy),
              label: 'Saved',
            ),
            NavigationDestination(
              icon: Icon(Icons.person_outline),
              selectedIcon: Icon(Icons.person, color: navy),
              label: 'Account',
            ),
          ],
        ),
      ],
    ),
  );
}

void openLogin(BuildContext context) {
  final current = GoRouterState.of(context).uri.toString();
  context.push('/login?next=${Uri.encodeQueryComponent(current)}');
}

class RequireAccount extends ConsumerWidget {
  const RequireAccount({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context, WidgetRef ref) => ref
      .watch(sessionProvider)
      .when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, s) => Retry(
          message: errorMessage(e),
          retry: () => ref.invalidate(sessionProvider),
        ),
        data: (signed) => signed
            ? child
            : Center(
                child: FilledButton(
                  onPressed: () => openLogin(context),
                  child: const Text('Sign in to continue'),
                ),
              ),
      );
}

class Login extends ConsumerStatefulWidget {
  const Login({super.key, this.next});
  final String? next;
  @override
  ConsumerState<Login> createState() => _LoginState();
}

class _LoginState extends ConsumerState<Login> {
  final form = GlobalKey<FormState>();
  final email = TextEditingController(),
      password = TextEditingController(),
      name = TextEditingController();
  bool register = false, busy = false;
  String? error;
  @override
  void dispose() {
    email.dispose();
    password.dispose();
    name.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (!form.currentState!.validate()) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await ref
          .read(sessionProvider.notifier)
          .login(
            email.text.trim(),
            password.text,
            register ? name.text.trim() : null,
          );
      final next = widget.next;
      if (mounted) {
        if (context.canPop()) {
          context.pop();
        } else {
          context.go(
            next != null && next.startsWith('/') && !next.startsWith('//')
                ? next
                : '/profile',
          );
        }
      }
    } catch (e) {
      final message = errorMessage(e);
      if (mounted) {
        setState(
          () => error =
              RegExp(
                'invalid (email|password)',
                caseSensitive: false,
              ).hasMatch(message)
              ? 'The email or password is incorrect.'
              : RegExp('already exists', caseSensitive: false).hasMatch(message)
              ? 'An account with this email already exists. Sign in instead.'
              : message,
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  bool hidden = true;
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(register ? 'Create account' : 'Sign in')),
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
        children: [
          Form(
            key: form,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 14,
              children: [
                SegmentedButton<bool>(
                  showSelectedIcon: false,
                  segments: const [
                    ButtonSegment(value: false, label: Text('Sign in')),
                    ButtonSegment(value: true, label: Text('Create account')),
                  ],
                  selected: {register},
                  onSelectionChanged: busy
                      ? null
                      : (value) => setState(() {
                          register = value.first;
                          error = null;
                        }),
                ),
                Text(
                  register ? 'Create your account' : 'Welcome back',
                  style: Theme.of(context).textTheme.headlineSmall
                      ?.copyWith(fontWeight: FontWeight.w700, color: ink),
                ),
                Text(
                  register ? 'It’s free and takes less than a minute.' : 'Sign in to manage saved properties, enquiries and listings.',
                  style: const TextStyle(color: muted),
                ),
                if (register)
                  TextFormField(
                    controller: name,
                    textInputAction: TextInputAction.next,
                    autofillHints: const [AutofillHints.name],
                    decoration: const InputDecoration(labelText: 'Full name'),
                    validator: (v) => v == null || v.trim().length < 2
                        ? 'Enter your name'
                        : null,
                  ),
                TextFormField(
                  controller: email,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.email],
                  decoration: const InputDecoration(labelText: 'Email'),
                  validator: (v) =>
                      v == null ||
                          !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
                              .hasMatch(v.trim())
                      ? 'Enter a valid email address'
                      : null,
                ),
                TextFormField(
                  controller: password,
                  obscureText: hidden,
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) => busy ? null : submit(),
                  autofillHints: [
                    register
                        ? AutofillHints.newPassword
                        : AutofillHints.password,
                  ],
                  decoration: InputDecoration(
                    labelText: 'Password',
                    helperText: register ? 'At least 10 characters' : null,
                    suffixIcon: IconButton(
                      tooltip: hidden ? 'Show password' : 'Hide password',
                      onPressed: () => setState(() => hidden = !hidden),
                      icon: Icon(
                        hidden
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                      ),
                    ),
                  ),
                  validator: (v) => v == null || v.length < 10
                      ? 'Use at least 10 characters'
                      : null,
                ),
                if (error != null)
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: const Color(0xfffdecea),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      error!,
                      style: const TextStyle(color: Color(0xff8c1d16)),
                    ),
                  ),
                FilledButton(
                  onPressed: busy ? null : submit,
                  child: Text(
                    busy
                        ? 'Please wait…'
                        : register
                        ? 'Create account'
                        : 'Sign in',
                  ),
                ),
                const Text(
                  'By continuing you agree to Nivara’s terms and privacy policy.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: muted, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

class Retry extends StatelessWidget {
  const Retry({super.key, required this.message, required this.retry});
  final String message;
  final VoidCallback retry;
  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(message, textAlign: TextAlign.center),
          TextButton(onPressed: retry, child: const Text('Try again')),
        ],
      ),
    ),
  );
}
