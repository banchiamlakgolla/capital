import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { requireAdmin, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ApiError } from '../utils/errors.js';
import { serializePromotion } from '../utils/serializers.js';
import { recordAuditLog } from '../utils/audit.js';
import { hashPassword } from '../utils/password.js';
import { isSafeExternalUrl, isSafeMediaUrl, isUuid } from '../utils/validators.js';

const router = Router();
router.use(requireAdmin);

const promotionSchema = z.object({
  partner_name: z.string().trim().max(120).optional().default(''),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().default(''),
  image_url: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || isSafeMediaUrl(v), 'Invalid image URL'),
  open_label: z.string().trim().min(1).max(60).optional().default('Open'),
  open_url: z.string().trim().min(1).refine(isSafeExternalUrl, 'Only valid http:// or https:// URLs are allowed'),
  continue_label: z.string().trim().min(1).max(60).optional().default('Continue to app'),
  footer_label: z.string().trim().max(120).optional().default('Powered by Capital Platform'),
  status: z.enum(['draft', 'active', 'inactive', 'archived']).optional().default('active'),
  enabled: z.boolean().optional().default(true),
  priority: z.coerce.number().int().min(0).max(1000).optional().default(0),
  display_order: z.coerce.number().int().min(0).max(1000).optional().default(0),
  countdown_seconds: z.coerce.number().int().min(0).max(15).optional().default(0),
  starts_at: z.string().datetime({ offset: true }).nullable().optional(),
  ends_at: z.string().datetime({ offset: true }).nullable().optional(),
});

const promotionUpdateSchema = promotionSchema.partial();

const adPlacementUpdateSchema = z.object({
  label: z.string().trim().min(2).max(120).optional(),
  provider: z.string().trim().min(1).max(80).optional(),
  enabled: z.boolean().optional(),
  config: z.record(z.unknown()).optional(),
});

const createAdminUserSchema = z.object({
  username: z.string().trim().min(3).max(80).regex(/^[a-zA-Z0-9._-]+$/, 'Invalid username characters'),
  email: z.string().trim().email().max(255),
  display_name: z.string().trim().max(120).optional().default(''),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  roles: z.array(z.enum(['owner', 'content_manager'])).min(1),
  status: z.enum(['active', 'disabled']).optional().default('active'),
});

const updateAdminUserSchema = z.object({
  display_name: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'disabled']).optional(),
  roles: z.array(z.enum(['owner', 'content_manager'])).min(1).optional(),
  password: z.string().min(8).max(200).optional(),
});

// =============================================================================
// Launch Promotions
// =============================================================================

