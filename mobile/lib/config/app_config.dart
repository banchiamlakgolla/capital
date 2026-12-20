/// Central configuration for the Capital mobile app.
/// Override at build/run time:
///   flutter run --dart-define=API_BASE_URL=https://api.example.com/api/v1
class AppConfig {
  static const String appName = String.fromEnvironment(
    'APP_NAME',
    defaultValue: 'CAPITAL',
  );

  /// Default Android emulator loopback targets host localhost:4000.
  /// For physical devices or iOS simulator, pass --dart-define=API_BASE_URL=...
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:4000/api/v1',
  );

  static const String defaultFooterLabel = 'Powered by Capital Platform';
  static const Duration requestTimeout = Duration(seconds: 8);
}
