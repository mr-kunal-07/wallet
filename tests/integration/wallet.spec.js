import { expect, test } from '@playwright/test'
import {
  currentMonth,
  monthDate,
  monthLabel,
  offsetMonth,
} from '../../src/model.js'

test('desktop sidebar collapses by keyboard and keeps navigation on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 760 })
  await page.goto('/register')
  const user = 'sidebar-' + crypto.randomUUID().slice(0, 8)
  await page.getByLabel('User ID or email').fill(user)
  await page
    .getByLabel('Password', { exact: true })
    .fill('emulator-only-password')
  await page.getByRole('button', { name: 'Create account' }).click()

  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  const sidebar = page.locator('#wallet-sidebar')
  const main = page.getByRole('main')
  const collapse = page.getByRole('button', { name: 'Collapse sidebar' })
  const expand = page.getByRole('button', { name: 'Expand sidebar' })
  await expect(collapse).toHaveAttribute('aria-expanded', 'true')
  await expect(sidebar).toHaveCSS('width', '224px')
  await collapse.press('Enter')
  await expect(expand).toHaveAttribute('aria-expanded', 'false')
  await expect(expand).toBeFocused()
  await expect(sidebar).toHaveCSS('width', '72px')
  await expect(main).toHaveCSS('margin-inline-start', '72px')
  await expect(nav.getByRole('link')).toHaveCount(4)
  await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute(
    'aria-current',
    'page',
  )

  const udhari = nav.getByRole('link', { name: 'Udhari' })
  const udhariLabel = udhari.getByText('Udhari')
  await expect(udhariLabel).toBeHidden()
  await udhari.focus()
  await expect(udhariLabel).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(udhariLabel).toBeHidden()
  await expect(udhari).toBeFocused()
  await udhari.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'Udhari', exact: true }),
  ).toBeVisible()
  await expect(udhari).toHaveAttribute('aria-current', 'page')
  await expect(expand).toBeVisible()
  await page.reload()
  await expect(expand).toBeVisible()
  await expect(sidebar).toHaveCSS('width', '72px')
  await page.getByRole('button', { name: 'Your account, ' + user }).click()
  await expect(page.getByRole('dialog', { name: 'Your account' })).toBeVisible()
  await page.getByRole('button', { name: 'Close dialog' }).click()

  await page.setViewportSize({ width: 360, height: 760 })
  await expect(expand).toBeHidden()
  await expect(udhariLabel).toBeVisible()
  await expect(main).toHaveCSS('margin-inline-start', '0px')
  await nav.getByRole('link', { name: 'Savings' }).click()
  await expect(
    page.getByRole('heading', { name: 'Savings', exact: true }),
  ).toBeVisible()

  await page.setViewportSize({ width: 1280, height: 760 })
  await expect(expand).toBeVisible()
  await expand.press('Space')
  await expect(collapse).toHaveAttribute('aria-expanded', 'true')
  await expect(sidebar).toHaveCSS('width', '224px')
})

test('one compact header follows the route and keeps the chosen theme', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/register')

  const root = page.locator('html')
  const theme = page.getByRole('button', { name: 'Dark theme' })
  await expect(theme).toHaveAttribute('aria-pressed', 'true')
  await expect(root).toHaveCSS('color-scheme', 'dark')

  await page
    .getByLabel('User ID or email')
    .fill('theme-' + crypto.randomUUID().slice(0, 8))
  await page
    .getByLabel('Password', { exact: true })
    .fill('emulator-only-password')
  await page.getByRole('button', { name: 'Create account' }).click()

  const header = page.getByRole('banner')
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  const assertHeader = async (name) => {
    await expect(header).toHaveCount(1)
    await expect(header.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(header.getByRole('button', { name: 'Dark theme' })).toBeVisible()
    expect(
      await root.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true)
  }

  await assertHeader('Overview')
  expect((await header.boundingBox()).height).toBeLessThanOrEqual(90)
  await expect(header.getByRole('button', { name: 'Download Wallet' })).toBeVisible()
  const month = header.getByRole('button', {
    name: monthLabel(currentMonth(), 'short'),
    exact: true,
  })
  await month.click()
  await expect(month).toHaveAttribute('aria-expanded', 'true')
  await expect(header.getByRole('button', { name: 'This month' })).toBeVisible()
  await month.press('Escape')
  await expect(month).toHaveAttribute('aria-expanded', 'false')

  await theme.focus()
  await theme.press('Space')
  await expect(theme).toHaveAttribute('aria-pressed', 'false')
  await expect(root).toHaveCSS('color-scheme', 'light')

  for (const name of ['Transactions', 'Udhari', 'Savings']) {
    await nav.getByRole('link', { name }).click()
    await assertHeader(name)
    await expect(theme).toHaveAttribute('aria-pressed', 'false')
  }

  await page.reload()
  await assertHeader('Savings')
  await expect(theme).toHaveAttribute('aria-pressed', 'false')
  await page.setViewportSize({ width: 600, height: 760 })
  await nav.getByRole('link', { name: 'Overview' }).click()
  await assertHeader('Overview')
  expect((await header.boundingBox()).height).toBeLessThanOrEqual(50)

  await page.setViewportSize({ width: 1280, height: 760 })
  await assertHeader('Overview')
  await expect(theme).toHaveCSS('height', '32px')
  await expect(header.getByRole('button', { name: 'Add transaction' })).toHaveCSS(
    'min-height',
    '32px',
  )
  await page.goto('/budgets')
  await assertHeader('Budgets')
})

