import { createContext, useContext, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import type { LoginResponse, Role, User } from '../types'
import { clearSession, loadSession, saveSession } from './session'

interface AuthValue {
  user: User | null
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(() => loadSession()?.user ?? null)

  async function login(username: string, password: string) {
    const result = await api<LoginResponse>('/api/auth/login/', {
      method: 'POST',
      body: { username, password },
    })
    saveSession({ token: result.token, user: result.user })
    setUser(result.user)
  }

  async function logout() {
    try {
      await api('/api/auth/logout/', { method: 'POST' })
    } catch {
      // Logging out locally still matters even if the server can't be reached.
    }
    clearSession()
    queryClient.clear() // don't leave one user's data in the cache for the next
    setUser(null)
  }

  function hasRole(...roles: Role[]) {
    return user !== null && roles.includes(user.role)
  }

  return <AuthContext.Provider value={{ user, login, logout, hasRole }}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
