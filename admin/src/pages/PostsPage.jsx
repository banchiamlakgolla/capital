import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, UploadCloud, Archive, Trash2, EyeOff } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ConfirmDialog, StatusBadge, formatDate } from '../components/Common.jsx';
import PostPreviewModal from '../components/PostPreviewModal.jsx';

const POST_TYPES = ['app', 'video', 'airdrop', 'world', 'entertainment', 'technology'];

export default function PostsPage() {
  const { isOwner } = useAuth();
  const toast = useToast();
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', post_type: '', category_id: '', q: '' });
  const [previewPost, setPreviewPost] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [postRes, catRes] = await Promise.all([
        api.listPosts({ ...filters, limit: 50 }),
        api.listCategories(),
      ]);
      setPosts(postRes.items || []);
      setCategories(catRes.items || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleTransition = async (post, action) => {
    try {
      if (action === 'publish') await api.publishPost(post.id);
      if (action === 'unpublish') await api.unpublishPost(post.id);
      if (action === 'archive') await api.archivePost(post.id);
      if (action === 'delete') await api.deletePost(post.id, true);
      toast.success(`Post ${action === 'delete' ? 'permanently deleted' : `${action}ed`}.`);
      setConfirmTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openPreview = async (post) => {
    try {
      const full = await api.getPost(post.id);
      setPreviewPost(full);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Posts</h1>
          <p className="page-subtitle">Manage apps, videos, free airdrops, world, entertainment, and technology posts.</p>
        </div>
        <Link to="/posts/new" className="btn btn-primary">
          <Plus size={16} /> New Post
        </Link>
      </div>

      <div className="card card-flush">
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder="Search titles or excerpts…"
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              />
            </div>
            <select
              className="select"
              style={{ width: 150 }}
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            >
              <option value="">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="unpublished">Unpublished</option>
              <option value="archived">Archived</option>
            </select>
            <select
              className="select"
              style={{ width: 155 }}
              value={filters.post_type}
              onChange={(e) => setFilters((f) => ({ ...f, post_type: e.target.value }))}
            >
              <option value="">All types</option>
              {POST_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <select
              className="select"
              style={{ width: 170 }}
              value={filters.category_id}
              onChange={(e) => setFilters((f) => ({ ...f, category_id: e.target.value }))}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Post</th>
                <th>Category</th>
                <th>Type</th>
                <th>Status</th>
                <th>Views / Clicks</th>
                <th>Published</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>Loading posts…</td></tr>
              )}
              {!loading && posts.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>No posts match your filters.</td></tr>
              )}
              {posts.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="post-cell">
                      {p.thumbnail_url ? (
                        <img className="thumb" src={p.thumbnail_url} alt={p.title} />
                      ) : (
                        <div className="thumb" />
                      )}
                      <div>
                        <Link to={`/posts/${p.id}/edit`} style={{ fontWeight: 600 }}>
                          {p.title}
                        </Link>
                        {p.is_featured && (
                          <span className="badge badge-type" style={{ marginLeft: 6, fontSize: 10 }}>
                            Featured
                          </span>
                        )}
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.excerpt || p.slug}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>{p.category?.name || '—'}</td>
                  <td><span className="badge badge-type">{p.post_type}</span></td>
                  <td><StatusBadge value={p.status} /></td>
                  <td>
                    <span style={{ fontWeight: 600 }}>{p.view_count}</span>
                    <span style={{ color: 'var(--text-muted)' }}> / {p.click_count ?? 0}</span>
                  </td>
                  <td>{formatDate(p.published_at)}</td>
                  <td>
                    <div className="btn-row" style={{ justifyContent: 'flex-end', gap: 4 }}>
                      <button className="btn btn-ghost btn-sm" title="Preview" onClick={() => openPreview(p)}>
                        <Eye size={15} />
                      </button>
                      <Link className="btn btn-ghost btn-sm" title="Edit" to={`/posts/${p.id}/edit`}>
                        <Pencil size={15} />
                      </Link>
                      {p.status !== 'published' ? (
                        <button className="btn btn-ghost btn-sm" title="Publish" onClick={() => handleTransition(p, 'publish')}>
                          <UploadCloud size={15} color="#059669" />
                        </button>
                      ) : (
                        <button className="btn btn-ghost btn-sm" title="Unpublish" onClick={() => handleTransition(p, 'unpublish')}>
                          <EyeOff size={15} color="#d97706" />
                        </button>
                      )}
                      {p.status !== 'archived' && (
                        <button
                          className="btn btn-ghost btn-sm"
                          title="Archive"
                          onClick={() => setConfirmTarget({ post: p, action: 'archive' })}
                        >
                          <Archive size={15} />
                        </button>
                      )}
                      {isOwner && (
                        <button
                          className="btn btn-ghost btn-sm"
                          title="Delete permanently"
                          onClick={() => setConfirmTarget({ post: p, action: 'delete' })}
                        >
                          <Trash2 size={15} color="#dc2626" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PostPreviewModal
        open={Boolean(previewPost)}
        post={previewPost}
        categories={categories}
        onClose={() => setPreviewPost(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.action === 'delete' ? 'Permanently delete post?' : 'Archive post?'}
        message={
          confirmTarget?.action === 'delete'
            ? `"${confirmTarget?.post?.title}" and all associated media links and click events will be permanently deleted.`
            : `"${confirmTarget?.post?.title}" will be hidden from the mobile app and moved to archived status.`
        }
        confirmLabel={confirmTarget?.action === 'delete' ? 'Delete permanently' : 'Archive'}
        danger
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => handleTransition(confirmTarget.post, confirmTarget.action)}
      />
    </div>
  );
}
