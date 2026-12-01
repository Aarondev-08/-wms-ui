import { API_BASE_URL } from '../config'
import { clearSession, loadSession } from '../auth/session'

/** Any non-2xx response. `fieldErrors` holds DRF's {"field": ["msg"]} validation errors. */
export class ApiError extends Error {
  status: number
  detail: string
  fieldErrors: Record<string, string[]>

  constructor(status: number, detail: string, fieldErrors: Record<string, string[]> = {}) {
    super(detail)
    this.status = status
    this.detail = detail
    this.fieldErrors = fieldErrors
  }
}

function toApiError(status: number, body: unknown): ApiError {
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>
    if (typeof record.detail === 'string') return new ApiError(status, record.detail)
    // DRF validation errors: {"field": ["message", ...]}
    const fieldErrors: Record<string, string[]> = {}
    for (const [key, value] of Object.entries(record)) {
      fieldErrors[key] = Array.isArray(value) ? value.map(String) : [String(value)]
    }
    const first = Object.values(fieldErrors)[0]?.[0]
    return new ApiError(status, first ?? 'Please check the form.', fieldErrors)
  }
  return new ApiError(status, `Request failed (${status}).`)
}

/** fetch wrapper: adds the token, sends/parses JSON, throws ApiError. */
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const session = loadSession()
  if (session) headers.Authorization = `Token ${session.token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  const text = await response.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }

  // Token missing, expired or revoked (logout elsewhere, password reset, deactivation).
  if (response.status === 401 && session) {
    clearSession()
    window.location.assign('/login')
  }
  if (!response.ok) throw toApiError(response.status, body)
  return body as T
}
