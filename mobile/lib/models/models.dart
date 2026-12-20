class CategoryModel {
  final String id;
  final String name;
  final String slug;
  final String description;
  final String icon;
  final int postCount;

  const CategoryModel({
    required this.id,
    required this.name,
    required this.slug,
    required this.description,
    required this.icon,
    required this.postCount,
  });

  factory CategoryModel.fromJson(Map<String, dynamic> json) {
    return CategoryModel(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      slug: json['slug']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      icon: json['icon']?.toString() ?? 'folder',
      postCount: (json['post_count'] as num?)?.toInt() ?? 0,
    );
  }
}

class PostMediaModel {
  final String url;
  final String type;
  final String altText;

  const PostMediaModel({
    required this.url,
    required this.type,
    required this.altText,
  });

  factory PostMediaModel.fromJson(Map<String, dynamic> json) {
    return PostMediaModel(
      url: json['url']?.toString() ?? '',
      type: json['type']?.toString() ?? 'image',
      altText: json['alt_text']?.toString() ?? '',
    );
  }
}

class ExternalLinkModel {
  final String id;
  final String label;
  final String type;
  final String destinationUrl;
  final bool isPrimary;

  const ExternalLinkModel({
    required this.id,
    required this.label,
    required this.type,
    required this.destinationUrl,
    required this.isPrimary,
  });

  factory ExternalLinkModel.fromJson(Map<String, dynamic> json) {
    return ExternalLinkModel(
      id: json['id']?.toString() ?? '',
      label: json['label']?.toString() ?? 'Open',
      type: json['type']?.toString() ?? 'visit',
      destinationUrl: json['destination_url']?.toString() ?? '',
      isPrimary: json['is_primary'] == true,
    );
  }
}

class PostModel {
  final String id;
  final String title;
  final String slug;
  final String postType;
  final String excerpt;
  final String body;
  final bool isFeatured;
  final String? thumbnailUrl;
  final CategoryRef? category;
  final DateTime? publishedAt;
  final List<PostMediaModel> media;
  final List<ExternalLinkModel> links;

  const PostModel({
    required this.id,
    required this.title,
    required this.slug,
    required this.postType,
    required this.excerpt,
    required this.body,
    required this.isFeatured,
    this.thumbnailUrl,
    this.category,
    this.publishedAt,
    required this.media,
    required this.links,
  });

  ExternalLinkModel? get primaryLink {
    if (links.isEmpty) return null;
    for (final l in links) {
      if (l.isPrimary) return l;
    }
    return links.first;
  }

  factory PostModel.fromJson(Map<String, dynamic> json) {
    final mediaList = (json['media'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(PostMediaModel.fromJson)
        .toList();
    final linkList = (json['links'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(ExternalLinkModel.fromJson)
        .toList();
    final catMap = json['category'] is Map<String, dynamic>
        ? json['category'] as Map<String, dynamic>
        : null;
    DateTime? published;
    final rawPub = json['published_at']?.toString();
    if (rawPub != null && rawPub.isNotEmpty) {
      published = DateTime.tryParse(rawPub);
    }

    return PostModel(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      slug: json['slug']?.toString() ?? '',
      postType: json['post_type']?.toString() ?? 'world',
      excerpt: json['excerpt']?.toString() ?? '',
      body: json['body']?.toString() ?? '',
      isFeatured: json['is_featured'] == true,
      thumbnailUrl: json['thumbnail_url']?.toString(),
      category: catMap != null ? CategoryRef.fromJson(catMap) : null,
      publishedAt: published,
      media: mediaList,
      links: linkList,
    );
  }
}

class CategoryRef {
  final String name;
  final String slug;

  const CategoryRef({required this.name, required this.slug});

  factory CategoryRef.fromJson(Map<String, dynamic> json) {
    return CategoryRef(
      name: json['name']?.toString() ?? '',
      slug: json['slug']?.toString() ?? '',
    );
  }
}

class LaunchPromotionModel {
  final String id;
  final String partnerName;
  final String title;
  final String description;
  final String? imageUrl;
  final String openLabel;
  final String openUrl;
  final String continueLabel;
  final String footerLabel;
  final int countdownSeconds;

  const LaunchPromotionModel({
    required this.id,
    required this.partnerName,
    required this.title,
    required this.description,
    this.imageUrl,
    required this.openLabel,
    required this.openUrl,
    required this.continueLabel,
    required this.footerLabel,
    required this.countdownSeconds,
  });

  factory LaunchPromotionModel.fromJson(Map<String, dynamic> json) {
    return LaunchPromotionModel(
      id: json['id']?.toString() ?? '',
      partnerName: json['partner_name']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      imageUrl: json['image_url']?.toString(),
      openLabel: json['open_label']?.toString() ?? 'Open',
      openUrl: json['open_url']?.toString() ?? '',
      continueLabel: json['continue_label']?.toString() ?? 'Continue to app',
      footerLabel: json['footer_label']?.toString() ?? 'Powered by Capital Platform',
      countdownSeconds: (json['countdown_seconds'] as num?)?.toInt() ?? 0,
    );
  }
}

class AdPlacementModel {
  final String key;
  final String label;
  final String provider;
  final bool enabled;
  final Map<String, dynamic> config;

  const AdPlacementModel({
    required this.key,
    required this.label,
    required this.provider,
    required this.enabled,
    required this.config,
  });

  String get disclosureLabel =>
      config['disclosure_label']?.toString() ?? 'Advertisement';

  int get frequencyEveryNPosts =>
      (config['frequency_every_n_posts'] as num?)?.toInt() ?? 3;

  factory AdPlacementModel.fromJson(Map<String, dynamic> json) {
    return AdPlacementModel(
      key: json['placement_key']?.toString() ?? '',
      label: json['label']?.toString() ?? 'Advertisement',
      provider: json['provider']?.toString() ?? 'none',
      enabled: json['enabled'] == true,
      config: json['config'] is Map<String, dynamic>
          ? json['config'] as Map<String, dynamic>
          : {},
    );
  }
}

class PagedPosts {
  final List<PostModel> items;
  final int page;
  final bool hasMore;
  final int total;

  const PagedPosts({
    required this.items,
    required this.page,
    required this.hasMore,
    required this.total,
  });
}
