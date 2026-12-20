import { query } from '../config/db.js';

export async function recordAuditLog({ adminUserId, action, entityType, entityId = null, metadata = {}, req = null }) {
  try {
    const ip = req
      ? String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim().slice(0, 64)
      : null;
    await query(
      `INSERT INTO audit_logs (admin_user_id, action, entity_type, entity_id, metadata, ip_address)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [adminUserId || null, action, entityType, entityId ? String(entityId) : null, JSON.stringify(metadata || {}), ip]
    );
  } catch (err) {
    console.error('[audit] Failed to write audit log:', err.message);
  }
}
