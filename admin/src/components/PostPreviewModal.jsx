import React from 'react';
import { ExternalLink, X } from 'lucide-react';

export default function PostPreviewModal({ open, post, categories = [], onClose }) {
  if (!open || !post) return null;
  const thumb =
    (post.media || []).find((m) => m.type === 'thumbnail')?.url ||
    (post.media || []).find((m) => m.type === 'image')?.url ||
    post.thumbnail_url ||
    null;
  const catName =
    post.category?.name || categories.find((c) => c.id === post.category_id)?.name || 'Uncategorized';
  const primaryLink = (post.links || []).find((l) => l.is_primary) || (post.links || [])[0];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal modal-wide">
        <div className="modal-header">
          <div>
            <h3 style={{ fontSize: 17 }}>Mobile Post Preview</h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Approximate rendering in the mobile app detail screen
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close preview">
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            maxWidth: 375,
            margin: '0 auto',
            border: '8px solid #0f172a',
            borderRadius: 28,
            overflow: 'hidden',
            background: '#fff',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div style={{ background: '#f8fafc', padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#635bff', textTransform: 'uppercase' }}>
              {catName} • {post.post_type}
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{post.title || 'Untitled post'}</div>
            <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
              {post.status === 'published' ? 'Published' : `Preview (${post.status || 'draft'})`}
            </div>
          </div>

          {thumb && (
            <img
              src={thumb}
              alt={post.title || 'Preview media'}
              style={{ width: '100%', height: 190, objectFit: 'cover', display: 'block' }}
            />
          )}

          <div style={{ padding: 16 }}>
            {post.excerpt && (
              <p style={{ fontSize: 13.5, fontWeight: 500, color: '#334155', marginBottom: 10 }}>{post.excerpt}</p>
            )}
            <p style={{ fontSize: 13, color: '#475569', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
              {post.body || 'No body content yet.'}
            </p>

            {primaryLink && (
              <div style={{ marginTop: 18 }}>
                <div
                  style={{
                    background: '#635bff',
                    color: '#fff',
                    borderRadius: 10,
                    padding: '11px 16px',
                    fontWeight: 600,
                    fontSize: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  {primaryLink.label} <ExternalLink size={15} />
                </div>
                <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 6, textAlign: 'center', wordBreak: 'break-all' }}>
                  Opens external link: {primaryLink.destination_url}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
}
