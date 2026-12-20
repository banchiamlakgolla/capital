import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { query } from '../config/db.js';
import { ApiError } from '../utils/errors.js';
import { hydratePosts, serializePromotion } from '../utils/serializers.js';
import { validate } from '../middleware/validate.js';
import { isUuid } from '../utils/validators.js';

const router = Router();

const trackingLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many tracking requests.' } },
});

const listPostsQuery = z.object({
  category: z.string().trim().max(100).optional(),
  post_type: z.enum(['app', 'video', 'airdrop', 'world', 'entertainment', 'technology']).optional(),
  sort: z.enum(['newest', 'oldest', 'popular']).optional().default('newest'),
  featured: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

const searchQuery = z.object({
  q: z.string().trim().min(1, 'Search query is required').max(120),
  category: z.string().trim().max(100).optional(),
  post_type: z.enum(['app', 'video', 'airdrop', 'world', 'entertainment', 'technology']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

const clickEventSchema = z.object({
  link_id: z.string().uuid().optional(),
  promotion_id: z.string().uuid().optional(),
  event_type: z.enum(['outbound_click', 'promotion_click']).optional().default('outbound_click'),
  source_screen: z.string().trim().max(80).optional().default('unknown'),
  anonymous_session_id: z.string().trim().max(128).optional(),
  referrer: z.string().trim().max(255).optional(),
});

const viewEventSchema = z.object({
  source_screen: z.string().trim().max(80).optional().default('post_detail'),
  anonymous_session_id: z.string().trim().max(128).optional(),
});

async function fetchPublishedPosts({ whereClauses = [], params = [], sort = 'newest', page = 1, limit = 15 }) {
  const baseWhere = ["p.status = 'published'", "c.status = 'active'", ...whereClauses];
  const whereSql = baseWhere.join(' AND ');

  let orderBy = 'p.published_at DESC NULLS LAST, p.created_at DESC';
  if (sort === 'oldest') orderBy = 'p.published_at ASC NULLS LAST, p.created_at ASC';
  if (sort === 'popular') orderBy = 'p.view_count DESC, p.published_at DESC NULLS LAST';

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM posts p
     JOIN categories c ON c.category_id = p.category_id
     WHERE ${whereSql}`,
    params
  );
  const total = countRes.rows[0]?.total || 0;
  const offset = (page - 1) * limit;

  const listRes = await query(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM posts p
     JOIN categories c ON c.category_id = p.category_id
     WHERE ${whereSql}
     ORDER BY ${orderBy}
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  const items = await hydratePosts(listRes.rows, { includeBody: false });
  return {
    items,
    pagination: {
      page,
      limit,
      total,
      total_pages: Math.max(1, Math.ceil(total / limit)),
      has_more: offset + items.length < total,
    },
  };
}

// GET /launch-promotions/active
router.get('/launch-promotions/active', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT *
       FROM launch_promotions
       WHERE enabled = TRUE
         AND status = 'active'
         AND (starts_at IS NULL OR starts_at <= NOW())
         AND (ends_at IS NULL OR ends_at >= NOW())
       ORDER BY priority DESC, display_order ASC, updated_at DESC
       LIMIT 1`
    );

    if (result.rowCount === 0) {
      return res.json({ promotion: null });
    }
    return res.json({ promotion: serializePromotion(result.rows[0]) });
  } catch (err) {
    return next(err);
  }
});

// GET /ad-placements/active (non-sensitive configuration for mobile app)
router.get('/ad-placements/active', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT placement_id, placement_key, label, provider, enabled, config
       FROM ad_placements
       WHERE enabled = TRUE
       ORDER BY placement_key ASC`
    );
    return res.json({
      items: result.rows.map((r) => ({
        id: r.placement_id,
        placement_key: r.placement_key,
        label: r.label,
        provider: r.provider,
        enabled: r.enabled,
        config: r.config,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /categories
router.get('/categories', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT c.category_id, c.name, c.slug, c.description, c.icon, c.sort_order,
              COUNT(p.post_id) FILTER (WHERE p.status = 'published')::int AS post_count
       FROM categories c
       LEFT JOIN posts p ON p.category_id = c.category_id
       WHERE c.status = 'active'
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
        sort_order: r.sort_order,
        post_count: r.post_count,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /categories/:slug/posts
router.get('/categories/:slug/posts', validate(listPostsQuery, 'query'), async (req, res, next) => {
  try {
    const { slug } = req.params;
    const catCheck = await query(
      `SELECT category_id, name, slug, description, icon FROM categories WHERE slug = $1 AND status = 'active'`,
      [slug]
    );
    if (catCheck.rowCount === 0) {
      return next(ApiError.notFound('Category not found.'));
    }

    const { post_type, sort, page, limit } = req.query;
    const whereClauses = ['c.slug = $1'];
    const params = [slug];
    if (post_type) {
      params.push(post_type);
      whereClauses.push(`p.post_type = $${params.length}`);
    }

    const data = await fetchPublishedPosts({ whereClauses, params, sort, page, limit });
    return res.json({
      category: {
        id: catCheck.rows[0].category_id,
        name: catCheck.rows[0].name,
        slug: catCheck.rows[0].slug,
        description: catCheck.rows[0].description,
        icon: catCheck.rows[0].icon,
      },
      ...data,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /posts
router.get('/posts', validate(listPostsQuery, 'query'), async (req, res, next) => {
  try {
    const { category, post_type, sort, featured, page, limit } = req.query;
    const whereClauses = [];
    const params = [];

    if (category) {
      params.push(category);
      whereClauses.push(`c.slug = $${params.length}`);
    }
    if (post_type) {
      params.push(post_type);
      whereClauses.push(`p.post_type = $${params.length}`);
    }
    if (featured === 'true') {
      whereClauses.push('p.is_featured = TRUE');
    } else if (featured === 'false') {
      whereClauses.push('p.is_featured = FALSE');
    }

    const data = await fetchPublishedPosts({ whereClauses, params, sort, page, limit });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

// GET /search?q=
router.get('/search', validate(searchQuery, 'query'), async (req, res, next) => {
  try {
    const { q, category, post_type, page, limit } = req.query;
    const pattern = `%${q}%`;
    const params = [pattern];
    const whereClauses = ['(p.title ILIKE $1 OR p.excerpt ILIKE $1 OR p.body ILIKE $1)'];

    if (category) {
      params.push(category);
      whereClauses.push(`c.slug = $${params.length}`);
    }
    if (post_type) {
      params.push(post_type);
      whereClauses.push(`p.post_type = $${params.length}`);
    }

    const data = await fetchPublishedPosts({ whereClauses, params, sort: 'newest', page, limit });
    return res.json({ query: q, ...data });
  } catch (err) {
    return next(err);
  }
});

// GET /posts/:id (UUID or slug)
router.get('/posts/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const cond = isUuid(id) ? 'p.post_id = $1' : 'p.slug = $1';
    const result = await query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM posts p
       JOIN categories c ON c.category_id = p.category_id
       WHERE ${cond} AND p.status = 'published' AND c.status = 'active'`,
      [id]
    );
    if (result.rowCount === 0) {
      return next(ApiError.notFound('Post not found.'));
    }

    const [post] = await hydratePosts(result.rows, { includeBody: true });
    return res.json(post);
  } catch (err) {
    return next(err);
  }
});

