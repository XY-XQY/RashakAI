import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiRequest('/auth/me').then((data) => setUser(data.user)).catch(() => setUser(null)).finally(() => setLoading(false))
  }, [])

  const value = useMemo(() => ({
    user,
    loading,
    async login(credentials) {
      const data = await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(credentials) })
      setUser(data.user)
      return data.user
    },
    async register(details) {
      const data = await apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(details) })
      setUser(data.user)
      return data.user
    },
    async logout() {
      await apiRequest('/auth/logout', { method: 'POST' }).catch(() => {})
      setUser(null)
    },
  }), [loading, user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// This module intentionally exports the provider and its matching hook.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
