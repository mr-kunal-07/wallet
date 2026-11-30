import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

import { walletConfig } from './src/config.js'

export default defineConfig(({ command, mode }) => {
  if (command === 'build') walletConfig(loadEnv(mode, process.cwd()), false)
  return {
    plugins: [react()],
    cacheDir: mode === 'wallet-test' ? '.wallet-runtime/vite-test' : undefined,
    server: { host: '127.0.0.1', port: 5188, strictPort: true },
  }
})
