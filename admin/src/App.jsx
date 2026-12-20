import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import PostsPage from './pages/PostsPage.jsx';
import PostEditorPage from './pages/PostEditorPage.jsx';
import CategoriesPage from './pages/CategoriesPage.jsx';
import MediaLibraryPage from './pages/MediaLibraryPage.jsx';
import LaunchPromotionsPage from './pages/LaunchPromotionsPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import AdminUsersPage from './pages/AdminUsersPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

function ProtectedRoute({ children, ownerOnly = false }) {
  const { user, loading, isOwner } = useAuth();
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-muted)' }}>
        Loading dashboard…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (ownerOnly && !isOwner) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="posts" element={<PostsPage />} />
        <Route path="posts/new" element={<PostEditorPage />} />
        <Route path="posts/:id/edit" element={<PostEditorPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="media" element={<MediaLibraryPage />} />
        <Route path="promotions" element={<LaunchPromotionsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route
          path="users"
          element={
            <ProtectedRoute ownerOnly>
              <AdminUsersPage />
            </ProtectedRoute>
          }
        />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
