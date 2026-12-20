import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { pool, withTransaction } from '../src/config/db.js';
import { hashPassword } from '../src/utils/password.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedSqlPath = path.resolve(__dirname, '../../database/seed.sql');

async function upsertAdmin(client, { username, email, displayName, password, roleName }) {
  const passwordHash = await hashPassword(password);
  const userRes = await client.query(
    `INSERT INTO admin_users (username, email, display_name, password_hash, status)
     VALUES ($1, $2, $3, $4, 'active')
     ON CONFLICT (email) DO UPDATE
       SET username = EXCLUDED.username,
           display_name = EXCLUDED.display_name,
           password_hash = EXCLUDED.password_hash,
           status = 'active',
           updated_at = NOW()
     RETURNING admin_user_id`,
    [username, email.toLowerCase(), displayName, passwordHash]
  );
  const userId = userRes.rows[0].admin_user_id;
  const roleRes = await client.query('SELECT role_id FROM roles WHERE name = $1', [roleName]);
  if (roleRes.rowCount > 0) {
    await client.query(
      `INSERT INTO admin_user_roles (admin_user_id, role_id)
       VALUES ($1, $2)
       ON CONFLICT (admin_user_id, role_id) DO NOTHING`,
      [userId, roleRes.rows[0].role_id]
    );
  }
  return userId;
}

const SAMPLE_POSTS = [
  {
    slug: 'telegram-desktop-mobile-update',
    categorySlug: 'apps',
    postType: 'app',
    title: 'Telegram Next Gen Messaging',
    excerpt: 'Fast, secure cloud messaging with channels, bots, and lightweight media sharing.',
    body: 'Discover the latest release of Telegram featuring improved group voice rooms, faster media caching on mobile networks, and enhanced privacy controls. Tap Download below to open the official store listing.',
    featured: true,
    imageUrl: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=900&q=80',
    altText: 'Messaging app illustration',
    links: [
      { label: 'Download App', type: 'download', url: 'https://play.google.com/store/apps/details?id=org.telegram.messenger', primary: true },
      { label: 'Official Website', type: 'visit', url: 'https://telegram.org/', primary: false },
    ],
  },
  {
    slug: 'building-fast-mobile-apps-guide',
    categorySlug: 'videos',
    postType: 'video',
    title: 'Creator Walkthrough: Modern Mobile UI',
    excerpt: 'A concise video breakdown of responsive card feeds, dark mode palettes, and accessible touch targets.',
    body: 'In this walkthrough we examine practical layout decisions for multi-content discovery apps: clear hierarchy, low-bandwidth thumbnails, and non-blocking ad placements that keep browsing smooth.',
    featured: true,
    imageUrl: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=900&q=80',
    altText: 'Video editing studio screen',
    links: [
      { label: 'Watch Video', type: 'watch', url: 'https://www.youtube.com/', primary: true },
    ],
  },
  {
    slug: 'community-testnet-airdrop-round-2',
    categorySlug: 'free-airdrops',
    postType: 'airdrop',
    title: 'Community Testnet Campaign — Round 2',
    excerpt: 'Explore eligibility rules and participation steps for the verified public testnet reward campaign.',
    body: 'Review the official campaign page for dates, wallet safety guidelines, and eligibility criteria. Always verify URLs carefully before connecting any wallet. Never share seed phrases.',
    featured: false,
    imageUrl: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=900&q=80',
    altText: 'Digital network nodes representing web3 campaign',
    links: [
      { label: 'Participate', type: 'participate', url: 'https://example.org/airdrop-round-2', primary: true },
    ],
  },
  {
    slug: 'global-digital-connectivity-report',
    categorySlug: 'world',
    postType: 'world',
    title: 'East Africa Digital Connectivity Milestone',
    excerpt: 'New fiber corridors and affordable 4G handsets are expanding mobile discovery across the region.',
    body: 'Regional telecom investments continue to reduce latency and improve streaming reliability for mobile-first audiences. Read the full editorial digest via the source link below.',
    featured: false,
    imageUrl: 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=900&q=80',
    altText: 'World map connectivity overview',
    links: [
      { label: 'Read More', type: 'read_more', url: 'https://example.org/connectivity-report', primary: true },
    ],
  },
  {
    slug: 'indie-gaming-highlights-december',
    categorySlug: 'entertainment',
    postType: 'entertainment',
    title: 'Top Indie Mobile Games This Month',
    excerpt: 'Five lightweight strategy and arcade releases designed to run smoothly on everyday Android phones.',
    body: 'From quick puzzle challenges to local multiplayer arenas, these independent games deliver crisp art direction without heavy storage requirements.',
    featured: false,
    imageUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=80',
    altText: 'Gaming controller and vibrant lights',
    links: [
      { label: 'Watch Preview', type: 'watch', url: 'https://www.youtube.com/', primary: true },
      { label: 'Explore List', type: 'visit', url: 'https://example.org/indie-games', primary: false },
    ],
  },
  {
    slug: 'on-device-ai-assistants-2026',
    categorySlug: 'technology',
    postType: 'technology',
    title: 'On-Device AI Tools Worth Trying',
    excerpt: 'Compact offline translation, summarization, and photo-enhancement utilities for modern smartphones.',
    body: 'Smaller quantized models allow smartphones to handle translation and voice notes locally, lowering mobile data usage and keeping user information private.',
    featured: true,
    imageUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
    altText: 'Circuit board close-up',
    links: [
      { label: 'Read More', type: 'read_more', url: 'https://example.org/on-device-ai', primary: true },
    ],
  },
];

