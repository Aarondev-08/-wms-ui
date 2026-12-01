import { expect, test } from '@playwright/test'
import { apiLogin, apiRaw, uiLogin } from '../helpers/api'

test('dashboard numbers match the API and today matches the live map', async ({ page }) => {
  const token = await apiLogin('AUDITOR')
  await uiLogin(page, 'AUDITOR')
  await page.getByRole('link', { name: 'Dashboard' }).click()

  const { json } = await apiRaw('GET', '/api/dashboard/', token)
  await expect(page.getByTestId('stat-occupied')).toHaveText(String(json.occupied))
  await expect(page.getByTestId('stat-free')).toHaveText(String(json.free))
  await expect(page.getByTestId('stat-total')).toHaveText('24')
  await expect(page.getByTestId('history-chart')).toBeVisible()

  expect(json.history).toHaveLength(7)
  expect(json.history.at(-1).occupied).toBe(json.occupied) // today's bar == live count
  const table = page.getByRole('table', { name: 'Occupancy history values' })
  await expect(table.getByRole('row')).toHaveCount(8) // header + 7 days
})

test('shuttle page shows identifier, status and battery from the database', async ({ page }) => {
  const token = await apiLogin('TECHNICIAN')
  const { json } = await apiRaw('GET', '/api/shuttle/', token)
  await uiLogin(page, 'TECHNICIAN')
  await page.getByRole('link', { name: 'Shuttle' }).click()
  await expect(page.getByTestId('shuttle-id')).toHaveText(json.identifier)
  await expect(page.getByTestId('shuttle-status')).toHaveText(json.status)
  await expect(page.getByTestId('shuttle-battery')).toHaveText(`${json.battery_percent}%`)
})
