import { useId, useState, useSyncExternalStore } from 'react'
import { Download } from 'lucide-react'
import { Modal } from './ui'

const standalone = window.matchMedia('(display-mode: standalone)')
const changes = new EventTarget()
let installPrompt = null
let installed = false

function notify() {
  changes.dispatchEvent(new Event('change'))
}

// The browser can offer installation before sign-in or before the account menu opens.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installPrompt = event
  installed = false
  notify()
})
window.addEventListener('appinstalled', () => {
  installed = true
  installPrompt = null
  notify()
})

function subscribe(callback) {
  changes.addEventListener('change', callback)
  standalone.addEventListener('change', callback)
  return () => {
    changes.removeEventListener('change', callback)
    standalone.removeEventListener('change', callback)
  }
}

function installMode() {
  if (installed || standalone.matches || navigator.standalone)
    return 'installed'
  return installPrompt ? 'native' : 'manual'
}

function installHelp() {
  if (!window.isSecureContext)
    return 'Open Wallet over HTTPS to install it on this device.'
  const ua = navigator.userAgent
  if (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
    return 'In Safari, open Share and choose Add to Home Screen. If shown, turn on Open as Web App, then tap Add.'
  if (/Android/.test(ua))
    return 'In Chrome, open the browser menu and choose Install app or Add to Home screen.'
  if (/Macintosh/.test(ua) && /Version\/.+Safari\//.test(ua))
    return 'In Safari, open the File menu and choose Add to Dock.'
  return 'Open Wallet in Edge or Chrome and select the install icon in the address bar when available.'
}

export function InstallWallet({ dashboard = false }) {
  const mode = useSyncExternalStore(subscribe, installMode)
  const [showHelp, setShowHelp] = useState(false)
  const [busy, setBusy] = useState(false)
  const helpId = useId()
  const label = dashboard ? 'Download Wallet' : 'Install Wallet'
  if (mode === 'installed') return null

  async function install() {
    const prompt = installPrompt
    if (!prompt) {
      setShowHelp((visible) => !visible)
      return
    }
    installPrompt = null
    setShowHelp(false)
    setBusy(true)
    notify()
    try {
      await prompt.prompt()
      await prompt.userChoice
    } catch {
      setShowHelp(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={dashboard ? 'dashboard-install' : 'install-wallet'}>
      <button
        type="button"
        className={
          dashboard
            ? 'button secondary dashboard-install-button'
            : 'install-wallet-button'
        }
        onClick={install}
        disabled={busy}
        aria-label={busy ? 'Opening installer…' : label}
        aria-haspopup={dashboard && mode === 'manual' ? 'dialog' : undefined}
        aria-expanded={!dashboard && mode === 'manual' ? showHelp : undefined}
        aria-controls={!dashboard && showHelp ? helpId : undefined}
      >
        <Download size={14} aria-hidden="true" />
        <span className="install-button-label">
          {busy ? 'Opening installer…' : label}
        </span>
      </button>
      {showHelp && dashboard && (
        <Modal title="Install Wallet" close={() => setShowHelp(false)}>
          <p className="dialog-intro dashboard-install-help">{installHelp()}</p>
        </Modal>
      )}
      {showHelp && !dashboard && (
        <p id={helpId} role="status">
          {installHelp()}
        </p>
      )}
    </div>
  )
}
