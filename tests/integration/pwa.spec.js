import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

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

test('Download Wallet opens PWA installation from the mobile dashboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(() => {
    window.addEventListener('beforeinstallprompt', (event) => {
      if (event.isTrusted) event.stopImmediatePropagation()
    })
  })
  await page.goto('/register')
  await page
    .getByLabel('User ID or email')
    .fill('install-' + crypto.randomUUID().slice(0, 8))
  await page
    .getByLabel('Password', { exact: true })
    .fill('emulator-only-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  const download = page.getByRole('button', { name: 'Download Wallet' })
  await download.click()
  const help = page.getByRole('dialog', { name: 'Install Wallet' })
  await expect(help).toContainText('install icon')
  await page.keyboard.press('Escape')
  await expect(help).toHaveCount(0)

  await page.evaluate(() => {
    window.promptCalls = 0
    const event = new Event('beforeinstallprompt', { cancelable: true })
    event.prompt = async () => {
      window.promptCalls++
    }
    event.userChoice = Promise.resolve({ outcome: 'accepted' })
    window.dispatchEvent(event)
  })
  await download.click()
  expect(await page.evaluate(() => window.promptCalls)).toBe(1)
  await expect(help).toHaveCount(0)
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(download).toHaveCount(0)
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

test('versioned assets are reused and API responses stay out of Cache Storage', async ({
  page,
  context,
}) => {
  const worker = await readFile(
    new URL('../../public/wallet-sw.js', import.meta.url),
    'utf8',
  )
  const hits = new Map()
  const asset = '/assets/wallet-abcdefgh.js'
  const privateAsset = '/assets/private-abcdefgh.js'
  const data = '/walletUsers/test/transactions'
  const server = createServer((request, response) => {
    hits.set(request.url, (hits.get(request.url) ?? 0) + 1)
    if (request.url === '/wallet-sw.js') {
      response.setHeader('Content-Type', 'text/javascript')
      response.end(worker)
    } else if (request.url === asset || request.url === privateAsset) {
      response.setHeader('Content-Type', 'text/javascript')
      if (request.url === privateAsset)
        response.setHeader('Cache-Control', 'private, no-store')
      response.end('export default 42')
    } else if (request.url === data) {
      response.setHeader('Content-Type', 'application/json')
      response.end('[]')
    } else {
      response.setHeader('Content-Type', 'text/html')
      response.end(
        '<!doctype html><title>Wallet test</title><script>navigator.serviceWorker.register("/wallet-sw.js")</script>',
      )
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() =>
      Boolean(navigator.serviceWorker.controller),
    )
    await page.evaluate(
      async (paths) => {
        for (const path of paths) await (await fetch(path)).text()
      },
      [asset, privateAsset, data, asset, privateAsset, data],
    )
    expect(hits.get(asset)).toBe(1)
    expect(hits.get(privateAsset)).toBe(2)
    expect(hits.get(data)).toBe(2)
    expect(
      await page.evaluate(async () => {
        const cache = await caches.open('wallet-static-v1')
        return (await cache.keys()).map(
          (request) => new URL(request.url).pathname,
        )
      }),
    ).toEqual([asset])
    await context.setOffline(true)
    expect(
      await page.evaluate(async (path) => (await fetch(path)).text(), asset),
    ).toBe('export default 42')
  } finally {
    await context.setOffline(false)
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
})
