import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { query, withTransaction } from '../config/db.js';
import { requireAdmin, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadSingleMedia } from '../middleware/upload.js';
import { ApiError } from '../utils/errors.js';
import { hydratePosts } from '../utils/serializers.js';
import { recordAuditLog } from '../utils/audit.js';
import { isSafeExternalUrl, isSafeMediaUrl, isUuid, normalizeUrl, slugify } from '../utils/validators.js';

const router = Router();
router.use(requireAdmin);
router.use(requireRole('owner', 'content_manager'));

const postMediaInput = z.object({
  url: z.string().trim().min(1).refine(isSafeMediaUrl, 'Invalid media URL (must be http/https or /uploads/ path)'),
  type: z.enum(['image', 'video', 'thumbnail']).default('image'),
  alt_text: z.string().trim().max(255).optional().default(''),
  display_order: z.coerce.number().int().min(0).optional().default(0),
});

const externalLinkInput = z.object({
  label: z.string().trim().min(1).max(100),
  type: z.enum(['download', 'watch', 'visit', 'participate', 'read_more', 'open', 'other']).default('visit'),
  destination_url: z.string().trim().min(1).refine(isSafeExternalUrl, 'Only valid http:// or https:// URLs are allowed'),
  display_order: z.coerce.number().int().min(0).optional().default(0),
  is_primary: z.boolean().optional().default(false),
});

const createPostSchema = z.object({
  title: z.string().trim().min(2).max(200),
  slug: z.string().trim().max(220).optional(),
  category_id: z.string().uuid('Valid category_id is required'),
  post_type: z.enum(['app', 'video', 'airdrop', 'world', 'entertainment', 'technology']),
  excerpt: z.string().trim().max(500).optional().default(''),
  body: z.string().max(50000).optional().default(''),
  status: z.enum(['draft', 'published', 'unpublished', 'archived']).optional().default('draft'),
  is_featured: z.boolean().optional().default(false),
  media: z.array(postMediaInput).optional().default([]),
  links: z.array(externalLinkInput).optional().default([]),
});

const updatePostSchema = createPostSchema.partial();

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).optional().default(''),
  icon: z.string().trim().max(64).optional().default('folder'),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  sort_order: z.coerce.number().int().min(0).optional().default(0),
});

const updateCategorySchema = createCategorySchema.partial();

async function ensureUniqueSlug(client, table, idCol, baseSlug, excludeId = null) {
  let candidate = slugify(baseSlug) || `item-${Date.now()}`;
  let suffix = 1;
  // Limit iterations safely
  for (let i = 0; i < 50; i++) {
    const res = excludeId
      ? await client.query(`SELECT 1 FROM ${table} WHERE slug = $1 AND ${idCol} <> $2`, [candidate, excludeId])
      : await client.query(`SELECT 1 FROM ${table} WHERE slug = $1`, [candidate]);
    if (res.rowCount === 0) return candidate;
    suffix += 1;
    candidate = `${slugify(baseSlug).slice(0, 170)}-${suffix}`;
  }
  return `${slugify(baseSlug).slice(0, 150)}-${Date.now()}`;
}

// =============================================================================
// Posts
// =============================================================================

