import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../lib/api.js'

const AuthContext = createContext(null)
const DEMO_USER = { id: 'demo-user', name: 'Prem Kulkarni', email: 'prem@example.com', location: { city: 'Pune', state: 'Maharashtra', pincode: '411005' }, demo: true }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const demoSession = sessionStorage.getItem('rakshak_demo_session')
    if (demoSession) {
      setUser(DEMO_USER)
      setLoading(false)
      return
    }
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
    demoLogin() {
      sessionStorage.setItem('rakshak_demo_session', 'active')
      setUser(DEMO_USER)
    },
    async logout() {
      sessionStorage.removeItem('rakshak_demo_session')
      if (!user?.demo) await apiRequest('/auth/logout', { method: 'POST' }).catch(() => {})
      setUser(null)
    },
  }), [loading, user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
