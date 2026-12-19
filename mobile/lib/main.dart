import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';
import 'design.dart';
import 'market.dart';
import 'wizard.dart';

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
      builder: (context, state) => Login(
        next: state.uri.queryParameters['next'],
        register: state.uri.queryParameters['mode'] == 'register',
      ),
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
      path: '/saved-searches',
      builder: (context, state) => const RequireAccount(child: SavedSearches()),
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
        seedColor: plum,
        primary: plum,
        surface: canvas,
      ),
      useMaterial3: true,
      scaffoldBackgroundColor: canvas,
      dividerColor: line,
      appBarTheme: const AppBarTheme(
        backgroundColor: canvas,
        surfaceTintColor: canvas,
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
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: line),
        ),
        isDense: true,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: plum,
          minimumSize: const Size(0, 44),
          foregroundColor: canvas,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(11),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: plum,
          minimumSize: const Size(0, 44),
          side: const BorderSide(color: line),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(11),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w600),
        ),
      ),
      chipTheme: ChipThemeData(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        side: const BorderSide(color: line),
        labelStyle: const TextStyle(fontSize: 13, color: ink),
        backgroundColor: Colors.white,
        selectedColor: wash,
        checkmarkColor: plum,
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        margin: const EdgeInsets.symmetric(vertical: 6),
        color: Colors.white,
        surfaceTintColor: Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: line),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: canvas,
        indicatorColor: wash,
        height: 64,
        labelTextStyle: WidgetStateProperty.all(
          const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
        ),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: canvas,
        showDragHandle: true,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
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
      backgroundColor: plum,
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: 18,
            children: [
              const Brand(size: 42, light: true),
              if (problem == null)
                const CircularProgressIndicator(color: accent)
              else
                Text(
                  problem,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: canvas),
                ),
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
  Widget build(BuildContext context, WidgetRef ref) {
    Future<void> continueTo(String route) async {
      await ref
          .read(apiProvider)
          .storage
          .write(key: 'onboarded', value: 'true');
      if (context.mounted) context.go(route);
    }

    return Scaffold(
      body: ImageBackdrop(
        asset: villaArtwork,
        child: SafeArea(
          child: LayoutBuilder(
            builder: (context, bounds) => SingleChildScrollView(
              reverse: true,
              padding: const EdgeInsets.all(22),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: (bounds.maxHeight - 44)
                      .clamp(0, double.infinity)
                      .toDouble(),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.end,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: 13,
                  children: [
                    const Brand(size: 39, light: true, showIcon: false),
                    const EditorialTitle(
                      'Find your\n',
                      emphasis: 'next home.',
                      light: true,
                    ),
                    const Text(
                      'Explore properties for sale and rent in Jaipur.',
                      style: TextStyle(color: canvas),
                    ),
                    FilledButton.icon(
                      onPressed: () => continueTo('/'),
                      style: FilledButton.styleFrom(
                        backgroundColor: accent,
                        foregroundColor: plum,
                      ),
                      iconAlignment: IconAlignment.end,
                      icon: const Icon(Icons.arrow_forward),
                      label: const Text('Explore properties'),
                    ),
                    TextButton(
                      onPressed: () => continueTo('/login?next=%2Fprofile'),
                      style: TextButton.styleFrom(foregroundColor: canvas),
                      child: const Text('Already have an account? Sign in'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The Nivara wordmark, matching the website header.
class Brand extends StatelessWidget {
  const Brand({
    super.key,
    this.size = 24,
    this.light = false,
    this.showIcon = true,
  });
  final double size;
  final bool light;
  final bool showIcon;
  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      if (showIcon)
        Container(
          width: size * 1.2,
          height: size * 1.2,
          decoration: BoxDecoration(
            color: light ? accent : plum,
            borderRadius: BorderRadius.circular(size * .28),
          ),
          child: Icon(
            Icons.apartment,
            color: light ? plum : canvas,
            size: size * .78,
          ),
        ),
      if (showIcon) SizedBox(width: size * .3),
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
          color: light ? canvas : plum,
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
      backgroundColor: path == '/' ? plum : canvas,
      surfaceTintColor: Colors.transparent,
      foregroundColor: path == '/' ? canvas : plum,
      title: Brand(size: 25, light: path == '/', showIcon: false),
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
        NavigationBarTheme(
          data: NavigationBarTheme.of(context).copyWith(
            iconTheme: WidgetStateProperty.resolveWith(
              (states) => IconThemeData(
                color: path == '/' && !states.contains(WidgetState.selected)
                    ? canvas
                    : plum,
              ),
            ),
          ),
          child: NavigationBar(
            backgroundColor: path == '/' ? plum : canvas,
            indicatorColor: path == '/' ? accent : wash,
            labelTextStyle: WidgetStatePropertyAll(
              TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: path == '/' ? canvas : plum,
              ),
            ),
            selectedIndex: paths.contains(path) ? paths.indexOf(path) : 0,
            onDestinationSelected: (i) => context.go(paths[i]),
            destinations: const [
              NavigationDestination(
                icon: Icon(Icons.home_outlined),
                selectedIcon: Icon(Icons.home, color: plum),
                label: 'Home',
              ),
              NavigationDestination(
                icon: Icon(Icons.search),
                selectedIcon: Icon(Icons.search, color: plum),
                label: 'Explore',
              ),
              NavigationDestination(
                icon: Icon(Icons.add_box_outlined),
                selectedIcon: Icon(Icons.add_box, color: plum),
                label: 'Post',
              ),
              NavigationDestination(
                icon: Icon(Icons.favorite_border),
                selectedIcon: Icon(Icons.favorite, color: plum),
                label: 'Saved',
              ),
              NavigationDestination(
                icon: Icon(Icons.person_outline),
                selectedIcon: Icon(Icons.person, color: plum),
                label: 'Account',
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

void openLogin(BuildContext context, {bool register = false}) {
  final current = GoRouterState.of(context).uri.toString();
  context.push(
    '/login?next=${Uri.encodeQueryComponent(current)}${register ? '&mode=register' : ''}',
  );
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
  const Login({super.key, this.next, this.register = false});
  final String? next;
  final bool register;
  @override
  ConsumerState<Login> createState() => _LoginState();
}

class _LoginState extends ConsumerState<Login> {
  final form = GlobalKey<FormState>();
  final email = TextEditingController(),
      password = TextEditingController(),
      name = TextEditingController();
  late bool register = widget.register;
  bool busy = false;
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
      if (mounted) finish();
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

  /// Returns to where sign-in was requested, or to the profile page.
  void finish() {
    final next = widget.next;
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

  /// Leaves sign-in and keeps browsing as a guest.
  void skip() => context.canPop() ? context.pop() : context.go('/');

  Future<void> withGoogle(String clientId) async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await ref.read(sessionProvider.notifier).loginWithGoogle(clientId);
      if (mounted) finish();
    } on GoogleSignInException catch (e) {
      if (mounted && e.code != GoogleSignInExceptionCode.canceled) {
        setState(
          () => error = 'Google sign-in didn’t complete. Please try again or use your email.',
        );
      }
    } catch (e) {
      if (mounted) setState(() => error = errorMessage(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  bool hidden = true;
  @override
  Widget build(BuildContext context) {
    final config = ref.watch(configProvider).value ?? const {};
    final googleId = config['googleClientId'] as String?;
    final canReset = config['passwordReset'] == true;
    return Scaffold(
      appBar: AppBar(
        title: Text(register ? 'Create account' : 'Sign in'),
        actions: [
          TextButton(
            onPressed: busy ? null : skip,
            child: const Text('Skip for now'),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(18),
              child: SizedBox(
                height: 196,
                child: ImageBackdrop(
                  asset: interiorArtwork,
                  child: Align(
                    alignment: Alignment.bottomLeft,
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: EditorialTitle(
                        register ? 'Make yourself\n' : 'Welcome\n',
                        emphasis: register ? 'at home.' : 'back.',
                        light: true,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),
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
                    register ? 'It’s free and takes less than a minute.' : 'Sign in to manage saved properties, enquiries and listings.',
                    style: const TextStyle(color: muted),
                  ),
                  if (googleId != null && googleId.isNotEmpty) ...[
                    OutlinedButton.icon(
                      onPressed: busy ? null : () => withGoogle(googleId),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size.fromHeight(48),
                        foregroundColor: ink,
                        side: const BorderSide(color: line),
                      ),
                      icon: Image.asset(
                        'assets/google-g.png',
                        width: 18,
                        height: 18,
                      ),
                      label: const Text('Continue with Google'),
                    ),
                    const Row(
                      spacing: 10,
                      children: [
                        Expanded(child: Divider()),
                        Text(
                          'or use your email',
                          style: TextStyle(color: muted, fontSize: 13),
                        ),
                        Expanded(child: Divider()),
                      ],
                    ),
                  ],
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
                  if (!register && canReset)
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(
                        // The reset link arrives by email and opens on the website.
                        onPressed: () => launchUrl(
                          Uri.parse('$apiBase/forgot-password'),
                          mode: LaunchMode.externalApplication,
                        ),
                        child: const Text('Forgot password?'),
                      ),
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
                  Text.rich(
                    TextSpan(
                      text: 'By continuing you agree to Nivara’s ',
                      children: [
                        TextSpan(
                          text: 'terms',
                          style: const TextStyle(
                            decoration: TextDecoration.underline,
                          ),
                          recognizer: TapGestureRecognizer()
                            ..onTap = () => context.push('/info/terms'),
                        ),
                        const TextSpan(text: ' and '),
                        TextSpan(
                          text: 'privacy policy',
                          style: const TextStyle(
                            decoration: TextDecoration.underline,
                          ),
                          recognizer: TapGestureRecognizer()
                            ..onTap = () => context.push('/info/privacy'),
                        ),
                        const TextSpan(text: '.'),
                      ],
                    ),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: muted, fontSize: 12),
                  ),
                  TextButton(
                    onPressed: busy ? null : skip,
                    child: const Text('Continue as guest'),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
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
