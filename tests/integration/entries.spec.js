import { test, expect } from '@playwright/test'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
} from 'firebase/auth'
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  terminate,
  writeBatch,
} from 'firebase/firestore'
import { recordRepayment, saveEntry } from '../../src/entries.js'
import { currentMonth, offsetMonth } from '../../src/model.js'

test('Firestore isolates each ledger and protects competing edits and repayments', async () => {
  const clients = []
  async function client(signedIn) {
    const name = crypto.randomUUID()
    const app = initializeApp(
      { apiKey: 'demo-key', projectId: 'demo-wallet-local' },
      name,
    )
    const auth = getAuth(app)
    connectAuthEmulator(auth, 'http://127.0.0.1:9198', {
      disableWarnings: true,
    })
    const db = getFirestore(app)
    connectFirestoreEmulator(db, '127.0.0.1', 8188)
    clients.push({ app, db })
    if (signedIn)
      await createUserWithEmailAndPassword(
        auth,
        name + '@example.test',
        crypto.randomUUID(),
      )
    return { db, uid: auth.currentUser?.uid }
  }
  try {
    const owner = await client(true)
    const other = await client(true)
    const guest = await client(false)
    const day = '2026-01-15'
    const examples = {
      transactions: {
        title: 'Groceries',
        amount: 1500,
        date: day,
        category: 'Groceries',
        type: 'expense',
        createdAt: 1,
      },
      budgets: { month: '2026-01', category: 'Groceries', amount: 6000 },
      udhari: {
        name: 'Person',
        amount: 1000,
        remaining: 1000,
        date: day,
        direction: 'lent',
        repayments: [],
      },
      savings: { name: 'Deposit', kind: 'FD', date: day, amount: 4000 },
    }
    for (const [ledger, value] of Object.entries(examples)) {
      const id = ledger === 'budgets' ? '2026-01_Groceries' : 'entry'
      const path = ['walletUsers', owner.uid, ledger, id]
      const ref = doc(owner.db, ...path)
      await saveEntry(ref, null, value)
      for (const outsider of [other, guest]) {
        const foreign = doc(outsider.db, ...path)
        for (const action of [
          () => getDoc(foreign),
          () => setDoc(foreign, value),
          () => deleteDoc(foreign),
        ]) {
          await expect(action()).rejects.toMatchObject({
            code: 'permission-denied',
          })
        }
      }
      await expect(saveEntry(ref, null, value)).rejects.toThrow(
        /already exists/,
      )
      const changed = {
        ...value,
        ...(ledger === 'udhari'
          ? { description: 'Legacy entry edited' }
          : { amount: value.amount + 1 }),
      }
      await saveEntry(ref, value, changed)
      await expect(saveEntry(ref, value, value)).rejects.toThrow(/changed/)
      await expect(saveEntry(ref, value, null)).rejects.toThrow(/changed/)
      if (ledger === 'udhari') {
        const results = await Promise.allSettled([
          recordRepayment(ref, changed, 700, day),
          recordRepayment(ref, changed, 600, day),
        ])
        expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
        const latest = (await getDoc(ref)).data()
        expect(latest.remaining).toBe(1000 - latest.repayments[0].amount)
        expect(latest.repayments).toHaveLength(1)
        await expect(
          setDoc(ref, { ...latest, remaining: 0 }),
        ).rejects.toMatchObject({ code: 'permission-denied' })
        await expect(
          recordRepayment(ref, changed, changed.remaining, day),
        ).rejects.toThrow(/remaining balance/)
        const settle = () => recordRepayment(ref, latest, latest.remaining, day)
        const attempts = await Promise.allSettled([settle(), settle()])
        expect(
          attempts.filter((result) => result.status === 'fulfilled'),
        ).toHaveLength(1)
        const settled = (await getDoc(ref)).data()
        expect(settled.remaining).toBe(0)
        expect(settled.repayments).toEqual([
          ...latest.repayments,
          { amount: latest.remaining, date: day },
        ])
        await saveEntry(ref, settled, null)
      } else {
        await saveEntry(ref, changed, null)
      }
      await expect(saveEntry(ref, value, changed)).rejects.toThrow(/deleted/)
      expect((await getDoc(ref)).exists()).toBe(false)
    }
  } finally {
    for (const { app, db } of clients) {
      await terminate(db)
      await deleteApp(app)
    }
  }
})

test('paginated ledgers retain full totals and Overview includes older history', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const user = 'pages-' + crypto.randomUUID().slice(0, 8)
  const email = user + '@wallet-id.invalid'
  const password = 'emulator-only-password'
  const app = initializeApp(
    { apiKey: 'demo-key', projectId: 'demo-wallet-local' },
    user,
  )
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9198', { disableWarnings: true })
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8188)
  try {
    const { user: account } = await createUserWithEmailAndPassword(
      auth,
      email,
      password,
    )
    const path = ['walletUsers', account.uid]
    const month = currentMonth()
    const recent = month + '-01'
    const old = offsetMonth(month, -12) + '-01'
    const batch = writeBatch(db)
    for (let i = 0; i < 51; i++) {
      const date = i === 0 ? old : recent
      batch.set(doc(db, ...path, 'savings', String(i)), {
        name: 'Saving ' + i,
        amount: 100,
        date,
        kind: 'FD',
      })
      batch.set(doc(db, ...path, 'udhari', String(i)), {
        name: 'Udhari ' + i,
        amount: 100,
        remaining: 100,
        date,
        direction: i === 0 ? 'borrowed' : 'lent',
        repayments: [],
      })
    }
    for (const [type, date, amount, category] of [
      ['income', old, 50000, 'Salary'],
      ['expense', old, 15000, 'Dining'],
      ['expense', recent, 5000, 'Groceries'],
    ]) {
      batch.set(doc(db, ...path, 'transactions', date + type), {
        title: type,
        amount,
        date,
        category,
        type,
        createdAt: 1,
      })
    }
    await batch.commit()
    await page.goto('/login')
    await page.getByLabel('User ID or email').fill(user)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.balance-value')).toContainText('300.00', {
      timeout: 20_000,
    })
    await expect(
      page.getByRole('region', { name: 'Monthly snapshot' }),
    ).toContainText('₹50')
    await page.goto('/savings')
    const savings = page.getByRole('list', { name: 'Savings entries' })
    await expect(savings.getByRole('listitem')).toHaveCount(50)
    await expect(page.locator('.savings-total strong')).toHaveText('₹51')
    await page.getByRole('button', { name: 'Load more entries' }).click()
    await expect(savings.getByRole('listitem')).toHaveCount(51)
    await expect(
      page.getByRole('heading', { name: 'Saving 0', exact: true }),
    ).toBeVisible()
    await page.goto('/udhari')
    await expect(page.locator('.udhari-record')).toHaveCount(50)
    await expect(page.locator('.ledger-summary strong')).toHaveText([
      '₹50',
      '₹1',
    ])
    await recordRepayment(
      doc(db, ...path, 'udhari', '1'),
      {
        name: 'Udhari 1',
        amount: 100,
        date: recent,
        direction: 'lent',
      },
      100,
      recent,
    )
    await expect(page.locator('.ledger-summary strong')).toHaveText([
      '₹49',
      '₹1',
    ])
  } finally {
    await terminate(db)
    await deleteApp(app)
  }
})
