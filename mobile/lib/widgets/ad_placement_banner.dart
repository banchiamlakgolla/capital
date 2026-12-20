import 'package:flutter/material.dart';

import '../models/models.dart';
import '../theme/app_theme.dart';

/// Clearly labelled advertisement slot (distinct from editorial content and downloads).
class AdPlacementBanner extends StatelessWidget {
  const AdPlacementBanner({
    super.key,
    required this.placement,
    this.compact = false,
  });

  final AdPlacementModel placement;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.symmetric(
        horizontal: 14,
        vertical: compact ? 10 : 14,
      ),
      decoration: BoxDecoration(
        color: AppTheme.adBg,
        border: Border.all(color: AppTheme.adBorder),
        borderRadius: BorderRadius.circular(compact ? 10 : 14),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
            decoration: BoxDecoration(
              color: const Color(0xFFF59E0B),
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              placement.disclosureLabel,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 10,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              compact
                  ? '${placement.label} (${placement.provider})'
                  : 'Advertisement placement — provider integration pending confirmation.',
              maxLines: compact ? 1 : 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 12,
                color: Color(0xFF78350F),
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
