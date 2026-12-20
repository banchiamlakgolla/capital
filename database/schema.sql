-- =============================================================================
-- Multi-Content Discovery, Promotion, and Referral Platform
-- PostgreSQL Database Schema (v1.1)
-- Aligns with 03_Database_Design.md and 07_Revised_ERD.png
--
-- Deliberately excluded (pending owner confirmation):
--   - No public visitor accounts table
--   - No saved_posts / bookmark table
--   - No SMS / Play short-code subscription tables
--   - No ad revenue / attributed install tables
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Roles & Admin Authentication / RBAC
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    role_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(64) NOT NULL UNIQUE,
    description     TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_users (
    admin_user_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username        VARCHAR(80) NOT NULL UNIQUE,
    email           VARCHAR(255) NOT NULL UNIQUE,
    display_name    VARCHAR(120) NOT NULL DEFAULT '',
    password_hash   TEXT NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'disabled')),
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_user_roles (
    admin_user_id   UUID NOT NULL REFERENCES admin_users(admin_user_id) ON DELETE CASCADE,
    role_id         UUID NOT NULL REFERENCES roles(role_id) ON DELETE CASCADE,
    assigned_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (admin_user_id, role_id)
);

-- Server-side token revocation table to support POST /admin/auth/logout
CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti             VARCHAR(128) PRIMARY KEY,
    admin_user_id   UUID REFERENCES admin_users(admin_user_id) ON DELETE SET NULL,
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires_at
    ON revoked_tokens(expires_at);

-- -----------------------------------------------------------------------------
-- 2. Categories
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    category_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(100) NOT NULL UNIQUE,
    slug            VARCHAR(100) NOT NULL UNIQUE,
    description     TEXT NOT NULL DEFAULT '',
    icon            VARCHAR(64) NOT NULL DEFAULT 'folder',
    status          VARCHAR(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'inactive')),
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_status_sort
    ON categories(status, sort_order);

