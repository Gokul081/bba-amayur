import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminAuthProvider, useAdminAuth } from './AuthContext.jsx'
import AdminShell from './components/AdminShell.jsx'
import LoginPage from './pages/LoginPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import ResourcePage from './pages/ResourcePage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import EnquiriesPage from './pages/EnquiriesPage.jsx'
import AdminNotFoundPage from './pages/AdminNotFoundPage.jsx'
import './admin.css'

function AdminRoutes() {
  const { user, checking } = useAdminAuth()
  const protect = (content) => checking
    ? <main className="admin-auth-loading" aria-label="Checking staff session">Checking secure staff session…</main>
    : user ? <AdminShell>{content}</AdminShell> : <Navigate to="/admin/login" replace state={{ from: window.location.pathname }} />
  return (
    <Routes>
      {/* The parent App route matches /admin/*, so these paths are relative to /admin. */}
      <Route path="login" element={user ? <Navigate to="/admin/dashboard" replace /> : <LoginPage />} />
      <Route index element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="dashboard" element={protect(<DashboardPage />)} />
      <Route path="players" element={protect(<ResourcePage resource="players" />)} />
      <Route path="categories" element={protect(<ResourcePage resource="categories" />)} />
      <Route path="achievements" element={protect(<ResourcePage resource="achievements" />)} />
      <Route path="tournaments" element={protect(<ResourcePage resource="tournaments" />)} />
      <Route path="settings" element={protect(<SettingsPage />)} />
      <Route path="enquiries" element={protect(<EnquiriesPage />)} />
      <Route path="*" element={protect(<AdminNotFoundPage />)} />
    </Routes>
  )
}

export default function AdminApp() {
  return <AdminAuthProvider><AdminRoutes /></AdminAuthProvider>
}
