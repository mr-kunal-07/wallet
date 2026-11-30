const required = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  appId: 'VITE_FIREBASE_APP_ID',
}

export function walletConfig(env, development) {
  const config = Object.fromEntries(
    Object.entries(required).map(([key, name]) => [key, env[name]?.trim()]),
  )
  const explicitEmulator = env.VITE_WALLET_EMULATORS === 'true'
  if (explicitEmulator && !development)
    throw new Error('Production builds require a live Firebase configuration.')
  const local =
    development && (explicitEmulator || !Object.values(config).some(Boolean))
  if (!local) {
    const missing = Object.entries(required)
      .filter(([key]) => !config[key])
      .map(([, name]) => name)
    if (missing.length)
      throw new Error('Missing Firebase configuration: ' + missing.join(', '))
  }
  return { config, local }
}