// GET /admin/posts
router.get('/posts', async (req, res, next) => {
  try {
    const { status, post_type, category_id, q } = req.query;
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const offset = (page - 1) * limit;

    const where = [];
    const params = [];

    if (status && ['draft', 'published', 'unpublished', 'archived'].includes(status)) {
      params.push(status);
      where.push(`p.status = $${params.length}`);
    }
    if (post_type && ['app', 'video', 'airdrop', 'world', 'entertainment', 'technology'].includes(post_type)) {
      params.push(post_type);
      where.push(`p.post_type = $${params.length}`);
    }
    if (category_id && isUuid(category_id)) {
      params.push(category_id);
      where.push(`p.category_id = $${params.length}`);
    }
    if (q && String(q).trim()) {
      params.push(`%${String(q).trim()}%`);
      where.push(`(p.title ILIKE $${params.length} OR p.excerpt ILIKE $${params.length})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRes = await query(`SELECT COUNT(*)::int AS total FROM posts p ${whereSql}`, params);
    const total = countRes.rows[0]?.total || 0;

    const rowsRes = await query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
              COALESCE((
                SELECT COUNT(*)::int
                FROM click_events ce
                JOIN external_links el ON el.link_id = ce.link_id
                WHERE el.post_id = p.post_id AND ce.event_type = 'outbound_click'
              ), 0) AS click_count
       FROM posts p
       JOIN categories c ON c.category_id = p.category_id
       ${whereSql}
       ORDER BY p.updated_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    const items = await hydratePosts(rowsRes.rows, { includeBody: false });
    return res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /admin/posts
router.post('/posts', validate(createPostSchema), async (req, res, next) => {
  try {
    const data = req.body;
    const createdPost = await withTransaction(async (client) => {
      const cat = await client.query('SELECT category_id FROM categories WHERE category_id = $1', [data.category_id]);
      if (cat.rowCount === 0) throw ApiError.badRequest('Selected category does not exist.');

      const slug = await ensureUniqueSlug(client, 'posts', 'post_id', data.slug || data.title);
      const publishedAt = data.status === 'published' ? new Date() : null;

      const ins = await client.query(
        `INSERT INTO posts (category_id, created_by, title, slug, post_type, excerpt, body, status, is_featured, published_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING post_id`,
        [
          data.category_id,
          req.admin.id,
          data.title,
          slug,
          data.post_type,
          data.excerpt,
          data.body,
          data.status,
          data.is_featured,
          publishedAt,
        ]
      );
      const postId = ins.rows[0].post_id;

      for (let i = 0; i < data.media.length; i++) {
        const m = data.media[i];
        await client.query(
          `INSERT INTO post_media (post_id, media_url, media_type, alt_text, display_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [postId, m.url, m.type, m.alt_text || '', m.display_order ?? i]
        );
      }

      for (let i = 0; i < data.links.length; i++) {
        const l = data.links[i];
        await client.query(
          `INSERT INTO external_links (post_id, link_type, label, destination_url, display_order, is_primary)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [postId, l.type, l.label, l.destination_url, l.display_order ?? i, Boolean(l.is_primary)]
        );
      }

      const full = await client.query(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM posts p
         JOIN categories c ON c.category_id = p.category_id
         WHERE p.post_id = $1`,
        [postId]
      );
      return full.rows[0];
    });

    const [hydrated] = await hydratePosts([createdPost], { includeBody: true });
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'post_created',
      entityType: 'post',
      entityId: hydrated.id,
      metadata: { title: hydrated.title, status: hydrated.status, post_type: hydrated.post_type },
      req,
    });

    return res.status(201).json(hydrated);
  } catch (err) {
    return next(err);
  }
});

