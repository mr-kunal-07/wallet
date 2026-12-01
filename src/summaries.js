import { useEffect, useState } from 'react'
import {
  collection,
  getAggregateFromServer,
  getDocsFromServer,
  query,
  sum,
  where,
} from 'firebase/firestore'
import { db } from './database'
import { remember, useWalletCache } from './walletCache'

async function readSummary(uid, ledger, before) {
  const entries = collection(db, 'walletUsers', uid, ledger)
  if (ledger === 'savings') {
    const result = await getAggregateFromServer(entries, {
      total: sum('amount'),
    })
    return { total: result.data().total }
  }
  const field = ledger === 'udhari' ? 'direction' : 'type'
  const groups =
    ledger === 'udhari' ? ['lent', 'borrowed'] : ['income', 'expense']
  const conditions = before ? [where('date', '<', before)] : []
  return Object.fromEntries(
    await Promise.all(
      groups.map(async (group) => {
        const source = query(entries, where(field, '==', group), ...conditions)
        const amount = ledger === 'udhari' ? 'remaining' : 'amount'
        try {
          const result = await getAggregateFromServer(source, {
            total: sum(amount),
          })
          return [group, result.data().total]
        } catch (error) {
          if (ledger !== 'udhari' || error.code !== 'failed-precondition')
            throw error
          const snapshot = await getDocsFromServer(source)
          return [
            group,
            snapshot.docs.reduce(
              (total, entry) => total + entry.get(amount),
              0,
            ),
          ]
        }
      }),
    ),
  )
}

export function useServerSummary(
  uid,
  ledger,
  { before, revision, on = true } = {},
) {
  const [state, setState] = useState(null)
  const cache = useWalletCache()
  const key = JSON.stringify(['summary', uid, ledger, before])
  const current = state?.key === key ? state : ledger ? cache.get(key) : null
  const needsIndex = current?.error === 'failed-precondition' && !!before

  useEffect(() => {
    if (!on || !ledger || needsIndex) return
    let active = true
    let running = false
    async function refresh() {
      if (running || !active || !navigator.onLine) return
      running = true
      try {
        const totals = await readSummary(uid, ledger, before)
        if (active) {
          const result = { key, totals }
          remember(cache, key, result)
          setState(result)
        }
      } catch (error) {
        if (active) {
          const denied = error.code === 'permission-denied'
          if (denied) cache.clear()
          setState({
            key,
            totals: denied ? undefined : cache.get(key)?.totals,
            error: error.code || 'unknown',
          })
        }
      } finally {
        running = false
      }
    }
    function refreshVisible() {
      if (!document.hidden) refresh()
    }
    refresh()
    const timer = setInterval(refreshVisible, 60_000)
    document.addEventListener('visibilitychange', refreshVisible)
    window.addEventListener('online', refreshVisible)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshVisible)
      window.removeEventListener('online', refreshVisible)
    }
  }, [uid, ledger, before, revision, on, key, needsIndex, cache])
  return { totals: current?.totals, error: current?.error, needsIndex }
}
