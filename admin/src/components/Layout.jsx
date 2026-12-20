import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  FolderKanban,
  Image,
  Megaphone,
  BarChart3,
  Users,
  Settings,
  LogOut,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, logout, isOwner } = useAuth();
  const initials = (user?.display_name || user?.username || 'A')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">C</div>
          <div>
            <div className="brand-title">Capital Admin</div>
            <div className="brand-sub">Content & Promotions</div>
          </div>
        </div>

        <NavLink to="/posts/new" className="btn btn-primary" style={{ marginBottom: 12 }}>
          <Plus size={16} /> New Post
        </NavLink>

        <div className="nav-section">Content</div>
        <nav className="nav-list">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={17} /> Overview
          </NavLink>
          <NavLink to="/posts" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <FileText size={17} /> Posts
          </NavLink>
          <NavLink to="/categories" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <FolderKanban size={17} /> Categories
          </NavLink>
          <NavLink to="/media" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Image size={17} /> Media Library
          </NavLink>
        </nav>

        <div className="nav-section">Growth & Ops</div>
        <nav className="nav-list">
          <NavLink to="/promotions" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Megaphone size={17} /> Launch Promotions
          </NavLink>
          <NavLink to="/analytics" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <BarChart3 size={17} /> Analytics
          </NavLink>
          {isOwner && (
            <NavLink to="/users" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Users size={17} /> Admin Users
            </NavLink>
          )}
          <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Settings size={17} /> Settings
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div className="user-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.display_name || user?.username}
              </div>
              <div className="user-role">{(user?.roles || []).join(', ').replaceAll('_', ' ')}</div>
            </div>
          </div>
          <button
            className="nav-link"
            onClick={logout}
            style={{ width: '100%', background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13.5 }}
          >
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>

      <main className="main-area">
        <Outlet />
      </main>
    </div>
  );
}
