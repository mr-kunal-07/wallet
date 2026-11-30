import { expect, test } from '@playwright/test'

test('install prompt survives navigation and is consumed once', async ({
  page,
}) => {
  // Supply a controlled prompt because the native confirmation is browser UI.
  await page.addInitScript(() => {
    window.addEventListener('beforeinstallprompt', (event) => {
      if (event.isTrusted) event.stopImmediatePropagation()
    })
  })
  await page.goto('/login')
  const button = page.getByRole('button', { name: 'Install Wallet' })
  await expect(button).toBeVisible()
  await page.evaluate(() => {
    window.promptCalls = 0
    const event = new Event('beforeinstallprompt', { cancelable: true })
    event.prompt = async () => {
      window.promptCalls++
    }
    event.userChoice = Promise.resolve({ outcome: 'dismissed' })
    window.dispatchEvent(event)
  })
  await page.getByRole('link', { name: 'Create an account' }).click()
  await button.click()
  expect(await page.evaluate(() => window.promptCalls)).toBe(1)
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  expect(await page.evaluate(() => window.promptCalls)).toBe(1)
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(button).toHaveCount(0)
})

test('offline launch recovers a protected deep link when the connection returns', async ({
  page,
  context,
}) => {
  await page.goto('/login')
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await context.setOffline(true)
  await page.goto('/savings')
  await expect(
    page.getByRole('heading', { name: 'Wallet is offline' }),
  ).toBeVisible()
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})
