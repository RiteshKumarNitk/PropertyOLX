# Nivara mobile

Flutter client for Android and iOS. It shares the Nivara REST API with the public website and admin console. Complete the API and database setup in the [root README](../README.md) before running the client.

From this directory, run flutter pub get. For the Android emulator, run:

```sh
flutter run   # uses https://property99.vercel.app
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000   # local server on an emulator
```

See the root README for HTTPS origins, secure sessions, Firebase configuration and release signing. Run flutter analyze and flutter test to check the client.
