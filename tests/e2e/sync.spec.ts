import { expect, test } from '@playwright/test'
import { apiLogin, apiLoad, apiRaw, cleanupLocations, findFreeCells, uiLogin, uniquePalletNumber } from '../helpers/api'

test.describe('changes from another session appear without reloading', () => {
  const created = new Set<string>()
  test.afterEach(async () => cleanupLocations(await apiLogin('TECHNICIAN'), created))

  test('auditor sees a technician load and unload within 5 seconds', async ({ browser }) => {
    const auditorContext = await browser.newContext()
    const auditorPage = await auditorContext.newPage()
    await uiLogin(auditorPage, 'AUDITOR')

    const token = await apiLogin('TECHNICIAN')
    const [code] = await findFreeCells(token)
    const cell = auditorPage.getByTestId(`cell-${code}`)
    await expect(cell).toHaveAttribute('data-state', 'free')

    const pallet = uniquePalletNumber()
    expect((await apiLoad(token, pallet, code)).status).toBe(201)
    created.add(code)
    // Brief: visible in other sessions within 5 s. Poll interval is 3 s.
    await expect(cell).toHaveAttribute('data-state', 'occupied', { timeout: 5_000 })
    await expect(cell).toContainText(pallet)

    expect((await apiRaw('POST', `/api/locations/${code}/unload/`, token)).status).toBe(200)
    await expect(cell).toHaveAttribute('data-state', 'free', { timeout: 5_000 })

    await auditorContext.close()
  })
})
