import 'package:flutter/material.dart';

import 'config/app_config.dart';
import 'screens/splash_promo_screen.dart';
import 'services/api_service.dart';
import 'theme/app_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(CapitalDiscoveryApp(api: ApiService()));
}

class CapitalDiscoveryApp extends StatelessWidget {
  const CapitalDiscoveryApp({super.key, required this.api});

  final ApiService api;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: AppConfig.appName,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      home: SplashPromoScreen(api: api),
    );
  }
}
