import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import '../config/app_config.dart';
import '../models/models.dart';

class ApiService {
  ApiService({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;
  String? _anonymousSessionId;

  Future<String> _getSessionId() async {
    if (_anonymousSessionId != null) return _anonymousSessionId!;
    try {
      final prefs = await SharedPreferences.getInstance();
      final existing = prefs.getString('anon_session_id');
      if (existing != null && existing.isNotEmpty) {
        _anonymousSessionId = existing;
        return existing;
      }
      final rng = Random.secure();
      final bytes = List<int>.generate(12, (_) => rng.nextInt(256));
      final id = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
      await prefs.setString('anon_session_id', id);
      _anonymousSessionId = id;
      return id;
    } catch (_) {
      return 'ephemeral';
    }
  }

  Uri _uri(String path, [Map<String, String>? query]) {
    final base = AppConfig.apiBaseUrl.replaceAll(RegExp(r'/$'), '');
    return Uri.parse('$base$path').replace(queryParameters: query);
  }

  Future<Map<String, dynamic>> _getJson(String path, [Map<String, String>? query]) async {
    final res = await _client.get(_uri(path, query)).timeout(AppConfig.requestTimeout);
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw ApiException('Unable to load content (${res.statusCode}).');
    }
    return jsonDecode(res.body) as Map<String, dynamic>;
  }

  /// Fetch active launch promotion. Returns null on error so user is never trapped (FR-02).
  Future<LaunchPromotionModel?> fetchActivePromotion() async {
    try {
      final data = await _getJson('/launch-promotions/active');
      final promoMap = data['promotion'];
      if (promoMap is Map<String, dynamic>) {
        return LaunchPromotionModel.fromJson(promoMap);
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  /// Fetch enabled ad placements. Returns empty list on failure so ads never block browsing.
  Future<List<AdPlacementModel>> fetchActiveAdPlacements() async {
    try {
      final data = await _getJson('/ad-placements/active');
      return (data['items'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(AdPlacementModel.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<List<CategoryModel>> fetchCategories() async {
    final data = await _getJson('/categories');
    return (data['items'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(CategoryModel.fromJson)
        .toList();
  }

  Future<PagedPosts> fetchPosts({
    String? category,
    String? postType,
    String sort = 'newest',
    int page = 1,
    int limit = 15,
  }) async {
    final query = <String, String>{
      'sort': sort,
      'page': '$page',
      'limit': '$limit',
    };
    if (category != null && category.isNotEmpty) query['category'] = category;
    if (postType != null && postType.isNotEmpty) query['post_type'] = postType;

    final data = await _getJson('/posts', query);
    return _parsePagedPosts(data);
  }

  Future<PagedPosts> fetchCategoryPosts(String slug, {int page = 1, int limit = 15}) async {
    final data = await _getJson('/categories/$slug/posts', {
      'page': '$page',
      'limit': '$limit',
    });
    return _parsePagedPosts(data);
  }

  Future<PagedPosts> searchPosts(String q, {String? postType, int page = 1, int limit = 15}) async {
    final query = <String, String>{
      'q': q,
      'page': '$page',
      'limit': '$limit',
    };
    if (postType != null && postType.isNotEmpty) query['post_type'] = postType;
    final data = await _getJson('/search', query);
    return _parsePagedPosts(data);
  }

  Future<PostModel> fetchPostDetail(String id) async {
    final data = await _getJson('/posts/$id');
    return PostModel.fromJson(data);
  }

  Future<List<PostModel>> fetchRelatedPosts(String id) async {
    try {
      final data = await _getJson('/posts/$id/related');
      return (data['items'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(PostModel.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  /// Best-effort view tracking — never throws or blocks UI.
  void trackPostView(String postId, {String sourceScreen = 'post_detail'}) {
    unawaited(() async {
      try {
        final sid = await _getSessionId();
        await _client
            .post(
              _uri('/posts/$postId/view'),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({
                'source_screen': sourceScreen,
                'anonymous_session_id': sid,
              }),
            )
            .timeout(const Duration(seconds: 4));
      } catch (_) {}
    }());
  }

  /// Best-effort outbound click tracking — NEVER blocks external navigation (FR-09).
  void trackOutboundClick({
    String? linkId,
    String? promotionId,
    required String eventType,
    required String sourceScreen,
  }) {
    unawaited(() async {
      try {
        final sid = await _getSessionId();
        await _client
            .post(
              _uri('/click-events'),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({
                if (linkId != null) 'link_id': linkId,
                if (promotionId != null) 'promotion_id': promotionId,
                'event_type': eventType,
                'source_screen': sourceScreen,
                'anonymous_session_id': sid,
              }),
            )
            .timeout(const Duration(seconds: 4));
      } catch (_) {}
    }());
  }

  /// Validates http/https scheme strictly and opens external destination.
  Future<bool> openValidatedExternalUrl(String rawUrl) async {
    final uri = Uri.tryParse(rawUrl.trim());
    if (uri == null || (uri.scheme != 'https' && uri.scheme != 'http') || uri.host.isEmpty) {
      return false;
    }
    return launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  PagedPosts _parsePagedPosts(Map<String, dynamic> data) {
    final items = (data['items'] as List<dynamic>? ?? [])
        .whereType<Map<String, dynamic>>()
        .map(PostModel.fromJson)
        .toList();
    final pagination = data['pagination'] as Map<String, dynamic>? ?? {};
    return PagedPosts(
      items: items,
      page: (pagination['page'] as num?)?.toInt() ?? 1,
      hasMore: pagination['has_more'] == true,
      total: (pagination['total'] as num?)?.toInt() ?? items.length,
    );
  }
}

class ApiException implements Exception {
  final String message;
  const ApiException(this.message);
  @override
  String toString() => message;
}
