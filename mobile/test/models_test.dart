import 'package:flutter_test/flutter_test.dart';
import 'package:capital_pro_mobile/models/models.dart';

void main() {
  test('PostModel parses API v1 post payload correctly', () {
    final post = PostModel.fromJson({
      'id': 'post_123',
      'title': 'New Telegram Tg',
      'slug': 'new-telegram-tg',
      'post_type': 'app',
      'category': {'name': 'Apps', 'slug': 'apps'},
      'excerpt': 'Short summary',
      'body': 'Full description',
      'published_at': '2026-11-18T09:00:00Z',
      'thumbnail_url': 'https://cdn.example/image.webp',
      'media': [
        {'url': 'https://cdn.example/image.webp', 'type': 'image', 'alt_text': 'Logo'}
      ],
      'links': [
        {
          'id': 'link_456',
          'label': 'Download',
          'type': 'download',
          'destination_url': 'https://play.google.com/store/apps/details?id=org.telegram.messenger',
          'is_primary': true,
        }
      ],
    });

    expect(post.id, 'post_123');
    expect(post.category?.slug, 'apps');
    expect(post.primaryLink?.label, 'Download');
    expect(post.publishedAt?.year, 2026);
  });

  test('LaunchPromotionModel falls back to safe defaults', () {
    final promo = LaunchPromotionModel.fromJson({
      'id': 'promo_01',
      'title': 'Unlock your access now',
      'open_url': 'https://partner.example/',
    });

    expect(promo.openLabel, 'Open');
    expect(promo.continueLabel, 'Continue to app');
    expect(promo.footerLabel, 'Powered by Capital Platform');
  });
}
