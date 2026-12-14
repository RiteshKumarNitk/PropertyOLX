import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'api.dart';
import 'market.dart';
import 'wizard.dart';

const navy = Color(0xff153d60);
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
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: navy),
      useMaterial3: true,
      scaffoldBackgroundColor: Colors.white,
      inputDecorationTheme: const InputDecorationTheme(
        border: OutlineInputBorder(),
        isDense: true,
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: Color(0xffe1e8e5)),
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
      final seen = await ref.read(apiProvider).storage.read(key: 'onboarded');
      if (mounted) context.go(seen == 'true' ? '/' : '/onboarding');
    });
  }

  @override
  Widget build(BuildContext context) => const Scaffold(
    body: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.apartment, size: 52, color: navy),
          Text(
            'nivara.',
            style: TextStyle(
              fontSize: 38,
              color: navy,
              fontWeight: FontWeight.bold,
            ),
          ),
          CircularProgressIndicator(),
        ],
      ),
    ),
  );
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
            const Icon(Icons.apartment, size: 60, color: navy),
            const SizedBox(height: 18),
            Text(
              'Find your kind of home.',
              style: Theme.of(context).textTheme.displaySmall,
            ),
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 18),
              child: Text(
                'Discover homes and workspaces, save your shortlist and contact advertisers directly.',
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

class Navigation extends StatelessWidget {
  const Navigation({super.key, required this.path, required this.child});
  final String path;
  final Widget child;
  static const paths = ['/', '/explore', '/post', '/saved', '/profile'];
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text(
        'nivara.',
        style: TextStyle(
          fontSize: 28,
          fontWeight: FontWeight.bold,
          color: navy,
        ),
      ),
      actions: [
        IconButton(
          onPressed: () => context.push('/notifications'),
          icon: const Icon(Icons.notifications_none),
          tooltip: 'Notifications',
        ),
      ],
    ),
    body: child,
    bottomNavigationBar: NavigationBar(
      selectedIndex: paths.contains(path) ? paths.indexOf(path) : 0,
      onDestinationSelected: (i) => context.go(paths[i]),
      destinations: const [
        NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Home'),
        NavigationDestination(
          icon: Icon(Icons.explore_outlined),
          label: 'Explore',
        ),
        NavigationDestination(
          icon: Icon(Icons.add_box, color: navy),
          label: 'Post property',
        ),
        NavigationDestination(
          icon: Icon(Icons.favorite_border),
          label: 'Saved',
        ),
        NavigationDestination(
          icon: Icon(Icons.person_outline),
          label: 'Profile',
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
      if (mounted) setState(() => error = errorMessage(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(register ? 'Create account' : 'Sign in')),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Form(
          key: form,
          child: Column(
            spacing: 14,
            children: [
              if (register)
                TextFormField(
                  controller: name,
                  decoration: const InputDecoration(labelText: 'Full name'),
                  validator: (v) => v == null || v.trim().length < 2
                      ? 'Enter your name'
                      : null,
                ),
              TextFormField(
                controller: email,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Email'),
                validator: (v) =>
                    v == null || !v.contains('@') ? 'Enter your email' : null,
              ),
              TextFormField(
                controller: password,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Password'),
                validator: (v) => v == null || v.length < 10
                    ? 'Use at least 10 characters'
                    : null,
              ),
              if (error != null) Text(error!),
              FilledButton(
                onPressed: busy ? null : submit,
                child: Text(
                  busy
                      ? 'Please wait'
                      : register
                      ? 'Create account'
                      : 'Sign in',
                ),
              ),
              TextButton(
                onPressed: busy
                    ? null
                    : () => setState(() => register = !register),
                child: Text(
                  register
                      ? 'Already registered? Sign in'
                      : 'Create an account',
                ),
              ),
            ],
          ),
        ),
      ],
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
