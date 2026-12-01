// Fail fast with a clear message if the environment isn't ready. Starts nothing.
import { API_BASE_URL } from './helpers/api'

export default async function globalSetup() {
  const names = ['ADMIN', 'AUDITOR', 'TECHNICIAN'].flatMap((r) => [`EVAL_${r}_USERNAME`, `EVAL_${r}_PASSWORD`])
  const missing = names.filter((n) => !process.env[n])
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`)

  try {
    const res = await fetch(`${API_BASE_URL}/health/`)
    if (!res.ok) throw new Error(`status ${res.status}`)
  } catch (err) {
    throw new Error(`API not reachable at ${API_BASE_URL}/health/ (${String(err)}). Start the API first.`)
  }
}