router.get('/launch-promotions', requireRole('owner', 'content_manager'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT lp.*,
              COALESCE((
                SELECT COUNT(*)::int FROM click_events ce
                WHERE ce.promotion_id = lp.promotion_id AND ce.event_type = 'promotion_click'
              ), 0) AS click_count
       FROM launch_promotions lp
       ORDER BY lp.priority DESC, lp.display_order ASC, lp.updated_at DESC`
    );
    return res.json({ items: result.rows.map(serializePromotion) });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/launch-promotions',
  requireRole('owner'),
  validate(promotionSchema),
  async (req, res, next) => {
    try {
      const d = req.body;
      const ins = await query(
        `INSERT INTO launch_promotions
           (partner_name, title, description, image_url, open_label, open_url, continue_label, footer_label,
            status, enabled, priority, display_order, countdown_seconds, starts_at, ends_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         RETURNING *`,
        [
          d.partner_name,
          d.title,
          d.description,
          d.image_url || null,
          d.open_label,
          d.open_url,
          d.continue_label,
          d.footer_label,
          d.status,
          d.enabled,
          d.priority,
          d.display_order,
          d.countdown_seconds,
          d.starts_at || null,
          d.ends_at || null,
          req.admin.id,
        ]
      );
      const promo = serializePromotion(ins.rows[0]);
      await recordAuditLog({
        adminUserId: req.admin.id,
        action: 'promotion_created',
        entityType: 'launch_promotion',
        entityId: promo.id,
        metadata: { title: promo.title, enabled: promo.enabled },
        req,
      });
      return res.status(201).json(promo);
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/launch-promotions/:id',
  requireRole('owner'),
  validate(promotionUpdateSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!isUuid(id)) return next(ApiError.badRequest('Invalid promotion ID.'));
      const exRes = await query('SELECT * FROM launch_promotions WHERE promotion_id = $1', [id]);
      if (exRes.rowCount === 0) return next(ApiError.notFound('Launch promotion not found.'));
      const ex = exRes.rows[0];
      const d = req.body;

      const upd = await query(
        `UPDATE launch_promotions
         SET partner_name = $1, title = $2, description = $3, image_url = $4,
             open_label = $5, open_url = $6, continue_label = $7, footer_label = $8,
             status = $9, enabled = $10, priority = $11, display_order = $12,
             countdown_seconds = $13, starts_at = $14, ends_at = $15, updated_at = NOW()
         WHERE promotion_id = $16
         RETURNING *`,
        [
          d.partner_name ?? ex.partner_name,
          d.title ?? ex.title,
          d.description ?? ex.description,
          d.image_url !== undefined ? d.image_url : ex.image_url,
          d.open_label ?? ex.open_label,
          d.open_url ?? ex.open_url,
          d.continue_label ?? ex.continue_label,
          d.footer_label ?? ex.footer_label,
          d.status ?? ex.status,
          d.enabled ?? ex.enabled,
          d.priority ?? ex.priority,
          d.display_order ?? ex.display_order,
          d.countdown_seconds ?? ex.countdown_seconds,
          d.starts_at !== undefined ? d.starts_at : ex.starts_at,
          d.ends_at !== undefined ? d.ends_at : ex.ends_at,
          id,
        ]
      );
      const promo = serializePromotion(upd.rows[0]);
      await recordAuditLog({
        adminUserId: req.admin.id,
        action: 'promotion_updated',
        entityType: 'launch_promotion',
        entityId: id,
        metadata: { title: promo.title, enabled: promo.enabled, status: promo.status },
        req,
      });
      return res.json(promo);
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/launch-promotions/:id', requireRole('owner'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) return next(ApiError.badRequest('Invalid promotion ID.'));
    const del = await query('DELETE FROM launch_promotions WHERE promotion_id = $1 RETURNING title', [id]);
    if (del.rowCount === 0) return next(ApiError.notFound('Launch promotion not found.'));
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'promotion_deleted',
      entityType: 'launch_promotion',
      entityId: id,
      metadata: { title: del.rows[0].title },
      req,
    });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// Ad Placements
// =============================================================================

router.get('/ad-placements', requireRole('owner', 'content_manager'), async (_req, res, next) => {
  try {
    const result = await query('SELECT * FROM ad_placements ORDER BY placement_key ASC');
    return res.json({
      items: result.rows.map((r) => ({
        id: r.placement_id,
        placement_key: r.placement_key,
        label: r.label,
        provider: r.provider,
        enabled: r.enabled,
        config: r.config,
        updated_at: r.updated_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/ad-placements/:id',
  requireRole('owner'),
  validate(adPlacementUpdateSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const cond = isUuid(id) ? 'placement_id = $1' : 'placement_key = $1';
      const exRes = await query(`SELECT * FROM ad_placements WHERE ${cond}`, [id]);
      if (exRes.rowCount === 0) return next(ApiError.notFound('Ad placement not found.'));
      const ex = exRes.rows[0];
      const d = req.body;

      const upd = await query(
        `UPDATE ad_placements
         SET label = $1, provider = $2, enabled = $3, config = $4::jsonb, updated_by = $5, updated_at = NOW()
         WHERE placement_id = $6
         RETURNING *`,
        [
          d.label ?? ex.label,
          d.provider ?? ex.provider,
          d.enabled ?? ex.enabled,
          JSON.stringify(d.config ?? ex.config ?? {}),
          req.admin.id,
          ex.placement_id,
        ]
      );
      const r = upd.rows[0];
      await recordAuditLog({
        adminUserId: req.admin.id,
        action: 'ad_placement_updated',
        entityType: 'ad_placement',
        entityId: r.placement_key,
        metadata: { provider: r.provider, enabled: r.enabled },
        req,
      });
      return res.json({
        id: r.placement_id,
        placement_key: r.placement_key,
        label: r.label,
        provider: r.provider,
        enabled: r.enabled,
        config: r.config,
        updated_at: r.updated_at,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// =============================================================================
// Analytics (explicitly separates views, outbound clicks, and external ads)
// =============================================================================

router.get('/analytics/summary', requireRole('owner', 'content_manager'), async (req, res, next) => {
  try {
    const days = Math.min(90, Math.max(1, Number(req.query.days || 14)));

    const [postStats, viewStats, clickStats, topPosts, dailyClicks, dailyViews, byType] = await Promise.all([
      query(
        `SELECT
           COUNT(*)::int AS total_posts,
           COUNT(*) FILTER (WHERE status = 'published')::int AS published_posts,
           COUNT(*) FILTER (WHERE status = 'draft')::int AS draft_posts,
           COUNT(*) FILTER (WHERE status = 'unpublished')::int AS unpublished_posts,
           COUNT(*) FILTER (WHERE status = 'archived')::int AS archived_posts,
           COALESCE(SUM(view_count), 0)::int AS total_post_views
         FROM posts`
      ),
      query(
        `SELECT COUNT(*)::int AS recent_views
         FROM post_view_events
         WHERE viewed_at >= NOW() - ($1 || ' days')::interval`,
        [days]
      ),
      query(
        `SELECT
           COUNT(*) FILTER (WHERE event_type = 'outbound_click')::int AS total_outbound_clicks,
           COUNT(*) FILTER (WHERE event_type = 'promotion_click')::int AS total_promotion_clicks,
           COUNT(*) FILTER (WHERE event_type = 'outbound_click' AND clicked_at >= NOW() - ($1 || ' days')::interval)::int AS recent_outbound_clicks,
           COUNT(*) FILTER (WHERE event_type = 'promotion_click' AND clicked_at >= NOW() - ($1 || ' days')::interval)::int AS recent_promotion_clicks
         FROM click_events`,
        [days]
      ),
      query(
        `SELECT p.post_id, p.title, p.post_type, p.status, p.view_count, c.name AS category_name,
                COUNT(ce.click_event_id)::int AS outbound_clicks
         FROM posts p
         JOIN categories c ON c.category_id = p.category_id
         LEFT JOIN external_links el ON el.post_id = p.post_id
         LEFT JOIN click_events ce ON ce.link_id = el.link_id AND ce.event_type = 'outbound_click'
         GROUP BY p.post_id, c.name
         ORDER BY outbound_clicks DESC, p.view_count DESC
         LIMIT 8`
      ),
      query(
        `SELECT to_char(date_trunc('day', clicked_at), 'YYYY-MM-DD') AS day,
                COUNT(*) FILTER (WHERE event_type = 'outbound_click')::int AS outbound_clicks,
                COUNT(*) FILTER (WHERE event_type = 'promotion_click')::int AS promotion_clicks
         FROM click_events
         WHERE clicked_at >= NOW() - ($1 || ' days')::interval
         GROUP BY 1
         ORDER BY 1 ASC`,
        [days]
      ),
      query(
        `SELECT to_char(date_trunc('day', viewed_at), 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS views
         FROM post_view_events
         WHERE viewed_at >= NOW() - ($1 || ' days')::interval
         GROUP BY 1
         ORDER BY 1 ASC`,
        [days]
      ),
      query(
        `SELECT p.post_type, COUNT(*)::int AS posts, COALESCE(SUM(p.view_count), 0)::int AS views
         FROM posts p
         WHERE p.status = 'published'
         GROUP BY p.post_type
         ORDER BY views DESC`
      ),
    ]);

    return res.json({
      period_days: days,
      posts: postStats.rows[0],
      views: {
        total: postStats.rows[0].total_post_views,
        in_period: viewStats.rows[0].recent_views,
      },
      clicks: {
        outbound_total: clickStats.rows[0].total_outbound_clicks,
        outbound_in_period: clickStats.rows[0].recent_outbound_clicks,
        promotion_total: clickStats.rows[0].total_promotion_clicks,
        promotion_in_period: clickStats.rows[0].recent_promotion_clicks,
      },
      ad_provider_metrics: {
        connected: false,
        note: 'Ad impressions, ad clicks, installs, and revenue must be sourced from the selected external ad/attribution provider. Outbound link clicks are not installs or ad revenue.',
      },
      top_posts: topPosts.rows.map((r) => ({
        id: r.post_id,
        title: r.title,
        post_type: r.post_type,
        status: r.status,
        category_name: r.category_name,
        view_count: r.view_count,
        outbound_clicks: r.outbound_clicks,
      })),
      by_post_type: byType.rows,
      daily_clicks: dailyClicks.rows,
      daily_views: dailyViews.rows,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/analytics/posts/:id', requireRole('owner', 'content_manager'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) return next(ApiError.badRequest('Invalid post ID.'));

    const postRes = await query(
      `SELECT p.post_id, p.title, p.slug, p.post_type, p.status, p.view_count, p.published_at,
              c.name AS category_name
       FROM posts p
       JOIN categories c ON c.category_id = p.category_id
       WHERE p.post_id = $1`,
      [id]
    );
    if (postRes.rowCount === 0) return next(ApiError.notFound('Post not found.'));

    const [linksRes, sourcesRes] = await Promise.all([
      query(
        `SELECT el.link_id, el.label, el.link_type, el.destination_url, el.is_primary,
                COUNT(ce.click_event_id)::int AS click_count
         FROM external_links el
         LEFT JOIN click_events ce ON ce.link_id = el.link_id AND ce.event_type = 'outbound_click'
         WHERE el.post_id = $1
         GROUP BY el.link_id
         ORDER BY el.is_primary DESC, click_count DESC`,
        [id]
      ),
      query(
        `SELECT ce.source_screen, COUNT(*)::int AS clicks
         FROM click_events ce
         JOIN external_links el ON el.link_id = ce.link_id
         WHERE el.post_id = $1 AND ce.event_type = 'outbound_click'
         GROUP BY ce.source_screen
         ORDER BY clicks DESC`,
        [id]
      ),
    ]);

    const totalClicks = linksRes.rows.reduce((sum, l) => sum + l.click_count, 0);
    return res.json({
      post: {
        id: postRes.rows[0].post_id,
        title: postRes.rows[0].title,
        slug: postRes.rows[0].slug,
        post_type: postRes.rows[0].post_type,
        status: postRes.rows[0].status,
        category_name: postRes.rows[0].category_name,
        published_at: postRes.rows[0].published_at,
      },
      view_count: postRes.rows[0].view_count,
      outbound_click_count: totalClicks,
      links: linksRes.rows,
      by_source_screen: sourcesRes.rows,
      disclaimer: 'Outbound clicks represent taps inside the app only, not confirmed installs or revenue.',
    });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// Admin Users & Roles (Owner only)
// =============================================================================

router.get('/roles', requireRole('owner'), async (_req, res, next) => {
  try {
    const result = await query('SELECT role_id, name, description FROM roles ORDER BY name ASC');
    return res.json({
      items: result.rows.map((r) => ({ id: r.role_id, name: r.name, description: r.description })),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', requireRole('owner'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT u.admin_user_id, u.username, u.email, u.display_name, u.status, u.last_login_at, u.created_at,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM admin_users u
       LEFT JOIN admin_user_roles ur ON ur.admin_user_id = u.admin_user_id
       LEFT JOIN roles r ON r.role_id = ur.role_id
       GROUP BY u.admin_user_id
       ORDER BY u.created_at DESC`
    );
    return res.json({
      items: result.rows.map((u) => ({
        id: u.admin_user_id,
        username: u.username,
        email: u.email,
        display_name: u.display_name,
        status: u.status,
        roles: u.roles,
        last_login_at: u.last_login_at,
        created_at: u.created_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/users', requireRole('owner'), validate(createAdminUserSchema), async (req, res, next) => {
  try {
    const d = req.body;
    const passwordHash = await hashPassword(d.password);

    const created = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO admin_users (username, email, display_name, password_hash, status)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING admin_user_id, username, email, display_name, status, created_at`,
        [d.username, d.email.toLowerCase(), d.display_name || d.username, passwordHash, d.status]
      );
      const user = ins.rows[0];
      const rolesRes = await client.query('SELECT role_id, name FROM roles WHERE name = ANY($1::varchar[])', [d.roles]);
      for (const r of rolesRes.rows) {
        await client.query(
          'INSERT INTO admin_user_roles (admin_user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [user.admin_user_id, r.role_id]
        );
      }
      return { ...user, roles: rolesRes.rows.map((r) => r.name) };
    });

    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'admin_user_created',
      entityType: 'admin_user',
      entityId: created.admin_user_id,
      metadata: { email: created.email, roles: created.roles },
      req,
    });

    return res.status(201).json({
      id: created.admin_user_id,
      username: created.username,
      email: created.email,
      display_name: created.display_name,
      status: created.status,
      roles: created.roles,
      created_at: created.created_at,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id', requireRole('owner'), validate(updateAdminUserSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) return next(ApiError.badRequest('Invalid user ID.'));
    const d = req.body;

    if (id === req.admin.id && d.status === 'disabled') {
      return next(ApiError.badRequest('You cannot disable your own account.'));
    }

    const updated = await withTransaction(async (client) => {
      const exRes = await client.query('SELECT * FROM admin_users WHERE admin_user_id = $1', [id]);
      if (exRes.rowCount === 0) throw ApiError.notFound('Admin user not found.');
      const ex = exRes.rows[0];
      const nextHash = d.password ? await hashPassword(d.password) : ex.password_hash;

      await client.query(
        `UPDATE admin_users
         SET display_name = $1, status = $2, password_hash = $3, updated_at = NOW()
         WHERE admin_user_id = $4`,
        [d.display_name ?? ex.display_name, d.status ?? ex.status, nextHash, id]
      );

      if (d.roles) {
        await client.query('DELETE FROM admin_user_roles WHERE admin_user_id = $1', [id]);
        const rolesRes = await client.query('SELECT role_id FROM roles WHERE name = ANY($1::varchar[])', [d.roles]);
        for (const r of rolesRes.rows) {
          await client.query('INSERT INTO admin_user_roles (admin_user_id, role_id) VALUES ($1, $2)', [id, r.role_id]);
        }
      }

      const full = await client.query(
        `SELECT u.admin_user_id, u.username, u.email, u.display_name, u.status, u.last_login_at, u.created_at,
                COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
         FROM admin_users u
         LEFT JOIN admin_user_roles ur ON ur.admin_user_id = u.admin_user_id
         LEFT JOIN roles r ON r.role_id = ur.role_id
         WHERE u.admin_user_id = $1
         GROUP BY u.admin_user_id`,
        [id]
      );
      return full.rows[0];
    });

    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'admin_user_updated',
      entityType: 'admin_user',
      entityId: id,
      metadata: { status: updated.status, roles: updated.roles },
      req,
    });

    return res.json({
      id: updated.admin_user_id,
      username: updated.username,
      email: updated.email,
      display_name: updated.display_name,
      status: updated.status,
      roles: updated.roles,
      last_login_at: updated.last_login_at,
      created_at: updated.created_at,
    });
  } catch (err) {
    return next(err);
  }
});

// =============================================================================
// Audit Logs (Owner only)
// =============================================================================

router.get('/audit-logs', requireRole('owner'), async (req, res, next) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));
    const result = await query(
      `SELECT al.audit_log_id, al.action, al.entity_type, al.entity_id, al.metadata, al.ip_address, al.created_at,
              u.username, u.email
       FROM audit_logs al
       LEFT JOIN admin_users u ON u.admin_user_id = al.admin_user_id
       ORDER BY al.created_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.json({
      items: result.rows.map((r) => ({
        id: r.audit_log_id,
        action: r.action,
        entity_type: r.entity_type,
        entity_id: r.entity_id,
        metadata: r.metadata,
        ip_address: r.ip_address,
        admin: r.username ? { username: r.username, email: r.email } : null,
        created_at: r.created_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
