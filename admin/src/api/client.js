const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
const TOKEN_KEY = 'capital_admin_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export class ApiClientError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details || [];
  }
}

async function request(path, { method = 'GET', body, isFormData = false, auth = true } = {}) {
  const headers = {};
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  if (res.status === 204) return null;

  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  }

  if (!res.ok) {
    const err = data?.error;
    if (res.status === 401 && auth && !path.includes('/auth/login')) {
      setToken(null);
      window.dispatchEvent(new Event('capital:unauthorized'));
    }
    throw new ApiClientError(
      res.status,
      err?.code || 'REQUEST_FAILED',
      err?.message || `Request failed (${res.status})`,
      err?.details
    );
  }
  return data;
}

export const api = {
  // Auth
  login: (identifier, password) =>
    request('/admin/auth/login', { method: 'POST', body: { identifier, password }, auth: false }),
  logout: () => request('/admin/auth/logout', { method: 'POST' }),
  me: () => request('/admin/auth/me'),

  // Posts
  listPosts: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/admin/posts${qs ? `?${qs}` : ''}`);
  },
  getPost: (id) => request(`/admin/posts/${id}`),
  createPost: (payload) => request('/admin/posts', { method: 'POST', body: payload }),
  updatePost: (id, payload) => request(`/admin/posts/${id}`, { method: 'PATCH', body: payload }),
  publishPost: (id) => request(`/admin/posts/${id}/publish`, { method: 'POST' }),
  unpublishPost: (id) => request(`/admin/posts/${id}/unpublish`, { method: 'POST' }),
  archivePost: (id) => request(`/admin/posts/${id}/archive`, { method: 'POST' }),
  deletePost: (id, hard = false) =>
    request(`/admin/posts/${id}${hard ? '?hard=true' : ''}`, { method: 'DELETE' }),

  // Categories
  listCategories: () => request('/admin/categories'),
  createCategory: (payload) => request('/admin/categories', { method: 'POST', body: payload }),
  updateCategory: (id, payload) => request(`/admin/categories/${id}`, { method: 'PATCH', body: payload }),
  deleteCategory: (id) => request(`/admin/categories/${id}`, { method: 'DELETE' }),

  // Media
  listMedia: () => request('/admin/media'),
  uploadMedia: (file, altText = '', mediaType = 'image') => {
    const fd = new FormData();
    fd.append('file', file);
    if (altText) fd.append('alt_text', altText);
    fd.append('media_type', mediaType);
    return request('/admin/media', { method: 'POST', body: fd, isFormData: true });
  },
  deleteMedia: (id) => request(`/admin/media/${id}`, { method: 'DELETE' }),

  // Launch Promotions
  listPromotions: () => request('/admin/launch-promotions'),
  createPromotion: (payload) => request('/admin/launch-promotions', { method: 'POST', body: payload }),
  updatePromotion: (id, payload) => request(`/admin/launch-promotions/${id}`, { method: 'PATCH', body: payload }),
  deletePromotion: (id) => request(`/admin/launch-promotions/${id}`, { method: 'DELETE' }),

  // Analytics
  analyticsSummary: (days = 14) => request(`/admin/analytics/summary?days=${days}`),
  analyticsPost: (id) => request(`/admin/analytics/posts/${id}`),

  // Ad Placements
  listAdPlacements: () => request('/admin/ad-placements'),
  updateAdPlacement: (idOrKey, payload) =>
    request(`/admin/ad-placements/${idOrKey}`, { method: 'PATCH', body: payload }),

  // Admin Users & Roles (owner)
  listRoles: () => request('/admin/roles'),
  listUsers: () => request('/admin/users'),
  createUser: (payload) => request('/admin/users', { method: 'POST', body: payload }),
  updateUser: (id, payload) => request(`/admin/users/${id}`, { method: 'PATCH', body: payload }),

  // Audit Logs (owner)
  listAuditLogs: (limit = 60) => request(`/admin/audit-logs?limit=${limit}`),
};
