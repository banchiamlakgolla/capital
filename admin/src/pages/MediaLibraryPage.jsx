import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Trash2, Upload, Film } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { ConfirmDialog, formatBytes } from '../components/Common.jsx';

export default function MediaLibraryPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listMedia();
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

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await api.uploadMedia(file, file.name);
      toast.success('Media uploaded.');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const copyUrl = (url) => {
    navigator.clipboard?.writeText(url).then(() => toast.success('URL copied to clipboard.'));
  };

  const handleDelete = async () => {
    try {
      await api.deleteMedia(deleteTarget.id);
      toast.success('Media deleted.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Media Library</h1>
          <p className="page-subtitle">Upload and manage thumbnails, images, and short video assets (JPEG, PNG, WebP, GIF, MP4, WebM).</p>
        </div>
        <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
          <Upload size={16} /> {uploading ? 'Uploading…' : 'Upload Media'}
          <input type="file" accept="image/*,video/*" hidden onChange={handleUpload} disabled={uploading} />
        </label>
      </div>

      {loading && <div className="card" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Loading media…</div>}

      {!loading && items.length === 0 && (
        <div className="card empty-state">
          <p style={{ fontWeight: 600, marginBottom: 6 }}>No uploaded assets yet</p>
          <p style={{ fontSize: 13 }}>Upload an image or video to reuse its URL across posts and launch promotions.</p>
        </div>
      )}

      <div className="grid-cards">
        {items.map((m) => (
          <div key={m.id} className="media-tile">
            <div className="media-tile-preview">
              {m.media_type === 'video' ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
                  <Film size={28} />
                  <span style={{ fontSize: 11 }}>{m.mime_type}</span>
                </div>
              ) : (
                <img src={m.url} alt={m.alt_text || m.original_name} />
              )}
            </div>
            <div className="media-tile-body">
              <div style={{ fontWeight: 600, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {m.original_name}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {formatBytes(m.size_bytes)} • {m.media_type}
              </div>
              <div className="btn-row" style={{ marginTop: 4 }}>
                <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => copyUrl(m.raw_url || m.url)}>
                  <Copy size={13} /> Copy URL
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => setDeleteTarget(m)} aria-label="Delete asset">
                  <Trash2 size={14} color="#dc2626" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete media asset?"
        message={`Delete "${deleteTarget?.original_name}"? Any post still pointing to this URL will show a broken image.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
