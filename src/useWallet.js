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

export function useProfile(user) {
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState('')
  const [retrying, setRetrying] = useState(false)
  useEffect(() => {
    let active = true
    setFailure('')
    const profile = doc(db, 'walletUsers', user.uid)
    getDoc(profile)
      .then((result) => {
        if (active && !result.exists())
          return setDoc(profile, { loginId: loginId(user) }, { merge: true })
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
  }, [user, attempt])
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
  const scope = JSON.stringify([uid, ledger, field, min, max, attempt])
  const key = JSON.stringify([scope, size])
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
        const awaitingServer = !confirmed && snapshot.empty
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
        setState((previous) =>
          cached && previous?.scope === scope && previous.key !== key
            ? previous
            : next,
        )
      },
      (error) => {
        if (active)
          setState({
            ...initial,
            scope,
            key,
            failure:
              error.code === 'permission-denied'
                ? 'Firebase denied access to these records. Check your account and the Wallet rules.'
                : 'Wallet could not load these records. Check your connection and retry.',
          })
      },
    )
    return () => {
      active = false
      unsubscribe()
    }
  }, [uid, ledger, field, min, max, size, scope, key])
  const sameScope = state?.scope === scope
  return {
    ...(sameScope ? state : initial),
    loading: Boolean(ledger) && !sameScope,
    paging: sameScope && (state.key !== key || state.cached),
    retry: () => setAttempt((count) => count + 1),
  }
}
