import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const _definedApiBase = String.fromEnvironment('API_BASE_URL');

/// The live Nivara website, whose REST API the app uses by default.
const liveSite = 'https://property99.vercel.app';

/// The API server: the live website unless a build passes
/// --dart-define=API_BASE_URL=... (for example http://10.0.2.2:3300 for the local demo on an emulator).
final String apiBase = _definedApiBase.isNotEmpty ? _definedApiBase : liveSite;

/// Why this build cannot talk to the API, or null when it is configured correctly.
String? get configurationProblem {
  final uri = Uri.tryParse(apiBase);
  if (apiBase.isEmpty || uri == null || !uri.hasAuthority) {
    return 'This build has no API address. Rebuild with --dart-define=API_BASE_URL=https://your-domain.';
  }
  if (kReleaseMode && (uri.scheme != 'https' || isLocalHost(uri.host))) {
    return 'Release builds must use a public HTTPS API address, not $apiBase.';
  }
  return null;
}

bool isLocalHost(String host) =>
    host == 'localhost' ||
    host == '10.0.2.2' ||
    host.startsWith('127.') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.');

/// Better Auth checks the Origin of sign-in requests against its own URL. On the
/// emulator the host machine is 10.0.2.2, while the server knows itself as localhost.
String get requestOrigin {
  if (authOrigin.isNotEmpty) return authOrigin;
  final uri = Uri.parse(apiBase);
  return uri.host == '10.0.2.2'
      ? uri.replace(host: 'localhost').origin
      : uri.origin;
}

const pushEnabled = bool.fromEnvironment('ENABLE_FCM');
const authOrigin = String.fromEnvironment('AUTH_ORIGIN');
typedef RowData = Map<String, dynamic>;
final apiProvider = Provider((ref) => MarketApi());
final sessionProvider = AsyncNotifierProvider<Session, bool>(Session.new);
final mastersProvider = FutureProvider(
  (ref) async =>
      Map<String, dynamic>.from(await ref.watch(apiProvider).get('masters')),
);
final settingsProvider = FutureProvider(
  (ref) async =>
      Map<String, dynamic>.from(await ref.watch(apiProvider).get('settings')),
);

List<RowData> rows(dynamic value) => (value as List).cast<RowData>();
String readable(Object? value) =>
    (value ?? '').toString().toLowerCase().replaceAll('_', ' ');
String photoUrl(String path) => Uri.parse(apiBase).resolve(path).toString();

/// Shows messages (such as an expired session) from outside any screen.
final messengerKey = GlobalKey<ScaffoldMessengerState>();

/// Indian digit grouping: 123456 → 1,23,456.
String indian(num value) {
  final digits = value.round().abs().toString();
  final sign = value < 0 ? '-' : '';
  if (digits.length <= 3) return '$sign$digits';
  final last = digits.substring(digits.length - 3);
  var rest = digits.substring(0, digits.length - 3);
  final groups = <String>[];
  while (rest.length > 2) {
    groups.insert(0, rest.substring(rest.length - 2));
    rest = rest.substring(0, rest.length - 2);
  }
  if (rest.isNotEmpty) groups.insert(0, rest);
  return '$sign${groups.join(',')},$last';
}

String money(Object? value) {
  final amount = double.tryParse('${value ?? ''}');
  if (amount == null) return 'Price on request';
  String compact(double a) =>
      a.toStringAsFixed(2).replaceFirst(RegExp(r'\.?0+$'), '');
  if (amount >= 10000000) return '₹${compact(amount / 10000000)} Cr';
  if (amount >= 100000) return '₹${compact(amount / 100000)} Lac';
  return '₹${indian(amount)}';
}

/// "₹5,106 / sq ft" for sale listings, or null when it cannot be computed.
String? perSqft(Object? price, Object? squareFeet) {
  final p = double.tryParse('${price ?? ''}'),
      a = double.tryParse('${squareFeet ?? ''}');
  if (p == null || a == null || p <= 0 || a <= 0) return null;
  return '₹${indian(p / a)} / sq ft';
}

