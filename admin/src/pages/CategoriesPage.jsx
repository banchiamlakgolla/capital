import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { ConfirmDialog, StatusBadge } from '../components/Common.jsx';

export default function CategoriesPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listCategories();
      setItems(res.items || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () =>
    setEditing({ name: '', slug: '', description: '', icon: 'folder', status: 'active', sort_order: items.length + 1 });

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: editing.name.trim(),
        slug: editing.slug.trim() || undefined,
        description: editing.description.trim(),
        icon: editing.icon.trim() || 'folder',
        status: editing.status,
        sort_order: Number(editing.sort_order || 0),
      };
      if (editing.id) {
        await api.updateCategory(editing.id, payload);
        toast.success('Category updated.');
      } else {
        await api.createCategory(payload);
        toast.success('Category created.');
      }
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    try {
      await api.deleteCategory(deleteTarget.id);
      toast.success('Category deleted.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Categories</h1>
          <p className="page-subtitle">Manage the six core sections and display ordering in the mobile app.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> New Category
        </button>
      </div>

      <div className="card card-flush">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Name</th>
                <th>Slug</th>
                <th>Posts (Pub / Total)</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>Loading…</td></tr>
              )}
              {items.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 700, width: 70 }}>{c.sort_order}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{c.description}</div>
                  </td>
                  <td><code>{c.slug}</code></td>
                  <td>{c.published_posts} / {c.total_posts}</td>
                  <td><StatusBadge value={c.status} /></td>
                  <td>
                    <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditing({ ...c })}>
                        <Pencil size={15} />
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setDeleteTarget(c)}>
                        <Trash2 size={15} color="#dc2626" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ fontSize: 17 }}>{editing.id ? 'Edit Category' : 'New Category'}</h3>
              <button className="icon-btn" onClick={() => setEditing(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="form-grid">
                <div className="field">
                  <label>Name *</label>
                  <input className="input" value={editing.name} onChange={(e) => setEditing((v) => ({ ...v, name: e.target.value }))} required />
                </div>
                <div className="field">
                  <label>Slug</label>
                  <input className="input" placeholder="auto-generated" value={editing.slug} onChange={(e) => setEditing((v) => ({ ...v, slug: e.target.value }))} />
                </div>
              </div>
              <div className="field">
                <label>Description</label>
                <textarea className="textarea" style={{ minHeight: 72 }} value={editing.description} onChange={(e) => setEditing((v) => ({ ...v, description: e.target.value }))} />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Sort Order</label>
                  <input className="input" type="number" min={0} value={editing.sort_order} onChange={(e) => setEditing((v) => ({ ...v, sort_order: e.target.value }))} />
                </div>
                <div className="field">
                  <label>Status</label>
                  <select className="select" value={editing.status} onChange={(e) => setEditing((v) => ({ ...v, status: e.target.value }))}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Category</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete category?"
        message={`Delete "${deleteTarget?.name}"? Categories referenced by existing posts cannot be deleted until moved or archived.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
