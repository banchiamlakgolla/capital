import React, { useEffect, useState } from 'react';
import { BarChart3, Info, X } from 'lucide-react';
import { api } from '../api/client.js';
import { StatusBadge } from '../components/Common.jsx';

export default function AnalyticsPage() {
  const [days, setDays] = useState(14);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .analyticsSummary(days)
      .then(setSummary)
      .finally(() => setLoading(false));
  }, [days]);

  const openPostDetail = async (id) => {
    const res = await api.analyticsPost(id);
    setDetail(res);
  };

  // Merge daily views and clicks
  const dayMap = new Map();
  for (const v of summary?.daily_views || []) {
    dayMap.set(v.day, { day: v.day, views: v.views, clicks: 0 });
  }
  for (const c of summary?.daily_clicks || []) {
    const cur = dayMap.get(c.day) || { day: c.day, views: 0, clicks: 0 };
    cur.clicks = c.outbound_clicks + c.promotion_clicks;
    dayMap.set(c.day, cur);
  }
  const series = Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day));
  const maxVal = Math.max(1, ...series.flatMap((s) => [s.views, s.clicks]));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Post views and outbound link clicks reported separately from external ad providers.</p>
        </div>
        <select className="select" style={{ width: 160 }} value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      <div className="notice notice-info">
        <Info size={18} style={{ flexShrink: 0 }} />
        <div>
          {summary?.ad_provider_metrics?.note ||
            'Outbound clicks are tracked best-effort and are not proof of installs or ad revenue.'}
        </div>
      </div>

      <div className="grid-stats">
        <div className="stat-card">
          <div className="stat-top"><span>Views ({days}d)</span></div>
          <div className="stat-value">{loading ? '—' : summary?.views?.in_period ?? 0}</div>
          <div className="stat-note">Total all-time: {summary?.views?.total ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Outbound Clicks ({days}d)</span></div>
          <div className="stat-value">{loading ? '—' : summary?.clicks?.outbound_in_period ?? 0}</div>
          <div className="stat-note">Total all-time: {summary?.clicks?.outbound_total ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Launch Promo Clicks ({days}d)</span></div>
          <div className="stat-value">{loading ? '—' : summary?.clicks?.promotion_in_period ?? 0}</div>
          <div className="stat-note">Total all-time: {summary?.clicks?.promotion_total ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top"><span>Provider Ad Revenue</span></div>
          <div className="stat-value" style={{ color: '#94a3b8' }}>—</div>
          <div className="stat-note">External provider not connected</div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title"><BarChart3 size={16} style={{ verticalAlign: -3, marginRight: 6 }} />Daily Views vs Clicks</h2>
            <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--text-muted)' }}>
              <span><span style={{ display: 'inline-block', width: 10, height: 10, background: '#c7d2fe', borderRadius: 2, marginRight: 4 }} />Views</span>
              <span><span style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--primary)', borderRadius: 2, marginRight: 4 }} />Clicks</span>
            </div>
          </div>
          {series.length === 0 ? (
            <div className="empty-state">No tracked events in this period yet.</div>
          ) : (
            <div className="chart-bars">
              {series.map((s) => (
                <div key={s.day} className="chart-col" title={`${s.day}: ${s.views} views, ${s.clicks} clicks`}>
                  <div className="chart-pair">
                    <div className="chart-bar-views" style={{ height: `${Math.round((s.views / maxVal) * 100)}%` }} />
                    <div className="chart-bar-clicks" style={{ height: `${Math.round((s.clicks / maxVal) * 100)}%` }} />
                  </div>
                  <div className="chart-label">{s.day.slice(5)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 14 }}>Published Content by Type</h2>
          {(summary?.by_post_type || []).length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No published posts yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Posts</th>
                  <th>Views</th>
                </tr>
              </thead>
              <tbody>
                {(summary?.by_post_type || []).map((row) => (
                  <tr key={row.post_type}>
                    <td><span className="badge badge-type">{row.post_type}</span></td>
                    <td>{row.posts}</td>
                    <td style={{ fontWeight: 600 }}>{row.views}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card card-flush">
        <div className="card-header" style={{ padding: '18px 20px 0' }}>
          <h2 className="card-title">Post Performance Breakdown</h2>
        </div>
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Status</th>
                <th>Views</th>
                <th>Outbound Clicks</th>
                <th style={{ textAlign: 'right' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {(summary?.top_posts || []).map((p) => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 600 }}>{p.title}</td>
                  <td>{p.category_name}</td>
                  <td><StatusBadge value={p.status} /></td>
                  <td>{p.view_count}</td>
                  <td style={{ fontWeight: 600 }}>{p.outbound_clicks}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => openPostDetail(p.id)}>
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal modal-wide">
            <div className="modal-header">
              <div>
                <h3 style={{ fontSize: 17 }}>{detail.post.title}</h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {detail.view_count} views • {detail.outbound_click_count} outbound clicks
                </p>
              </div>
              <button className="icon-btn" onClick={() => setDetail(null)}><X size={18} /></button>
            </div>
            <h4 style={{ fontSize: 13.5, marginBottom: 8 }}>Clicks by External Link</h4>
            <table style={{ marginBottom: 16 }}>
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Type</th>
                  <th>Destination</th>
                  <th>Clicks</th>
                </tr>
              </thead>
              <tbody>
                {detail.links.map((l) => (
                  <tr key={l.link_id}>
                    <td style={{ fontWeight: 600 }}>{l.label}</td>
                    <td><span className="badge badge-type">{l.link_type}</span></td>
                    <td style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {l.destination_url}
                    </td>
                    <td style={{ fontWeight: 700 }}>{l.click_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="field-hint">{detail.disclaimer}</p>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDetail(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
