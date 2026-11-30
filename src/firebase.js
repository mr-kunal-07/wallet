import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
export const localFirebase =
  import.meta.env.VITE_WALLET_EMULATORS === 'true' ||
  !Object.values(config).some(Boolean)
if (!localFirebase && Object.values(config).some((value) => !value)) {
  throw new Error(
    'Complete the four Firebase settings in .env.local and restart Wallet.',
  )
}
const app = initializeApp(
  localFirebase
    ? {
        apiKey: 'demo-wallet-local',
        authDomain: 'demo-wallet-local.firebaseapp.com',
        projectId: 'demo-wallet-local',
        appId: '1:111111111111:web:1111111111111111111111',
      }
    : {
        ...config,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
      },
)
if (!localFirebase && import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) {
  import('firebase/analytics')
    .then(async ({ getAnalytics, isSupported }) => {
      if (await isSupported()) getAnalytics(app)
    })
    .catch(() => {
      /* Analytics is optional for wallet functionality. */
    })
}
export const auth = getAuth(app)
export const db = getFirestore(app)
if (localFirebase) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9198', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8188)
}