String areaText(Object? area, [Object? unit]) {
  final value = double.tryParse('${area ?? ''}');
  if (value == null) return '';
  return '${indian(value)} ${unit ?? 'sq ft'}';
}

const _months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
String shortDate(Object? value) {
  final date = DateTime.tryParse('${value ?? ''}')
      ?.toUtc()
      .add(const Duration(hours: 5, minutes: 30));
  return date == null
      ? ''
      : '${date.day} ${_months[date.month - 1]} ${date.year}';
}

String timeAgo(Object? value, [DateTime? now]) {
  final date = DateTime.tryParse('${value ?? ''}');
  if (date == null) return '';
  final days = (now ?? DateTime.now()).difference(date).inDays;
  if (days <= 0) return 'Today';
  if (days == 1) return 'Yesterday';
  if (days < 7) return '$days days ago';
  if (days < 31) return days < 14 ? '1 week ago' : '${days ~/ 7} weeks ago';
  return shortDate(value);
}

String capitalised(Object? value) {
  final text = readable(value);
  return text.isEmpty ? '' : text[0].toUpperCase() + text.substring(1);
}

String errorMessage(Object error) {
  if (error is DioException) {
    switch (error.type) {
      case DioExceptionType.connectionError:
        return 'You appear to be offline. Check your connection and try again.';
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.sendTimeout:
        return 'Nivara is taking longer than usual to respond. Please try again.';
      default:
        break;
    }
    if (error.response?.statusCode == 429) {
      return 'Too many attempts. Please wait a minute and try again.';
    }
    final body = error.response?.data;
    if (body is Map) {
      final detail = body['error'];
      if (detail is Map && detail['message'] is String) {
        return detail['message'];
      }
      if (body['message'] is String) return body['message'];
    }
    return error.response?.statusCode == 401
        ? 'Sign in to continue.'
        : 'Unable to reach Nivara. Please try again.';
  }
  return error.toString().replaceFirst('Exception: ', '');
}

class MarketApi {
  final storage = const FlutterSecureStorage();
  final dio = Dio(
    BaseOptions(
      baseUrl: apiBase,
      connectTimeout: const Duration(seconds: 12),
      receiveTimeout: const Duration(seconds: 20),
    ),
  );
  String? token;
  String? deviceToken;

  /// Called when the server rejects a stored session (expired, revoked or suspended).
  void Function()? onSessionExpired;
  StreamSubscription<String>? pushSubscription;

