import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ConfirmDialog, StatusBadge } from '../components/Common.jsx';

const EMPTY_PROMO = {
  partner_name: '',
  title: '',
  description: '',
  image_url: '',
  open_label: 'Open',
  open_url: '',
  continue_label: 'Continue to app',
  footer_label: 'Powered by Capital Platform',
  status: 'active',
  enabled: true,
  priority: 10,
  countdown_seconds: 0,
  starts_at: '',
  ends_at: '',
};

export default function LaunchPromotionsPage() {
  const { isOwner } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState({ ...EMPTY_PROMO });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listPromotions();
      const list = res.items || [];
      setItems(list);
      if (list.length > 0 && !selected.id) {
        const first = list[0];
        setSelected({
          ...first,
          image_url: first.raw_image_url || first.image_url || '',
          starts_at: first.starts_at ? first.starts_at.slice(0, 16) : '',
          ends_at: first.ends_at ? first.ends_at.slice(0, 16) : '',
        });
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const selectItem = (p) => {
    setSelected({
      ...p,
      image_url: p.raw_image_url || p.image_url || '',
      starts_at: p.starts_at ? p.starts_at.slice(0, 16) : '',
      ends_at: p.ends_at ? p.ends_at.slice(0, 16) : '',
    });
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadMedia(file, selected.title || 'Launch promotion image', 'image');
      setSelected((s) => ({ ...s, image_url: res.raw_url || res.url }));
      toast.success('Creative uploaded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        partner_name: selected.partner_name,
        title: selected.title,
        description: selected.description,
        image_url: selected.image_url?.trim() || null,
        open_label: selected.open_label || 'Open',
        open_url: selected.open_url,
        continue_label: selected.continue_label || 'Continue to app',
        footer_label: selected.footer_label,
        status: selected.status,
        enabled: Boolean(selected.enabled),
        priority: Number(selected.priority || 0),
        countdown_seconds: Number(selected.countdown_seconds || 0),
        starts_at: selected.starts_at ? new Date(selected.starts_at).toISOString() : null,
        ends_at: selected.ends_at ? new Date(selected.ends_at).toISOString() : null,
      };
      if (selected.id) {
        await api.updatePromotion(selected.id, payload);
        toast.success('Launch promotion updated.');
      } else {
        await api.createPromotion(payload);
        toast.success('Launch promotion created.');
      }
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.deletePromotion(deleteTarget.id);
      toast.success('Promotion deleted.');
      setDeleteTarget(null);
      setSelected({ ...EMPTY_PROMO });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Launch Promotions</h1>
          <p className="page-subtitle">
            Configure the v1.1 launch interstitial card dynamically without shipping an app update.
          </p>
        </div>
        {isOwner && (
          <button className="btn btn-primary" onClick={() => setSelected({ ...EMPTY_PROMO })}>
            <Plus size={16} /> New Campaign
          </button>
        )}
      </div>

      {!isOwner && (
        <div className="notice notice-warning">
          Only users with the <strong>owner</strong> role can modify or publish launch promotions.
        </div>
      )}

      <div className="card card-flush" style={{ marginBottom: 20 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Partner</th>
                <th>Priority</th>
                <th>Promo Clicks</th>
                <th>Status</th>
                <th>Enabled</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Loading…</td></tr>
              )}
              {!loading && items.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No launch promotions configured. Visitors go straight to Home.</td></tr>
              )}
              {items.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => selectItem(p)}
                  style={{ cursor: 'pointer', background: selected.id === p.id ? 'var(--primary-soft)' : undefined }}
                >
                  <td style={{ fontWeight: 600 }}>{p.title}</td>
                  <td>{p.partner_name || '—'}</td>
                  <td>{p.priority}</td>
                  <td>{p.click_count ?? 0}</td>
                  <td><StatusBadge value={p.status} /></td>
                  <td>{p.enabled ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-editor">
        <form className="card" onSubmit={handleSave}>
          <div className="card-header">
            <h2 className="card-title">{selected.id ? 'Edit Campaign' : 'New Campaign'}</h2>
            {isOwner && selected.id && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDeleteTarget(selected)}>
                <Trash2 size={15} color="#dc2626" /> Delete
              </button>
            )}
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Partner Name</label>
              <input
                className="input"
                placeholder="Featured Partner"
                value={selected.partner_name}
                onChange={(e) => setSelected((s) => ({ ...s, partner_name: e.target.value }))}
                disabled={!isOwner}
              />
            </div>
            <div className="field">
              <label>Footer Credit</label>
              <input
                className="input"
                placeholder="Powered by Capital Platform"
                value={selected.footer_label}
                onChange={(e) => setSelected((s) => ({ ...s, footer_label: e.target.value }))}
                disabled={!isOwner}
              />
            </div>
          </div>

          <div className="field">
            <label>Headline / Title *</label>
            <input
              className="input"
              placeholder="Access videos, tips and guides"
              value={selected.title}
              onChange={(e) => setSelected((s) => ({ ...s, title: e.target.value }))}
              required
              disabled={!isOwner}
            />
          </div>

          <div className="field">
            <label>Description</label>
            <textarea
              className="textarea"
              value={selected.description}
              onChange={(e) => setSelected((s) => ({ ...s, description: e.target.value }))}
              disabled={!isOwner}
            />
          </div>

          <div className="field">
            <label>Creative Image URL</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                placeholder="https://... or /uploads/..."
                value={selected.image_url || ''}
                onChange={(e) => setSelected((s) => ({ ...s, image_url: e.target.value }))}
                disabled={!isOwner}
              />
              {isOwner && (
                <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                  <Upload size={15} /> Upload
                  <input type="file" accept="image/*" hidden onChange={handleUpload} />
                </label>
              )}
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Open Button Label</label>
              <input
                className="input"
                value={selected.open_label}
                onChange={(e) => setSelected((s) => ({ ...s, open_label: e.target.value }))}
                disabled={!isOwner}
              />
            </div>
            <div className="field">
              <label>Continue Label (always visible)</label>
              <input
                className="input"
                value={selected.continue_label}
                onChange={(e) => setSelected((s) => ({ ...s, continue_label: e.target.value }))}
                disabled={!isOwner}
              />
            </div>
          </div>

          <div className="field">
            <label>Destination URL (Open action) *</label>
            <input
              className="input"
              placeholder="https://partner.example/"
              value={selected.open_url}
              onChange={(e) => setSelected((s) => ({ ...s, open_url: e.target.value }))}
              required
              disabled={!isOwner}
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Status</label>
              <select
                className="select"
                value={selected.status}
                onChange={(e) => setSelected((s) => ({ ...s, status: e.target.value }))}
                disabled={!isOwner}
              >
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="field">
              <label>Priority (higher wins)</label>
              <input
                className="input"
                type="number"
                min={0}
                value={selected.priority}
                onChange={(e) => setSelected((s) => ({ ...s, priority: e.target.value }))}
                disabled={!isOwner}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Start Date (optional)</label>
              <input
                className="input"
                type="datetime-local"
                value={selected.starts_at}
                onChange={(e) => setSelected((s) => ({ ...s, starts_at: e.target.value }))}
                disabled={!isOwner}
              />
            </div>
            <div className="field">
              <label>End Date (optional)</label>
              <input
                className="input"
                type="datetime-local"
                value={selected.ends_at}
                onChange={(e) => setSelected((s) => ({ ...s, ends_at: e.target.value }))}
                disabled={!isOwner}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(selected.enabled)}
                onChange={(e) => setSelected((s) => ({ ...s, enabled: e.target.checked }))}
                disabled={!isOwner}
              />
              Enable on mobile app launch
            </label>
            {isOwner && (
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} /> {saving ? 'Saving…' : 'Save Campaign'}
              </button>
            )}
          </div>
        </form>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 4 }}>Live Wireframe Preview (v1.1)</h2>
          <p className="field-hint" style={{ marginBottom: 18 }}>
            Dimmed splash backdrop with persistent top Continue bar — visitors are never trapped.
          </p>

          <div className="phone-frame">
            <div className="phone-topbar">
              <div className="phone-app-badge">
                <div className="phone-app-icon">✦</div>
                <span>CAPITAL</span>
              </div>
              <span className="phone-continue">{selected.continue_label || 'Continue to app'} ›</span>
            </div>

            <div className="phone-ad-card">
              <span className="phone-ad-pill">Advertisement</span>
              {selected.image_url && <img className="phone-ad-img" src={selected.image_url} alt={selected.title} />}
              <div className="phone-ad-title">{selected.title || 'Your campaign headline'}</div>
              <div className="phone-ad-desc">
                {selected.description || 'Supporting promotional copy configured from the admin dashboard.'}
              </div>
              <div className="phone-ad-bottom">
                <span className="phone-partner">{selected.partner_name || 'Partner Name'}</span>
                <span className="phone-open-btn">{selected.open_label || 'Open'} →</span>
              </div>
            </div>

            <div className="phone-footer">{selected.footer_label || 'Powered by Capital Platform'}</div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete launch promotion?"
        message={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
