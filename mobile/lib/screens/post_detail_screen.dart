import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../models/models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/post_card.dart';
import '../widgets/state_views.dart';

class PostDetailScreen extends StatefulWidget {
  const PostDetailScreen({
    super.key,
    required this.api,
    required this.postId,
    this.initialPost,
  });

  final ApiService api;
  final String postId;
  final PostModel? initialPost;

  @override
  State<PostDetailScreen> createState() => _PostDetailScreenState();
}

class _PostDetailScreenState extends State<PostDetailScreen> {
  PostModel? _post;
  List<PostModel> _related = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _post = widget.initialPost;
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.api.fetchPostDetail(widget.postId),
        widget.api.fetchRelatedPosts(widget.postId),
      ]);
      if (!mounted) return;
      final post = results[0] as PostModel;
      setState(() {
        _post = post;
        _related = results[1] as List<PostModel>;
        _loading = false;
      });
      // Record view asynchronously after detail loads
      widget.api.trackPostView(post.id, sourceScreen: 'post_detail');
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Unable to load post details.';
        _loading = false;
      });
    }
  }

  Future<void> _openLink(ExternalLinkModel link) async {
    // Non-blocking best-effort click tracking (FR-09)
    widget.api.trackOutboundClick(
      linkId: link.id,
      eventType: 'outbound_click',
      sourceScreen: 'post_detail',
    );
    final opened = await widget.api.openValidatedExternalUrl(link.destinationUrl);
    if (!opened && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open this external link safely.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final post = _post;

    return Scaffold(
      appBar: AppBar(
        title: Text(post?.category?.name ?? 'Details', style: const TextStyle(fontWeight: FontWeight.w700)),
      ),
      body: _error != null && post == null
          ? ErrorRetryView(message: _error!, onRetry: _load)
          : post == null
              ? const Center(child: CircularProgressIndicator())
              : ListView(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
                  children: [
                    if (post.thumbnailUrl != null && post.thumbnailUrl!.isNotEmpty) ...[
                      ClipRRect(
                        borderRadius: BorderRadius.circular(16),
                        child: Image.network(
                          post.thumbnailUrl!,
                          width: double.infinity,
                          height: 220,
                          fit: BoxFit.cover,
                          semanticLabel: post.title,
                          errorBuilder: (_, __, ___) => Container(
                            height: 160,
                            color: const Color(0xFFE2E8F0),
                            child: const Icon(Icons.image_outlined, size: 40, color: AppTheme.textMuted),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        if (post.category != null)
                          Chip(
                            label: Text(post.category!.name),
                            visualDensity: VisualDensity.compact,
                            backgroundColor: AppTheme.primary.withValues(alpha: 0.1),
                            side: BorderSide.none,
                            labelStyle: const TextStyle(color: AppTheme.primary, fontWeight: FontWeight.w700, fontSize: 12),
                          ),
                        Chip(
                          label: Text(post.postType.toUpperCase()),
                          visualDensity: VisualDensity.compact,
                          side: const BorderSide(color: AppTheme.border),
                          labelStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
                        ),
                        if (post.publishedAt != null)
                          Text(
                            DateFormat.yMMMd().format(post.publishedAt!.toLocal()),
                            style: const TextStyle(color: AppTheme.textMuted, fontSize: 12.5),
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      post.title,
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: AppTheme.textDark,
                        height: 1.25,
                      ),
                    ),
                    if (post.excerpt.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Text(
                        post.excerpt,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w500,
                          color: AppTheme.textSecondary,
                          height: 1.45,
                        ),
                      ),
                    ],
                    const SizedBox(height: 14),
                    if (post.body.isNotEmpty)
                      Text(
                        post.body,
                        style: const TextStyle(
                          fontSize: 14.5,
                          color: AppTheme.textDark,
                          height: 1.6,
                        ),
                      )
                    else if (_loading)
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: LinearProgressIndicator(),
                      ),

                    // Primary & Secondary External Actions
                    if (post.links.isNotEmpty) ...[
                      const SizedBox(height: 22),
                      if (post.primaryLink != null) ...[
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton.icon(
                            onPressed: () => _openLink(post.primaryLink!),
                            style: FilledButton.styleFrom(
                              backgroundColor: AppTheme.primary,
                              padding: const EdgeInsets.symmetric(vertical: 15),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            icon: const Icon(Icons.open_in_new_rounded, size: 19),
                            label: Text(
                              post.primaryLink!.label,
                              style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'External destination: ${post.primaryLink!.destinationUrl}',
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 11.5, color: AppTheme.textMuted),
                        ),
                      ],
                      if (post.links.length > 1) ...[
                        const SizedBox(height: 12),
                        ...post.links
                            .where((l) => l.id != post.primaryLink?.id)
                            .map(
                              (l) => Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: OutlinedButton.icon(
                                  onPressed: () => _openLink(l),
                                  icon: const Icon(Icons.link_rounded, size: 18),
                                  label: Text(l.label),
                                ),
                              ),
                            ),
                      ],
                    ],

                    if (_related.isNotEmpty) ...[
                      const SizedBox(height: 28),
                      const Text(
                        'Related posts',
                        style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppTheme.textDark),
                      ),
                      const SizedBox(height: 12),
                      ..._related.map(
                        (r) => Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: PostCard(
                            post: r,
                            onTap: () => Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => PostDetailScreen(
                                  api: widget.api,
                                  postId: r.id,
                                  initialPost: r,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
    );
  }
}
