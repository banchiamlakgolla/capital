import 'package:flutter/material.dart';

import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/post_card.dart';
import '../widgets/state_views.dart';
import 'post_detail_screen.dart';

class CategoryScreen extends StatefulWidget {
  const CategoryScreen({super.key, required this.api});

  final ApiService api;

  @override
  State<CategoryScreen> createState() => _CategoryScreenState();
}

class _CategoryScreenState extends State<CategoryScreen> {
  List<CategoryModel> _categories = [];
  CategoryModel? _selected;
  List<PostModel> _posts = [];
  bool _loadingCats = true;
  bool _loadingPosts = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadCategories();
  }

  Future<void> _loadCategories() async {
    setState(() {
      _loadingCats = true;
      _error = null;
    });
    try {
      final cats = await widget.api.fetchCategories();
      if (!mounted) return;
      setState(() {
        _categories = cats;
        _loadingCats = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Unable to load categories.';
        _loadingCats = false;
      });
    }
  }

  Future<void> _selectCategory(CategoryModel cat) async {
    setState(() {
      _selected = cat;
      _loadingPosts = true;
      _error = null;
    });
    try {
      final res = await widget.api.fetchCategoryPosts(cat.slug, limit: 25);
      if (!mounted) return;
      setState(() {
        _posts = res.items;
        _loadingPosts = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Unable to load posts in ${cat.name}.';
        _loadingPosts = false;
      });
    }
  }

  IconData _iconFor(String key) {
    switch (key) {
      case 'apps':
        return Icons.apps_rounded;
      case 'play_circle':
        return Icons.play_circle_fill_rounded;
      case 'card_giftcard':
        return Icons.card_giftcard_rounded;
      case 'public':
        return Icons.public_rounded;
      case 'movie':
        return Icons.movie_rounded;
      case 'memory':
        return Icons.memory_rounded;
      default:
        return Icons.folder_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_selected != null) {
      return Scaffold(
        appBar: AppBar(
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_rounded),
            onPressed: () => setState(() => _selected = null),
          ),
          title: Text(_selected!.name, style: const TextStyle(fontWeight: FontWeight.w700)),
        ),
        body: _loadingPosts
            ? const Center(child: CircularProgressIndicator())
            : _error != null
                ? ErrorRetryView(message: _error!, onRetry: () => _selectCategory(_selected!))
                : _posts.isEmpty
                    ? EmptyStateView(
                        title: 'No posts in ${_selected!.name}',
                        subtitle: 'Published content assigned to this category will appear here.',
                      )
                    : RefreshIndicator(
                        onRefresh: () => _selectCategory(_selected!),
                        child: ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _posts.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 12),
                          itemBuilder: (_, i) => PostCard(
                            post: _posts[i],
                            onTap: () => Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => PostDetailScreen(
                                  api: widget.api,
                                  postId: _posts[i].id,
                                  initialPost: _posts[i],
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Categories', style: TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: _loadingCats
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? ErrorRetryView(message: _error!, onRetry: _loadCategories)
              : RefreshIndicator(
                  onRefresh: _loadCategories,
                  child: ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _categories.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final cat = _categories[i];
                      return Card(
                        child: ListTile(
                          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                          leading: Container(
                            width: 44,
                            height: 44,
                            decoration: BoxDecoration(
                              color: AppTheme.primary.withValues(alpha: 0.1),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Icon(_iconFor(cat.icon), color: AppTheme.primary),
                          ),
                          title: Text(cat.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                          subtitle: cat.description.isNotEmpty
                              ? Text(cat.description, maxLines: 1, overflow: TextOverflow.ellipsis)
                              : null,
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${cat.postCount}',
                                style: const TextStyle(
                                  color: AppTheme.textMuted,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(width: 4),
                              const Icon(Icons.chevron_right_rounded, color: AppTheme.textMuted),
                            ],
                          ),
                          onTap: () => _selectCategory(cat),
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
