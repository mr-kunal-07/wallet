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
} from 'firebase/firestore'
import { recordRepayment, saveEntry } from '../../src/entries.js'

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
