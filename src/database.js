import {
  collection,
  connectFirestoreEmulator,
  doc,
  getFirestore,
} from 'firebase/firestore'
import { app, localFirebase } from './firebase'

export const db = getFirestore(app)
if (localFirebase) connectFirestoreEmulator(db, '127.0.0.1', 8188)
export const entryRef = (uid, ledger, id) => {
  const entries = collection(db, 'walletUsers', uid, ledger)
  return id ? doc(entries, id) : doc(entries)
}
