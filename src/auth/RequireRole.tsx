import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import type { Role } from '../types'
import { useAuth } from './AuthContext'

/**
 * Route guard. Purely for usability: the API enforces the same rules with 401/403.
 * - not logged in -> /login
 * - wrong role    -> map, with a message
 */
export function RequireRole({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace state={{ message: 'Your role does not have access to that page.' }} />
  }
  return <>{children}</>
}