for (const width of [360, 1280]) {
  test(
    'money flows, calculator and sign-out at ' + width + 'px',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      const button = (name) => page.getByRole('button', { name, exact: true })
      const heading = (name) => page.getByRole('heading', { name, exact: true })
      const fit = async () =>
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true)
      const user = 'wallet-' + crypto.randomUUID().slice(0, 12)
      await page.goto('/transactions')
      await expect(heading('Sign in')).toBeVisible()
      await page.getByRole('link', { name: 'Create an account' }).click()
      await page.getByLabel('User ID or email').fill(user)
      await page
        .getByLabel('Password', { exact: true })
        .fill('emulator-only-password')
      await button('Create account').click()
      await button('Add transaction').click()
      await button('Amount calculator').click()
      await page.getByLabel('First number').fill('2.01')
      await page.getByLabel('Second number').fill('2')
      await button('Divide').click()
      await button('Use result').click()
      await expect(page.getByLabel('Amount (₹)')).toHaveValue('1.01')
      await page.getByLabel('Description', { exact: true }).fill('Bus fare')
      await button('Save transaction').click()
      const transaction = page.getByRole('button', { name: /Edit Bus fare/ })
      await expect(transaction).toContainText('1.01')
      await fit()
      await transaction.click()
      await page.getByLabel('Amount (₹)').fill('12.34')
      await button('Save transaction').click()
      await expect(transaction).toContainText('12.34')
      const nav = page.getByRole('navigation', { name: 'Main navigation' })
      await nav.getByText('Overview').click()
      await expect(button('Download Wallet')).toBeVisible()
      await expect(
        page.getByRole('region', { name: 'Monthly snapshot' }),
      ).toContainText('12.34')
      await fit()
      await nav.getByText('Udhari').click()
      await button('Add Udhari').click()
      await page.getByLabel('Person', { exact: true }).fill('Sample borrower')
      const direction = width === 360 ? 'lent' : 'borrowed'
      await page
        .getByRole('combobox', { name: 'Type', exact: true })
        .selectOption(direction)
      await page.getByLabel('Description (optional)').fill('Travel')
      await page.getByLabel('Amount (₹)').fill('100')
      await button('Save Udhari entry').click()
      const deleteUdhari = button('Delete Udhari: Sample borrower')
      const deleteDialog = page.getByRole('dialog', {
        name: 'Delete Udhari entry?',
      })
      await deleteUdhari.click()
      await expect(deleteDialog).toContainText('Sample borrower')
      await expect(deleteDialog).toContainText('repayment history')
      await deleteDialog
        .getByRole('button', { name: 'Keep Udhari entry' })
        .click()
      await expect(deleteDialog).toHaveCount(0)
      await button('Record repayment').click()
      await page.getByLabel('Amount (₹)').fill('25.25')
      await button('Save repayment').click()
      await expect(page.getByText(/remaining/)).toContainText('74.75')
      await fit()
      await button('Mark complete').click()
      const settlement = page.getByRole('dialog', {
        name: 'Mark Udhari complete?',
      })
      await expect(settlement).toContainText('₹74.75')
      await expect(settlement).toContainText(
        direction === 'lent' ? 'received from' : 'paid to',
      )
      await settlement.getByRole('button', { name: 'Cancel' }).click()
      await expect(page.getByText(/remaining/)).toContainText('74.75')
      await button('Mark complete').click()
      await settlement.getByRole('button', { name: 'Mark complete' }).click()
      await expect(settlement).toHaveCount(0)
      await page.reload()
      await page.getByRole('combobox', { name: 'Show' }).selectOption(direction)
      await expect(
        page.getByText('No entries match this filter.'),
      ).toBeVisible()
      await page.getByRole('combobox', { name: 'Show' }).selectOption('settled')
      const settled = page
        .locator('.udhari-record')
        .filter({ has: heading('Sample borrower') })
      await expect(settled.getByText('Settled', { exact: true })).toBeVisible()
      await expect(button('Mark complete')).toHaveCount(0)
      await settled.getByText('Repayments (2)', { exact: false }).click()
      const history = settled.getByRole('listitem')
      await expect(history).toHaveCount(2)
      await expect(history.nth(0)).toContainText('₹25.25')
      await expect(history.nth(1)).toContainText('₹74.75')
      await expect(page.locator('.ledger-summary strong')).toHaveText([
        '₹0',
        '₹0',
      ])
      await fit()
      await deleteUdhari.click()
      await deleteDialog
        .getByRole('button', { name: 'Delete Udhari entry', exact: true })
        .click()
      await expect(deleteDialog).toHaveCount(0)
      await expect(heading('Sample borrower')).toHaveCount(0)
      await page.reload()
      await expect(page.getByText('No udhari records')).toBeVisible()
      await nav.getByText('Savings').click()
      await button('Add savings').click()
      await page.getByLabel('Name', { exact: true }).fill('Term deposit')
      await page.getByLabel('Amount (₹)').fill('500')
      await button('Save savings entry').click()
      await expect(heading('Term deposit')).toBeVisible()
      const savings = page.getByRole('list', { name: 'Savings entries' })
      const row = savings.getByRole('listitem')
      expect((await row.boundingBox()).height).toBeLessThanOrEqual(64)
      const editSavings = button('Edit savings: Term deposit')
      expect((await editSavings.boundingBox()).height).toBeGreaterThanOrEqual(
        44,
      )
      const savingsFilter = page.getByRole('combobox', {
        name: 'Filter savings by type',
      })
      await savingsFilter.selectOption('Fund')
      await expect(page.getByText('No savings of this type.')).toBeVisible()
      await savingsFilter.selectOption('')
      await expect(heading('Term deposit')).toBeVisible()
      await fit()
      await page.reload()
      await editSavings.click()
      await button('Delete savings entry').click()
      await button('Keep savings entry').click()
      await button('Delete savings entry').click()
      await button('Delete savings entry').click()
      await expect(heading('Term deposit')).toHaveCount(0)
      await expect(page.getByText('No savings entries')).toBeVisible()
      await fit()
      await page
        .getByRole('button', {
          name: width < 900 ? /^Your account/ : new RegExp(user),
        })
        .click()
      await button('Sign out').click()
      await expect(heading('Sign in')).toBeVisible()
      await page.getByLabel('User ID or email').fill(user)
      await page
        .getByLabel('Password', { exact: true })
        .fill('emulator-only-password')
      await button('Sign in').click()
      await expect(heading('Savings')).toBeVisible()
      expect(errors).toEqual([])
    },
  )
}