// GET /admin/posts/:id
router.get('/posts/:id', async (req, res, next) => {
  try {
    if (!isUuid(req.params.id)) return next(ApiError.badRequest('Invalid post ID.'));
    const result = await query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug,
              COALESCE((
                SELECT COUNT(*)::int
                FROM click_events ce
                JOIN external_links el ON el.link_id = ce.link_id
                WHERE el.post_id = p.post_id AND ce.event_type = 'outbound_click'
              ), 0) AS click_count
       FROM posts p
       JOIN categories c ON c.category_id = p.category_id
       WHERE p.post_id = $1`,
      [req.params.id]
    );
    if (result.rowCount === 0) return next(ApiError.notFound('Post not found.'));
    const [post] = await hydratePosts(result.rows, { includeBody: true });
    return res.json(post);
  } catch (err) {
    return next(err);
  }
});

// PATCH /admin/posts/:id
router.patch('/posts/:id', validate(updatePostSchema), async (req, res, next) => {
  try {
    const postId = req.params.id;
    if (!isUuid(postId)) return next(ApiError.badRequest('Invalid post ID.'));
    const data = req.body;

    const updatedRow = await withTransaction(async (client) => {
      const existingRes = await client.query('SELECT * FROM posts WHERE post_id = $1', [postId]);
      if (existingRes.rowCount === 0) throw ApiError.notFound('Post not found.');
      const existing = existingRes.rows[0];

      if (data.category_id) {
        const cat = await client.query('SELECT 1 FROM categories WHERE category_id = $1', [data.category_id]);
        if (cat.rowCount === 0) throw ApiError.badRequest('Selected category does not exist.');
      }

      const nextSlug = data.slug
        ? await ensureUniqueSlug(client, 'posts', 'post_id', data.slug, postId)
        : existing.slug;
      const nextStatus = data.status ?? existing.status;
      const nextPublishedAt =
        nextStatus === 'published' && !existing.published_at ? new Date() : existing.published_at;

      await client.query(
        `UPDATE posts
         SET category_id = $1,
             title = $2,
             slug = $3,
             post_type = $4,
             excerpt = $5,
             body = $6,
             status = $7,
             is_featured = $8,
             published_at = $9,
             updated_at = NOW()
         WHERE post_id = $10`,
        [
          data.category_id ?? existing.category_id,
          data.title ?? existing.title,
          nextSlug,
          data.post_type ?? existing.post_type,
          data.excerpt ?? existing.excerpt,
          data.body ?? existing.body,
          nextStatus,
          data.is_featured ?? existing.is_featured,
          nextPublishedAt,
          postId,
        ]
      );

      if (Array.isArray(data.media)) {
        await client.query('DELETE FROM post_media WHERE post_id = $1', [postId]);
        for (let i = 0; i < data.media.length; i++) {
          const m = data.media[i];
          await client.query(
            `INSERT INTO post_media (post_id, media_url, media_type, alt_text, display_order)
             VALUES ($1, $2, $3, $4, $5)`,
            [postId, m.url, m.type, m.alt_text || '', m.display_order ?? i]
          );
        }
      }

      if (Array.isArray(data.links)) {
        // Preserve existing link IDs when updating would hurt click history only if replaced blindly;
        // match by destination_url + label where possible to preserve click_events history.
        const existingLinksRes = await client.query('SELECT * FROM external_links WHERE post_id = $1', [postId]);
        const keptIds = new Set();

        for (let i = 0; i < data.links.length; i++) {
          const l = data.links[i];
          const match = existingLinksRes.rows.find(
            (ex) => !keptIds.has(ex.link_id) && ex.destination_url === l.destination_url && ex.link_type === l.type
          );
          if (match) {
            keptIds.add(match.link_id);
            await client.query(
              `UPDATE external_links
               SET label = $1, display_order = $2, is_primary = $3
               WHERE link_id = $4`,
              [l.label, l.display_order ?? i, Boolean(l.is_primary), match.link_id]
            );
          } else {
            const ins = await client.query(
              `INSERT INTO external_links (post_id, link_type, label, destination_url, display_order, is_primary)
               VALUES ($1, $2, $3, $4, $5, $6)
               RETURNING link_id`,
              [postId, l.type, l.label, l.destination_url, l.display_order ?? i, Boolean(l.is_primary)]
            );
            keptIds.add(ins.rows[0].link_id);
          }
        }

        const toDelete = existingLinksRes.rows.filter((ex) => !keptIds.has(ex.link_id)).map((ex) => ex.link_id);
        if (toDelete.length > 0) {
          await client.query('DELETE FROM external_links WHERE link_id = ANY($1::uuid[])', [toDelete]);
        }
      }

      const full = await client.query(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM posts p
         JOIN categories c ON c.category_id = p.category_id
         WHERE p.post_id = $1`,
        [postId]
      );
      return full.rows[0];
    });

    const [hydrated] = await hydratePosts([updatedRow], { includeBody: true });
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'post_updated',
      entityType: 'post',
      entityId: postId,
      metadata: { title: hydrated.title, status: hydrated.status },
      req,
    });
    return res.json(hydrated);
  } catch (err) {
    return next(err);
  }
});

