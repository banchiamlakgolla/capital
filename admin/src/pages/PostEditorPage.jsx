import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Plus, Save, Trash2, Upload } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import PostPreviewModal from '../components/PostPreviewModal.jsx';

const POST_TYPES = [
  { value: 'app', label: 'App', defaultLink: 'download', defaultLabel: 'Download App' },
  { value: 'video', label: 'Video', defaultLink: 'watch', defaultLabel: 'Watch Video' },
  { value: 'airdrop', label: 'Free Airdrop', defaultLink: 'participate', defaultLabel: 'Participate' },
  { value: 'world', label: 'World', defaultLink: 'read_more', defaultLabel: 'Read More' },
  { value: 'entertainment', label: 'Entertainment', defaultLink: 'watch', defaultLabel: 'Watch' },
  { value: 'technology', label: 'Technology', defaultLink: 'read_more', defaultLabel: 'Read More' },
];

const LINK_TYPES = ['download', 'watch', 'visit', 'participate', 'read_more', 'open', 'other'];

export default function PostEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    slug: '',
    post_type: 'app',
    category_id: '',
    excerpt: '',
    body: '',
    status: 'draft',
    is_featured: false,
    media: [],
    links: [{ label: 'Download App', type: 'download', destination_url: '', is_primary: true }],
  });

  useEffect(() => {
    async function load() {
      try {
        const catRes = await api.listCategories();
        const cats = catRes.items || [];
        setCategories(cats);

        if (isEditing) {
          const p = await api.getPost(id);
          setForm({
            title: p.title || '',
            slug: p.slug || '',
            post_type: p.post_type || 'app',
            category_id: p.category?.id || cats[0]?.id || '',
            excerpt: p.excerpt || '',
            body: p.body || '',
            status: p.status || 'draft',
            is_featured: Boolean(p.is_featured),
            media: (p.media || []).map((m) => ({
              url: m.raw_url || m.url,
              type: m.type || 'image',
              alt_text: m.alt_text || '',
            })),
            links: (p.links || []).map((l) => ({
              label: l.label,
              type: l.type,
              destination_url: l.destination_url,
              is_primary: Boolean(l.is_primary),
            })),
          });
        } else if (cats.length > 0) {
          setForm((f) => ({ ...f, category_id: f.category_id || cats[0].id }));
        }
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, isEditing, toast]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await api.uploadMedia(file, form.title || file.name, 'thumbnail');
      setForm((f) => ({
        ...f,
        media: [...f.media, { url: uploaded.raw_url || uploaded.url, type: uploaded.media_type, alt_text: uploaded.alt_text || '' }],
      }));
      toast.success('Media uploaded and attached.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addMediaRow = () => {
    setForm((f) => ({ ...f, media: [...f.media, { url: '', type: 'thumbnail', alt_text: '' }] }));
  };

  const updateMedia = (idx, patch) => {
    setForm((f) => ({ ...f, media: f.media.map((m, i) => (i === idx ? { ...m, ...patch } : m)) }));
  };

  const removeMedia = (idx) => {
    setForm((f) => ({ ...f, media: f.media.filter((_, i) => i !== idx) }));
  };

  const addLinkRow = () => {
    const typeMeta = POST_TYPES.find((t) => t.value === form.post_type) || POST_TYPES[0];
    setForm((f) => ({
      ...f,
      links: [
        ...f.links,
        { label: typeMeta.defaultLabel, type: typeMeta.defaultLink, destination_url: '', is_primary: f.links.length === 0 },
      ],
    }));
  };

  const updateLink = (idx, patch) => {
    setForm((f) => ({
      ...f,
      links: f.links.map((l, i) => {
        if (patch.is_primary === true) {
          return i === idx ? { ...l, ...patch } : { ...l, is_primary: false };
        }
        return i === idx ? { ...l, ...patch } : l;
      }),
    }));
  };

  const removeLink = (idx) => {
    setForm((f) => ({ ...f, links: f.links.filter((_, i) => i !== idx) }));
  };

  const handleSubmit = async (e, overrideStatus = null) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        status: overrideStatus || form.status,
        slug: form.slug.trim() || undefined,
        media: form.media
          .filter((m) => m.url.trim())
          .map((m, i) => ({ ...m, url: m.url.trim(), display_order: i })),
        links: form.links
          .filter((l) => l.destination_url.trim() && l.label.trim())
          .map((l, i) => ({ ...l, destination_url: l.destination_url.trim(), label: l.label.trim(), display_order: i })),
      };

      if (isEditing) {
        await api.updatePost(id, payload);
        toast.success(overrideStatus === 'published' ? 'Post published.' : 'Post saved.');
      } else {
        await api.createPost(payload);
        toast.success(overrideStatus === 'published' ? 'Post created and published.' : 'Post created.');
      }
      navigate('/posts');
    } catch (err) {
      toast.error(err.details?.length ? `${err.message}: ${err.details[0].field} — ${err.details[0].issue}` : err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div style={{ color: 'var(--text-muted)', padding: 24 }}>Loading editor…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/posts" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6 }}>
            <ArrowLeft size={14} /> Back to Posts
          </Link>
          <h1 className="page-title">{isEditing ? 'Edit Post' : 'Create Post'}</h1>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" onClick={() => setPreviewOpen(true)}>
            <Eye size={15} /> Preview
          </button>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={(e) => handleSubmit(e)}>
            <Save size={15} /> {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="btn btn-primary" disabled={saving} onClick={(e) => handleSubmit(e, 'published')}>
            Publish Now
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid-editor">
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h2 className="card-title" style={{ marginBottom: 14 }}>Content</h2>
            <div className="field">
              <label htmlFor="title">Title *</label>
              <input
                id="title"
                className="input"
                placeholder="e.g. Telegram Next Gen Messaging"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="slug">URL Slug (optional — auto-generated if empty)</label>
              <input
                id="slug"
                className="input"
                placeholder="telegram-next-gen-messaging"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="excerpt">Short Excerpt (shown on Home feed cards)</label>
              <textarea
                id="excerpt"
                className="textarea"
                style={{ minHeight: 72 }}
                maxLength={500}
                placeholder="Concise summary shown below the title…"
                value={form.excerpt}
                onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
              />
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="body">Full Description</label>
              <textarea
                id="body"
                className="textarea"
                style={{ minHeight: 170 }}
                placeholder="Full post details shown on the post detail screen…"
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              />
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <h2 className="card-title">External Action Links</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addLinkRow}>
                <Plus size={14} /> Add Link
              </button>
            </div>
            <p className="field-hint" style={{ marginBottom: 12 }}>
              Only validated <code>http://</code> and <code>https://</code> URLs are accepted. Unsafe schemes (e.g.{' '}
              <code>javascript:</code>, <code>sms:</code>) are blocked.
            </p>
            {form.links.map((l, idx) => (
              <div
                key={idx}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 10,
                  background: 'var(--surface-muted)',
                }}
              >
                <div className="form-grid">
                  <div className="field" style={{ marginBottom: 8 }}>
                    <label>Button Label</label>
                    <input
                      className="input"
                      placeholder="Download App"
                      value={l.label}
                      onChange={(e) => updateLink(idx, { label: e.target.value })}
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 8 }}>
                    <label>Link Type</label>
                    <select className="select" value={l.type} onChange={(e) => updateLink(idx, { type: e.target.value })}>
                      {LINK_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field" style={{ marginBottom: 8 }}>
                  <label>Destination URL</label>
                  <input
                    className="input"
                    placeholder="https://play.google.com/store/apps/details?id=..."
                    value={l.destination_url}
                    onChange={(e) => updateLink(idx, { destination_url: e.target.value })}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={l.is_primary}
                      onChange={(e) => updateLink(idx, { is_primary: e.target.checked })}
                    />
                    Primary CTA button
                  </label>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeLink(idx)}>
                    <Trash2 size={14} color="#dc2626" /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <h2 className="card-title" style={{ marginBottom: 14 }}>Publishing Settings</h2>
            <div className="field">
              <label>Status</label>
              <select
                className="select"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="unpublished">Unpublished</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="field">
              <label>Content Type</label>
              <select
                className="select"
                value={form.post_type}
                onChange={(e) => setForm((f) => ({ ...f, post_type: e.target.value }))}
              >
                {POST_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Category</label>
              <select
                className="select"
                value={form.category_id}
                onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))}
              />
              Mark as featured post
            </label>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Media</h2>
              <div className="btn-row">
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> {uploading ? 'Uploading…' : 'Upload'}
                  <input type="file" accept="image/*,video/*" hidden onChange={handleFileUpload} disabled={uploading} />
                </label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={addMediaRow}>
                  <Plus size={14} /> URL
                </button>
              </div>
            </div>

            {form.media.length === 0 && (
              <p className="field-hint">No media attached yet. Upload an image/video or paste a media URL.</p>
            )}

            {form.media.map((m, idx) => (
              <div
                key={idx}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                }}
              >
                {m.url && m.type !== 'video' && (
                  <img
                    src={m.url}
                    alt={m.alt_text || 'Post media'}
                    style={{ width: '100%', height: 110, objectFit: 'cover', borderRadius: 7, marginBottom: 8 }}
                  />
                )}
                <div className="field" style={{ marginBottom: 6 }}>
                  <label>Media URL</label>
                  <input
                    className="input"
                    placeholder="https://... or /uploads/..."
                    value={m.url}
                    onChange={(e) => updateMedia(idx, { url: e.target.value })}
                  />
                </div>
                <div className="form-grid" style={{ gap: 8 }}>
                  <select className="select" value={m.type} onChange={(e) => updateMedia(idx, { type: e.target.value })}>
                    <option value="thumbnail">Thumbnail</option>
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                  </select>
                  <input
                    className="input"
                    placeholder="Alt text"
                    value={m.alt_text}
                    onChange={(e) => updateMedia(idx, { alt_text: e.target.value })}
                  />
                </div>
                <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => removeMedia(idx)}>
                  <Trash2 size={14} color="#dc2626" /> Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      </form>

      <PostPreviewModal
        open={previewOpen}
        post={form}
        categories={categories}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
