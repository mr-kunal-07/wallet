const preferenceKey = 'wallet.theme'
const darkModeQuery = '(prefers-color-scheme: dark)'
const subscribers = new Set()
let systemTheme
let preference
let currentTheme

function validPreference(value) {
  return value === 'light' || value === 'dark' ? value : null
}

function refreshTheme() {
  const next = preference ?? (systemTheme.matches ? 'dark' : 'light')
  if (next === currentTheme && document.documentElement.dataset.theme === next)
    return

  currentTheme = next
  document.documentElement.dataset.theme = next
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', next === 'dark' ? '#171b24' : '#ffffff')
  subscribers.forEach((notify) => notify())
}

export function initializeWalletTheme() {
  if (systemTheme) return
  systemTheme = window.matchMedia(darkModeQuery)
  let storage
  try {
    storage = window.localStorage
    preference = validPreference(storage.getItem(preferenceKey))
  } catch {
    preference = null
  }

  refreshTheme()
  systemTheme.addEventListener('change', refreshTheme)
  window.addEventListener('storage', (event) => {
    if (event.key !== preferenceKey && event.key !== null) return
    if (event.storageArea !== storage) return
    preference = validPreference(event.newValue)
    refreshTheme()
  })
}

export function subscribeWalletTheme(notify) {
  subscribers.add(notify)
  return () => subscribers.delete(notify)
}

export function getWalletTheme() {
  return currentTheme ?? 'light'
}

export function toggleWalletTheme() {
  initializeWalletTheme()
  preference = currentTheme === 'dark' ? 'light' : 'dark'
  try {
    window.localStorage.setItem(preferenceKey, preference)
  } catch {
    // Keep the choice for this session when storage is unavailable.
  }
  refreshTheme()
}