async function transitionPostStatus(req, res, next, targetStatus, auditAction) {
  try {
    const postId = req.params.id;
    if (!isUuid(postId)) return next(ApiError.badRequest('Invalid post ID.'));

    const sql =
      targetStatus === 'published'
        ? `UPDATE posts SET status = 'published', published_at = COALESCE(published_at, NOW()), updated_at = NOW() WHERE post_id = $1 RETURNING *`
        : `UPDATE posts SET status = $2, updated_at = NOW() WHERE post_id = $1 RETURNING *`;
    const params = targetStatus === 'published' ? [postId] : [postId, targetStatus];
    const upd = await query(sql, params);
    if (upd.rowCount === 0) return next(ApiError.notFound('Post not found.'));

    const full = await query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM posts p JOIN categories c ON c.category_id = p.category_id
       WHERE p.post_id = $1`,
      [postId]
    );
    const [hydrated] = await hydratePosts(full.rows, { includeBody: true });
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: auditAction,
      entityType: 'post',
      entityId: postId,
      metadata: { title: hydrated.title, status: targetStatus },
      req,
    });
    return res.json(hydrated);
  } catch (err) {
    return next(err);
  }
}

router.post('/posts/:id/publish', (req, res, next) => transitionPostStatus(req, res, next, 'published', 'post_published'));
router.post('/posts/:id/unpublish', (req, res, next) =>
  transitionPostStatus(req, res, next, 'unpublished', 'post_unpublished')
);
router.post('/posts/:id/archive', (req, res, next) => transitionPostStatus(req, res, next, 'archived', 'post_archived'));

// DELETE /admin/posts/:id (?hard=true for permanent delete, default soft-archive)
router.delete('/posts/:id', async (req, res, next) => {
  try {
    const postId = req.params.id;
    if (!isUuid(postId)) return next(ApiError.badRequest('Invalid post ID.'));

    if (req.query.hard === 'true') {
      if (!req.admin.roles.includes('owner')) {
        return next(ApiError.forbidden('Only owners can permanently delete posts.'));
      }
      const del = await query('DELETE FROM posts WHERE post_id = $1 RETURNING title', [postId]);
      if (del.rowCount === 0) return next(ApiError.notFound('Post not found.'));
      await recordAuditLog({
        adminUserId: req.admin.id,
        action: 'post_deleted_permanently',
        entityType: 'post',
        entityId: postId,
        metadata: { title: del.rows[0].title },
        req,
      });
      return res.status(204).send();
    }

    const upd = await query(
      `UPDATE posts SET status = 'archived', updated_at = NOW() WHERE post_id = $1 RETURNING title`,
      [postId]
    );
    if (upd.rowCount === 0) return next(ApiError.notFound('Post not found.'));
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'post_archived',
      entityType: 'post',
      entityId: postId,
      metadata: { title: upd.rows[0].title },
      req,
    });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// Categories
// =============================================================================

router.get('/categories', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT c.*,
              COUNT(p.post_id)::int AS total_posts,
              COUNT(p.post_id) FILTER (WHERE p.status = 'published')::int AS published_posts
       FROM categories c
       LEFT JOIN posts p ON p.category_id = c.category_id
       GROUP BY c.category_id
       ORDER BY c.sort_order ASC, c.name ASC`
    );
    return res.json({
      items: result.rows.map((r) => ({
        id: r.category_id,
        name: r.name,
        slug: r.slug,
        description: r.description,
        icon: r.icon,
        status: r.status,
        sort_order: r.sort_order,
        total_posts: r.total_posts,
        published_posts: r.published_posts,
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/categories', validate(createCategorySchema), async (req, res, next) => {
  try {
    const data = req.body;
    const slug = slugify(data.slug || data.name);
    if (!slug) return next(ApiError.validation('A valid category name or slug is required.'));

    const ins = await query(
      `INSERT INTO categories (name, slug, description, icon, status, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [data.name, slug, data.description, data.icon, data.status, data.sort_order]
    );
    const r = ins.rows[0];
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'category_created',
      entityType: 'category',
      entityId: r.category_id,
      metadata: { name: r.name, slug: r.slug },
      req,
    });
    return res.status(201).json({
      id: r.category_id,
      name: r.name,
      slug: r.slug,
      description: r.description,
      icon: r.icon,
      status: r.status,
      sort_order: r.sort_order,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/categories/:id', validate(updateCategorySchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) return next(ApiError.badRequest('Invalid category ID.'));
    const existingRes = await query('SELECT * FROM categories WHERE category_id = $1', [id]);
    if (existingRes.rowCount === 0) return next(ApiError.notFound('Category not found.'));
    const ex = existingRes.rows[0];
    const data = req.body;

    const nextSlug = data.slug ? slugify(data.slug) : ex.slug;
    const upd = await query(
      `UPDATE categories
       SET name = $1, slug = $2, description = $3, icon = $4, status = $5, sort_order = $6, updated_at = NOW()
       WHERE category_id = $7
       RETURNING *`,
      [
        data.name ?? ex.name,
        nextSlug,
        data.description ?? ex.description,
        data.icon ?? ex.icon,
        data.status ?? ex.status,
        data.sort_order ?? ex.sort_order,
        id,
      ]
    );
    const r = upd.rows[0];
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'category_updated',
      entityType: 'category',
      entityId: id,
      metadata: { name: r.name, status: r.status },
      req,
    });
    return res.json({
      id: r.category_id,
      name: r.name,
      slug: r.slug,
      description: r.description,
      icon: r.icon,
      status: r.status,
      sort_order: r.sort_order,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/categories/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) return next(ApiError.badRequest('Invalid category ID.'));
    const inUse = await query('SELECT COUNT(*)::int AS cnt FROM posts WHERE category_id = $1', [id]);
    if ((inUse.rows[0]?.cnt || 0) > 0) {
      return next(
        ApiError.conflict('Cannot delete category while posts reference it. Disable it or move those posts first.')
      );
    }
    const del = await query('DELETE FROM categories WHERE category_id = $1 RETURNING name', [id]);
    if (del.rowCount === 0) return next(ApiError.notFound('Category not found.'));
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'category_deleted',
      entityType: 'category',
      entityId: id,
      metadata: { name: del.rows[0].name },
      req,
    });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// Media Library & Upload
// =============================================================================

router.get('/media', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT asset_id, filename, original_name, media_url, media_type, mime_type, size_bytes, alt_text, storage_driver, created_at
       FROM media_assets
       ORDER BY created_at DESC
       LIMIT 100`
    );
    return res.json({
      items: result.rows.map((m) => ({
        id: m.asset_id,
        filename: m.filename,
        original_name: m.original_name,
        url: normalizeUrl(m.media_url, env.publicBaseUrl),
        raw_url: m.media_url,
        media_type: m.media_type,
        mime_type: m.mime_type,
        size_bytes: Number(m.size_bytes),
        alt_text: m.alt_text,
        storage_driver: m.storage_driver,
        created_at: m.created_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/media', uploadSingleMedia, async (req, res, next) => {
  try {
    if (!req.file) {
      return next(ApiError.badRequest('No file uploaded. Attach a file under the field name "file".'));
    }

    const isVideo = req.file.mimetype.startsWith('video/');
    const mediaType = isVideo ? 'video' : req.body.media_type === 'thumbnail' ? 'thumbnail' : 'image';
    const relativeUrl = `/uploads/${req.file.filename}`;
    const altText = String(req.body.alt_text || '').trim().slice(0, 255);

    const ins = await query(
      `INSERT INTO media_assets (filename, original_name, media_url, media_type, mime_type, size_bytes, alt_text, storage_driver, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        req.file.filename,
        req.file.originalname.slice(0, 255),
        relativeUrl,
        mediaType,
        req.file.mimetype,
        req.file.size,
        altText,
        env.storageDriver,
        req.admin.id,
      ]
    );

    const m = ins.rows[0];
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'media_uploaded',
      entityType: 'media_asset',
      entityId: m.asset_id,
      metadata: { filename: m.filename, mime_type: m.mime_type, size_bytes: Number(m.size_bytes) },
      req,
    });

    return res.status(201).json({
      id: m.asset_id,
      filename: m.filename,
      original_name: m.original_name,
      url: normalizeUrl(m.media_url, env.publicBaseUrl),
      raw_url: m.media_url,
      media_type: m.media_type,
      mime_type: m.mime_type,
      size_bytes: Number(m.size_bytes),
      alt_text: m.alt_text,
      storage_driver: m.storage_driver,
      created_at: m.created_at,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/media/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) return next(ApiError.badRequest('Invalid media ID.'));
    const del = await query('DELETE FROM media_assets WHERE asset_id = $1 RETURNING filename, storage_driver', [id]);
    if (del.rowCount === 0) return next(ApiError.notFound('Media asset not found.'));

    if (del.rows[0].storage_driver === 'local') {
      const target = path.join(env.uploadDir, path.basename(del.rows[0].filename));
      fs.promises.unlink(target).catch(() => {});
    }
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'media_deleted',
      entityType: 'media_asset',
      entityId: id,
      metadata: { filename: del.rows[0].filename },
      req,
    });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
