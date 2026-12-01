import { expect, test, type Page } from '@playwright/test'
import { apiLogin, apiLoad, cleanupLocations, findFreeCells, uiLogin, uniquePalletNumber } from '../helpers/api'

async function fillLoadForm(page: Page, values: { pallet: string; barcode: string; qty: string; destination: string }) {
  await page.getByTestId('load-button').click()
  const dialog = page.getByRole('dialog', { name: 'Load pallet' })
  await dialog.getByLabel('Pallet number').fill(values.pallet)
  await dialog.getByLabel('Barcode').fill(values.barcode)
  await dialog.getByLabel('Product name').fill('Playwright Widgets')
  await dialog.getByLabel('Quantity').fill(values.qty)
  await dialog.getByLabel('Destination').selectOption(values.destination)
  return dialog
}

test.describe('load and unload through the UI', () => {
  const created = new Set<string>()
  test.afterEach(async () => cleanupLocations(await apiLogin('TECHNICIAN'), created))

  test('technician loads a pallet, sees its details, then unloads it', async ({ page }) => {
    const token = await apiLogin('TECHNICIAN')
    const [code] = await findFreeCells(token)
    const pallet = uniquePalletNumber()
    await uiLogin(page, 'TECHNICIAN')

    const cell = page.getByTestId(`cell-${code}`)
    await expect(cell).toHaveAttribute('data-state', 'free')

    const dialog = await fillLoadForm(page, { pallet, barcode: pallet.replace(/-/g, ''), qty: '12', destination: code })
    created.add(code)
    await dialog.getByTestId('load-submit').click()

    await expect(page.getByTestId('toast')).toContainText(`Pallet ${pallet} loaded into ${code}`)
    await expect(cell).toHaveAttribute('data-state', 'occupied')
    await expect(cell).toContainText(pallet)

    // Loading selects the new pallet, so its details are already shown.
    const details = page.getByTestId('pallet-details')
    await expect(details).toContainText(pallet)
    await expect(details).toContainText('Playwright Widgets')
    await expect(details).toContainText('12')

    await details.getByTestId('unload-button').click()
    await expect(page.getByRole('dialog')).toContainText(`pallet ${pallet}`)
    await page.getByTestId('unload-confirm').click()
    await expect(page.getByTestId('toast')).toContainText(`Pallet ${pallet} unloaded from ${code}`)
    await expect(cell).toHaveAttribute('data-state', 'free')
  })

  test('loading into a location taken by another session shows the 409 message', async ({ page }) => {
    const token = await apiLogin('TECHNICIAN')
    const [code] = await findFreeCells(token)
    await uiLogin(page, 'TECHNICIAN')

    // The UI still believes `code` is free; open the dialog and choose it...
    const pallet = uniquePalletNumber()
    const dialog = await fillLoadForm(page, { pallet, barcode: pallet.replace(/-/g, ''), qty: '3', destination: code })
    // ...then another session takes it before we submit.
    const rival = await apiLoad(token, uniquePalletNumber('RIVAL'), code)
    expect(rival.status).toBe(201)
    created.add(code)

    await dialog.getByTestId('load-submit').click()
    await expect(dialog.getByTestId('load-error')).toContainText(`Location ${code} is already occupied`)
    await expect(dialog.getByLabel('Pallet number')).toHaveValue(pallet) // inputs are kept
  })

  test('quantity 0 is rejected before anything is saved', async ({ page }) => {
    const token = await apiLogin('TECHNICIAN')
    const [code] = await findFreeCells(token)
    await uiLogin(page, 'TECHNICIAN')
    const pallet = uniquePalletNumber()
    const dialog = await fillLoadForm(page, { pallet, barcode: 'ABCD1234', qty: '0', destination: code })
    await dialog.getByTestId('load-submit').click()
    await expect(dialog.getByText('Enter a whole number from 1 to 100000.')).toBeVisible()
    await expect(page.getByTestId(`cell-${code}`)).toHaveAttribute('data-state', 'free')
  })
})
