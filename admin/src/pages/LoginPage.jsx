import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(identifier, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign-in failed. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="brand" style={{ padding: 0, marginBottom: 22, color: 'var(--text)' }}>
          <div className="brand-mark">C</div>
          <div>
            <div className="brand-title" style={{ fontSize: 18 }}>Capital Admin</div>
            <div className="brand-sub" style={{ color: 'var(--text-muted)' }}>
              Multi-Content Publishing & Promotion Console
            </div>
          </div>
        </div>

        <h1 style={{ fontSize: 20, marginBottom: 4 }}>Administrator sign in</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 20 }}>
          Authorized personnel only. Public registration is disabled.
        </p>

        {error && (
          <div className="notice notice-warning" style={{ marginBottom: 16 }}>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="identifier">Email or username</label>
            <input
              id="identifier"
              className="input"
              autoComplete="username"
              placeholder="admin@capitalplatform.local"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button className="btn btn-primary" type="submit" disabled={submitting} style={{ width: '100%', padding: '10px 16px' }}>
            <Lock size={15} /> {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div
          style={{
            marginTop: 22,
            paddingTop: 16,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12,
            color: 'var(--text-muted)',
          }}
        >
          <ShieldCheck size={15} />
          <span>Role-based access enforced server-side with audit logging.</span>
        </div>
      </div>
    </div>
  );
}