// Hold matching requests until the pending UI has been inspected.
async function hold(page, pattern, times = 1) {
  let resume
  const gate = new Promise((resolve) => {
    resume = resolve
  })
  await page.route(
    pattern,
    async (route) => {
      await gate
      await route.continue()
    },
    { times },
  )
  return resume
}

test('pending states are visible, prevent resubmission and respect reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const start = await hold(page, /\/src\/main\.jsx(?:\?|$)/)
  await page.goto('/register', { waitUntil: 'commit' })
  const loader = page.getByRole('status').filter({ hasText: 'Opening Wallet' })
  await expect(loader).toBeVisible()
  const startupSkeleton = loader.locator('.skeleton-field').first()
  await expect(startupSkeleton).toBeVisible()
  await expect(startupSkeleton).toHaveCSS('animation-name', 'none')
  await expect(loader.locator('.wallet-spinner')).toHaveCount(0)
  start()

  await page
    .getByLabel('User ID or email')
    .fill('loader-' + crypto.randomUUID().slice(0, 8))
  await page
    .getByLabel('Password', { exact: true })
    .fill('emulator-only-password')
  const authenticate = await hold(page, /accounts:signUp/)
  const loadLedger = await hold(page, /Firestore\/Listen\/channel/)
  const loadBalance = await hold(page, /:runAggregationQuery/, 10)
  await page.getByRole('button', { name: 'Create account' }).click()
  const creating = page.getByRole('button', { name: 'Creating account…' })
  await expect(creating).toBeVisible()
  await expect(creating).toBeDisabled()
  authenticate()
  const overviewSkeleton = page.locator('.loading-ledger')
  await expect(overviewSkeleton.locator('.skeleton-metrics')).toBeVisible()
  await expect(overviewSkeleton.locator('.skeleton-bar')).toHaveCount(6)
  await expect(overviewSkeleton.locator('.wallet-spinner')).toHaveCount(0)
  loadLedger()
  await expect(overviewSkeleton).toHaveCount(0)
  await expect(page.locator('.loading-amount--balance')).toBeVisible()
  loadBalance()
  await expect(page.locator('.balance-value')).toBeVisible()

  await page.getByRole('button', { name: 'Add transaction' }).click()
  await page.getByLabel('Amount (₹)').fill('2')
  await page.getByLabel('Description', { exact: true }).fill('Pending test')
  const save = await hold(page, /documents:commit(?:\?|$)/)
  await page
    .getByRole('button', { name: 'Save transaction', exact: true })
    .click()
  await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  await expect(page.getByLabel('Amount (₹)')).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Close dialog' }),
  ).toBeDisabled()
  await expect(
    page.getByRole('status').filter({ hasText: 'Saving changes' }),
  ).toBeVisible()
  save()
  await page.getByRole('button', { name: /Edit Pending test/ }).click()
  await page.getByRole('button', { name: 'Delete transaction' }).click()
  const remove = await hold(page, /documents:commit(?:\?|$)/)
  await page.getByRole('button', { name: 'Delete transaction' }).click()
  await expect(page.getByRole('button', { name: 'Deleting…' })).toBeDisabled()
  remove()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: /Edit Pending test/ }),
  ).toHaveCount(0)
})

