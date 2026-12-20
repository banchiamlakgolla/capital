import 'package:flutter/material.dart';

import '../config/app_config.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/ad_placement_banner.dart';
import '../widgets/post_card.dart';
import '../widgets/state_views.dart';
import 'post_detail_screen.dart';
import 'search_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.api});

  final ApiService api;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _scrollController = ScrollController();
  final List<PostModel> _posts = [];
  AdPlacementModel? _inFeedAd;
  AdPlacementModel? _bottomAd;

  bool _loading = true;
  bool _loadingMore = false;
  bool _hasMore = true;
  int _page = 1;
  String? _error;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    _loadInitial();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >=
            _scrollController.position.maxScrollExtent - 200 &&
        !_loadingMore &&
        _hasMore &&
        !_loading) {
      _loadMore();
    }
  }

  Future<void> _loadInitial() async {
    setState(() {
      _loading = true;
      _error = null;
      _page = 1;
    });

    try {
      final results = await Future.wait([
        widget.api.fetchPosts(page: 1, limit: 12),
        widget.api.fetchActiveAdPlacements(),
      ]);
      if (!mounted) return;

      final paged = results[0] as PagedPosts;
      final ads = results[1] as List<AdPlacementModel>;
      AdPlacementModel? inFeed;
      AdPlacementModel? bottom;
      for (final ad in ads) {
        if (ad.key == 'home_in_feed' && ad.enabled) inFeed = ad;
        if (ad.key == 'home_bottom_banner' && ad.enabled) bottom = ad;
      }

      setState(() {
        _posts
          ..clear()
          ..addAll(paged.items);
        _hasMore = paged.hasMore;
        _inFeedAd = inFeed;
        _bottomAd = bottom;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'Unable to load the feed. Check your connection and try again.';
        _loading = false;
      });
    }
  }

  Future<void> _loadMore() async {
    setState(() => _loadingMore = true);
    try {
      final nextPage = _page + 1;
      final paged = await widget.api.fetchPosts(page: nextPage, limit: 12);
      if (!mounted) return;
      setState(() {
        _posts.addAll(paged.items);
        _page = nextPage;
        _hasMore = paged.hasMore;
        _loadingMore = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingMore = false);
    }
  }

  void _openPost(PostModel post) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => PostDetailScreen(api: widget.api, postId: post.id, initialPost: post),
      ),
    );
  }

  void _openSearch() {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => SearchScreen(api: widget.api)),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              width: 28,
              height: 28,
              decoration: BoxDecoration(
                color: AppTheme.accentLime,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.auto_awesome_rounded, size: 17, color: Colors.black),
            ),
            const SizedBox(width: 10),
            const Text(
              AppConfig.appName,
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18, letterSpacing: 0.3),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Search content',
            onPressed: _openSearch,
            icon: const Icon(Icons.search_rounded),
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                    ? ErrorRetryView(message: _error!, onRetry: _loadInitial)
                    : RefreshIndicator(
                        onRefresh: _loadInitial,
                        child: ListView(
                          controller: _scrollController,
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                          children: [
                            // Search entry bar
                            Material(
                              color: AppTheme.surface,
                              borderRadius: BorderRadius.circular(12),
                              child: InkWell(
                                onTap: _openSearch,
                                borderRadius: BorderRadius.circular(12),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                                  decoration: BoxDecoration(
                                    border: Border.all(color: AppTheme.border),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: const Row(
                                    children: [
                                      Icon(Icons.search_rounded, color: AppTheme.textMuted, size: 20),
                                      SizedBox(width: 10),
                                      Text(
                                        'Search apps, videos, airdrops, tech…',
                                        style: TextStyle(color: AppTheme.textMuted, fontSize: 14),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 14),

                            if (_posts.isEmpty)
                              const EmptyStateView(
                                title: 'No published content yet',
                                subtitle: 'Check back soon once posts are published from the admin dashboard.',
                              )
                            else
                              ..._buildFeedItems(),

                            if (_loadingMore)
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 16),
                                child: Center(child: CircularProgressIndicator()),
                              ),
                          ],
                        ),
                      ),
          ),
          // Bottom banner ad placement (non-blocking)
          if (_bottomAd != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
              child: AdPlacementBanner(placement: _bottomAd!, compact: true),
            ),
        ],
      ),
    );
  }

  List<Widget> _buildFeedItems() {
    final widgets = <Widget>[];
    final adEvery = _inFeedAd?.frequencyEveryNPosts ?? 3;

    for (var i = 0; i < _posts.length; i++) {
      widgets.add(PostCard(post: _posts[i], onTap: () => _openPost(_posts[i])));
      widgets.add(const SizedBox(height: 12));

      if (_inFeedAd != null && (i + 1) % adEvery == 0) {
        widgets.add(AdPlacementBanner(placement: _inFeedAd!));
        widgets.add(const SizedBox(height: 12));
      }
    }
    return widgets;
  }
}