  MarketApi() {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          if (options.path.startsWith('/api/auth/') &&
              options.method != 'GET') {
            options.headers['Origin'] = requestOrigin;
          }
          final value = token;
          if (value != null) options.headers['Authorization'] = 'Bearer $value';
          handler.next(options);
        },
        onError: (error, handler) async {
          final path = error.requestOptions.path;
          if (error.response?.statusCode == 401 &&
              token != null &&
              !path.startsWith('/api/auth/')) {
            await clear();
            onSessionExpired?.call();
          }
          handler.next(error);
        },
      ),
    );
  }
  Future<dynamic> call(String path, String method, [dynamic data]) async {
    final response = await dio.request(
      '/api/v1/$path',
      data: data,
      options: Options(method: method),
    );
    return (response.data as Map)['data'];
  }

  Future<dynamic> get(String path) => call(path, 'GET');
  Future<bool> restore() async {
    token = await storage.read(key: 'session');
    if (token == null) return false;
    try {
      await get('profile');
    } on DioException catch (e) {
      if (e.response?.statusCode != 401) rethrow;
      await clear();
      return false;
    }
    unawaited(registerPush());
    return true;
  }

  Future<void> authenticate(String email, String password, String? name) async {
    final action = name == null ? 'sign-in' : 'sign-up';
    final response = await dio.post(
      '/api/auth/$action/email',
      data: {
        'email': email,
        'password': password,
        'rememberMe': true,
        'name': ?name,
      },
    );
    final value = response.headers.value('set-auth-token');
    if (value == null || value.isEmpty) {
      throw Exception('The server did not return a native session.');
    }
    token = value;
    try {
      await get('profile');
      await storage.write(key: 'session', value: value);
    } catch (_) {
      await clear();
      rethrow;
    }
    unawaited(registerPush());
  }

  Future<void> registerPush() async {
    if (!pushEnabled || Firebase.apps.isEmpty || token == null) return;
    try {
      final messaging = FirebaseMessaging.instance;
      final permission = await messaging.requestPermission();
      if (permission.authorizationStatus == AuthorizationStatus.denied) return;
      await pushSubscription?.cancel();
      pushSubscription = messaging.onRegistered.listen((value) async {
        try {
          if (token == null) return;
          await call('devices', 'PUT', {'token': value});
          deviceToken = value;
          await storage.write(key: 'firebase-device', value: value);
        } catch (_) {}
      });
      await messaging.register();
    } catch (_) {
      // In-app notifications remain available when device registration fails.
    }
  }

  Future<void> signOut() async {
    await pushSubscription?.cancel();
    if (pushEnabled && Firebase.apps.isNotEmpty) {
      try {
        final device =
            deviceToken ?? await storage.read(key: 'firebase-device');
        if (device != null) await call('devices', 'DELETE', {'token': device});
        await FirebaseMessaging.instance.unregister();
      } catch (_) {}
    }
    try {
      await dio.post('/api/auth/sign-out', data: <String, dynamic>{});
    } catch (_) {
      // Signing out locally still succeeds when the network is unavailable.
    }
    await clear();
  }

  Future<void> clear() async {
    await pushSubscription?.cancel();
    token = null;
    deviceToken = null;
    await storage.delete(key: 'firebase-device');
    await storage.delete(key: 'session');
  }
}

class Session extends AsyncNotifier<bool> {
  @override
  Future<bool> build() {
    final api = ref.watch(apiProvider);
    api.onSessionExpired = () {
      state = const AsyncData(false);
      messengerKey.currentState?.showSnackBar(
        const SnackBar(
          content: Text('Your session has expired. Please sign in again.'),
        ),
      );
    };
    return api.restore();
  }

  Future<void> login(String email, String password, String? name) async {
    await ref.read(apiProvider).authenticate(email, password, name);
    state = const AsyncData(true);
  }

  Future<void> logout() async {
    await ref.read(apiProvider).signOut();
    state = const AsyncData(false);
  }

  Future<void> delete(String password) async {
    final api = ref.read(apiProvider);
    await api.call('profile', 'DELETE', {'password': password});
    await api.clear();
    state = const AsyncData(false);
  }
}

/// Up to three properties picked for side-by-side comparison, kept across launches.
final compareProvider = NotifierProvider<CompareList, List<RowData>>(
  CompareList.new,
);

class CompareList extends Notifier<List<RowData>> {
  static const limit = 3;
  @override
  List<RowData> build() {
    unawaited(_load());
    return const [];
  }

  Future<void> _load() async {
    try {
      final raw = await ref.read(apiProvider).storage.read(key: 'compare');
      if (raw == null) return;
      state = (jsonDecode(raw) as List)
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
    } catch (_) {}
  }

  bool contains(Object? slug) => state.any((p) => p['slug'] == slug);

  /// Adds or removes a property. Returns false when the list is already full.
  bool toggle(RowData property) {
    if (contains(property['slug'])) {
      state = state.where((p) => p['slug'] != property['slug']).toList();
    } else {
      if (state.length >= limit) return false;
      state = [
        ...state,
        {'slug': property['slug'], 'title': property['title']},
      ];
    }
    unawaited(
      ref
          .read(apiProvider)
          .storage
          .write(key: 'compare', value: jsonEncode(state)),
    );
    return true;
  }

  void clear() {
    state = const [];
    unawaited(ref.read(apiProvider).storage.delete(key: 'compare'));
  }
}
