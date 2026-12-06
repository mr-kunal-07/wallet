import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/ibm-plex-sans'
import './carbon.scss'
import './styles.css'
import './theme.css'
import { RecoveryBoundary } from './RecoveryBoundary'
import App from './App'
import { BrowserRouter } from 'react-router-dom'
import { initializeWalletTheme } from './walletTheme.js'

initializeWalletTheme()

if ('serviceWorker' in navigator && window.isSecureContext) {
  const register = () => {
    navigator.serviceWorker
      .register('/wallet-sw.js', { updateViaCache: 'none' })
      .catch((error) => {
        console.warn('Wallet offline launch is unavailable.', error)
      })
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RecoveryBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </RecoveryBoundary>
  </React.StrictMode>,
)