-- -----------------------------------------------------------------------------
-- 3. Posts (Shared Content Model)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS posts (
    post_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id     UUID NOT NULL REFERENCES categories(category_id) ON DELETE RESTRICT,
    created_by      UUID REFERENCES admin_users(admin_user_id) ON DELETE SET NULL,
    title           VARCHAR(200) NOT NULL,
    slug            VARCHAR(220) NOT NULL UNIQUE,
    post_type       VARCHAR(30) NOT NULL
                    CHECK (post_type IN ('app', 'video', 'airdrop', 'world', 'entertainment', 'technology')),
    excerpt         VARCHAR(500) NOT NULL DEFAULT '',
    body            TEXT NOT NULL DEFAULT '',
    status          VARCHAR(20) NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'published', 'unpublished', 'archived')),
    is_featured     BOOLEAN NOT NULL DEFAULT FALSE,
    view_count      INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
    published_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_posts_status_published
    ON posts(status, published_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_posts_category_status_published
    ON posts(category_id, status, published_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_posts_type_status
    ON posts(post_type, status);

CREATE INDEX IF NOT EXISTS idx_posts_search_tsv
    ON posts USING GIN (to_tsvector('simple', COALESCE(title, '') || ' ' || COALESCE(excerpt, '') || ' ' || COALESCE(body, '')));

-- -----------------------------------------------------------------------------
-- 4. Media Library & Post Media
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS media_assets (
    asset_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename        VARCHAR(255) NOT NULL,
    original_name   VARCHAR(255) NOT NULL,
    media_url       TEXT NOT NULL,
    media_type      VARCHAR(20) NOT NULL
                    CHECK (media_type IN ('image', 'video', 'thumbnail')),
    mime_type       VARCHAR(100) NOT NULL,
    size_bytes      BIGINT NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
    alt_text        VARCHAR(255) NOT NULL DEFAULT '',
    storage_driver  VARCHAR(30) NOT NULL DEFAULT 'local',
    uploaded_by     UUID REFERENCES admin_users(admin_user_id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS post_media (
    media_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id         UUID NOT NULL REFERENCES posts(post_id) ON DELETE CASCADE,
    media_url       TEXT NOT NULL,
    media_type      VARCHAR(20) NOT NULL
                    CHECK (media_type IN ('image', 'video', 'thumbnail')),
    alt_text        VARCHAR(255) NOT NULL DEFAULT '',
    display_order   INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_post_media_post_order
    ON post_media(post_id, display_order);

-- -----------------------------------------------------------------------------
-- 5. External Links & Outbound Click Events
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS external_links (
    link_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id         UUID NOT NULL REFERENCES posts(post_id) ON DELETE CASCADE,
    link_type       VARCHAR(30) NOT NULL
                    CHECK (link_type IN ('download', 'watch', 'visit', 'participate', 'read_more', 'open', 'other')),
    label           VARCHAR(100) NOT NULL,
    destination_url TEXT NOT NULL,
    display_order   INTEGER NOT NULL DEFAULT 0,
    is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_external_links_post
    ON external_links(post_id, display_order);

CREATE TABLE IF NOT EXISTS click_events (
    click_event_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    link_id              UUID REFERENCES external_links(link_id) ON DELETE CASCADE,
    promotion_id         UUID,
    event_type           VARCHAR(30) NOT NULL DEFAULT 'outbound_click'
                         CHECK (event_type IN ('outbound_click', 'promotion_click')),
    source_screen        VARCHAR(80) NOT NULL DEFAULT 'unknown',
    anonymous_session_id VARCHAR(128),
    referrer             VARCHAR(255),
    clicked_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_click_target CHECK (
        (event_type = 'outbound_click' AND link_id IS NOT NULL)
        OR (event_type = 'promotion_click' AND promotion_id IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_click_events_link_clicked
    ON click_events(link_id, clicked_at DESC);

CREATE INDEX IF NOT EXISTS idx_click_events_clicked_at
    ON click_events(clicked_at DESC);

-- Lightweight post view log (for time-bounded analytics; separate from outbound clicks)
CREATE TABLE IF NOT EXISTS post_view_events (
    view_event_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id              UUID NOT NULL REFERENCES posts(post_id) ON DELETE CASCADE,
    source_screen        VARCHAR(80) NOT NULL DEFAULT 'post_detail',
    anonymous_session_id VARCHAR(128),
    viewed_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_post_view_events_post_time
    ON post_view_events(post_id, viewed_at DESC);

-- -----------------------------------------------------------------------------
-- 6. Launch Promotions (Configurable Interstitial — v1.1 Wireframe)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS launch_promotions (
    promotion_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    partner_name    VARCHAR(120) NOT NULL DEFAULT '',
    title           VARCHAR(200) NOT NULL,
    description     TEXT NOT NULL DEFAULT '',
    image_url       TEXT,
    open_label      VARCHAR(60) NOT NULL DEFAULT 'Open',
    open_url        TEXT NOT NULL,
    continue_label  VARCHAR(60) NOT NULL DEFAULT 'Continue to app',
    footer_label    VARCHAR(120) NOT NULL DEFAULT 'Powered by Capital Platform',
    status          VARCHAR(20) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('draft', 'active', 'inactive', 'archived')),
    enabled         BOOLEAN NOT NULL DEFAULT TRUE,
    priority        INTEGER NOT NULL DEFAULT 0,
    display_order   INTEGER NOT NULL DEFAULT 0,
    countdown_seconds INTEGER NOT NULL DEFAULT 0 CHECK (countdown_seconds >= 0 AND countdown_seconds <= 15),
    starts_at       TIMESTAMPTZ,
    ends_at         TIMESTAMPTZ,
    created_by      UUID REFERENCES admin_users(admin_user_id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Link promotion_id in click_events cleanly
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_click_events_promotion'
    ) THEN
        ALTER TABLE click_events
            ADD CONSTRAINT fk_click_events_promotion
            FOREIGN KEY (promotion_id) REFERENCES launch_promotions(promotion_id) ON DELETE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_launch_promotions_active_window
    ON launch_promotions(enabled, status, priority DESC, display_order ASC, starts_at, ends_at);

-- -----------------------------------------------------------------------------
-- 7. Ad Placements (Separate from Launch Promotions & Outbound Clicks)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ad_placements (
    placement_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    placement_key   VARCHAR(80) NOT NULL UNIQUE,
    label           VARCHAR(120) NOT NULL,
    provider        VARCHAR(80) NOT NULL DEFAULT 'none',
    enabled         BOOLEAN NOT NULL DEFAULT FALSE,
    config          JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_by      UUID REFERENCES admin_users(admin_user_id) ON DELETE SET NULL,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 8. Audit Logs
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    audit_log_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_user_id   UUID REFERENCES admin_users(admin_user_id) ON DELETE SET NULL,
    action          VARCHAR(80) NOT NULL,
    entity_type     VARCHAR(60) NOT NULL,
    entity_id       VARCHAR(128),
    metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address      VARCHAR(64),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
    ON audit_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
    ON audit_logs(entity_type, entity_id);
