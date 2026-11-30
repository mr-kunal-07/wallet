import { useEffect, useState } from 'react'
import {
  collection,
  doc,
  getDoc,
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

export function useEntries(uid, ledger, { field = 'date', min, max } = {}) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState(null)
  const key = JSON.stringify([uid, ledger, field, min, max, attempt])
  useEffect(() => {
    if (!ledger) return
    let active = true
    let confirmed = false
    const constraints = []
    if (min && min === max) {
      constraints.push(where(field, '==', min))
    } else {
      if (min) constraints.push(where(field, '>=', min))
      if (max) constraints.push(where(field, '<=', max))
      constraints.push(orderBy(field, 'desc'))
    }
    const ref = query(
      collection(db, 'walletUsers', uid, ledger),
      ...constraints,
    )
    const unsubscribe = onSnapshot(
      ref,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!snapshot.metadata.fromCache) confirmed = true
        if (active)
          setState({
            key,
            rows: snapshot.docs.map((item) => ({
              ...item.data(),
              id: item.id,
            })),
            cached: snapshot.metadata.fromCache,
            awaitingServer: !confirmed && snapshot.empty,
            failure: '',
          })
      },
      (error) => {
        if (active)
          setState({
            ...initial,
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
  }, [uid, ledger, field, min, max, key])
  return {
    ...(state?.key === key ? state : initial),
    loading: Boolean(ledger) && state?.key !== key,
    retry: () => setAttempt((count) => count + 1),
  }
}
