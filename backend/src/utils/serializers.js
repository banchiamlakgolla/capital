import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { normalizeUrl } from '../utils/validators.js';

export async function hydratePosts(postRows, { includeBody = true } = {}) {
  if (!postRows || postRows.length === 0) return [];

  const postIds = postRows.map((p) => p.post_id);

  const [mediaRes, linksRes] = await Promise.all([
    query(
      `SELECT media_id, post_id, media_url, media_type, alt_text, display_order
       FROM post_media
       WHERE post_id = ANY($1::uuid[])
       ORDER BY display_order ASC, created_at ASC`,
      [postIds]
    ),
    query(
      `SELECT link_id, post_id, link_type, label, destination_url, display_order, is_primary
       FROM external_links
       WHERE post_id = ANY($1::uuid[])
       ORDER BY is_primary DESC, display_order ASC, created_at ASC`,
      [postIds]
    ),
  ]);

  const mediaMap = new Map();
  for (const m of mediaRes.rows) {
    if (!mediaMap.has(m.post_id)) mediaMap.set(m.post_id, []);
    mediaMap.get(m.post_id).push({
      id: m.media_id,
      url: normalizeUrl(m.media_url, env.publicBaseUrl),
      raw_url: m.media_url,
      type: m.media_type,
      alt_text: m.alt_text,
      display_order: m.display_order,
    });
  }

  const linksMap = new Map();
  for (const l of linksRes.rows) {
    if (!linksMap.has(l.post_id)) linksMap.set(l.post_id, []);
    linksMap.get(l.post_id).push({
      id: l.link_id,
      label: l.label,
      type: l.link_type,
      destination_url: l.destination_url,
      display_order: l.display_order,
      is_primary: l.is_primary,
    });
  }

  return postRows.map((row) => {
    const media = mediaMap.get(row.post_id) || [];
    const links = linksMap.get(row.post_id) || [];
    const thumb = media.find((m) => m.type === 'thumbnail') || media.find((m) => m.type === 'image') || null;
    const item = {
      id: row.post_id,
      title: row.title,
      slug: row.slug,
      post_type: row.post_type,
      status: row.status,
      is_featured: row.is_featured,
      excerpt: row.excerpt,
      thumbnail_url: thumb ? thumb.url : null,
      category: row.category_id
        ? {
            id: row.category_id,
            name: row.category_name,
            slug: row.category_slug,
          }
        : null,
      view_count: Number(row.view_count || 0),
      click_count: row.click_count !== undefined ? Number(row.click_count) : undefined,
      published_at: row.published_at ? new Date(row.published_at).toISOString() : null,
      created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
      updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : null,
      media,
      links,
    };
    if (includeBody) {
      item.body = row.body;
    }
    return item;
  });
}

export function serializePromotion(row) {
  if (!row) return null;
  return {
    id: row.promotion_id,
    partner_name: row.partner_name,
    title: row.title,
    description: row.description,
    image_url: row.image_url ? normalizeUrl(row.image_url, env.publicBaseUrl) : null,
    raw_image_url: row.image_url || null,
    open_label: row.open_label,
    open_url: row.open_url,
    continue_label: row.continue_label,
    footer_label: row.footer_label,
    status: row.status,
    enabled: row.enabled,
    priority: row.priority,
    display_order: row.display_order,
    countdown_seconds: row.countdown_seconds,
    starts_at: row.starts_at ? new Date(row.starts_at).toISOString() : null,
    ends_at: row.ends_at ? new Date(row.ends_at).toISOString() : null,
    click_count: row.click_count !== undefined ? Number(row.click_count) : undefined,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}
