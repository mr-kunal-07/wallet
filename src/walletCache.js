import { createContext, useContext } from 'react'

export const WalletCache = createContext(null)

export function useWalletCache() {
  return useContext(WalletCache)
}

export function remember(cache, key, value) {
  cache.delete(key)
  cache.set(key, value)
  if (cache.size > 24) cache.delete(cache.keys().next().value)
}
