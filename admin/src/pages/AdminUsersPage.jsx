import React, { useCallback, useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { StatusBadge, formatDateTime } from '../components/Common.jsx';

export default function AdminUsersPage() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    username: '',
    email: '',
    display_name: '',
    password: '',
    role: 'content_manager',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listUsers();
      setUsers(res.items || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.createUser({
        username: form.username.trim(),
        email: form.email.trim(),
        display_name: form.display_name.trim(),
        password: form.password,
        roles: [form.role],
      });
      toast.success('Admin account created.');
      setCreating(false);
      setForm({ username: '', email: '', display_name: '', password: '', role: 'content_manager' });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleStatus = async (u) => {
    try {
      const next = u.status === 'active' ? 'disabled' : 'active';
      await api.updateUser(u.id, { status: next });
      toast.success(`Account ${next}.`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Users & Roles</h1>
          <p className="page-subtitle">Owner-only access control. Public visitors do not have accounts.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> Add Administrator
        </button>
      </div>

      <div className="card card-flush">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Username</th>
                <th>Roles</th>
                <th>Last Login</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Loading…</td></tr>}
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{u.display_name || u.username}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</div>
                  </td>
                  <td><code>{u.username}</code></td>
                  <td>
                    {u.roles.map((r) => (
                      <span key={r} className="badge badge-type" style={{ marginRight: 4 }}>
                        {r.replaceAll('_', ' ')}
                      </span>
                    ))}
                  </td>
                  <td>{formatDateTime(u.last_login_at)}</td>
                  <td><StatusBadge value={u.status} /></td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => toggleStatus(u)}>
                      {u.status === 'active' ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {creating && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ fontSize: 17 }}>Add Administrator</h3>
              <button className="icon-btn" onClick={() => setCreating(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-grid">
                <div className="field">
                  <label>Username *</label>
                  <input className="input" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} required />
                </div>
                <div className="field">
                  <label>Display Name</label>
                  <input className="input" value={form.display_name} onChange={(e) => setForm((f) => ({ ...f, display_name: e.target.value }))} />
                </div>
              </div>
              <div className="field">
                <label>Email *</label>
                <input className="input" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Password (min 8 chars) *</label>
                  <input className="input" type="password" minLength={8} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} required />
                </div>
                <div className="field">
                  <label>Role</label>
                  <select className="select" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
                    <option value="content_manager">Content Manager</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setCreating(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Account</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
