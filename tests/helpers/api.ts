// Direct API access for test setup, cleanup and cross-checks.
// Credentials come only from EVAL_* env vars and are never logged.
import { expect, type Page } from '@playwright/test'

export const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '')

export type RoleName = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN'

export function credentials(role: RoleName): { username: string; password: string } {
  const username = process.env[`EVAL_${role}_USERNAME`]
  const password = process.env[`EVAL_${role}_PASSWORD`]
  if (!username || !password) throw new Error(`EVAL_${role}_USERNAME / EVAL_${role}_PASSWORD must be set`)
  return { username, password }
}

export interface CellJson {
  code: string
  kind: 'transfer' | 'storage'
  pallet: { pallet_number: string; location: string } | null
}

async function request(method: string, path: string, token?: string, body?: unknown) {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (token) headers.Authorization = `Token ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, json: text ? JSON.parse(text) : null }
}

export async function apiLogin(role: RoleName): Promise<string> {
  const res = await request('POST', '/api/auth/login/', undefined, credentials(role))
  expect(res.status, `API login as ${role}`).toBe(200)
  return res.json.token as string
}

export async function getMap(token: string): Promise<CellJson[]> {
  const res = await request('GET', '/api/warehouse/map/', token)
  expect(res.status).toBe(200)
  return res.json as CellJson[]
}

export async function findFreeCells(token: string, count = 1): Promise<string[]> {
  const free = (await getMap(token)).filter((c) => c.kind === 'storage' && !c.pallet).map((c) => c.code)
  if (free.length < count) throw new Error(`Need ${count} free locations, only ${free.length} available`)
  return free.slice(0, count)
}

export function uniquePalletNumber(tag = 'E2E'): string {
  return `${tag}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

export async function apiLoad(token: string, palletNumber: string, destination: string) {
  return request('POST', '/api/pallets/load/', token, {
    pallet_number: palletNumber,
    barcode: palletNumber.replace(/[^A-Za-z0-9]/g, ''),
    product_name: 'E2E Test Goods',
    quantity: 5,
    destination,
  })
}

/** Remove a test pallet if it's still on the floor (safe to call twice). */
export async function cleanupLocations(token: string, codes: Set<string>) {
  for (const code of codes) await request('POST', `/api/locations/${code}/unload/`, token)
  codes.clear()
}

export async function apiRaw(method: string, path: string, token?: string, body?: unknown) {
  return request(method, path, token, body)
}

/** Log in through the real UI form. */
export async function uiLogin(page: Page, role: RoleName) {
  const { username, password } = credentials(role)
  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible()
}
