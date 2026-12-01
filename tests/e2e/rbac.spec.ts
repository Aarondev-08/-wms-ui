import { expect, test } from '@playwright/test'
import { apiLogin, apiLoad, apiRaw, cleanupLocations, findFreeCells, uiLogin, uniquePalletNumber } from '../helpers/api'

test.describe('access control is enforced by the backend, reflected in the UI', () => {
  const created = new Set<string>()
  test.afterEach(async () => cleanupLocations(await apiLogin('TECHNICIAN'), created))

  test('auditor has no stock controls and the API refuses their load/unload with 403', async ({ page }) => {
    const techToken = await apiLogin('TECHNICIAN')
    const [code] = await findFreeCells(techToken)
    expect((await apiLoad(techToken, uniquePalletNumber(), code)).status).toBe(201)
    created.add(code)

    await uiLogin(page, 'AUDITOR')
    await expect(page.getByTestId('load-button')).toHaveCount(0)
    await page.getByTestId(`cell-${code}`).click()
    await expect(page.getByTestId('pallet-details')).toBeVisible()
    await expect(page.getByTestId('unload-button')).toHaveCount(0)

    // Hiding buttons isn't security: call the API directly with the auditor's token.
    const auditorToken = await apiLogin('AUDITOR')
    const [free] = await findFreeCells(auditorToken)
    const load = await apiLoad(auditorToken, uniquePalletNumber(), free)
    expect(load.status).toBe(403)
    const unload = await apiRaw('POST', `/api/locations/${code}/unload/`, auditorToken)
    expect(unload.status).toBe(403)
  })

  test('technician is redirected away from admin and auditor pages; API says 403', async ({ page }) => {
    await uiLogin(page, 'TECHNICIAN')
    for (const path of ['/users', '/dashboard']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible()
      await expect(page.getByText('Your role does not have access to that page.')).toBeVisible()
    }
    const token = await apiLogin('TECHNICIAN')
    expect((await apiRaw('GET', '/api/users/', token)).status).toBe(403)
    expect((await apiRaw('GET', '/api/dashboard/', token)).status).toBe(403)
  })

  test('API rejects requests without a token', async () => {
    expect((await apiRaw('GET', '/api/warehouse/map/')).status).toBe(401)
  })
})
