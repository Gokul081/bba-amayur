import { Route, Routes } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout.jsx'
import HomePage from './pages/HomePage.jsx'
import PlayerDirectoryPage from './pages/PlayerDirectoryPage.jsx'
import PlayerProfilePage from './pages/PlayerProfilePage.jsx'
import AchievementsPage from './pages/AchievementsPage.jsx'
import TournamentsPage from './pages/TournamentsPage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import AdminApp from './admin/AdminApp.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<AdminApp />} />
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/players" element={<PlayerDirectoryPage />} />
        <Route path="/players/:slug" element={<PlayerProfilePage />} />
        <Route path="/achievements" element={<AchievementsPage />} />
        <Route path="/tournaments" element={<TournamentsPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
