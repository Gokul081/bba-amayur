import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { getCurrentAdmin, loginAdmin, logoutAdmin } from '../api/admin.js'

const AuthContext = createContext(null)

export function AdminAuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  const [authError, setAuthError] = useState('')

  async function refresh() {
    setChecking(true)
    setAuthError('')
    try {
      setUser(await getCurrentAdmin())
    } catch (error) {
      setUser(null)
      const status = error.response?.status
      if (status === 401 || status === 403) return
      setAuthError(error.response
        ? 'The staff service is temporarily unavailable. Please try again.'
        : 'Could not connect to the staff service. Check your connection and try again.')
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    refresh()
    const expired = () => setUser(null)
    window.addEventListener('bba-admin-session-expired', expired)
    return () => window.removeEventListener('bba-admin-session-expired', expired)
  }, [])

  const value = useMemo(() => ({
    user,
    checking,
    authError,
    refresh,
    async login(credentials) {
      setAuthError('')
      const authenticatedUser = await loginAdmin(credentials)
      setUser(authenticatedUser)
      return authenticatedUser
    },
    async logout() {
      try { await logoutAdmin() } finally { setUser(null) }
    },
  }), [user, checking, authError])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAdminAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAdminAuth must be used inside AdminAuthProvider')
  return context
}