async function seed() {
  console.log('[seed] Running base SQL seed...');
  await pool.query(fs.readFileSync(seedSqlPath, 'utf8'));

  await withTransaction(async (client) => {
    const ownerId = await upsertAdmin(client, {
      username: process.env.SEED_OWNER_USERNAME || 'admin',
      email: process.env.SEED_OWNER_EMAIL || 'admin@capitalplatform.local',
      displayName: 'Platform Owner',
      password: process.env.SEED_OWNER_PASSWORD || 'ChangeMe123!',
      roleName: 'owner',
    });

    await upsertAdmin(client, {
      username: process.env.SEED_EDITOR_USERNAME || 'editor',
      email: process.env.SEED_EDITOR_EMAIL || 'editor@capitalplatform.local',
      displayName: 'Content Manager',
      password: process.env.SEED_EDITOR_PASSWORD || 'EditorPass123!',
      roleName: 'content_manager',
    });

    // Seed sample configurable launch promotion (v1.1 wireframe style — generic, not hardcoded)
    const promoCheck = await client.query('SELECT COUNT(*)::int AS cnt FROM launch_promotions');
    if (promoCheck.rows[0].cnt === 0) {
      await client.query(
        `INSERT INTO launch_promotions
           (partner_name, title, description, image_url, open_label, open_url, continue_label, footer_label,
            status, enabled, priority, display_order, countdown_seconds, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',TRUE,10,1,0,$9)`,
        [
          'Featured Partner',
          'Access videos, tips and guides',
          'Elevate your mobile discovery experience with curated insider highlights and featured partner content. Edit or disable this campaign anytime from the admin dashboard.',
          'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=900&q=80',
          'Open',
          'https://example.org/featured-partner',
          'Continue to app',
          'Powered by Capital Platform',
          ownerId,
        ]
      );
    }

    // Seed sample posts (idempotent by slug)
    const catRes = await client.query('SELECT category_id, slug FROM categories');
    const catBySlug = new Map(catRes.rows.map((r) => [r.slug, r.category_id]));

    for (const p of SAMPLE_POSTS) {
      const catId = catBySlug.get(p.categorySlug);
      if (!catId) continue;

      const existing = await client.query('SELECT post_id FROM posts WHERE slug = $1', [p.slug]);
      if (existing.rowCount > 0) continue;

      const ins = await client.query(
        `INSERT INTO posts (category_id, created_by, title, slug, post_type, excerpt, body, status, is_featured, view_count, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'published',$8,$9,NOW() - (random() * interval '10 days'))
         RETURNING post_id`,
        [catId, ownerId, p.title, p.slug, p.postType, p.excerpt, p.body, p.featured, Math.floor(Math.random() * 180) + 25]
      );
      const postId = ins.rows[0].post_id;

      await client.query(
        `INSERT INTO post_media (post_id, media_url, media_type, alt_text, display_order)
         VALUES ($1, $2, 'thumbnail', $3, 0)`,
        [postId, p.imageUrl, p.altText]
      );

      for (let i = 0; i < p.links.length; i++) {
        const l = p.links[i];
        await client.query(
          `INSERT INTO external_links (post_id, link_type, label, destination_url, display_order, is_primary)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [postId, l.type, l.label, l.url, i, l.primary]
        );
      }
    }

    // One draft post for admin preview demonstration
    const draftExists = await client.query("SELECT 1 FROM posts WHERE slug = 'draft-upcoming-feature-preview'");
    if (draftExists.rowCount === 0 && catBySlug.get('technology')) {
      await client.query(
        `INSERT INTO posts (category_id, created_by, title, slug, post_type, excerpt, body, status, is_featured)
         VALUES ($1,$2,'Upcoming Feature Preview (Draft)','draft-upcoming-feature-preview','technology',
                 'Internal draft post ready for editorial review before publishing.',
                 'This post is in draft status so it is hidden from the public mobile API until published by an administrator.',
                 'draft',FALSE)`,
        [catBySlug.get('technology'), ownerId]
      );
    }
  });

  console.log('[seed] Seeding completed successfully.');
  console.log(`[seed] Owner login:  ${process.env.SEED_OWNER_EMAIL || 'admin@capitalplatform.local'}`);
  console.log(`[seed] Editor login: ${process.env.SEED_EDITOR_EMAIL || 'editor@capitalplatform.local'}`);
}

seed()
  .catch((err) => {
    console.error('[seed] Failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
