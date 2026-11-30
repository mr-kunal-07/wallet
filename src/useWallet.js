import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import {
  collection,
  getDoc,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { loginId } from './identity'

const emptyWallet = { transactions: [], budgets: [] }
export function useWallet() {
  const [user, setUser] = useState(undefined)
  const [snapshot, setSnapshot] = useState({ uid: null, data: emptyWallet })
  const [failure, setFailure] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(
    () =>
      onAuthStateChanged(auth, setUser, (err) => {
        setUser(null)
        setFailure(err.message)
      }),
    [],
  )
  useEffect(() => {
    setFailure('')
    if (!user) return
    const seen = {}
    let active = true
    const profile = doc(db, 'walletUsers', user.uid)
    getDoc(profile)
      .then((result) => {
        if (active && !result.exists())
          return setDoc(profile, { loginId: loginId(user) }, { merge: true })
      })
      .catch(() => {
        if (active)
          setFailure(
            'Firestore could not open your profile. Check the project rules and retry.',
          )
      })
    const unsubs = Object.keys(emptyWallet).map((key) =>
      onSnapshot(
        collection(db, 'walletUsers', user.uid, key),
        (result) => {
          if (!active) return
          seen[key] = result.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }))
          if (seen.transactions && seen.budgets)
            setSnapshot({ uid: user.uid, data: { ...seen } })
        },
        (error) => {
          if (active)
            setFailure(
              error.code === 'permission-denied'
                ? 'Firebase denied access to this wallet. The project owner can enable access using the Wallet Firestore rules in the project folder.'
                : 'Wallet could not load your Firebase data. Check the connection and retry.',
            )
        },
      ),
    )
    return () => {
      active = false
      unsubs.forEach((unsubscribe) => unsubscribe())
    }
  }, [user, attempt])
  async function write(key, id, value) {
    if (!user || auth.currentUser?.uid !== user.uid)
      throw new Error('Sign in to save changes.')
    const ref = doc(db, 'walletUsers', user.uid, key, id)
    if (value) await setDoc(ref, value)
    else await deleteDoc(ref)
  }
  return {
    user,
    data: user && snapshot.uid === user.uid ? snapshot.data : emptyWallet,
    loading: user === undefined || (!!user && snapshot.uid !== user.uid),
    failure,
    retry: () => setAttempt((value) => value + 1),
    write,
    logout: () => signOut(auth),
  }
}
