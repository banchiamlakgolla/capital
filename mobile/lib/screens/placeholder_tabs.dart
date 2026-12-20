import 'package:flutter/material.dart';

import '../theme/app_theme.dart';

/// Placeholder screen for the provisional "Play" tab.
/// Per SRS Section 3.2, SMS short-code 8186 functionality is explicitly excluded
/// until purpose, cost, consent, and provider are confirmed by the project owner.
class PlayPlaceholderScreen extends StatelessWidget {
  const PlayPlaceholderScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Play', style: TextStyle(fontWeight: FontWeight.w800))),
      body: const Center(
        child: Padding(
          padding: EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.play_circle_outline_rounded, size: 54, color: AppTheme.textMuted),
              SizedBox(height: 14),
              Text(
                'Feature Pending Confirmation',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: AppTheme.textDark),
              ),
              SizedBox(height: 8),
              Text(
                'The Play section is intentionally disabled for this baseline release pending product-owner clarification. No SMS or paid short-code action is triggered.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13.5, color: AppTheme.textSecondary, height: 1.45),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Placeholder screen for the provisional "Saved" tab.
/// Per SRS Section 3.2, bookmarking and public accounts are excluded until confirmed.
class SavedPlaceholderScreen extends StatelessWidget {
  const SavedPlaceholderScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Saved', style: TextStyle(fontWeight: FontWeight.w800))),
      body: const Center(
        child: Padding(
          padding: EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.bookmark_border_rounded, size: 54, color: AppTheme.textMuted),
              SizedBox(height: 14),
              Text(
                'Saved — Coming Soon',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: AppTheme.textDark),
              ),
              SizedBox(height: 8),
              Text(
                'Bookmarking behavior is pending owner confirmation. Public visitor accounts are not required in this initial release.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13.5, color: AppTheme.textSecondary, height: 1.45),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
