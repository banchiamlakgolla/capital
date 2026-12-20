-- =============================================================================
-- Seed Data (Reference / Idempotent SQL)
-- Note: Admin users with scrypt password hashes are seeded via backend/scripts/seed.js
-- =============================================================================

INSERT INTO roles (name, description)
VALUES
    ('owner', 'Full administrative control over users, roles, promotions, ad settings, analytics, and content.'),
    ('content_manager', 'Create, edit, preview, publish, unpublish, and archive posts, media, categories, and links.')
ON CONFLICT (name) DO NOTHING;

-- Six confirmed categories
INSERT INTO categories (name, slug, description, icon, status, sort_order)
VALUES
    ('Apps', 'apps', 'Featured mobile applications and download destinations.', 'apps', 'active', 1),
    ('Videos', 'videos', 'Curated video highlights, guides, and clips.', 'play_circle', 'active', 2),
    ('Free Airdrops', 'free-airdrops', 'Verified campaigns and airdrop opportunities.', 'card_giftcard', 'active', 3),
    ('World', 'world', 'Global news, stories, and editorial digests.', 'public', 'active', 4),
    ('Entertainment', 'entertainment', 'Trending culture, gaming, and entertainment picks.', 'movie', 'active', 5),
    ('Technology', 'technology', 'Tech launches, software insights, and digital tools.', 'memory', 'active', 6)
ON CONFLICT (slug) DO NOTHING;

-- Default ad placements (provider-agnostic; disabled by default until owner picks provider)
INSERT INTO ad_placements (placement_key, label, provider, enabled, config)
VALUES
    (
        'home_in_feed',
        'Home In-Feed Advertisement',
        'placeholder',
        TRUE,
        '{"frequency_every_n_posts": 3, "disclosure_label": "Advertisement", "note": "Replace with approved ad provider SDK configuration."}'::jsonb
    ),
    (
        'home_bottom_banner',
        'Home Bottom Banner Advertisement',
        'placeholder',
        TRUE,
        '{"position": "bottom_sticky", "disclosure_label": "Advertisement", "note": "Replace with approved ad provider SDK configuration."}'::jsonb
    ),
    (
        'post_detail_banner',
        'Post Detail Advertisement',
        'none',
        FALSE,
        '{"position": "below_description", "disclosure_label": "Advertisement"}'::jsonb
    )
ON CONFLICT (placement_key) DO NOTHING;
