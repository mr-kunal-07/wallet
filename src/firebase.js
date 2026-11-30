import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'

import { walletConfig } from './config'

const { config, local: localFirebase } = walletConfig(
  import.meta.env,
  import.meta.env.DEV,
)
export { localFirebase }
export const app = initializeApp(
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
if (localFirebase) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9198', { disableWarnings: true })
}
