import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'
import {
  getWalletTheme,
  subscribeWalletTheme,
  toggleWalletTheme,
} from './walletTheme.js'

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeWalletTheme, getWalletTheme) === 'dark'
  const Icon = dark ? Sun : Moon

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Dark theme"
      aria-pressed={dark}
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={toggleWalletTheme}
    >
      <Icon size={14} aria-hidden="true" />
    </button>
  )
}
