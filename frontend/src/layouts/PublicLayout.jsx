import { Outlet } from 'react-router-dom'
import Header from '../components/navigation/Header.jsx'
import Footer from '../components/navigation/Footer.jsx'
import { AcademyContext } from '../context/AcademyContext.jsx'
import useApiQuery from '../hooks/useApiQuery.js'
import { getAcademy } from '../api/academy.js'

export default function PublicLayout() {
  const academy = useApiQuery('academy-settings', (signal) => getAcademy({ signal }))
  return <AcademyContext.Provider value={academy}><a className="skip-link" href="#main-content">Skip to content</a><Header /><main id="main-content"><Outlet /></main><Footer /></AcademyContext.Provider>
}
