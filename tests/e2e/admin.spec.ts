import { expect, test } from '@playwright/test'
import { apiLogin, apiRaw, uiLogin } from '../helpers/api'

test('admin creates a technician, who can log in until deactivated', async ({ page, browser }) => {
  const username = `e2e_tech_${Date.now()}`
  const password = `e2e-pass-${Date.now()}-x`

  await uiLogin(page, 'ADMIN')
  await page.getByRole('link', { name: 'Users' }).click()
  await page.getByTestId('create-user-button').click()
  const dialog = page.getByRole('dialog', { name: 'Create user' })
  await dialog.getByLabel('Username').fill(username)
  await dialog.getByLabel('Password').fill(password)
  await dialog.getByLabel('Role').selectOption('TECHNICIAN')
  await dialog.getByTestId('create-user-submit').click()

  const row = page.getByTestId(`user-row-${username}`)
  await expect(row).toContainText('Active')

  // The new user can log in.
  expect((await apiRaw('POST', '/api/auth/login/', undefined, { username, password })).status).toBe(200)

  await row.getByRole('button', { name: 'Deactivate' }).click()
  await page.getByTestId('access-confirm').click()
  await expect(row).toContainText('Deactivated')

  // And now they can't, through the real login form.
  const context = await browser.newContext()
  const other = await context.newPage()
  await other.goto('/login')
  await other.getByLabel('Username').fill(username)
  await other.getByLabel('Password').fill(password)
  await other.getByRole('button', { name: 'Sign in' }).click()
  await expect(other.getByTestId('login-error')).toHaveText('Invalid username or password.')
  await context.close()
})

test('admin cannot create another admin through the API', async () => {
  const token = await apiLogin('ADMIN')
  const res = await apiRaw('POST', '/api/users/', token, {
    username: `e2e_boss_${Date.now()}`,
    password: 'a-long-enough-password-1',
    role: 'ADMIN',
  })
  expect(res.status).toBe(400)
})
