import { expect, test } from '@playwright/test'
import { credentials, uiLogin } from '../helpers/api'

test.describe('login and role-based navigation', () => {
  test('admin sees every nav item', async ({ page }) => {
    await uiLogin(page, 'ADMIN')
    await expect(page.getByTestId('current-role')).toHaveText('ADMIN')
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    for (const item of ['Warehouse map', 'Dashboard', 'Users', 'Shuttle']) {
      await expect(nav.getByRole('link', { name: item })).toBeVisible()
    }
    await expect(page.getByTestId('load-button')).toBeVisible()
  })

  test('auditor sees dashboard but not users', async ({ page }) => {
    await uiLogin(page, 'AUDITOR')
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0)
  })

  test('technician sees neither dashboard nor users', async ({ page }) => {
    await uiLogin(page, 'TECHNICIAN')
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await expect(nav.getByRole('link', { name: 'Shuttle' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
    await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0)
  })

  test('wrong password shows an error and stays on login', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Username').fill(credentials('TECHNICIAN').username)
    await page.getByLabel('Password').fill('definitely-not-the-password')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByTestId('login-error')).toHaveText('Invalid username or password.')
    await expect(page).toHaveURL(/\/login$/)
  })

  test('unauthenticated visit redirects to login; logout returns there', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login$/)
    await uiLogin(page, 'TECHNICIAN')
    await page.getByRole('button', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/')
    await expect(page).toHaveURL(/\/login$/)
  })
})
