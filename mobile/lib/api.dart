import 'dart:async';

import 'package:dio/dio.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const apiBase = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:3000',
);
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
String money(Object? value) {
  final amount = double.tryParse('$value');
  if (amount == null) return 'Price on request';
  String compact(double a) =>
      a.toStringAsFixed(2).replaceFirst(RegExp(r'\.?0+$'), '');
  if (amount >= 10000000) return '₹${compact(amount / 10000000)} Cr';
  if (amount >= 100000) return '₹${compact(amount / 100000)} Lac';
  return '₹${amount.toStringAsFixed(0)}';
}

String errorMessage(Object error) {
  if (error is DioException) {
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
  StreamSubscription<String>? pushSubscription;

  MarketApi() {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          if (options.path.startsWith('/api/auth/') &&
              options.method != 'GET') {
            options.headers['Origin'] = authOrigin.isNotEmpty
                ? authOrigin
                : apiBase == 'http://10.0.2.2:3000'
                ? 'http://localhost:3000'
                : Uri.parse(apiBase).origin;
          }
          final value = token;
          if (value != null) options.headers['Authorization'] = 'Bearer $value';
          handler.next(options);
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
    await dio.post('/api/auth/sign-out', data: <String, dynamic>{});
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
  Future<bool> build() => ref.watch(apiProvider).restore();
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
