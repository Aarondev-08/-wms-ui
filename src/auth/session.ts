import type { User } from '../types'

// The token and user are kept in localStorage so a page refresh stays logged in.
// See SECURITY.md for the XSS trade-off.
const KEY = 'wms.session'

export interface Session {
  token: string
  user: User
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(KEY)
}
