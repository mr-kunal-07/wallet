import { defineConfig } from '@playwright/test'

if (
  process.env.GCLOUD_PROJECT !== 'demo-wallet-local' ||
  process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8188' ||
  process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9198'
) {
  throw new Error(
    'Start these tests with npm run test:integration to use disposable Firebase emulators.',
  )
}

export default defineConfig({
  testDir: './tests/integration',
  workers: 1,
  timeout: 60_000,
  outputDir: '.wallet-runtime/test-results',
  use: {
    baseURL: 'http://127.0.0.1:5199',
    channel: process.env.WALLET_BROWSER_CHANNEL || undefined,
  },
  webServer: {
    command:
      'node node_modules/vite/bin/vite.js --mode wallet-test --host 127.0.0.1 --port 5199 --strictPort',
    url: 'http://127.0.0.1:5199',
    env: { VITE_WALLET_EMULATORS: 'true' },
    reuseExistingServer: false,
  },
})
