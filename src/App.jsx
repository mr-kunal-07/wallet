import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from './firebase'
import { LoadingState } from './Loading'
import { Login } from './Login'
import { routes } from './routes'
import { WalletCache } from './walletCache'

const WalletScreen = lazy(() => import('./WalletScreen'))
const loading = <LoadingState />

export default function App() {
  const [user, setUser] = useState(undefined)
  useEffect(() => onAuthStateChanged(auth, setUser, () => setUser(null)), [])
  const location = useLocation()
  const from = location.state?.from
  const destination = Object.values(routes).includes(from) ? from : '/'
  const legacy = location.hash.slice(1)
  if (location.pathname === '/' && Object.hasOwn(routes, legacy))
    return <Navigate replace to={routes[legacy]} />
  if (user === undefined) return loading
  return (
    <WalletRoutes
      key={user?.uid ?? 'guest'}
      user={user}
      destination={destination}
    />
  )
}

function WalletRoutes({ user, destination }) {
  const [cache] = useState(() => new Map())
  return (
    <WalletCache.Provider value={cache}>
      <Suspense fallback={loading}>
        <Routes>
          {['login', 'register'].map((mode) => (
            <Route
              key={mode}
              path={'/' + mode}
              element={
                user ? (
                  <Navigate replace to={destination} />
                ) : (
                  <Login
                    key={mode}
                    register={mode === 'register'}
                    returnTo={destination}
                  />
                )
              }
            />
          ))}
          {Object.entries(routes).map(([id, path]) => (
            <Route
              key={id}
              path={path}
              element={
                user ? (
                  <WalletScreen
                    key={user.uid}
                    page={id}
                    user={user}
                    logout={() => signOut(auth)}
                  />
                ) : (
                  <Navigate replace to="/login" state={{ from: path }} />
                )
              }
            />
          ))}
          <Route path="*" element={<Navigate replace to="/" />} />
        </Routes>
      </Suspense>
    </WalletCache.Provider>
  )
}
