import React, { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDateTime } from '../components/Common.jsx';

export default function SettingsPage() {
  const { isOwner } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('ads');
  const [placements, setPlacements] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const adRes = await api.listAdPlacements();
      setPlacements(
        (adRes.items || []).map((p) => ({
          ...p,
          configText: JSON.stringify(p.config || {}, null, 2),
        }))
      );
      if (isOwner) {
        const logRes = await api.listAuditLogs(60);
        setLogs(logRes.items || []);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [isOwner, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const updateField = (id, patch) => {
    setPlacements((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const savePlacement = async (p) => {
    try {
      let parsedConfig = {};
      try {
        parsedConfig = JSON.parse(p.configText || '{}');
      } catch {
        toast.error('Configuration JSON is invalid.');
        return;
      }
      await api.updateAdPlacement(p.id, {
        label: p.label,
        provider: p.provider,
        enabled: Boolean(p.enabled),
        config: parsedConfig,
      });
      toast.success(`Updated ${p.placement_key}.`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Configure ad placements and inspect administrative audit logs.</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn ${tab === 'ads' ? 'active' : ''}`} onClick={() => setTab('ads')}>
          Ad Placements
        </button>
        {isOwner && (
          <button className={`tab-btn ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>
            Audit Logs
          </button>
        )}
      </div>

      {tab === 'ads' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {!isOwner && (
            <div className="notice notice-warning">
              View-only mode: only an <strong>owner</strong> can modify ad placement settings.
            </div>
          )}
          {loading && <div className="card">Loading ad placements…</div>}
          {placements.map((p) => (
            <div key={p.id} className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{p.label}</h2>
                  <code style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.placement_key}</code>
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={Boolean(p.enabled)}
                    disabled={!isOwner}
                    onChange={(e) => updateField(p.id, { enabled: e.target.checked })}
                  />
                  Enabled
                </label>
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Display Label</label>
                  <input
                    className="input"
                    value={p.label}
                    disabled={!isOwner}
                    onChange={(e) => updateField(p.id, { label: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Ad Provider</label>
                  <select
                    className="select"
                    value={p.provider}
                    disabled={!isOwner}
                    onChange={(e) => updateField(p.id, { provider: e.target.value })}
                  >
                    <option value="none">None (Disabled)</option>
                    <option value="placeholder">Placeholder (Provisional Demo)</option>
                    <option value="admob">Google AdMob (Pending SDK Setup)</option>
                    <option value="direct">Direct Sponsor Campaign</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Configuration Reference (JSON)</label>
                <textarea
                  className="textarea"
                  style={{ fontFamily: 'monospace', fontSize: 12 }}
                  value={p.configText}
                  disabled={!isOwner}
                  onChange={(e) => updateField(p.id, { configText: e.target.value })}
                />
              </div>
              {isOwner && (
                <button className="btn btn-primary btn-sm" onClick={() => savePlacement(p)}>
                  <Save size={14} /> Save Placement
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && isOwner && (
        <div className="card card-flush">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Admin</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>No audit entries yet.</td></tr>
                )}
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(l.created_at)}</td>
                    <td>{l.admin?.email || 'system'}</td>
                    <td><span className="badge badge-type">{l.action}</span></td>
                    <td><code>{l.entity_type}</code></td>
                    <td style={{ fontSize: 11.5, color: 'var(--text-muted)', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {JSON.stringify(l.metadata || {})}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