test('monthly filters, historical balance and budget progress use the correct records', async ({
  page,
}) => {
  const month = currentMonth()
  const previous = offsetMonth(month, -1)
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.goto('/register')
  await page
    .getByLabel('User ID or email')
    .fill('months-' + crypto.randomUUID().slice(0, 8))
  await page
    .getByLabel('Password', { exact: true })
    .fill('emulator-only-password')
  await button('Create account').click()
  for (const [title, amount, date] of [
    ['Previous month', '8.25', previous + '-01'],
    ['Current month', '1.75', month + '-01'],
  ]) {
    await button('Add transaction').click()
    await page.getByLabel('Amount (₹)').fill(amount)
    await page.getByLabel('Description', { exact: true }).fill(title)
    await page.getByLabel('Date', { exact: true }).fill(date)
    await button('Save transaction').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await expect(page.locator('.balance-value')).toContainText('10.00')
  await page.getByRole('navigation').getByText('Transactions').click()
  await expect(
    page.getByRole('button', { name: /Edit Current month/ }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Edit Previous month/ }),
  ).toHaveCount(0)
  await button(monthLabel(month, 'short')).click()
  if (previous.slice(0, 4) !== month.slice(0, 4))
    await button('Previous year').click()
  await button(
    monthDate(previous).toLocaleString('en-IN', { month: 'short' }),
  ).click()
  await expect(
    page.getByRole('button', { name: /Edit Previous month/ }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Edit Current month/ }),
  ).toHaveCount(0)
  await page.goto('/budgets')
  await button('Add budget').click()
  await page.getByLabel('Amount (₹)').fill('9')
  await button('Save budget').click()
  const budget = button('Edit Groceries budget')
  await expect(budget).toContainText('7.25 left')
  await budget.click()
  await button('Delete budget').click()
  await button('Delete budget').click()
  await expect(page.getByText('Plan your spending')).toBeVisible()
})

test('revisiting tabs retains populated and empty views while Firestore reconnects', async ({
  page,
  context,
}) => {
  const button = (name) => page.getByRole('button', { name, exact: true })
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  await page.goto('/register')
  await page
    .getByLabel('User ID or email')
    .fill('cache-' + crypto.randomUUID().slice(0, 8))
  await page
    .getByLabel('Password', { exact: true })
    .fill('emulator-only-password')
  await button('Create account').click()
  await expect(page.locator('.balance-value')).toContainText('0.00', {
    timeout: 20_000,
  })
  await nav.getByText('Transactions').click()
  await button('Add transaction').click()
  await page.getByLabel('Amount (₹)').fill('7.25')
  await page.getByLabel('Description').fill('Cached groceries')
  await button('Save transaction').click()
  const entry = page.getByRole('button', { name: /Edit Cached groceries/ })
  await expect(entry).toBeVisible()
  await nav.getByText('Udhari').click()
  await expect(page.getByText('No udhari records')).toBeVisible()
  await nav.getByText('Overview').click()
  await expect(page.locator('.balance-value')).toContainText('7.25')

  await context.setOffline(true)
  try {
    await nav.getByText('Transactions').click()
    await expect(entry).toBeVisible()
    await expect(
      page.getByText('Offline. Showing last synced data.'),
    ).toBeVisible()
    await expect(page.locator('.loading-ledger')).toHaveCount(0)
    await nav.getByText('Udhari').click()
    await expect(page.getByText('No udhari records')).toBeVisible()
    await expect(page.locator('.loading-ledger')).toHaveCount(0)
    await nav.getByText('Overview').click()
    await expect(page.locator('.balance-value')).toContainText('7.25')
    await expect(page.getByText('Loading balance…')).toHaveCount(0)
    await nav.getByText('Savings').click()
    await expect(
      page.getByText('Connect to the internet to load savings.'),
    ).toBeVisible()
  } finally {
    await context.setOffline(false)
  }
  await expect(page.getByText('No savings entries')).toBeVisible()
})
