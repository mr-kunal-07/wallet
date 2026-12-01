import { useEffect, useState } from 'react'
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore'
import { db } from './database'
import { loginId } from './identity'
import { remember, useWalletCache } from './walletCache'

export function useProfile(user) {
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState('')
  const [retrying, setRetrying] = useState(false)
  const cache = useWalletCache()
  useEffect(() => {
    const key = 'profile:' + user.uid
    if (cache.has(key) && attempt === 0) return
    let active = true
    setFailure('')
    const profile = doc(db, 'walletUsers', user.uid)
    getDoc(profile)
      .then((result) => {
        if (active && !result.exists())
          return setDoc(profile, { loginId: loginId(user) }, { merge: true })
      })
      .then(() => {
        if (active) remember(cache, key, true)
      })
      .catch(() => {
        if (active) setFailure('Wallet could not sync your account profile.')
      })
      .finally(() => {
        if (active) setRetrying(false)
      })
    return () => {
      active = false
    }
  }, [user, attempt, cache])
  return {
    failure,
    retrying,
    retry() {
      setRetrying(true)
      setAttempt((count) => count + 1)
    },
  }
}

const initial = { rows: [], failure: '', cached: false, awaitingServer: false }

export function useEntries(
  uid,
  ledger,
  { field = 'date', min, max, size } = {},
) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState(null)
  const cache = useWalletCache()
  const scope = JSON.stringify([uid, ledger, field, min, max, attempt])
  const key = JSON.stringify([scope, size])
  const cacheKey = JSON.stringify([
    'entries',
    uid,
    ledger,
    field,
    min,
    max,
    size,
  ])
  const saved = ledger ? cache.get(cacheKey) : undefined
  useEffect(() => {
    if (!ledger) return
    let active = true
    let confirmed = false
    let current = initial
    const constraints = []
    if (min && min === max) {
      constraints.push(where(field, '==', min))
    } else {
      if (min) constraints.push(where(field, '>=', min))
      if (max) constraints.push(where(field, '<=', max))
      constraints.push(orderBy(field, 'desc'))
    }
    if (size) constraints.push(limit(size))
    const ref = query(
      collection(db, 'walletUsers', uid, ledger),
      ...constraints,
    )
    const unsubscribe = onSnapshot(
      ref,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!active) return
        if (!snapshot.metadata.fromCache) confirmed = true
        const cached = snapshot.metadata.fromCache
        const awaitingServer = !confirmed
        const changes = snapshot.docChanges()
        let { rows } = current
        if (changes.length) {
          if (current === initial) {
            rows = snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }))
          } else {
            rows = [...rows]
            for (const { doc, oldIndex, newIndex } of changes) {
              if (oldIndex !== -1) rows.splice(oldIndex, 1)
              if (newIndex !== -1)
                rows.splice(newIndex, 0, { ...doc.data(), id: doc.id })
            }
          }
        }
        if (
          current.key === key &&
          rows === current.rows &&
          cached === current.cached &&
          awaitingServer === current.awaitingServer
        )
          return
        const next = {
          scope,
          key,
          rows,
          cached,
          awaitingServer,
          size,
          failure: '',
        }
        current = next
        if (!cached) {
          remember(cache, cacheKey, { rows, size })
          setState(next)
          return
        }
        const confirmedResult = cache.get(cacheKey)
        if (confirmedResult) {
          setState({ ...next, ...confirmedResult, awaitingServer: false })
          return
        }
        setState((previous) =>
          previous?.scope === scope && previous.key !== key ? previous : next,
        )
      },
      (error) => {
        if (active) {
          const denied = error.code === 'permission-denied'
          if (denied) cache.clear()
          const last = denied ? undefined : cache.get(cacheKey)
          const failure = denied
            ? 'Firebase denied access to these records. Check your account and the Wallet rules.'
            : 'Wallet could not load these records. Check your connection and retry.'
          setState({
            ...initial,
            ...last,
            scope,
            key,
            failure: last ? '' : failure,
            refreshFailure: last ? failure : '',
          })
        }
      },
    )
    return () => {
      active = false
      unsubscribe()
    }
  }, [uid, ledger, field, min, max, size, scope, key, cache, cacheKey])
  const sameScope = state?.scope === scope
  const displayed = sameScope
    ? state
    : saved
      ? { ...initial, ...saved, cached: true }
      : initial
  return {
    ...displayed,
    loading: Boolean(ledger) && !sameScope && !saved,
    paging: sameScope && state.key !== key,
    retry: () => setAttempt((count) => count + 1),
  }
}
