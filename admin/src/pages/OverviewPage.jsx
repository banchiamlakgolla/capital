import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FileText, Megaphone, MousePointerClick, Info, ArrowRight, Plus } from 'lucide-react';
import { api } from '../api/client.js';
import { StatusBadge } from '../components/Common.jsx';

export default function OverviewPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .analyticsSummary(14)
      .then(setSummary)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">Platform publishing activity, outbound clicks, and launch promotion status.</p>
        </div>
        <div className="btn-row">
          <Link to="/promotions" className="btn btn-secondary">
            <Megaphone size={15} /> Launch Promo
          </Link>
          <Link to="/posts/new" className="btn btn-primary">
            <Plus size={15} /> Create Post
          </Link>
        </div>
      </div>

      {error && <div className="notice notice-warning">{error}</div>}

      <div className="grid-stats">
        <div className="stat-card">
          <div className="stat-top">
            <span>Published Posts</span>
            <span className="stat-icon"><FileText size={16} /></span>
          </div>
          <div className="stat-value">{loading ? '—' : summary?.posts?.published_posts ?? 0}</div>
          <div className="stat-note">
            {summary?.posts?.draft_posts ?? 0} drafts • {summary?.posts?.archived_posts ?? 0} archived
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Post Views</span>
            <span className="stat-icon"><Eye size={16} /></span>
          </div>
          <div className="stat-value">{loading ? '—' : summary?.views?.total ?? 0}</div>
          <div className="stat-note">{summary?.views?.in_period ?? 0} in last 14 days</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Outbound Link Clicks</span>
            <span className="stat-icon"><MousePointerClick size={16} /></span>
          </div>
          <div className="stat-value">{loading ? '—' : summary?.clicks?.outbound_total ?? 0}</div>
          <div className="stat-note">{summary?.clicks?.outbound_in_period ?? 0} in last 14 days</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Launch Promo Clicks</span>
            <span className="stat-icon"><Megaphone size={16} /></span>
          </div>
          <div className="stat-value">{loading ? '—' : summary?.clicks?.promotion_total ?? 0}</div>
          <div className="stat-note">{summary?.clicks?.promotion_in_period ?? 0} in last 14 days</div>
        </div>
      </div>

      <div className="notice notice-info">
        <Info size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong>Analytics separation:</strong> Outbound link clicks record taps inside the app only. They are{' '}
          <strong>not</strong> confirmed installs or ad revenue. External ad impressions, ad clicks, installs, and
          revenue will appear here once an approved provider is connected.
        </div>
      </div>

      <div className="grid-2">
        <div className="card card-flush">
          <div className="card-header" style={{ padding: '18px 20px 0' }}>
            <h2 className="card-title">Top Performing Content</h2>
            <Link to="/analytics" className="btn btn-ghost btn-sm">
              Full analytics <ArrowRight size={14} />
            </Link>
          </div>
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table>
              <thead>
                <tr>
                  <th>Post</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Views</th>
                  <th>Outbound Clicks</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Loading…</td></tr>
                )}
                {!loading && (!summary?.top_posts || summary.top_posts.length === 0) && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No posts yet.</td></tr>
                )}
                {(summary?.top_posts || []).map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/posts/${p.id}/edit`} style={{ fontWeight: 600 }}>
                        {p.title}
                      </Link>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.category_name}</div>
                    </td>
                    <td><span className="badge badge-type">{p.post_type}</span></td>
                    <td><StatusBadge value={p.status} /></td>
                    <td>{p.view_count}</td>
                    <td style={{ fontWeight: 600 }}>{p.outbound_clicks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">External Ad Provider Metrics</h2>
            <span className="badge badge-draft">Not connected</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>
            Ad network provider, monetization model (CPC / CPI / CPM / sponsorship), and install attribution are
            pending owner confirmation.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
            {['Ad Impressions', 'Ad Clicks', 'Attributed Installs', 'Verified Revenue'].map((label) => (
              <div
                key={label}
                style={{
                  border: '1px dashed var(--border-strong)',
                  borderRadius: 10,
                  padding: '12px 14px',
                  background: 'var(--surface-muted)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{label}</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#94a3b8', marginTop: 2 }}>—</div>
              </div>
            ))}
          </div>
          <Link to="/settings" className="btn btn-secondary btn-sm">
            Manage Ad Placements
          </Link>
        </div>
      </div>
    </div>
  );
}