// POST /posts/:id/view (best-effort view event recorder)
router.post('/posts/:id/view', trackingLimiter, validate(viewEventSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const cond = isUuid(id) ? 'post_id = $1' : 'slug = $1';
    const postRes = await query(`SELECT post_id FROM posts WHERE ${cond} AND status = 'published'`, [id]);
    if (postRes.rowCount === 0) {
      return next(ApiError.notFound('Post not found.'));
    }
    const postId = postRes.rows[0].post_id;
    await Promise.all([
      query('UPDATE posts SET view_count = view_count + 1 WHERE post_id = $1', [postId]),
      query(
        `INSERT INTO post_view_events (post_id, source_screen, anonymous_session_id)
         VALUES ($1, $2, $3)`,
        [postId, req.body.source_screen, req.body.anonymous_session_id || null]
      ),
    ]);
    return res.status(201).json({ recorded: true, post_id: postId });
  } catch (err) {
    return next(err);
  }
});

// GET /posts/:id/related
router.get('/posts/:id/related', async (req, res, next) => {
  try {
    const { id } = req.params;
    const limit = Math.min(10, Math.max(1, Number(req.query.limit || 4)));
    const cond = isUuid(id) ? 'post_id = $1' : 'slug = $1';
    const currentRes = await query(
      `SELECT post_id, category_id, post_type FROM posts WHERE ${cond} AND status = 'published'`,
      [id]
    );
    if (currentRes.rowCount === 0) {
      return next(ApiError.notFound('Post not found.'));
    }

    const current = currentRes.rows[0];
    const relRes = await query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM posts p
       JOIN categories c ON c.category_id = p.category_id
       WHERE p.status = 'published'
         AND c.status = 'active'
         AND p.post_id <> $1
       ORDER BY
         CASE WHEN p.category_id = $2 AND p.post_type = $3 THEN 0
              WHEN p.category_id = $2 THEN 1
              WHEN p.post_type = $3 THEN 2
              ELSE 3 END,
         p.published_at DESC NULLS LAST
       LIMIT $4`,
      [current.post_id, current.category_id, current.post_type, limit]
    );
    const items = await hydratePosts(relRes.rows, { includeBody: false });
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

// POST /click-events (best-effort outbound click / promotion click)
router.post('/click-events', trackingLimiter, validate(clickEventSchema), async (req, res, next) => {
  try {
    const { link_id, promotion_id, event_type, source_screen, anonymous_session_id, referrer } = req.body;

    if (event_type === 'outbound_click') {
      if (!link_id) {
        return next(ApiError.validation('link_id is required for outbound_click events.'));
      }
      const exists = await query('SELECT 1 FROM external_links WHERE link_id = $1', [link_id]);
      if (exists.rowCount === 0) {
        return next(ApiError.notFound('External link not found.'));
      }
      const ins = await query(
        `INSERT INTO click_events (link_id, event_type, source_screen, anonymous_session_id, referrer)
         VALUES ($1, 'outbound_click', $2, $3, $4)
         RETURNING click_event_id, clicked_at`,
        [link_id, source_screen, anonymous_session_id || null, referrer || null]
      );
      return res.status(201).json({
        recorded: true,
        click_event_id: ins.rows[0].click_event_id,
        event_type: 'outbound_click',
        note: 'Outbound click recorded. Clicks are not proof of installs or ad revenue.',
        clicked_at: ins.rows[0].clicked_at.toISOString(),
      });
    }

    if (!promotion_id) {
      return next(ApiError.validation('promotion_id is required for promotion_click events.'));
    }
    const exists = await query('SELECT 1 FROM launch_promotions WHERE promotion_id = $1', [promotion_id]);
    if (exists.rowCount === 0) {
      return next(ApiError.notFound('Launch promotion not found.'));
    }
    const ins = await query(
      `INSERT INTO click_events (promotion_id, event_type, source_screen, anonymous_session_id, referrer)
       VALUES ($1, 'promotion_click', $2, $3, $4)
       RETURNING click_event_id, clicked_at`,
      [promotion_id, source_screen, anonymous_session_id || null, referrer || null]
    );
    return res.status(201).json({
      recorded: true,
      click_event_id: ins.rows[0].click_event_id,
      event_type: 'promotion_click',
      clicked_at: ins.rows[0].clicked_at.toISOString(),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
