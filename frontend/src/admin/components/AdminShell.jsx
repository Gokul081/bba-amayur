import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import logo from '../../assets/BBA Badminton Academy Logo.png'
import { Activity, Award, CalendarDays, ChevronLeft, CircleHelp, LayoutDashboard, LogOut, Menu, Settings2, Shapes, Users, X } from 'lucide-react'
import { useAdminAuth } from '../AuthContext.jsx'
import { ToastProvider } from './Toast.jsx'

const links = [
  ['/admin/dashboard', 'Overview', LayoutDashboard],
  ['/admin/players', 'Players', Users],
  ['/admin/categories', 'Categories', Shapes],
  ['/admin/achievements', 'Achievements', Award],
  ['/admin/tournaments', 'Tournaments', CalendarDays],
  ['/admin/settings', 'Academy settings', Settings2],
  ['/admin/enquiries', 'Enquiries', CircleHelp],
]

export default function AdminShell({ children }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user, logout } = useAdminAuth()
  const navigate = useNavigate()
  const signOut = async () => { await logout(); navigate('/admin/login', { replace: true }) }

  return <ToastProvider>
    <div className={`admin-frame ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileOpen && <button className="admin-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`admin-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="admin-brand">
          <span className="admin-brand-mark"><img src={logo} alt="BBA AMAYUR academy logo" /></span>
          <span className="admin-brand-copy"><strong>BBA AMAYUR</strong><small>STAFF CONSOLE</small></span>
          <button className="admin-icon-button admin-mobile-close" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        <div className="admin-nav-label">WORKSPACE</div>
        <nav aria-label="Admin navigation" className="admin-nav">
          {links.map(([to, label, Icon]) => <NavLink key={to} to={to} title={collapsed ? label : undefined} className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>
            <Icon size={18} /><span>{label}</span>{to === '/admin/dashboard' && <i className="nav-live-dot" />}
          </NavLink>)}
        </nav>
        <div className="admin-sidebar-bottom">
          <a className="admin-back-public" href="/"><ChevronLeft size={16} /><span>Back to public site</span></a>
          <button className="admin-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><ChevronLeft size={16} /><span>Collapse sidebar</span></button>
        </div>
      </aside>
      <div className="admin-main-column">
        <header className="admin-topbar">
          <button className="admin-icon-button admin-mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <div className="admin-topbar-title"><Activity size={16} /><span>Academy operations</span></div>
          <div className="admin-user-menu"><span className="admin-avatar">{(user?.first_name || user?.username || 'A').slice(0, 1).toUpperCase()}</span><span className="admin-user-name">{user?.first_name || user?.username}</span><button className="admin-logout" onClick={signOut}><LogOut size={16} /><span>Sign out</span></button></div>
        </header>
        <main className="admin-content">{children || <Outlet />}</main>
      </div>
    </div>
  </ToastProvider>
}
