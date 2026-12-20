import 'package:flutter/material.dart';

import '../config/app_config.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import 'main_shell.dart';

/// Launch Advertisement Interstitial (v1.1 wireframe).
/// - Dimmed splash backdrop with subtle app emblem.
/// - Persistent top "Continue to app" pill bar — never traps the visitor.
/// - Configurable partner card with Advertisement badge and explicit Open action.
/// - Graceful fallback: if API fails or no active campaign exists, navigates straight to Home.
class SplashPromoScreen extends StatefulWidget {
  const SplashPromoScreen({super.key, required this.api});

  final ApiService api;

  @override
  State<SplashPromoScreen> createState() => _SplashPromoScreenState();
}

class _SplashPromoScreenState extends State<SplashPromoScreen> {
  LaunchPromotionModel? _promotion;
  bool _loading = true;
  bool _navigated = false;

  @override
  void initState() {
    super.initState();
    _loadPromotion();
  }

  Future<void> _loadPromotion() async {
    final promo = await widget.api.fetchActivePromotion();
    if (!mounted) return;
    if (promo == null) {
      _continueToApp();
      return;
    }
    setState(() {
      _promotion = promo;
      _loading = false;
    });
  }

  void _continueToApp() {
    if (_navigated || !mounted) return;
    _navigated = true;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => MainShell(api: widget.api)),
    );
  }

  Future<void> _openPromotion() async {
    final promo = _promotion;
    if (promo == null) return;
    // Best-effort tracking — never blocks navigation (FR-09)
    widget.api.trackOutboundClick(
      promotionId: promo.id,
      eventType: 'promotion_click',
      sourceScreen: 'launch_interstitial',
    );
    await widget.api.openValidatedExternalUrl(promo.openUrl);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        backgroundColor: Color(0xFF1E293B),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _BrandEmblem(size: 64),
              SizedBox(height: 16),
              Text(
                AppConfig.appName,
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.8,
                ),
              ),
              SizedBox(height: 18),
              SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(
                  strokeWidth: 2.5,
                  color: AppTheme.accentLime,
                ),
              ),
            ],
          ),
        ),
      );
    }

    final promo = _promotion!;

    return Scaffold(
      backgroundColor: const Color(0xFF737373),
      body: Stack(
        children: [
          // Dimmed underlying splash emblem
          const Center(
            child: Opacity(
              opacity: 0.45,
              child: _BrandEmblem(size: 160),
            ),
          ),

          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  // Persistent top bar with App Name + Continue to app
                  Material(
                    color: Colors.white,
                    elevation: 3,
                    borderRadius: BorderRadius.circular(999),
                    child: InkWell(
                      onTap: _continueToApp,
                      borderRadius: BorderRadius.circular(999),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        child: Row(
                          children: [
                            const _BrandEmblem(size: 30, radius: 8),
                            const SizedBox(width: 10),
                            const Text(
                              AppConfig.appName,
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 15,
                                color: AppTheme.textDark,
                              ),
                            ),
                            const Spacer(),
                            Text(
                              promo.continueLabel,
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                                color: AppTheme.textSecondary,
                              ),
                            ),
                            const SizedBox(width: 4),
                            const Icon(
                              Icons.chevron_right_rounded,
                              color: Color(0xFF0EA5E9),
                              size: 22,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),

                  // Centered Advertisement Card
                  Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(18),
                      boxShadow: const [
                        BoxShadow(
                          color: Colors.black26,
                          blurRadius: 24,
                          offset: Offset(0, 12),
                        ),
                      ],
                    ),
                    child: Stack(
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(22, 36, 22, 20),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (promo.imageUrl != null && promo.imageUrl!.isNotEmpty) ...[
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(12),
                                  child: Image.network(
                                    promo.imageUrl!,
                                    width: double.infinity,
                                    height: 150,
                                    fit: BoxFit.cover,
                                    semanticLabel: promo.title,
                                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                                  ),
                                ),
                                const SizedBox(height: 14),
                              ],
                              Text(
                                promo.title,
                                style: const TextStyle(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.black,
                                  height: 1.22,
                                ),
                              ),
                              if (promo.description.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                Text(
                                  promo.description,
                                  style: const TextStyle(
                                    fontSize: 15.5,
                                    color: Color(0xFF6B7280),
                                    height: 1.4,
                                  ),
                                ),
                              ],
                              const SizedBox(height: 22),
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      promo.partnerName,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w600,
                                        color: AppTheme.textDark,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  ElevatedButton(
                                    onPressed: _openPromotion,
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: AppTheme.primaryPurple,
                                      foregroundColor: Colors.white,
                                      elevation: 0,
                                      padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 13),
                                      shape: const StadiumBorder(),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                          promo.openLabel,
                                          style: const TextStyle(
                                            fontSize: 16,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        const Icon(Icons.arrow_forward_rounded, size: 18),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        // Advertisement disclosure pill
                        Positioned(
                          top: 8,
                          left: 8,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: const Color(0xFF94A3B8),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: const Text(
                              'Advertisement',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ),
                        const Positioned(
                          top: 6,
                          right: 6,
                          child: Tooltip(
                            message: 'Configurable partner promotion. Tap Continue to app anytime.',
                            child: Icon(
                              Icons.info_outline_rounded,
                              color: Color(0xFF0D9488),
                              size: 20,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Configurable footer credit
                  Text(
                    promo.footerLabel.isNotEmpty
                        ? promo.footerLabel
                        : AppConfig.defaultFooterLabel,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                      color: Color(0xFF1F2937),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _BrandEmblem extends StatelessWidget {
  const _BrandEmblem({required this.size, this.radius = 999});

  final double size;
  final double radius;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppTheme.accentLime,
        borderRadius: BorderRadius.circular(radius),
      ),
      child: Icon(
        Icons.auto_awesome_rounded,
        color: Colors.black,
        size: size * 0.56,
      ),
    );
  }
}
